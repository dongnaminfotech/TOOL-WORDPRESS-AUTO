# -*- coding: utf-8 -*-
import json
import re
import random
from typing import Optional, Dict, Any, List, Tuple
from urllib.parse import quote_plus
import feedparser
from sqlmodel import Session, select

from app.db.models import (
    Job,
    JobStatus,
    Article,
    ArticleStatus,
    JobSourceType,
    AIProvider,
    MediaAsset,
    WordPressSite,
)
from app.services.ai_adapter import AIAdapter
from app.services.content_pipeline import log_job_stage, clean_json_response
from app.services.content_formatter import clean_and_format_article_html
from app.core.state_machine import validate_transition
from app.api.v1.endpoints.settings import get_stored_article_config


def apply_internal_links(db: Session, project_id: int, content_html: str, count: int, keyword: str = "") -> str:
    if count <= 0:
        return content_html

    article_cfg = get_stored_article_config(db)
    wp_site = db.exec(select(WordPressSite).where(WordPressSite.project_id == project_id)).first()
    base_site_url = wp_site.site_url.rstrip("/") if wp_site else "https://fontchuviet.com"

    mode = article_cfg.internal_link_mode or "search"
    post_type = article_cfg.post_type_param or "product"

    link_items: List[Tuple[str, str]] = []

    if mode == "search":
        kw_phrase = keyword or "Thiết Kế Web"
        search_url = f"{base_site_url}/?s={quote_plus(kw_phrase)}&post_type={post_type}"
        link_items.append((f"Sản phẩm {kw_phrase}", search_url))

        variations = [f"Bảng giá {kw_phrase}", f"Dịch vụ {kw_phrase} trọn gói", f"{kw_phrase} giá rẻ", f"{kw_phrase} uy tín"]
        for v in variations[: count - 1]:
            v_url = f"{base_site_url}/?s={quote_plus(v)}&post_type={post_type}"
            link_items.append((v, v_url))

    elif mode == "rss":
        rss_url = f"{base_site_url}/feed/"
        try:
            feed = feedparser.parse(rss_url)
            if feed and feed.entries:
                entries = list(feed.entries)
                random.shuffle(entries)
                for entry in entries[:count]:
                    link_items.append((entry.title, entry.link))
        except Exception as rss_err:
            print(f"Failed to fetch RSS for internal links: {rss_err}")

    if not link_items:
        existing_articles = db.exec(
            select(Article).where(Article.project_id == project_id).where(Article.status == ArticleStatus.READY)
        ).all()
        if not existing_articles:
            existing_articles = db.exec(select(Article).where(Article.status == ArticleStatus.READY)).all()

        if existing_articles:
            for art in existing_articles[:count]:
                link_items.append((art.title, f"{base_site_url}/{art.slug}.html"))

    if not link_items:
        return content_html

    paragraphs = re.split(r"(</p>)", content_html, flags=re.IGNORECASE)
    new_parts = []
    link_idx = 0

    for part in paragraphs:
        if part.lower() == "</p>" and link_idx < len(link_items):
            link_title, link_url = link_items[link_idx]
            link_html = f' <a href="{link_url}" target="_blank" rel="dofollow" class="text-indigo-600 font-bold underline">Xem thêm: {link_title}</a>'
            new_parts.append(link_html + part)
            link_idx += 1
        else:
            new_parts.append(part)

    return "".join(new_parts)


def insert_inline_images_randomly(content_html: str, inline_assets: List[MediaAsset], keyword: str, image_size: str) -> str:
    if not inline_assets:
        return content_html

    parts = re.split(r"(</p>)", content_html, flags=re.IGNORECASE)
    p_indices = [i for i, part in enumerate(parts) if part.lower() == "</p>"]
    if len(p_indices) < 2:
        return content_html

    target_p_indices = p_indices[2:min(15, len(p_indices))]
    if not target_p_indices:
        target_p_indices = p_indices

    selected_indices = []
    curr = 0
    while curr < len(target_p_indices) and len(selected_indices) < len(inline_assets):
        selected_indices.append(target_p_indices[curr])
        curr += random.choice([2, 3])

    backend_host = "http://127.0.0.1:8000"
    for idx, asset in zip(selected_indices, inline_assets):
        caption_text = f"Hình ảnh minh họa: {asset.alt_text or keyword}"
        img_src = f"{backend_host}/{asset.file_path}"
        fig_html = f'\n<figure class="my-8 text-center bg-slate-50 border border-slate-200 rounded-2xl p-4 shadow-sm">\n  <img src="{img_src}" alt="{asset.alt_text or keyword}" title="{keyword}" class="mx-auto rounded-xl shadow-md" style="max-width:100%; width:{image_size}; height:auto;" />\n  <figcaption class="text-xs text-slate-500 mt-2 font-medium">{caption_text}</figcaption>\n</figure>\n'
        parts[idx] = parts[idx] + fig_html

    return "".join(parts)


