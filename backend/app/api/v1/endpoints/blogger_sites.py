# -*- coding: utf-8 -*-
import json
from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import HTMLResponse
from pydantic import BaseModel
from sqlmodel import Session, select
import httpx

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
    auth_mode: Optional[str] = "oauth2_token"  # oauth2_token, api_key, service_account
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
    has_oauth: bool = False
    last_synced_at: Optional[datetime]
    created_at: Optional[datetime]

    class Config:
        from_attributes = True


class BloggerPublishRequest(BaseModel):
    article_id: int
    blogger_site_id: int
    publish_mode: PublishMode = PublishMode.DRAFT
    scheduled_at: Optional[datetime] = None


class CodeExchangeRequest(BaseModel):
    code: str
    redirect_uri: Optional[str] = "http://localhost:8000/api/v1/blogger-sites/oauth-callback"


def get_or_create_project_for_blogger(db: Session, project_id: Optional[int], site_name: str) -> int:
    if project_id:
        existing = db.get(Project, project_id)
        if existing:
            return existing.id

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


def _attach_has_oauth(site: BloggerSite) -> BloggerSiteRead:
    svc = BloggerService(site)
    has_token = bool(svc._get_access_token())
    read_obj = BloggerSiteRead.from_orm(site)
    read_obj.has_oauth = has_token
    return read_obj


@router.get("", response_model=List[BloggerSiteRead])
@router.get("/", response_model=List[BloggerSiteRead])
def list_blogger_sites(project_id: Optional[int] = None, db: Session = Depends(get_session)):
    query = select(BloggerSite)
    if project_id:
        query = query.where(BloggerSite.project_id == project_id)
    sites = db.exec(query).all()
    return [_attach_has_oauth(s) for s in sites]


@router.get("/oauth-callback")
def oauth_callback(
    code: Optional[str] = None,
    state: Optional[str] = None,
    error: Optional[str] = None,
    db: Session = Depends(get_session),
):
    if error:
        return HTMLResponse(
            f"<meta charset='utf-8'><h3 style='color:red;font-family:sans-serif;'>❌ Lỗi ủy quyền Google: {error}</h3>",
            status_code=400,
        )
    if not code or not state:
        return HTMLResponse(
            "<meta charset='utf-8'><h3 style='font-family:sans-serif;'>Thiếu mã xác thực (code) hoặc state từ Google.</h3>",
            status_code=400,
        )

    try:
        site_id = int(state)
    except Exception:
        return HTMLResponse(
            "<meta charset='utf-8'><h3 style='font-family:sans-serif;'>State không hợp lệ.</h3>",
            status_code=400,
        )

    site = db.get(BloggerSite, site_id)
    if not site:
        return HTMLResponse(
            "<meta charset='utf-8'><h3 style='font-family:sans-serif;'>Không tìm thấy website Blogger tương ứng.</h3>",
            status_code=404,
        )

    raw = decrypt_data(site.encrypted_credentials_json) if site.encrypted_credentials_json else "{}"
    try:
        creds = json.loads(raw)
    except Exception:
        creds = {}

    client_dict = creds.get("installed") or creds.get("web") or creds
    client_id = creds.get("client_id") or client_dict.get("client_id")
    client_secret = creds.get("client_secret") or client_dict.get("client_secret")
    redirect_uri = "http://localhost:8000/api/v1/blogger-sites/oauth-callback"

    if not client_id or not client_secret:
        return HTMLResponse(
            "<meta charset='utf-8'><h3 style='color:red;font-family:sans-serif;'>Chưa cấu hình Client ID và Client Secret trong Blogger Site!</h3>",
            status_code=400,
        )

    token_url = "https://oauth2.googleapis.com/token"
    payload = {
        "client_id": client_id,
        "client_secret": client_secret,
        "code": code,
        "grant_type": "authorization_code",
        "redirect_uri": redirect_uri,
    }

    try:
        with httpx.Client(timeout=20.0) as client:
            resp = client.post(token_url, data=payload)
            if resp.status_code == 200:
                token_data = resp.json()
                creds["client_id"] = client_id
                creds["client_secret"] = client_secret
                if token_data.get("refresh_token"):
                    creds["refresh_token"] = token_data.get("refresh_token")
                if token_data.get("access_token"):
                    creds["access_token"] = token_data.get("access_token")

                site.encrypted_credentials_json = encrypt_data(json.dumps(creds))
                site.auth_mode = "oauth2_token"
                site.is_verified = True
                site.last_synced_at = datetime.utcnow()
                db.add(site)
                db.commit()

                return HTMLResponse("""
                <!DOCTYPE html>
                <html>
                <head>
                  <meta charset="utf-8">
                  <title>Ủy Quyền Google Blogger Thành Công</title>
                  <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #f8fafc; color: #1e293b; }
                    .card { background: white; padding: 40px; border-radius: 24px; box-shadow: 0 20px 40px rgba(0,0,0,0.06); text-align: center; max-width: 480px; border: 1px solid #e2e8f0; }
                    .icon { font-size: 54px; margin-bottom: 16px; }
                    h2 { color: #059669; margin: 0 0 12px 0; font-size: 22px; }
                    p { color: #64748b; line-height: 1.6; margin-bottom: 24px; font-size: 14px; }
                    .btn { display: inline-block; background: #4f46e5; color: white; text-decoration: none; padding: 12px 28px; border-radius: 14px; font-weight: bold; font-size: 14px; transition: 0.2s; }
                    .btn:hover { background: #4338ca; }
                  </style>
                </head>
                <body>
                  <div class="card">
                    <div class="icon">🎉</div>
                    <h2>Ủy Quyền Google Blogger Thành Công!</h2>
                    <p>Hệ thống đã nhận được OAuth 2.0 Token cho Blogger của bạn. Quyền ĐĂNG BÀI VIẾT và TẠO BẢN NHÁP đã sẵn sàng!</p>
                    <a href="http://localhost:3000/wordpress-sites" class="btn">Quay Lại Quản Lý Website</a>
                  </div>
                </body>
                </html>
                """)
            else:
                return HTMLResponse(
                    f"<meta charset='utf-8'><h3 style='color:red;font-family:sans-serif;'>Lỗi đổi Token từ Google (HTTP {resp.status_code}): {resp.text}</h3>",
                    status_code=400,
                )
    except Exception as e:
        return HTMLResponse(
            f"<meta charset='utf-8'><h3 style='color:red;font-family:sans-serif;'>Lỗi kết nối tới Google OAuth: {str(e)}</h3>",
            status_code=500,
        )


