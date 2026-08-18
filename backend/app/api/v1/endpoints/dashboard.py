# -*- coding: utf-8 -*-
from typing import List, Optional, Dict, Any
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select, func

from app.db.session import get_session
from app.db.models import (
    Project,
    Article,
    Product,
    WordPressSite,
    BloggerSite,
    PublishTarget,
    PublishStatus,
    ArticleStatus,
    MediaAsset,
)

router = APIRouter()


@router.get("/summary")
def get_dashboard_summary(db: Session = Depends(get_session)):
    """
    Returns aggregated CRM KPIs and recent articles across all projects.
    Section 85 of update-tool-v3.md.
    """
    projects = db.exec(select(Project)).all()
    total_projects = len(projects)

    wp_sites = db.exec(select(WordPressSite)).all()
    blogger_sites = db.exec(select(BloggerSite)).all()

    # Active destinations: verified websites
    active_sites_count = sum(1 for s in wp_sites if s.is_verified) + sum(1 for s in blogger_sites if s.is_verified)
    total_sites_count = len(wp_sites) + len(blogger_sites)
    offline_sites_count = total_sites_count - active_sites_count

    # Articles summary
    total_articles = db.exec(select(func.count(Article.id))).one()
    published_articles = db.exec(
        select(func.count(Article.id)).where(Article.status == ArticleStatus.PUBLISHED)
    ).one()
    ready_articles = db.exec(
        select(func.count(Article.id)).where(Article.status == ArticleStatus.READY)
    ).one()
    draft_articles = db.exec(
        select(func.count(Article.id)).where(Article.status == ArticleStatus.DRAFT)
    ).one()

    # Products summary
    try:
        total_products = db.exec(select(func.count(Product.id))).one()
    except Exception:
        total_products = 0

    # Total media
    try:
        total_media = db.exec(select(func.count(MediaAsset.id))).one()
    except Exception:
        total_media = 0

    # Recent articles with project details & media
    recent_articles = db.exec(
        select(Article).order_by(Article.id.desc()).limit(10)
    ).all()

    recent_content_list: List[Dict[str, Any]] = []
    for art in recent_articles:
        proj = db.get(Project, art.project_id) if art.project_id else None
        feat_media = db.get(MediaAsset, art.featured_image_id) if art.featured_image_id else None
        
        # Check destinations
        dest_wp = db.exec(select(WordPressSite).where(WordPressSite.project_id == art.project_id)).first()
        dest_bg = db.exec(select(BloggerSite).where(BloggerSite.project_id == art.project_id)).first()

        recent_content_list.append({
            "id": art.id,
            "project_id": art.project_id,
            "project_name": proj.name if proj else f"Dự Án #{art.project_id}",
            "title": art.title,
            "slug": art.slug,
            "status": art.status.value if hasattr(art.status, "value") else str(art.status),
            "sync_status": getattr(art, "sync_status", "local_only"),
            "content_type": getattr(art, "content_type", "post"),
            "category_name": art.category_name,
            "seo_score": art.seo_score,
            "thumbnail_url": feat_media.file_path if feat_media else None,
            "destination_wp": dest_wp.site_url if dest_wp else None,
            "destination_blogger": dest_bg.blog_url if dest_bg else None,
            "created_at": art.created_at.isoformat() if art.created_at else None,
            "updated_at": art.updated_at.isoformat() if art.updated_at else None,
        })

    return {
        "projects": {
            "total": total_projects,
            "active": active_sites_count,
            "offline": offline_sites_count,
            "sync_required": draft_articles + ready_articles,
        },
        "content_kpis": {
            "total_articles": total_articles,
            "published": published_articles,
            "ready": ready_articles,
            "drafts": draft_articles,
            "total_products": total_products,
            "total_media": total_media,
        },
        "recent_content": recent_content_list,
    }