# -*- coding: utf-8 -*-
from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlmodel import Session, select

from app.db.session import get_session
from app.db.models import Product, Project, MediaAsset

router = APIRouter()


class ProductCreate(BaseModel):
    project_id: int
    name: str
    slug: str
    sku: Optional[str] = None
    short_description_html: Optional[str] = None
    description_html: Optional[str] = None
    regular_price: Optional[float] = None
    sale_price: Optional[float] = None
    currency: Optional[str] = "VND"
    stock_status: Optional[str] = "instock"
    stock_quantity: Optional[int] = None
    category_name: Optional[str] = None
    tags_json: Optional[List[str]] = []
    featured_media_id: Optional[int] = None
    gallery_json: Optional[List[str]] = []
    status: Optional[str] = "draft"


class ProductUpdate(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None
    sku: Optional[str] = None
    short_description_html: Optional[str] = None
    description_html: Optional[str] = None
    regular_price: Optional[float] = None
    sale_price: Optional[float] = None
    currency: Optional[str] = None
    stock_status: Optional[str] = None
    stock_quantity: Optional[int] = None
    category_name: Optional[str] = None
    tags_json: Optional[List[str]] = None
    featured_media_id: Optional[int] = None
    gallery_json: Optional[List[str]] = None
    status: Optional[str] = None


class ProductRead(BaseModel):
    id: int
    project_id: int
    name: str
    slug: str
    sku: Optional[str]
    short_description_html: Optional[str]
    description_html: Optional[str]
    regular_price: Optional[float]
    sale_price: Optional[float]
    currency: str
    stock_status: str
    stock_quantity: Optional[int]
    category_name: Optional[str]
    tags_json: List[str]
    featured_media_id: Optional[int]
    gallery_json: List[str]
    status: str
    sync_status: str
    remote_id: Optional[str]
    remote_url: Optional[str]
    created_at: Optional[datetime]
    updated_at: Optional[datetime]

    class Config:
        from_attributes = True


@router.get("", response_model=List[ProductRead])
@router.get("/", response_model=List[ProductRead])
def list_products(
    project_id: Optional[int] = None,
    status: Optional[str] = None,
    q: Optional[str] = None,
    db: Session = Depends(get_session),
):
    query = select(Product)
    if project_id:
        query = query.where(Product.project_id == project_id)
    if status:
        query = query.where(Product.status == status)
    if q:
        query = query.where(Product.name.contains(q))
    query = query.order_by(Product.id.desc())
    return db.exec(query).all()


@router.get("/{product_id}", response_model=ProductRead)
def get_product(product_id: int, db: Session = Depends(get_session)):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Không tìm thấy sản phẩm")
    return product


@router.post("", response_model=ProductRead, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=ProductRead, status_code=status.HTTP_201_CREATED)
def create_product(product_in: ProductCreate, db: Session = Depends(get_session)):
    project = db.get(Project, product_in.project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Không tìm thấy dự án")

    product = Product(
        project_id=product_in.project_id,
        name=product_in.name,
        slug=product_in.slug,
        sku=product_in.sku,
        short_description_html=product_in.short_description_html,
        description_html=product_in.description_html,
        regular_price=product_in.regular_price,
        sale_price=product_in.sale_price,
        currency=product_in.currency or "VND",
        stock_status=product_in.stock_status or "instock",
        stock_quantity=product_in.stock_quantity,
        category_name=product_in.category_name,
        tags_json=product_in.tags_json or [],
        featured_media_id=product_in.featured_media_id,
        gallery_json=product_in.gallery_json or [],
        status=product_in.status or "draft",
        sync_status="local_only",
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


@router.patch("/{product_id}", response_model=ProductRead)
@router.put("/{product_id}", response_model=ProductRead)
def update_product(product_id: int, product_in: ProductUpdate, db: Session = Depends(get_session)):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Không tìm thấy sản phẩm")

    update_dict = product_in.dict(exclude_unset=True)
    for field, value in update_dict.items():
        setattr(product, field, value)

    product.updated_at = datetime.utcnow()
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


@router.delete("/{product_id}")
def delete_product(product_id: int, db: Session = Depends(get_session)):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Không tìm thấy sản phẩm")

    db.delete(product)
    db.commit()
    return {"message": "Đã xóa sản phẩm thành công", "id": product_id}