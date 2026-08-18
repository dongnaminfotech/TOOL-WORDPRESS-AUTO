# -*- coding: utf-8 -*-
from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlmodel import Session, select

from app.db.session import get_session
from app.db.models import (
    BloggerSite,
    Project,
    User,
    Article,
    PublishTarget,
    PublishMode,
    PublishStatus,
    ArticleStatus,
    CMSType,
)
from app.core.security import encrypt_data, decrypt_data
from app.services.blogger_service import BloggerService, BloggerServiceError

router = APIRouter()


class BloggerSiteCreate(BaseModel):
    project_id: Optional[int] = None
    name: str
    blog_id: str
    blog_url: str
    auth_mode: Optional[str] = "api_key"  # api_key, oauth2_token, service_account
    api_key: Optional[str] = None
    credentials_json: Optional[str] = None
    default_labels: Optional[str] = None


class BloggerSiteUpdate(BaseModel):
    project_id: Optional[int] = None
    name: Optional[str] = None
    blog_id: Optional[str] = None
    blog_url: Optional[str] = None
    auth_mode: Optional[str] = None
    api_key: Optional[str] = None
    credentials_json: Optional[str] = None
    default_labels: Optional[str] = None
    is_active: Optional[bool] = None


class BloggerSiteRead(BaseModel):
    id: int
    project_id: int
    name: str
    blog_id: str
    blog_url: str
    auth_mode: str
    default_labels: Optional[str] = None
    is_active: bool
    is_verified: bool
    last_synced_at: Optional[datetime]
    created_at: Optional[datetime]

    class Config:
        from_attributes = True


class BloggerPublishRequest(BaseModel):
    article_id: int
    blogger_site_id: int
    publish_mode: PublishMode = PublishMode.DRAFT
    scheduled_at: Optional[datetime] = None


def get_or_create_project_for_blogger(db: Session, project_id: Optional[int], site_name: str) -> int:
    if project_id:
        existing = db.get(Project, project_id)
        if existing:
            return existing.id

    # Find first project or create one
    project = db.exec(select(Project)).first()
    if not project:
        user = db.exec(select(User)).first()
        if not user:
            user = User(email="admin@example.com", hashed_password="hashed_default_password")
            db.add(user)
            db.commit()
            db.refresh(user)

        project = Project(user_id=user.id, name=site_name or "Dự Án Blogger SEO", cms_type=CMSType.BLOGGER)
        db.add(project)
        db.commit()
        db.refresh(project)
    return project.id


@router.get("", response_model=List[BloggerSiteRead])
@router.get("/", response_model=List[BloggerSiteRead])
def list_blogger_sites(project_id: Optional[int] = None, db: Session = Depends(get_session)):
    query = select(BloggerSite)
    if project_id:
        query = query.where(BloggerSite.project_id == project_id)
    return db.exec(query).all()


@router.get("/{site_id}", response_model=BloggerSiteRead)
def get_blogger_site(site_id: int, db: Session = Depends(get_session)):
    site = db.get(BloggerSite, site_id)
    if not site:
        raise HTTPException(status_code=404, detail="Không tìm thấy cấu hình Blogger site")
    return site


@router.post("", response_model=BloggerSiteRead, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=BloggerSiteRead, status_code=status.HTTP_201_CREATED)
def create_blogger_site(site_in: BloggerSiteCreate, db: Session = Depends(get_session)):
    target_project_id = get_or_create_project_for_blogger(db, site_in.project_id, site_in.name)

    enc_api_key = encrypt_data(site_in.api_key.strip()) if site_in.api_key else None
    enc_creds = encrypt_data(site_in.credentials_json.strip()) if site_in.credentials_json else None

    site = BloggerSite(
        project_id=target_project_id,
        name=site_in.name.strip(),
        blog_id=site_in.blog_id.strip(),
        blog_url=site_in.blog_url.rstrip("/"),
        auth_mode=site_in.auth_mode or "api_key",
        encrypted_api_key=enc_api_key,
        encrypted_credentials_json=enc_creds,
        default_labels=site_in.default_labels.strip() if site_in.default_labels else None,
    )
    db.add(site)
    db.commit()
    db.refresh(site)

    # Test connection
    svc = BloggerService(site)
    success, _ = svc.test_connection()
    site.is_verified = success
    site.last_synced_at = datetime.utcnow()
    db.add(site)
    db.commit()
    db.refresh(site)

    return site


