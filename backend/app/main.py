# -*- coding: utf-8 -*-
import os
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.api.v1.api import api_router
from app.core.config import settings
from app.db.init_db import init_db

app = FastAPI(
    title="AI Auto-Blogging Engine",
    openapi_url=f"{settings.API_V1_STR}/openapi.json"
)

@app.on_event("startup")
def on_startup():
    init_db()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Unified storage path mount
STORAGE_PATH = settings.STORAGE_DIR
STORAGE_PATH.mkdir(parents=True, exist_ok=True)
(STORAGE_PATH / "images").mkdir(parents=True, exist_ok=True)

app.mount("/storage", StaticFiles(directory=str(STORAGE_PATH)), name="storage")

app.include_router(api_router, prefix=settings.API_V1_STR)

@app.get("/")
def root():
    return {"message": "Welcome to the AI Auto-Blogging Engine API"}