def run_keyword_job_pipeline(db: Session, job_id: int, provider_id: int) -> Article:
    job = db.get(Job, job_id)
    if not job:
        raise ValueError(f"Job {job_id} not found")

    provider = db.get(AIProvider, provider_id)
    if not provider:
        raise ValueError(f"AI Provider {provider_id} not found")

    article_cfg = get_stored_article_config(db)
    adapter = AIAdapter(provider=provider, db=db)
    keyword = job.source_value.strip()

    # Stage 1: Searching & Researching
    validate_transition(job.status, JobStatus.RESEARCHING)
    job.status = JobStatus.RESEARCHING
    db.add(job)
    db.commit()
    log_job_stage(db, job, stage="researching", status="in_progress", message=f"Performing AI topic research for keyword: '{keyword}'")

    research_prompt = f"""
    Perform deep topic research for target keyword: "{keyword}".
    Identify search intent, key pain points, subtopics, FAQs, and essential article sections.
    Language: {job.language}.
    """
    research_summary = adapter.generate_text(
        prompt=research_prompt,
        job_id=job.id,
        task_type="research",
    )
    log_job_stage(db, job, stage="researching", status="completed", message="AI research completed")

    # Stage 2: Outlining
    validate_transition(job.status, JobStatus.OUTLINING)
    job.status = JobStatus.OUTLINING
    db.add(job)
    db.commit()
    log_job_stage(db, job, stage="outlining", status="in_progress", message="Creating SEO-optimized outline")

    outline_prompt = f"""
    Create a highly structured, engaging blog article outline for keyword "{keyword}".
    Research Findings: {research_summary}
    Language: {job.language}. Tone: {job.tone}.
    Return clear H2, H3, H4 subheadings with bullet points.
    """
    outline_text = adapter.generate_text(
        prompt=outline_prompt,
        job_id=job.id,
        task_type="outline",
    )
    log_job_stage(db, job, stage="outlining", status="completed", message="Outline created")

    # Stage 3: Writing
    validate_transition(job.status, JobStatus.WRITING)
    job.status = JobStatus.WRITING
    db.add(job)
    db.commit()
    log_job_stage(db, job, stage="writing", status="in_progress", message="Writing full-length article")

    writing_prompt = f"""
    Write an authoritative, comprehensive blog article in clean HTML format based on:
    Target Keyword: "{keyword}"
    Outline: {outline_text}

    Requirements:
    - Use clean semantic HTML tags: <h2>, <h3>, <h4>, <p>, <ul>, <li>, <strong>, <em>, blockquote.
    - Format <h2>, <h3>, <h4> headings clearly with paragraph line breaks between sections.
    - DO NOT use <hr> or horizontal line break tags under any circumstances.
    - When creating callout boxes, use style="background-color: #f8fafc;border-left: 5px solid #2563eb;padding: 25px;margin: 30px 0;border-radius: 4px;color: black;".
    - Do NOT include <html>, <head>, <body> or <h1> tags.
    - Language: {job.language}. Tone: {job.tone}.
    - Word count: 1000+ words.
    """
    content_html = adapter.generate_text(
        prompt=writing_prompt,
        job_id=job.id,
        task_type="writing",
        max_tokens=4000,
    )
    log_job_stage(db, job, stage="writing", status="completed", message="Article written in HTML")

    # Clean & Format HTML (Remove <hr> & append color: black; to light backgrounds)
    content_html = clean_and_format_article_html(content_html)

    # Apply Internal Interlinking if configured
    if article_cfg.enable_internal_linking and article_cfg.internal_link_count > 0:
        content_html = apply_internal_links(db, job.project_id, content_html, article_cfg.internal_link_count, keyword=keyword)

    # Stage 4: SEO Processing
    validate_transition(job.status, JobStatus.SEO_PROCESSING)
    job.status = JobStatus.SEO_PROCESSING
    db.add(job)
    db.commit()
    log_job_stage(db, job, stage="seo_processing", status="in_progress", message="Generating SEO metadata")

    seo_prompt = f"""
    Analyze keyword "{keyword}" and article content, then return raw JSON object:
    - "title": Catchy headline incorporating "{keyword}"
    - "meta_title": SEO title (under 60 chars)
    - "meta_description": Meta description (under 160 chars)
    - "focus_keyword": "{keyword}"
    - "secondary_keywords": array of 3-5 keywords
    - "slug": URL-friendly slug
    - "excerpt": 2-sentence summary
    - "faq": array of [{{"question": "...", "answer": "..."}}]
    - "category_name": blog category
    - "tags": array of 3-5 tags
    - "image_prompt": detailed English prompt for featured thumbnail image

    Return ONLY raw JSON.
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
            "title": f"Hướng Dẫn Chuyên Sâu Về {keyword.title()}",
            "meta_title": f"{keyword.title()} Chi Tiết",
            "meta_description": f"Tìm hiểu mọi thông tin về {keyword}.",
            "focus_keyword": keyword,
            "secondary_keywords": [],
            "slug": keyword.lower().replace(" ", "-"),
            "excerpt": f"Bài viết tổng hợp về {keyword}.",
            "faq": [],
            "category_name": "Kinh Doanh",
            "tags": [keyword],
            "image_prompt": f"Professional feature illustration representing {keyword}",
        }

    log_job_stage(db, job, stage="seo_processing", status="completed", message="SEO metadata created")

    # Stage 5: AI Image Generation
    validate_transition(job.status, JobStatus.GENERATING_IMAGE)
    job.status = JobStatus.GENERATING_IMAGE
    db.add(job)
    db.commit()
    log_job_stage(db, job, stage="generating_image", status="in_progress", message="Generating featured thumbnail image and inline images")

    featured_image_asset: Optional[MediaAsset] = None
    inline_assets: List[MediaAsset] = []
    image_error: Optional[str] = None
    image_prompt = seo_data.get("image_prompt") or f"Illustration for {keyword}"

    dim_target = 1024
    if article_cfg.image_size == "786px":
        dim_target = 786
    elif article_cfg.image_size == "500px":
        dim_target = 500

    try:
        featured_image_asset = adapter.generate_image(
            prompt=image_prompt,
            job_id=job.id,
            aspect_ratio=article_cfg.image_aspect_ratio,
            max_dimension=dim_target,
            width=dim_target,
            height=dim_target,
        )

        if article_cfg.enable_inline_images and article_cfg.inline_image_count > 0:
            for idx in range(article_cfg.inline_image_count):
                inline_prompt = f"Inline section illustration {idx+1} for {keyword}"
                try:
                    asset = adapter.generate_image(
                        prompt=inline_prompt,
                        job_id=job.id,
                        aspect_ratio=article_cfg.image_aspect_ratio,
                        max_dimension=dim_target,
                        width=dim_target,
                        height=dim_target,
                    )
                    inline_assets.append(asset)
                except Exception as inline_err:
                    print(f"Inline image {idx+1} failed: {inline_err}")

            if inline_assets:
                content_html = insert_inline_images_randomly(content_html, inline_assets, keyword, article_cfg.image_size)

        log_job_stage(db, job, stage="generating_image", status="completed", message=f"Generated 1 thumbnail + {len(inline_assets)} inline images")
    except Exception as img_ex:
        image_error = str(img_ex)
        log_job_stage(db, job, stage="generating_image", status="failed", message=f"Image failed: {image_error}")

    # Final HTML formatting pass
    content_html = clean_and_format_article_html(content_html)

    article_title = seo_data.get("title") or f"Bài viết về {keyword}"
    article = Article(
        project_id=job.project_id,
        batch_id=job.batch_id,
        job_id=job.id,
        source_type=JobSourceType.KEYWORD,
        source_value=keyword,
        title=article_title,
        slug=seo_data.get("slug") or article_title.lower().replace(" ", "-"),
        excerpt=seo_data.get("excerpt"),
        content_html=content_html,
        language=job.language,
        tone=job.tone,
        focus_keyword=keyword,
        secondary_keywords_json=seo_data.get("secondary_keywords", []),
        meta_title=seo_data.get("meta_title"),
        meta_description=seo_data.get("meta_description"),
        faq_json=seo_data.get("faq", []),
        category_name=seo_data.get("category_name"),
        tags_json=seo_data.get("tags", []),
        seo_score=90 if not image_error else 75,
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
        message=f"Keyword pipeline completed. Article ID {article.id} ready.",
    )

    return article
