# -*- coding: utf-8 -*-
from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlmodel import Session, select

from app.db.session import get_session
from app.db.models import AIProvider
from app.core.security import encrypt_data, decrypt_data
from app.services.ai_adapter import AIAdapter

router = APIRouter()


class AIProviderCreate(BaseModel):
    name: str = "Remote AI Provider"
    base_url: str = "https://r7l9nre.abc-tunnel.us/v1"
    api_key: str = "sk-7c84234cff1b0c51-br7v7t-0c3d429e"
    primary_text_model: str = "cx/gpt-5.5"
    fallback_text_model: str = "ag/gemini-3.6-flash-high"
    image_model: str = "cx/gpt-5.5-image"
    is_active: bool = True
    is_default: bool = True


class AIProviderUpdate(BaseModel):
    name: Optional[str] = None
    base_url: Optional[str] = None
    api_key: Optional[str] = None
    primary_text_model: Optional[str] = None
    fallback_text_model: Optional[str] = None
    image_model: Optional[str] = None
    is_active: Optional[bool] = None
    is_default: Optional[bool] = None


class AIProviderRead(BaseModel):
    id: int
    name: str
    base_url: str
    primary_text_model: str
    fallback_text_model: str
    image_model: str
    is_active: bool
    is_default: bool
    status_test_connection: bool
    status_test_text: bool
    status_test_image: bool
    last_tested_at: Optional[datetime] = None

    class Config:
        from_attributes = True


@router.get("/", response_model=List[AIProviderRead])
def list_providers(db: Session = Depends(get_session)):
    providers = db.exec(select(AIProvider)).all()
    return providers


@router.post("/", response_model=AIProviderRead, status_code=status.HTTP_201_CREATED)
def create_provider(provider_in: AIProviderCreate, db: Session = Depends(get_session)):
    if provider_in.is_default:
        existing_defaults = db.exec(select(AIProvider).where(AIProvider.is_default == True)).all()
        for p in existing_defaults:
            p.is_default = False
            db.add(p)

    provider = AIProvider(
        name=provider_in.name,
        base_url=provider_in.base_url,
        encrypted_api_key=encrypt_data(provider_in.api_key),
        primary_text_model=provider_in.primary_text_model,
        fallback_text_model=provider_in.fallback_text_model,
        image_model=provider_in.image_model,
        is_active=provider_in.is_active,
        is_default=provider_in.is_default,
    )
    db.add(provider)
    db.commit()
    db.refresh(provider)
    return provider


@router.get("/{provider_id}", response_model=AIProviderRead)
def get_provider(provider_id: int, db: Session = Depends(get_session)):
    provider = db.get(AIProvider, provider_id)
    if not provider:
        raise HTTPException(status_code=404, detail="AI Provider not found")
    return provider


@router.put("/{provider_id}", response_model=AIProviderRead)
def update_provider(provider_id: int, provider_in: AIProviderUpdate, db: Session = Depends(get_session)):
    provider = db.get(AIProvider, provider_id)
    if not provider:
        raise HTTPException(status_code=404, detail="AI Provider not found")

    if provider_in.name is not None:
        provider.name = provider_in.name
    if provider_in.base_url is not None:
        provider.base_url = provider_in.base_url
    if provider_in.api_key is not None and provider_in.api_key.strip():
        provider.encrypted_api_key = encrypt_data(provider_in.api_key)
    if provider_in.primary_text_model is not None:
        provider.primary_text_model = provider_in.primary_text_model
    if provider_in.fallback_text_model is not None:
        provider.fallback_text_model = provider_in.fallback_text_model
    if provider_in.image_model is not None:
        provider.image_model = provider_in.image_model
    if provider_in.is_active is not None:
        provider.is_active = provider_in.is_active
    if provider_in.is_default is not None:
        provider.is_default = provider_in.is_default
        if provider_in.is_default:
            others = db.exec(select(AIProvider).where(AIProvider.id != provider_id)).all()
            for o in others:
                o.is_default = False
                db.add(o)

    provider.updated_at = datetime.utcnow()
    db.add(provider)
    db.commit()
    db.refresh(provider)
    return provider


@router.post("/{provider_id}/fetch-models")
def fetch_remote_models(provider_id: int, db: Session = Depends(get_session)):
    provider = db.get(AIProvider, provider_id)
    if not provider:
        raise HTTPException(status_code=404, detail="AI Provider not found")

    adapter = AIAdapter(provider, db=db)
    success, text_models, image_models, msg = adapter.fetch_models()
    return {
        "success": success,
        "text_models": text_models,
        "image_models": image_models,
        "message": msg,
    }


@router.post("/{provider_id}/test-connection")
def test_connection(provider_id: int, db: Session = Depends(get_session)):
    provider = db.get(AIProvider, provider_id)
    if not provider:
        raise HTTPException(status_code=404, detail="AI Provider not found")

    adapter = AIAdapter(provider, db=db)
    success, msg = adapter.test_connection()
    provider.status_test_connection = success
    provider.last_tested_at = datetime.utcnow()
    db.add(provider)
    db.commit()

    return {"success": success, "message": msg}


@router.post("/{provider_id}/test-text")
def test_text(provider_id: int, db: Session = Depends(get_session)):
    provider = db.get(AIProvider, provider_id)
    if not provider:
        raise HTTPException(status_code=404, detail="AI Provider not found")

    adapter = AIAdapter(provider, db=db)
    try:
        res = adapter.generate_text(
            prompt="Write a 1-sentence greeting for testing AI Provider setup.",
            task_type="test_text",
            max_tokens=100,
        )
        provider.status_test_text = True
        provider.last_tested_at = datetime.utcnow()
        db.add(provider)
        db.commit()
        return {"success": True, "result": res}
    except Exception as e:
        provider.status_test_text = False
        db.add(provider)
        db.commit()
        return {"success": False, "error": str(e)}


@router.post("/{provider_id}/test-image")
def test_image(provider_id: int, db: Session = Depends(get_session)):
    provider = db.get(AIProvider, provider_id)
    if not provider:
        raise HTTPException(status_code=404, detail="AI Provider not found")

    adapter = AIAdapter(provider, db=db)
    try:
        asset = adapter.generate_image(
            prompt="A minimalist modern blog thumbnail illustration of technology and writing",
            width=512,
            height=512,
        )
        provider.status_test_image = True
        provider.last_tested_at = datetime.utcnow()
        db.add(provider)
        db.commit()
        return {
            "success": True,
            "asset_id": asset.id,
            "file_path": asset.file_path,
            "file_name": asset.file_name,
        }
    except Exception as e:
        provider.status_test_image = False
        db.add(provider)
        db.commit()
        return {"success": False, "error": str(e)}
