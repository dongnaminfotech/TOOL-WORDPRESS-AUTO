# -*- coding: utf-8 -*-
from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlmodel import Session, select

from app.db.session import get_session
from app.db.models import Category, Project

router = APIRouter()


class CategoryCreate(BaseModel):
    project_id: int
    name: str
    slug: str
    description: Optional[str] = None
    parent_id: Optional[int] = None
    type: Optional[str] = "post"  # post, product


class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None
    description: Optional[str] = None
    parent_id: Optional[int] = None
    type: Optional[str] = None


class CategoryRead(BaseModel):
    id: int
    project_id: int
    name: str
    slug: str
    description: Optional[str]
    parent_id: Optional[int]
    type: str
    remote_id: Optional[str]
    created_at: Optional[datetime]

    class Config:
        from_attributes = True


@router.get("", response_model=List[CategoryRead])
@router.get("/", response_model=List[CategoryRead])
def list_categories(
    project_id: Optional[int] = None,
    type: Optional[str] = None,
    db: Session = Depends(get_session),
):
    query = select(Category)
    if project_id:
        query = query.where(Category.project_id == project_id)
    if type:
        query = query.where(Category.type == type)
    query = query.order_by(Category.name.asc())
    return db.exec(query).all()


@router.post("", response_model=CategoryRead, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=CategoryRead, status_code=status.HTTP_201_CREATED)
def create_category(cat_in: CategoryCreate, db: Session = Depends(get_session)):
    cat = Category(
        project_id=cat_in.project_id,
        name=cat_in.name,
        slug=cat_in.slug,
        description=cat_in.description,
        parent_id=cat_in.parent_id,
        type=cat_in.type or "post",
    )
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


@router.patch("/{cat_id}", response_model=CategoryRead)
@router.put("/{cat_id}", response_model=CategoryRead)
def update_category(cat_id: int, cat_in: CategoryUpdate, db: Session = Depends(get_session)):
    cat = db.get(Category, cat_id)
    if not cat:
        raise HTTPException(status_code=404, detail="Không tìm thấy danh mục")

    update_dict = cat_in.dict(exclude_unset=True)
    for field, value in update_dict.items():
        setattr(cat, field, value)

    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


@router.delete("/{cat_id}")
def delete_category(cat_id: int, db: Session = Depends(get_session)):
    cat = db.get(Category, cat_id)
    if not cat:
        raise HTTPException(status_code=404, detail="Không tìm thấy danh mục")

    db.delete(cat)
    db.commit()
    return {"message": "Đã xóa danh mục thành công", "id": cat_id}