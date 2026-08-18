# -*- coding: utf-8 -*-
import base64
import re
import os
from pathlib import Path
from datetime import datetime
from typing import Tuple, Dict, Any, Optional, List
import httpx
from sqlmodel import Session, select

from app.db.models import (
    WordPressSite,
    Article,
    PublishTarget,
    PublishMode,
    PublishStatus,
    MediaAsset,
)
from app.core.security import decrypt_data


class WordPressServiceError(Exception):
    pass


class WordPressService:
    def __init__(self, site: WordPressSite):
        self.site = site
        self.site_url = site.site_url.rstrip("/")
        self.username = site.username
        self.password = decrypt_data(site.encrypted_application_password)

    def _get_headers(self) -> Dict[str, str]:
        credentials = f"{self.username}:{self.password}"
        encoded = base64.b64encode(credentials.encode()).decode()
        return {
            "Authorization": f"Basic {encoded}",
            "Content-Type": "application/json",
        }

    def test_connection(self) -> Tuple[bool, str]:
        url = f"{self.site_url}/wp-json/wp/v2/users/me"
        try:
            with httpx.Client(timeout=15.0) as client:
                resp = client.get(url, headers=self._get_headers())
                if resp.status_code == 200:
                    data = resp.json()
                    name = data.get("name") or self.username
                    return True, f"Successfully authenticated as WordPress user '{name}'"
                elif resp.status_code == 401:
                    return False, "Authentication failed. Please verify Username and Application Password."
                return False, f"WordPress REST API error HTTP {resp.status_code}: {resp.text[:150]}"
        except Exception as e:
            return False, f"Connection error: {str(e)}"

    def upload_media(
        self, file_path: str, mime_type: str = "image/jpeg", alt_text: str = ""
    ) -> Tuple[Optional[int], Optional[str]]:
        """
        Uploads local image binary file to WordPress Media REST API endpoint:
        POST /wp-json/wp/v2/media
        Returns (wp_media_id, source_url).
        """
        if not file_path:
            return None, None

        # Clean path and resolve to project root storage
        clean_rel = file_path
        if "storage/images/" in clean_rel:
            clean_rel = clean_rel[clean_rel.find("storage/images/"):]

        clean_rel = clean_rel.lstrip("/")
        base_dir = Path(__file__).resolve().parent.parent.parent.parent
        abs_path = base_dir / clean_rel

        if not abs_path.exists():
            # Try direct path
            abs_path = Path(file_path)
            if not abs_path.exists():
                print(f"Image file does not exist at {abs_path}")
                return None, None

        filename = abs_path.name
        credentials = f"{self.username}:{self.password}"
        encoded = base64.b64encode(credentials.encode()).decode()

        # Deduce mime_type if default
        if filename.lower().endswith(".jpg") or filename.lower().endswith(".jpeg"):
            mime_type = "image/jpeg"
        elif filename.lower().endswith(".png"):
            mime_type = "image/png"
        elif filename.lower().endswith(".webp"):
            mime_type = "image/webp"

        headers = {
            "Authorization": f"Basic {encoded}",
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Content-Type": mime_type,
        }
        url = f"{self.site_url}/wp-json/wp/v2/media"

        try:
            with open(abs_path, "rb") as f:
                file_bytes = f.read()

            with httpx.Client(timeout=60.0) as client:
                resp = client.post(url, content=file_bytes, headers=headers)
                if resp.status_code in (200, 201):
                    data = resp.json()
                    wp_media_id = data.get("id")
                    source_url = data.get("source_url")

                    # Optionally set alt text / title metadata
                    if wp_media_id and alt_text:
                        try:
                            client.post(
                                f"{self.site_url}/wp-json/wp/v2/media/{wp_media_id}",
                                json={"alt_text": alt_text, "title": alt_text},
                                headers=self._get_headers(),
                            )
                        except Exception:
                            pass
                    return wp_media_id, source_url
                else:
                    print(f"WP Media Upload HTTP {resp.status_code}: {resp.text[:150]}")
                    return None, None
        except Exception as e:
            print(f"Failed to upload media to WP: {e}")
            return None, None

    def publish_article(
        self,
        article: Article,
        publish_mode: PublishMode,
        db: Optional[Session] = None,
        scheduled_at: Optional[datetime] = None,
    ) -> Dict[str, Any]:
        """
        Publishes article to WordPress REST API according to selected mode:
        - Uploads featured thumbnail to WP media and sets featured_media ID.
        - Uploads all inline images to WP media and updates content HTML img URLs.
        - Fixes internal article links to real WordPress permalinks (https://domain.com/slug.html).
        """
        if publish_mode == PublishMode.LOCAL_ONLY:
            return {
                "success": True,
                "mode": PublishMode.LOCAL_ONLY.value,
                "message": "Article saved locally only.",
                "wp_id": None,
                "published_url": None,
            }

        content_html = article.content_html
        featured_wp_media_id: Optional[int] = None

        # 1. Upload Featured Thumbnail Image & get WP Media ID
        if db and article.featured_image_id:
            featured_asset = db.get(MediaAsset, article.featured_image_id)
            if featured_asset and featured_asset.file_path:
                wp_img_id, wp_img_url = self.upload_media(
                    file_path=featured_asset.file_path,
                    mime_type=featured_asset.mime_type,
                    alt_text=featured_asset.alt_text or article.title,
                )
                if wp_img_id:
                    featured_wp_media_id = wp_img_id

        # 2. Upload Inline Images & Replace Content URLs with WordPress Media URLs
        local_img_matches = re.findall(r'src=["\']([^"\']+)["\']', content_html)
        uploaded_cache: Dict[str, str] = {}

        for img_src in local_img_matches:
            if "storage/images/" in img_src:
                if img_src in uploaded_cache:
                    content_html = content_html.replace(img_src, uploaded_cache[img_src])
                    continue

                wp_img_id, wp_img_url = self.upload_media(
                    file_path=img_src,
                    alt_text=article.title,
                )
                if wp_img_url:
                    uploaded_cache[img_src] = wp_img_url
                    content_html = content_html.replace(img_src, wp_img_url)
                    if not featured_wp_media_id and wp_img_id:
                        featured_wp_media_id = wp_img_id

        # 3. Fix Internal Links to real WordPress URLs (https://domain.com/slug.html)
        def replace_internal_link(match):
            href = match.group(1)
            link_text = match.group(2)
            art_id_match = re.search(r"/articles/(\d+)", href)
            if art_id_match and db:
                target_id = int(art_id_match.group(1))
                target_art = db.get(Article, target_id)
                if target_art:
                    real_wp_url = f"{self.site_url}/{target_art.slug}.html"
                    return f'<a href="{real_wp_url}" target="_blank" rel="dofollow" class="text-indigo-600 font-bold underline">{link_text}</a>'
            return match.group(0)

        content_html = re.sub(
            r'<a\s+href=["\']([^"\']+/articles/\d+[^"\']*)["\'][^>]*>(.*?)</a>',
            replace_internal_link,
            content_html,
            flags=re.IGNORECASE,
        )

        status_map = {
            PublishMode.DRAFT: "draft",
            PublishMode.PUBLISH_NOW: "publish",
            PublishMode.SCHEDULE: "future",
            PublishMode.PENDING_REVIEW: "pending",
        }
        wp_status = status_map.get(publish_mode, "draft")

        payload: Dict[str, Any] = {
            "title": article.title,
            "content": content_html,
            "slug": article.slug,
            "excerpt": article.excerpt or "",
            "status": wp_status,
        }

        if featured_wp_media_id:
            payload["featured_media"] = featured_wp_media_id

        if publish_mode == PublishMode.SCHEDULE and scheduled_at:
            payload["date"] = scheduled_at.isoformat()

        url = f"{self.site_url}/wp-json/wp/v2/posts"
        try:
            with httpx.Client(timeout=60.0) as client:
                resp = client.post(url, json=payload, headers=self._get_headers())
                if resp.status_code in (200, 201):
                    data = resp.json()
                    wp_id = data.get("id")
                    link = data.get("link")
                    return {
                        "success": True,
                        "mode": publish_mode.value,
                        "wp_id": wp_id,
                        "published_url": link,
                    }
                else:
                    raise WordPressServiceError(
                        f"WordPress API HTTP {resp.status_code}: {resp.text[:200]}"
                    )
        except Exception as e:
            raise WordPressServiceError(f"Failed publishing to WordPress: {str(e)}")

