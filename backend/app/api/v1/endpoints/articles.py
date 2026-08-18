from typing import List, Optional, Dict, Any
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlmodel import Session, select

from app.db.session import get_session
from app.db.models import Article, ArticleStatus, ArticleVersion, MediaAsset, JobSourceType, Project, WordPressSite

router = APIRouter()


class ArticleRead(BaseModel):
    id: int
    project_id: int
    batch_id: Optional[int]
    job_id: Optional[int]
    title: str
    slug: str
    excerpt: Optional[str]
    content_html: str
    language: str
    tone: str
    focus_keyword: Optional[str]
    meta_title: Optional[str]
    meta_description: Optional[str]
    category_name: Optional[str]
    seo_score: int
    featured_image_id: Optional[int]
    status: ArticleStatus
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class ArticleUpdate(BaseModel):
    title: Optional[str] = None
    content_html: Optional[str] = None
    slug: Optional[str] = None
    excerpt: Optional[str] = None
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    focus_keyword: Optional[str] = None
    category_name: Optional[str] = None
    status: Optional[ArticleStatus] = None
    project_id: Optional[int] = None
    change_summary: Optional[str] = None


class ArticleImportJSON(BaseModel):
    project_id: Optional[int] = 1
    title: str
    slug: str
    content_html: str
    excerpt: Optional[str] = None
    language: str = "vi"
    tone: str = "professional"
    focus_keyword: Optional[str] = None
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    category_name: Optional[str] = None


@router.get("", response_model=List[ArticleRead])
@router.get("/", response_model=List[ArticleRead])
def list_articles(
    project_id: Optional[int] = None,
    status: Optional[ArticleStatus] = None,
    db: Session = Depends(get_session),
):
    query = select(Article)
    if project_id:
        query = query.where(Article.project_id == project_id)
    if status:
        query = query.where(Article.status == status)
    query = query.order_by(Article.id.desc())
    return db.exec(query).all()


@router.get("/{article_id}")
def get_article(article_id: int, db: Session = Depends(get_session)):
    article = db.get(Article, article_id)
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")

    image = db.get(MediaAsset, article.featured_image_id) if article.featured_image_id else None
    versions = db.exec(
        select(ArticleVersion)
        .where(ArticleVersion.article_id == article_id)
        .order_by(ArticleVersion.version_number.desc())
    ).all()
    project = db.get(Project, article.project_id) if article.project_id else None
    wp_site = db.exec(select(WordPressSite).where(WordPressSite.project_id == article.project_id)).first()

    return {
        "article": article,
        "featured_image": image,
        "versions": versions,
        "project": project,
        "wordpress_site": wp_site,
    }


@router.put("/{article_id}", response_model=ArticleRead)
def update_article(
    article_id: int,
    article_in: ArticleUpdate,
    db: Session = Depends(get_session),
):
    article = db.get(Article, article_id)
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")

    content_changed = (article_in.content_html is not None and article_in.content_html != article.content_html) or (
        article_in.title is not None and article_in.title != article.title
    )

    if content_changed:
        current_versions_count = db.exec(
            select(ArticleVersion).where(ArticleVersion.article_id == article_id)
        ).all()
        version_num = len(current_versions_count) + 1

        version = ArticleVersion(
            article_id=article.id,
            version_number=version_num,
            title=article.title,
            content_html=article.content_html,
            meta_title=article.meta_title,
            meta_description=article.meta_description,
            change_summary=article_in.change_summary or f"Updated to version {version_num}",
        )
        db.add(version)

    if article_in.title is not None:
        article.title = article_in.title
    if article_in.content_html is not None:
        article.content_html = article_in.content_html
    if article_in.slug is not None:
        article.slug = article_in.slug
    if article_in.excerpt is not None:
        article.excerpt = article_in.excerpt
    if article_in.meta_title is not None:
        article.meta_title = article_in.meta_title
    if article_in.meta_description is not None:
        article.meta_description = article_in.meta_description
    if article_in.focus_keyword is not None:
        article.focus_keyword = article_in.focus_keyword
    if article_in.category_name is not None:
        article.category_name = article_in.category_name
    if article_in.status is not None:
        article.status = article_in.status
    if article_in.project_id is not None:
        article.project_id = article_in.project_id

    article.updated_at = datetime.utcnow()
    db.add(article)
    db.commit()
    db.refresh(article)
    return article


@router.delete("/{article_id}")
def delete_article(article_id: int, db: Session = Depends(get_session)):
    article = db.get(Article, article_id)
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")
    db.delete(article)
    db.commit()
    return {"message": "Article deleted successfully", "id": article_id}


@router.get("/{article_id}/export-json")
def export_article_json(article_id: int, db: Session = Depends(get_session)):
    article = db.get(Article, article_id)
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")

    image = db.get(MediaAsset, article.featured_image_id) if article.featured_image_id else None

    return {
        "export_version": "1.0",
        "exported_at": datetime.utcnow().isoformat(),
        "article": {
            "title": article.title,
            "slug": article.slug,
            "excerpt": article.excerpt,
            "content_html": article.content_html,
            "language": article.language,
            "tone": article.tone,
            "focus_keyword": article.focus_keyword,
            "secondary_keywords": article.secondary_keywords_json,
            "meta_title": article.meta_title,
            "meta_description": article.meta_description,
            "faq": article.faq_json,
            "category_name": article.category_name,
            "tags": article.tags_json,
            "seo_score": article.seo_score,
            "status": article.status.value,
        },
        "featured_image": {
            "file_name": image.file_name if image else None,
            "file_path": image.file_path if image else None,
            "alt_text": image.alt_text if image else None,
        }
        if image
        else None,
    }


@router.post("/import-json", response_model=ArticleRead, status_code=status.HTTP_201_CREATED)
def import_article_json(import_in: ArticleImportJSON, db: Session = Depends(get_session)):
    article = Article(
        project_id=import_in.project_id or 1,
        source_type=JobSourceType.TITLE_LIST,
        source_value=import_in.title,
        title=import_in.title,
        slug=import_in.slug,
        excerpt=import_in.excerpt,
        content_html=import_in.content_html,
        language=import_in.language,
        tone=import_in.tone,
        focus_keyword=import_in.focus_keyword,
        meta_title=import_in.meta_title,
        meta_description=import_in.meta_description,
        category_name=import_in.category_name,
        status=ArticleStatus.READY,
    )
    db.add(article)
    db.commit()
    db.refresh(article)
    return article
