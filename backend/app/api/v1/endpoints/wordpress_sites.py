# -*- coding: utf-8 -*-
from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlmodel import Session, select

from app.db.session import get_session
from app.db.models import (
    WordPressSite,
    Project,
    User,
    Article,
    PublishTarget,
    PublishMode,
    PublishStatus,
    ArticleStatus,
)
from app.core.security import encrypt_data, decrypt_data
from app.services.wordpress_service import WordPressService, WordPressServiceError

router = APIRouter()


class WordPressSiteCreate(BaseModel):
    project_id: Optional[int] = None
    name: str
    site_url: str
    username: str
    application_password: str


class WordPressSiteUpdate(BaseModel):
    project_id: Optional[int] = None
    name: Optional[str] = None
    site_url: Optional[str] = None
    username: Optional[str] = None
    application_password: Optional[str] = None
    is_active: Optional[bool] = None


class WordPressSiteRead(BaseModel):
    id: int
    project_id: int
    name: str
    site_url: str
    username: str
    is_active: bool
    is_verified: bool
    last_synced_at: Optional[datetime]
    created_at: Optional[datetime]

    class Config:
        from_attributes = True


class PublishRequest(BaseModel):
    article_id: int
    wordpress_site_id: int
    publish_mode: PublishMode = PublishMode.DRAFT
    scheduled_at: Optional[datetime] = None


def get_or_create_project_for_site(db: Session, project_id: Optional[int], site_name: str) -> int:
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

        project = Project(user_id=user.id, name=site_name or "Dự Án Tự Động SEO")
        db.add(project)
        db.commit()
        db.refresh(project)
    return project.id


@router.get("", response_model=List[WordPressSiteRead])
@router.get("/", response_model=List[WordPressSiteRead])
def list_wordpress_sites(project_id: Optional[int] = None, db: Session = Depends(get_session)):
    query = select(WordPressSite)
    if project_id:
        query = query.where(WordPressSite.project_id == project_id)
    return db.exec(query).all()


@router.get("/{site_id}", response_model=WordPressSiteRead)
def get_wordpress_site(site_id: int, db: Session = Depends(get_session)):
    site = db.get(WordPressSite, site_id)
    if not site:
        raise HTTPException(status_code=404, detail="WordPress site not found")
    return site


@router.post("", response_model=WordPressSiteRead, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=WordPressSiteRead, status_code=status.HTTP_201_CREATED)
def create_wordpress_site(site_in: WordPressSiteCreate, db: Session = Depends(get_session)):
    target_project_id = get_or_create_project_for_site(db, site_in.project_id, site_in.name)

    site = WordPressSite(
        project_id=target_project_id,
        name=site_in.name,
        site_url=site_in.site_url.rstrip("/"),
        username=site_in.username,
        encrypted_application_password=encrypt_data(site_in.application_password),
    )
    db.add(site)
    db.commit()
    db.refresh(site)

    # Sync Project name if it matches or create corresponding project record if needed
    proj = db.get(Project, target_project_id)
    if proj and proj.name == "Dự Án Tự Động SEO":
        proj.name = site_in.name
        db.add(proj)
        db.commit()

    # Test connection
    svc = WordPressService(site)
    success, _ = svc.test_connection()
    site.is_verified = success
    site.last_synced_at = datetime.utcnow()
    db.add(site)
    db.commit()
    db.refresh(site)

    return site


@router.put("/{site_id}", response_model=WordPressSiteRead)
def update_wordpress_site(site_id: int, site_in: WordPressSiteUpdate, db: Session = Depends(get_session)):
    site = db.get(WordPressSite, site_id)
    if not site:
        raise HTTPException(status_code=404, detail="WordPress site not found")

    if site_in.name is not None:
        site.name = site_in.name
        # Also update Project name
        proj = db.get(Project, site.project_id)
        if proj:
            proj.name = site_in.name
            db.add(proj)

    if site_in.site_url is not None:
        site.site_url = site_in.site_url.rstrip("/")

    if site_in.username is not None:
        site.username = site_in.username

    if site_in.application_password is not None and site_in.application_password.strip() != "":
        site.encrypted_application_password = encrypt_data(site_in.application_password.strip())

    if site_in.is_active is not None:
        site.is_active = site_in.is_active

    if site_in.project_id is not None:
        site.project_id = site_in.project_id

    # Test connection after update
    svc = WordPressService(site)
    success, _ = svc.test_connection()
    site.is_verified = success
    site.last_synced_at = datetime.utcnow()

    db.add(site)
    db.commit()
    db.refresh(site)
    return site


@router.delete("/{site_id}")
def delete_wordpress_site(site_id: int, db: Session = Depends(get_session)):
    site = db.get(WordPressSite, site_id)
    if not site:
        raise HTTPException(status_code=404, detail="WordPress site not found")

    db.delete(site)
    db.commit()
    return {"message": "WordPress site deleted successfully", "id": site_id}


@router.post("/{site_id}/test")
def test_wordpress_site(site_id: int, db: Session = Depends(get_session)):
    site = db.get(WordPressSite, site_id)
    if not site:
        raise HTTPException(status_code=404, detail="WordPress site not found")

    svc = WordPressService(site)
    success, msg = svc.test_connection()

    site.is_verified = success
    site.last_synced_at = datetime.utcnow()
    db.add(site)
    db.commit()

    return {"success": success, "message": msg}


@router.post("/publish")
def publish_article_to_wordpress(req: PublishRequest, db: Session = Depends(get_session)):
    article = db.get(Article, req.article_id)
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")

    site = db.get(WordPressSite, req.wordpress_site_id)
    if not site:
        raise HTTPException(status_code=404, detail="WordPress site not found")

    target = PublishTarget(
        article_id=article.id,
        wordpress_site_id=site.id,
        publish_mode=req.publish_mode,
        scheduled_at=req.scheduled_at,
        status=PublishStatus.IN_PROGRESS,
    )
    db.add(target)
    db.commit()
    db.refresh(target)

    svc = WordPressService(site)
    try:
        res = svc.publish_article(
            article=article,
            publish_mode=req.publish_mode,
            db=db,
            scheduled_at=req.scheduled_at,
        )
        target.status = PublishStatus.SUCCESS
        target.published_wp_id = res.get("wp_id")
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
            "wp_id": res.get("wp_id"),
            "published_url": res.get("published_url"),
        }
    except Exception as e:
        target.status = PublishStatus.FAILED
        target.last_error = str(e)
        db.add(target)
        db.commit()
        return {"success": False, "error": str(e)}
