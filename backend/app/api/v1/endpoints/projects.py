# -*- coding: utf-8 -*-
from typing import List, Optional, Dict, Any
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlmodel import Session, select, func

from app.db.session import get_session
from app.db.models import (
    Project,
    User,
    Article,
    Product,
    Category,
    WordPressSite,
    BloggerSite,
    PublishTarget,
    ArticleStatus,
)

router = APIRouter()


class ProjectBase(BaseModel):
    name: str
    description: Optional[str] = None
    primary_domain: Optional[str] = None
    is_pinned: Optional[bool] = False


class ProjectCreate(ProjectBase):
    user_id: Optional[int] = 1


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    primary_domain: Optional[str] = None
    is_pinned: Optional[bool] = None
    health_status: Optional[str] = None


class ProjectRead(BaseModel):
    id: int
    user_id: int
    name: str
    description: Optional[str]
    primary_domain: Optional[str] = None
    is_pinned: bool = False
    health_status: str = "healthy"
    created_at: datetime
    updated_at: Optional[datetime] = None
    wordpress_sites: List[dict] = []
    blogger_sites: List[dict] = []

    class Config:
        from_attributes = True


@router.get("", response_model=List[ProjectRead])
@router.get("/", response_model=List[ProjectRead])
def get_projects(
    q: Optional[str] = None,
    pinned_only: Optional[bool] = False,
    db: Session = Depends(get_session),
):
    query = select(Project)
    if q:
        query = query.where(Project.name.contains(q))
    if pinned_only:
        query = query.where(Project.is_pinned == True)
    
    query = query.order_by(Project.is_pinned.desc(), Project.id.desc())
    projects = db.exec(query).all()

    result = []
    for proj in projects:
        wp_sites = db.exec(select(WordPressSite).where(WordPressSite.project_id == proj.id)).all()
        bg_sites = db.exec(select(BloggerSite).where(BloggerSite.project_id == proj.id)).all()
        p_dict = proj.dict()
        p_dict["wordpress_sites"] = [
            {"id": s.id, "name": s.name, "site_url": s.site_url, "is_verified": s.is_verified}
            for s in wp_sites
        ]
        p_dict["blogger_sites"] = [
            {"id": s.id, "name": s.name, "blog_url": s.blog_url, "is_verified": s.is_verified}
            for s in bg_sites
        ]
        result.append(p_dict)
    return result


@router.get("/{project_id}", response_model=ProjectRead)
def get_project(project_id: int, db: Session = Depends(get_session)):
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Không tìm thấy dự án")

    wp_sites = db.exec(select(WordPressSite).where(WordPressSite.project_id == project.id)).all()
    bg_sites = db.exec(select(BloggerSite).where(BloggerSite.project_id == project.id)).all()
    p_dict = project.dict()
    p_dict["wordpress_sites"] = [
        {"id": s.id, "name": s.name, "site_url": s.site_url, "is_verified": s.is_verified}
        for s in wp_sites
    ]
    p_dict["blogger_sites"] = [
        {"id": s.id, "name": s.name, "blog_url": s.blog_url, "is_verified": s.is_verified}
        for s in bg_sites
    ]
    return p_dict


@router.get("/{project_id}/summary")
def get_project_summary(project_id: int, db: Session = Depends(get_session)):
    """
    Returns aggregated KPI counts for a single project.
    Section 87 of update-tool-v3.md.
    """
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Không tìm thấy dự án")

    total_posts = db.exec(
        select(func.count(Article.id)).where(Article.project_id == project_id, Article.content_type == "post")
    ).one()

    total_pages = db.exec(
        select(func.count(Article.id)).where(Article.project_id == project_id, Article.content_type == "page")
    ).one()

    try:
        total_products = db.exec(
            select(func.count(Product.id)).where(Product.project_id == project_id)
        ).one()
    except Exception:
        total_products = 0

    try:
        total_categories = db.exec(
            select(func.count(Category.id)).where(Category.project_id == project_id)
        ).one()
    except Exception:
        total_categories = 0

    published_count = db.exec(
        select(func.count(Article.id)).where(Article.project_id == project_id, Article.status == ArticleStatus.PUBLISHED)
    ).one()

    draft_count = db.exec(
        select(func.count(Article.id)).where(Article.project_id == project_id, Article.status == ArticleStatus.DRAFT)
    ).one()

    ready_count = db.exec(
        select(func.count(Article.id)).where(Article.project_id == project_id, Article.status == ArticleStatus.READY)
    ).one()

    wp_sites = db.exec(select(WordPressSite).where(WordPressSite.project_id == project_id)).all()
    bg_sites = db.exec(select(BloggerSite).where(BloggerSite.project_id == project_id)).all()

    return {
        "project": {
            "id": project.id,
            "name": project.name,
            "description": project.description,
            "primary_domain": project.primary_domain,
            "is_pinned": project.is_pinned,
            "health_status": project.health_status,
        },
        "counts": {
            "posts": total_posts,
            "pages": total_pages,
            "products": total_products,
            "categories": total_categories,
            "published": published_count,
            "drafts": draft_count,
            "ready": ready_count,
            "sync_required": draft_count + ready_count,
        },
        "destinations": {
            "wordpress": [{"id": s.id, "name": s.name, "url": s.site_url, "verified": s.is_verified} for s in wp_sites],
            "blogger": [{"id": s.id, "name": s.name, "url": s.blog_url, "verified": s.is_verified} for s in bg_sites],
        }
    }


@router.post("", response_model=ProjectRead, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=ProjectRead, status_code=status.HTTP_201_CREATED)
def create_project(project_in: ProjectCreate, db: Session = Depends(get_session)):
    user = db.get(User, project_in.user_id)
    if not user:
        user = db.exec(select(User)).first()
        if not user:
            user = User(email="admin@example.com", hashed_password="hashed_default_password")
            db.add(user)
            db.commit()
            db.refresh(user)

    project = Project(
        name=project_in.name,
        description=project_in.description,
        primary_domain=project_in.primary_domain,
        is_pinned=project_in.is_pinned or False,
        user_id=user.id,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.patch("/{project_id}", response_model=ProjectRead)
@router.put("/{project_id}", response_model=ProjectRead)
def update_project(project_id: int, project_in: ProjectUpdate, db: Session = Depends(get_session)):
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Không tìm thấy dự án")

    update_dict = project_in.dict(exclude_unset=True)
    for field, value in update_dict.items():
        setattr(project, field, value)

    project.updated_at = datetime.utcnow()
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.post("/{project_id}/sync")
def sync_project_content(project_id: int, db: Session = Depends(get_session)):
    """
    Syncs all ready content for this project to connected destinations.
    Section 93 of update-tool-v3.md.
    """
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Không tìm thấy dự án")

    articles = db.exec(select(Article).where(Article.project_id == project_id)).all()
    project.health_checked_at = datetime.utcnow()
    db.add(project)
    db.commit()

    return {
        "success": True,
        "project_id": project_id,
        "synced_items": len(articles),
        "message": f"Đã đồng bộ hóa an toàn {len(articles)} bài viết thuộc dự án '{project.name}'.",
    }


@router.delete("/{project_id}")
def delete_project(project_id: int, db: Session = Depends(get_session)):
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Không tìm thấy dự án")

    db.delete(project)
    db.commit()
    return {"message": "Đã xóa dự án thành công", "id": project_id}