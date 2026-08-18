# -*- coding: utf-8 -*-
from typing import Optional, Dict, Any, List
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from app.db.session import get_session
from app.db.models import AppSettings

router = APIRouter()

SETTINGS_KEY = "article_generation_config"


class ArticleConfigSchema(BaseModel):
    enable_inline_images: bool = True
    inline_image_count: int = 2
    image_size: str = "1024px"
    image_aspect_ratio: str = "16:9"
    enable_internal_linking: bool = True
    internal_link_count: int = 2
    internal_link_mode: str = "search"  # search | rss | permalink
    post_type_param: str = "product"
    site_url_list: List[str] = []


def get_stored_article_config(db: Session) -> ArticleConfigSchema:
    item = db.exec(select(AppSettings).where(AppSettings.key == SETTINGS_KEY)).first()
    if not item or not item.value_json:
        return ArticleConfigSchema()
    try:
        return ArticleConfigSchema(**item.value_json)
    except Exception:
        return ArticleConfigSchema()


@router.get("/article-config", response_model=ArticleConfigSchema)
def read_article_config(db: Session = Depends(get_session)):
    return get_stored_article_config(db)


@router.post("/article-config", response_model=ArticleConfigSchema)
def save_article_config(config_in: ArticleConfigSchema, db: Session = Depends(get_session)):
    item = db.exec(select(AppSettings).where(AppSettings.key == SETTINGS_KEY)).first()
    if not item:
        item = AppSettings(key=SETTINGS_KEY, value_json=config_in.dict())
    else:
        item.value_json = config_in.dict()
        item.updated_at = datetime.utcnow()

    db.add(item)
    db.commit()
    db.refresh(item)
    return config_in

