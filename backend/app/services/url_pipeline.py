# -*- coding: utf-8 -*-
import json
import re
from typing import Optional, Dict, Any
from sqlmodel import Session

from app.db.models import (
    Job,
    JobStatus,
    Article,
    ArticleStatus,
    JobSourceType,
    AIProvider,
    MediaAsset,
)
from app.services.ai_adapter import AIAdapter
from app.services.scraper import scrape_url_content
from app.services.content_pipeline import log_job_stage, clean_json_response
from app.core.state_machine import validate_transition


def run_url_job_pipeline(db: Session, job_id: int, provider_id: int) -> Article:
    job = db.get(Job, job_id)
    if not job:
        raise ValueError(f"Job {job_id} not found")

    provider = db.get(AIProvider, provider_id)
    if not provider:
        raise ValueError(f"AI Provider {provider_id} not found")

    adapter = AIAdapter(provider=provider, db=db)
    target_url = job.source_value.strip()

    # Stage 1: Scraping
    validate_transition(job.status, JobStatus.SCRAPING)
    job.status = JobStatus.SCRAPING
    db.add(job)
    db.commit()
    log_job_stage(db, job, stage="scraping", status="in_progress", message=f"Scraping source URL: {target_url}")

    scraped_data = scrape_url_content(target_url)
    log_job_stage(db, job, stage="scraping", status="completed", message=f"Successfully extracted source content from {target_url}")

    # Stage 2: Rewriting / Translation
    validate_transition(job.status, JobStatus.REWRITING)
    job.status = JobStatus.REWRITING
    db.add(job)
    db.commit()
    log_job_stage(db, job, stage="rewriting", status="in_progress", message="Rewriting and optimizing content")

    rewrite_prompt = f"""
    You are a professional blog writer. Rewrite and transform the following article text into a completely unique, high-quality blog article in HTML format.
    
    Original Title: "{scraped_data['title']}"
    Original Content:
    {scraped_data['clean_text']}

    Requirements:
    - Write in target language: {job.language}. Tone: {job.tone}.
    - Unique structure with clean semantic HTML tags (<h2>, <h3>, <p>, <ul>, <li>, <strong>).
    - Do NOT include <html>, <head>, <body> or <h1> tags.
    - Word count: 800+ words.
    """
    content_html = adapter.generate_text(
        prompt=rewrite_prompt,
        job_id=job.id,
        task_type="rewrite",
        max_tokens=4000,
    )
    log_job_stage(db, job, stage="rewriting", status="completed", message="Content rewritten successfully")

    # Stage 3: SEO Processing
    validate_transition(job.status, JobStatus.SEO_PROCESSING)
    job.status = JobStatus.SEO_PROCESSING
    db.add(job)
    db.commit()
    log_job_stage(db, job, stage="seo_processing", status="in_progress", message="Generating SEO metadata")

    seo_prompt = f"""
    Analyze the rewritten article content and return a JSON object:
    - "title": Compelling new title (under 70 chars)
    - "meta_title": SEO title (under 60 chars)
    - "meta_description": SEO meta description (under 160 chars)
    - "focus_keyword": primary keyword
    - "secondary_keywords": array of 3-5 keywords
    - "slug": URL-friendly slug
    - "excerpt": 2-sentence summary
    - "faq": array of [{{"question": "...", "answer": "..."}}]
    - "category_name": blog category
    - "tags": array of 3-5 tags
    - "image_prompt": detailed English prompt for feature illustration

    Return ONLY raw JSON. No conversational text.
    """
    seo_raw = adapter.generate_text(
        prompt=seo_prompt,
        job_id=job.id,
        task_type="seo",
    )

    seo_data = {}
    try:
        seo_data = json.loads(clean_json_response(seo_raw))
    except Exception:
        seo_data = {
            "title": scraped_data["title"],
            "meta_title": scraped_data["title"][:60],
            "meta_description": scraped_data["title"][:150],
            "focus_keyword": "article",
            "secondary_keywords": [],
            "slug": "url-rewritten-article",
            "excerpt": scraped_data["title"],
            "faq": [],
            "category_name": "General",
            "tags": [],
            "image_prompt": f"Feature illustration for {scraped_data['title']}",
        }

    log_job_stage(db, job, stage="seo_processing", status="completed", message="SEO metadata created")

    # Stage 4: AI Image Generation
    validate_transition(job.status, JobStatus.GENERATING_IMAGE)
    job.status = JobStatus.GENERATING_IMAGE
    db.add(job)
    db.commit()
    log_job_stage(db, job, stage="generating_image", status="in_progress", message="Generating featured image")

    featured_image_asset: Optional[MediaAsset] = None
    image_error: Optional[str] = None
    image_prompt = seo_data.get("image_prompt") or f"Illustration for {scraped_data['title']}"

    try:
        featured_image_asset = adapter.generate_image(
            prompt=image_prompt,
            job_id=job.id,
            width=1024,
            height=1024,
        )
        log_job_stage(db, job, stage="generating_image", status="completed", message=f"Image stored at {featured_image_asset.file_path}")
    except Exception as img_ex:
        image_error = str(img_ex)
        log_job_stage(db, job, stage="generating_image", status="failed", message=f"Image failed: {image_error}")

    # Stage 5: Save Article & transition to READY
    article_title = seo_data.get("title") or scraped_data["title"]
    article = Article(
        project_id=job.project_id,
        batch_id=job.batch_id,
        job_id=job.id,
        source_type=JobSourceType.URL,
        source_value=target_url,
        title=article_title,
        slug=seo_data.get("slug") or article_title.lower().replace(" ", "-"),
        excerpt=seo_data.get("excerpt"),
        content_html=content_html,
        language=job.language,
        tone=job.tone,
        focus_keyword=seo_data.get("focus_keyword"),
        secondary_keywords_json=seo_data.get("secondary_keywords", []),
        meta_title=seo_data.get("meta_title"),
        meta_description=seo_data.get("meta_description"),
        faq_json=seo_data.get("faq", []),
        category_name=seo_data.get("category_name"),
        tags_json=seo_data.get("tags", []),
        seo_score=85 if not image_error else 70,
        featured_image_id=featured_image_asset.id if featured_image_asset else None,
        status=ArticleStatus.READY if not image_error else ArticleStatus.READY_WITH_IMAGE_ERROR,
    )
    db.add(article)
    db.commit()
    db.refresh(article)

    final_status = JobStatus.READY if not image_error else JobStatus.READY_WITH_IMAGE_ERROR
    validate_transition(job.status, final_status)
    job.status = final_status
    db.add(job)
    db.commit()

    log_job_stage(
        db,
        job,
        stage="completed",
        status="success",
        message=f"URL pipeline completed. Article ID {article.id} ready.",
    )

    return article