@router.get("/{site_id}", response_model=BloggerSiteRead)
def get_blogger_site(site_id: int, db: Session = Depends(get_session)):
    site = db.get(BloggerSite, site_id)
    if not site:
        raise HTTPException(status_code=404, detail="Không tìm thấy cấu hình Blogger site")
    return _attach_has_oauth(site)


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
        auth_mode=site_in.auth_mode or "oauth2_token",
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

    return _attach_has_oauth(site)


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

    if site_in.api_key is not None:
        if site_in.api_key.strip() != "":
            site.encrypted_api_key = encrypt_data(site_in.api_key.strip())
        else:
            site.encrypted_api_key = None

    if site_in.credentials_json is not None:
        if site_in.credentials_json.strip() != "":
            site.encrypted_credentials_json = encrypt_data(site_in.credentials_json.strip())
        else:
            site.encrypted_credentials_json = None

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
    return _attach_has_oauth(site)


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

    return {"success": success, "message": msg, "has_oauth": bool(svc._get_access_token())}


@router.get("/{site_id}/auth-url")
def get_oauth_auth_url(site_id: int, db: Session = Depends(get_session)):
    site = db.get(BloggerSite, site_id)
    if not site:
        raise HTTPException(status_code=404, detail="Không tìm thấy website Blogger")

    if not site.encrypted_credentials_json:
        raise HTTPException(
            status_code=400,
            detail="Chưa có thông tin Client ID trong cấu hình Blogger. Vui lòng dán file Client Secret JSON từ Google Cloud Console.",
        )

    raw = decrypt_data(site.encrypted_credentials_json)
    try:
        creds = json.loads(raw)
    except Exception:
        creds = {}

    client_dict = creds.get("installed") or creds.get("web") or creds
    client_id = creds.get("client_id") or client_dict.get("client_id")

    if not client_id:
        raise HTTPException(
            status_code=400,
            detail="Không tìm thấy client_id trong JSON cấu hình. Vui lòng kiểm tra lại Client Secret JSON.",
        )

    redirect_uri = "http://localhost:8000/api/v1/blogger-sites/oauth-callback"
    scope = "https://www.googleapis.com/auth/blogger"

    auth_url = (
        f"https://accounts.google.com/o/oauth2/v2/auth?"
        f"client_id={client_id}&"
        f"redirect_uri={redirect_uri}&"
        f"response_type=code&"
        f"scope={scope}&"
        f"access_type=offline&"
        f"prompt=consent&"
        f"state={site_id}"
    )

    return {
        "success": True,
        "auth_url": auth_url,
        "client_id": client_id,
        "redirect_uri": redirect_uri,
    }


@router.post("/{site_id}/exchange-code")
def exchange_oauth_code(site_id: int, req: CodeExchangeRequest, db: Session = Depends(get_session)):
    site = db.get(BloggerSite, site_id)
    if not site:
        raise HTTPException(status_code=404, detail="Không tìm thấy website Blogger")

    raw = decrypt_data(site.encrypted_credentials_json) if site.encrypted_credentials_json else "{}"
    try:
        creds = json.loads(raw)
    except Exception:
        creds = {}

    client_dict = creds.get("installed") or creds.get("web") or creds
    client_id = creds.get("client_id") or client_dict.get("client_id")
    client_secret = creds.get("client_secret") or client_dict.get("client_secret")

    if not client_id or not client_secret:
        raise HTTPException(
            status_code=400,
            detail="Chưa cấu hình client_id và client_secret trong Credentials JSON",
        )

    token_url = "https://oauth2.googleapis.com/token"
    payload = {
        "client_id": client_id,
        "client_secret": client_secret,
        "code": req.code.strip(),
        "grant_type": "authorization_code",
        "redirect_uri": req.redirect_uri or "http://localhost:8000/api/v1/blogger-sites/oauth-callback",
    }

    try:
        with httpx.Client(timeout=20.0) as client:
            resp = client.post(token_url, data=payload)
            if resp.status_code == 200:
                token_data = resp.json()
                creds["client_id"] = client_id
                creds["client_secret"] = client_secret
                if token_data.get("refresh_token"):
                    creds["refresh_token"] = token_data.get("refresh_token")
                if token_data.get("access_token"):
                    creds["access_token"] = token_data.get("access_token")

                site.encrypted_credentials_json = encrypt_data(json.dumps(creds))
                site.auth_mode = "oauth2_token"
                site.is_verified = True
                site.last_synced_at = datetime.utcnow()
                db.add(site)
                db.commit()
                db.refresh(site)
                return {
                    "success": True,
                    "message": "Đã đổi và lưu OAuth 2.0 Token thành công! Bạn có thể bắt đầu đăng bài lên Blogger.",
                }
            else:
                return {
                    "success": False,
                    "error": f"Lỗi từ Google (HTTP {resp.status_code}): {resp.text}",
                }
    except Exception as e:
        return {"success": False, "error": f"Lỗi kết nối OAuth: {str(e)}"}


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
