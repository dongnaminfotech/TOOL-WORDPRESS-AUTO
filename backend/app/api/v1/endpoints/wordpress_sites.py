from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlmodel import Session, select

from app.db.session import get_session
from app.db.models import (
    WordPressSite,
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
    project_id: int
    name: str
    site_url: str
    username: str
    application_password: str


class WordPressSiteRead(BaseModel):
    id: int
    project_id: int
    name: str
    site_url: str
    username: str
    is_active: bool
    is_verified: bool
    last_synced_at: Optional[datetime]

    class Config:
        from_attributes = True


class PublishRequest(BaseModel):
    article_id: int
    wordpress_site_id: int
    publish_mode: PublishMode = PublishMode.DRAFT
    scheduled_at: Optional[datetime] = None


@router.get("/", response_model=List[WordPressSiteRead])
def list_wordpress_sites(project_id: Optional[int] = None, db: Session = Depends(get_session)):
    query = select(WordPressSite)
    if project_id:
        query = query.where(WordPressSite.project_id == project_id)
    return db.exec(query).all()


@router.post("/", response_model=WordPressSiteRead, status_code=status.HTTP_201_CREATED)
def create_wordpress_site(site_in: WordPressSiteCreate, db: Session = Depends(get_session)):
    site = WordPressSite(
        project_id=site_in.project_id,
        name=site_in.name,
        site_url=site_in.site_url.rstrip("/"),
        username=site_in.username,
        encrypted_application_password=encrypt_data(site_in.application_password),
    )
    db.add(site)
    db.commit()
    db.refresh(site)

    svc = WordPressService(site)
    success, _ = svc.test_connection()
    site.is_verified = success
    site.last_synced_at = datetime.utcnow()
    db.add(site)
    db.commit()
    db.refresh(site)

    return site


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