@router.put("/{site_id}", response_model=BloggerSiteRead)
def update_blogger_site(site_id: int, site_in: BloggerSiteUpdate, db: Session = Depends(get_session)):
    site = db.get(BloggerSite, site_id)
    if not site:
        raise HTTPException(status_code=404, detail="Không tìm thấy cấu hình Blogger site")

    if site_in.name is not None:
        site.name = site_in.name.strip()

    if site_in.blog_id is not None:
        site.blog_id = site_in.blog_id.strip()

    if site_in.blog_url is not None:
        site.blog_url = site_in.blog_url.rstrip("/")

    if site_in.auth_mode is not None:
        site.auth_mode = site_in.auth_mode

    if site_in.api_key is not None and site_in.api_key.strip() != "":
        site.encrypted_api_key = encrypt_data(site_in.api_key.strip())

    if site_in.credentials_json is not None and site_in.credentials_json.strip() != "":
        site.encrypted_credentials_json = encrypt_data(site_in.credentials_json.strip())

    if site_in.default_labels is not None:
        site.default_labels = site_in.default_labels.strip()

    if site_in.is_active is not None:
        site.is_active = site_in.is_active

    if site_in.project_id is not None:
        site.project_id = site_in.project_id

    # Test connection after update
    svc = BloggerService(site)
    success, _ = svc.test_connection()
    site.is_verified = success
    site.last_synced_at = datetime.utcnow()

    db.add(site)
    db.commit()
    db.refresh(site)
    return site


@router.delete("/{site_id}")
def delete_blogger_site(site_id: int, db: Session = Depends(get_session)):
    site = db.get(BloggerSite, site_id)
    if not site:
        raise HTTPException(status_code=404, detail="Không tìm thấy cấu hình Blogger site")

    db.delete(site)
    db.commit()
    return {"message": "Đã xóa website Blogger thành công", "id": site_id}


@router.post("/{site_id}/test")
def test_blogger_site(site_id: int, db: Session = Depends(get_session)):
    site = db.get(BloggerSite, site_id)
    if not site:
        raise HTTPException(status_code=404, detail="Không tìm thấy cấu hình Blogger site")

    svc = BloggerService(site)
    success, msg = svc.test_connection()

    site.is_verified = success
    site.last_synced_at = datetime.utcnow()
    db.add(site)
    db.commit()

    return {"success": success, "message": msg}


@router.post("/publish")
def publish_article_to_blogger(req: BloggerPublishRequest, db: Session = Depends(get_session)):
    article = db.get(Article, req.article_id)
    if not article:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài viết")

    site = db.get(BloggerSite, req.blogger_site_id)
    if not site:
        raise HTTPException(status_code=404, detail="Không tìm thấy website Blogger")

    target = PublishTarget(
        article_id=article.id,
        blogger_site_id=site.id,
        cms_type="blogger",
        publish_mode=req.publish_mode,
        scheduled_at=req.scheduled_at,
        status=PublishStatus.IN_PROGRESS,
    )
    db.add(target)
    db.commit()
    db.refresh(target)

    svc = BloggerService(site)
    try:
        res = svc.publish_article(
            article=article,
            publish_mode=req.publish_mode,
            db=db,
            scheduled_at=req.scheduled_at,
        )
        target.status = PublishStatus.SUCCESS
        target.published_blogger_post_id = str(res.get("post_id")) if res.get("post_id") else None
        target.published_url = res.get("published_url")
        target.updated_at = datetime.utcnow()

        if req.publish_mode == PublishMode.PUBLISH_NOW:
            article.status = ArticleStatus.PUBLISHED
        elif req.publish_mode == PublishMode.DRAFT:
            article.status = ArticleStatus.DRAFT

        db.add(target)
        db.add(article)
        db.commit()

        return {
            "success": True,
            "target_id": target.id,
            "mode": req.publish_mode,
            "post_id": res.get("post_id"),
            "published_url": res.get("published_url"),
        }
    except Exception as e:
        target.status = PublishStatus.FAILED
        target.last_error = str(e)
        db.add(target)
        db.commit()
        return {"success": False, "error": str(e)}