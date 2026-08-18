# -*- coding: utf-8 -*-
import json
import re
import os
from pathlib import Path
from datetime import datetime
from typing import Tuple, Dict, Any, Optional, List
import httpx
from sqlmodel import Session

from app.db.models import (
    BloggerSite,
    Article,
    PublishTarget,
    PublishMode,
    PublishStatus,
    MediaAsset,
)
from app.core.security import decrypt_data


class BloggerServiceError(Exception):
    pass


class BloggerService:
    BLOGGER_API_BASE = "https://www.googleapis.com/blogger/v3"

    def __init__(self, site: BloggerSite):
        self.site = site
        self.blog_id = site.blog_id.strip()
        self.blog_url = site.blog_url.rstrip("/")
        self.api_key = decrypt_data(site.encrypted_api_key) if site.encrypted_api_key else ""
        self.credentials_json = (
            decrypt_data(site.encrypted_credentials_json) if site.encrypted_credentials_json else ""
        )

    def _get_access_token(self) -> Optional[str]:
        """
        Retrieves OAuth2 access token if credentials_json is configured.
        Supports:
        1. Direct access_token stored in JSON
        2. OAuth2 Refresh Token exchange (client_id, client_secret, refresh_token)
        """
        if not self.credentials_json:
            return None

        try:
            creds = json.loads(self.credentials_json)
        except Exception:
            # If plain string token
            return self.credentials_json.strip()

        if isinstance(creds, dict):
            # Direct token
            if "access_token" in creds and not creds.get("refresh_token"):
                return creds.get("access_token")

            # Refresh token exchange
            if "refresh_token" in creds and "client_id" in creds and "client_secret" in creds:
                token_url = "https://oauth2.googleapis.com/token"
                payload = {
                    "client_id": creds["client_id"],
                    "client_secret": creds["client_secret"],
                    "refresh_token": creds["refresh_token"],
                    "grant_type": "refresh_token",
                }
                try:
                    with httpx.Client(timeout=15.0) as client:
                        resp = client.post(token_url, data=payload)
                        if resp.status_code == 200:
                            data = resp.json()
                            return data.get("access_token")
                        else:
                            print(f"Failed to refresh Google OAuth token: {resp.text}")
                except Exception as e:
                    print(f"OAuth token refresh error: {e}")

            if "access_token" in creds:
                return creds.get("access_token")

        return None

    def _get_request_params_and_headers(self) -> Tuple[Dict[str, str], Dict[str, str]]:
        params: Dict[str, str] = {}
        headers: Dict[str, str] = {"Content-Type": "application/json"}

        access_token = self._get_access_token()
        if access_token:
            headers["Authorization"] = f"Bearer {access_token}"
        elif self.api_key:
            params["key"] = self.api_key

        return params, headers

    def test_connection(self) -> Tuple[bool, str]:
        """
        Tests connection to Google Blogger API v3:
        GET https://www.googleapis.com/blogger/v3/blogs/{blogId}
        """
        if not self.blog_id:
            return False, "Chưa cung cấp Blog ID của Blogger."

        url = f"{self.BLOGGER_API_BASE}/blogs/{self.blog_id}"
        params, headers = self._get_request_params_and_headers()

        try:
            with httpx.Client(timeout=15.0) as client:
                resp = client.get(url, params=params, headers=headers)
                if resp.status_code == 200:
                    data = resp.json()
                    name = data.get("name") or self.site.name
                    url_val = data.get("url") or self.blog_url
                    total_posts = data.get("posts", {}).get("totalItems", 0)
                    return (
                        True,
                        f"Kết nối thành công tới Blog '{name}' ({url_val}) - Tổng số bài viết hiện tại: {total_posts}",
                    )
                elif resp.status_code == 400:
                    return False, f"Yêu cầu không hợp lệ (HTTP 400). Vui lòng kiểm tra lại Blog ID hoặc API Key: {resp.text[:120]}"
                elif resp.status_code in (401, 403):
                    return False, f"Xác thực thất bại (HTTP {resp.status_code}). Vui lòng kiểm tra lại API Key hoặc OAuth Token: {resp.text[:120]}"
                elif resp.status_code == 404:
                    return False, f"Không tìm thấy Blog với ID '{self.blog_id}'. Vui lòng kiểm tra lại Blog ID."
                return False, f"Blogger API trả về mã lỗi HTTP {resp.status_code}: {resp.text[:150]}"
        except Exception as e:
            return False, f"Lỗi kết nối mạng tới Blogger API: {str(e)}"

    def publish_article(
        self,
        article: Article,
        publish_mode: PublishMode,
        db: Optional[Session] = None,
        scheduled_at: Optional[datetime] = None,
    ) -> Dict[str, Any]:
        """
        Publishes article to Blogger API v3 according to selected mode:
        - Mode: LOCAL_ONLY, DRAFT, PUBLISH_NOW, SCHEDULE
        - Formats content HTML with SEO-optimized structure and embedded images
        - Sets custom meta tags, labels, and publishing timestamp
        """
        if publish_mode == PublishMode.LOCAL_ONLY:
            return {
                "success": True,
                "mode": PublishMode.LOCAL_ONLY.value,
                "message": "Bài viết đã lưu cục bộ thành công.",
                "post_id": None,
                "published_url": None,
            }

        content_html = article.content_html or ""

        # 1. Process Featured Thumbnail into top of Blogger HTML
        if db and article.featured_image_id:
            featured_asset = db.get(MediaAsset, article.featured_image_id)
            if featured_asset and featured_asset.file_path:
                img_url = featured_asset.file_path
                alt_txt = featured_asset.alt_text or article.title
                # If image path is local relative storage, keep or format cleanly
                featured_html = (
                    f'<div class="separator" style="clear: both; text-align: center; margin-bottom: 20px;">'
                    f'<img border="0" src="{img_url}" alt="{alt_txt}" title="{alt_txt}" style="max-width: 100%; height: auto; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.08);" />'
                    f'</div>\n'
                )
                if img_url not in content_html:
                    content_html = featured_html + content_html

        # 2. Extract and format Labels/Tags for Blogger
        labels: List[str] = []
        if article.category_name and article.category_name.strip():
            labels.append(article.category_name.strip())

        if article.tags_json:
            for tag in article.tags_json:
                if tag and str(tag).strip() and str(tag).strip() not in labels:
                    labels.append(str(tag).strip())

        if self.site.default_labels:
            for def_tag in self.site.default_labels.split(","):
                clean_tag = def_tag.strip()
                if clean_tag and clean_tag not in labels:
                    labels.append(clean_tag)

        # 3. Determine publish status
        is_draft = publish_mode == PublishMode.DRAFT or publish_mode == PublishMode.PENDING_REVIEW

        payload: Dict[str, Any] = {
            "kind": "blogger#post",
            "title": article.title,
            "content": content_html,
            "labels": labels,
        }

        if article.meta_description:
            payload["customMetaData"] = article.meta_description

        if publish_mode == PublishMode.SCHEDULE and scheduled_at:
            payload["published"] = scheduled_at.strftime("%Y-%m-%dT%H:%M:%SZ")
            is_draft = True  # Scheduled posts are submitted with publication date

        url = f"{self.BLOGGER_API_BASE}/blogs/{self.blog_id}/posts"
        params, headers = self._get_request_params_and_headers()
        params["isDraft"] = "true" if is_draft else "false"

        try:
            with httpx.Client(timeout=60.0) as client:
                resp = client.post(url, json=payload, params=params, headers=headers)
                if resp.status_code in (200, 201):
                    data = resp.json()
                    post_id = data.get("id")
                    post_url = data.get("url")
                    return {
                        "success": True,
                        "mode": publish_mode.value,
                        "post_id": post_id,
                        "published_url": post_url,
                    }
                else:
                    raise BloggerServiceError(
                        f"Blogger API trả về mã lỗi HTTP {resp.status_code}: {resp.text[:250]}"
                    )
        except Exception as e:
            if isinstance(e, BloggerServiceError):
                raise e
            raise BloggerServiceError(f"Lỗi khi gửi bài viết lên Blogger: {str(e)}")