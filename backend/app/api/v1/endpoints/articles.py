# -*- coding: utf-8 -*-
from typing import List, Optional, Dict, Any
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlmodel import Session, select

from app.db.session import get_session
from app.db.models import (
    Article,
    ArticleStatus,
    ArticleVersion,
    MediaAsset,
    JobSourceType,
    Project,
    WordPressSite,
    BloggerSite,
)

router = APIRouter()


class ArticleRead(BaseModel):
    id: int
    project_id: int
    batch_id: Optional[int]
    job_id: Optional[int]
    content_type: str = "post"
    sync_status: str = "local_only"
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
    remote_id: Optional[str] = None
    remote_url: Optional[str] = None
    last_synced_at: Optional[datetime] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class ArticleUpdate(BaseModel):
    title: Optional[str] = None
    content_html: Optional[str] = None
    slug: Optional[str] = None
    excerpt: Optional[str] = None
    content_type: Optional[str] = None
    sync_status: Optional[str] = None
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    focus_keyword: Optional[str] = None
    category_name: Optional[str] = None
    featured_image_id: Optional[int] = None
    status: Optional[ArticleStatus] = None
    project_id: Optional[int] = None
    change_summary: Optional[str] = None


class ArticleImportJSON(BaseModel):
    project_id: Optional[int] = 1
    content_type: Optional[str] = "post"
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


class ArticleVersionRead(BaseModel):
    id: int
    article_id: int
    version_number: int
    title: str
    content_html: str
    meta_title: Optional[str]
    meta_description: Optional[str]
    change_summary: Optional[str]
    created_at: Optional[datetime]

    class Config:
        from_attributes = True


@router.get("", response_model=List[ArticleRead])
@router.get("/", response_model=List[ArticleRead])
def list_articles(
    project_id: Optional[int] = None,
    content_type: Optional[str] = None,
    status: Optional[ArticleStatus] = None,
    sync_status: Optional[str] = None,
    q: Optional[str] = None,
    db: Session = Depends(get_session),
):
    query = select(Article)
    if project_id:
        query = query.where(Article.project_id == project_id)
    if content_type:
        query = query.where(Article.content_type == content_type)
    if status:
        query = query.where(Article.status == status)
    if sync_status:
        query = query.where(Article.sync_status == sync_status)
    if q:
        query = query.where(Article.title.contains(q))

    query = query.order_by(Article.id.desc())
    return db.exec(query).all()


@router.get("/{article_id}")
def get_article(article_id: int, db: Session = Depends(get_session)):
    article = db.get(Article, article_id)
    if not article:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài viết")

    image = db.get(MediaAsset, article.featured_image_id) if article.featured_image_id else None
    versions = db.exec(
        select(ArticleVersion)
        .where(ArticleVersion.article_id == article_id)
        .order_by(ArticleVersion.version_number.desc())
    ).all()
    project = db.get(Project, article.project_id) if article.project_id else None
    wp_site = db.exec(select(WordPressSite).where(WordPressSite.project_id == article.project_id)).first()
    bg_site = db.exec(select(BloggerSite).where(BloggerSite.project_id == article.project_id)).first()

    return {
        "article": article,
        "featured_image": image,
        "versions": versions,
        "project": project,
        "wordpress_site": wp_site,
        "blogger_site": bg_site,
    }


@router.patch("/{article_id}", response_model=ArticleRead)
@router.put("/{article_id}", response_model=ArticleRead)
def update_article(
    article_id: int,
    article_in: ArticleUpdate,
    db: Session = Depends(get_session),
):
    article = db.get(Article, article_id)
    if not article:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài viết")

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
            change_summary=article_in.change_summary or f"Cập nhật phiên bản {version_num}",
        )
        db.add(version)

    update_dict = article_in.dict(exclude_unset=True)
    if "change_summary" in update_dict:
        del update_dict["change_summary"]

    for field, value in update_dict.items():
        setattr(article, field, value)

    article.updated_at = datetime.utcnow()
    db.add(article)
    db.commit()
    db.refresh(article)
    return article


@router.get("/{article_id}/versions", response_model=List[ArticleVersionRead])
def get_article_versions(article_id: int, db: Session = Depends(get_session)):
    versions = db.exec(
        select(ArticleVersion)
        .where(ArticleVersion.article_id == article_id)
        .order_by(ArticleVersion.version_number.desc())
    ).all()
    return versions


@router.post("/{article_id}/versions/{version_id}/restore", response_model=ArticleRead)
def restore_article_version(article_id: int, version_id: int, db: Session = Depends(get_session)):
    article = db.get(Article, article_id)
    if not article:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài viết")

    version = db.get(ArticleVersion, version_id)
    if not version or version.article_id != article_id:
        raise HTTPException(status_code=404, detail="Không tìm thấy phiên bản này")

    # Save current state as a new version before restore
    current_versions = db.exec(
        select(ArticleVersion).where(ArticleVersion.article_id == article_id)
    ).all()
    new_v_num = len(current_versions) + 1
    v_before = ArticleVersion(
        article_id=article.id,
        version_number=new_v_num,
        title=article.title,
        content_html=article.content_html,
        meta_title=article.meta_title,
        meta_description=article.meta_description,
        change_summary=f"Trạng thái trước khi phục hồi phiên bản v{version.version_number}",
    )
    db.add(v_before)

    # Restore fields
    article.title = version.title
    article.content_html = version.content_html
    article.meta_title = version.meta_title
    article.meta_description = version.meta_description
    article.updated_at = datetime.utcnow()

    db.add(article)
    db.commit()
    db.refresh(article)
    return article


@router.delete("/{article_id}")
def delete_article(article_id: int, db: Session = Depends(get_session)):
    article = db.get(Article, article_id)
    if not article:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài viết")
    db.delete(article)
    db.commit()
    return {"message": "Đã xóa bài viết thành công", "id": article_id}


@router.post("/import-json", response_model=ArticleRead, status_code=status.HTTP_201_CREATED)
def import_article_json(import_in: ArticleImportJSON, db: Session = Depends(get_session)):
    article = Article(
        project_id=import_in.project_id or 1,
        source_type=JobSourceType.TITLE_LIST,
        source_value=import_in.title,
        content_type=import_in.content_type or "post",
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
        sync_status="local_only",
    )
    db.add(article)
    db.commit()
    db.refresh(article)
    return article
@router.get('/{article_id}/export-json')
def export_article_json(article_id: int, db: Session = Depends(get_session)):
    article = db.get(Article, article_id)
    if not article:
        raise HTTPException(status_code=404, detail='Khong tim thay bai viet')
    image = db.get(MediaAsset, article.featured_image_id) if article.featured_image_id else None
    return {
        'export_version': '1.0',
        'exported_at': datetime.utcnow().isoformat(),
        'article': {
            'title': article.title,
            'slug': article.slug,
            'excerpt': article.excerpt,
            'content_html': article.content_html,
            'language': article.language,
            'tone': article.tone,
            'focus_keyword': article.focus_keyword,
            'secondary_keywords': article.secondary_keywords_json,
            'meta_title': article.meta_title,
            'meta_description': article.meta_description,
            'faq': article.faq_json,
            'category_name': article.category_name,
            'tags': article.tags_json,
            'seo_score': article.seo_score,
            'status': article.status.value if hasattr(article.status, 'value') else str(article.status),
        },
        'featured_image': {'file_name': image.file_name, 'file_path': image.file_path, 'alt_text': image.alt_text} if image else None,
    }
