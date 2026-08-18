# -*- coding: utf-8 -*-
import os
import time
import base64
import uuid
import json
import io
from datetime import datetime
from typing import Dict, Any, Optional, Tuple, List
from pathlib import Path
import httpx
from PIL import Image
from sqlmodel import Session

from app.db.models import AIProvider, AIRunAudit, MediaAsset
from app.core.security import decrypt_data
from app.core.config import settings

# Unified storage directory pointing to project root storage/images
STORAGE_BASE_DIR = settings.STORAGE_DIR / "images"
STORAGE_BASE_DIR.mkdir(parents=True, exist_ok=True)


class AIServiceError(Exception):
    pass


def clean_json_response(raw_text: str) -> str:
    text = raw_text.strip()
    if text.startswith("```json"):
        text = text[7:]
    elif text.startswith("```"):
        text = text[3:]
    if text.endswith("```"):
        text = text[:-3]
    return text.strip()


class AIAdapter:
    def __init__(self, provider: AIProvider, db: Optional[Session] = None):
        self.provider = provider
        self.db = db
        self.base_url = provider.base_url.rstrip("/")
        self.api_key = decrypt_data(provider.encrypted_api_key)

    def _get_headers(self, accept_json_only: bool = False) -> Dict[str, str]:
        headers = {"Content-Type": "application/json"}
        if accept_json_only:
            headers["Accept"] = "application/json"
        else:
            headers["Accept"] = "application/json, text/event-stream"

        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        return headers

    def test_connection(self) -> Tuple[bool, str]:
        url = f"{self.base_url}/models"
        start = time.time()
        try:
            with httpx.Client(timeout=15.0) as client:
                resp = client.get(url, headers=self._get_headers(accept_json_only=True))
                latency = int((time.time() - start) * 1000)
                if resp.status_code in (200, 401, 403):
                    return True, f"Connected in {latency}ms (Status {resp.status_code})"
                return False, f"HTTP Error {resp.status_code}: {resp.text[:100]}"
        except Exception as e:
            return False, f"Connection failed: {str(e)}"

    def fetch_models(self) -> Tuple[bool, List[str], List[str], str]:
        url = f"{self.base_url}/models"
        default_image_models = ["cx/gpt-5.5-image", "ag/gemini-3.1-flash-image"]
        try:
            with httpx.Client(timeout=15.0) as client:
                resp = client.get(url, headers=self._get_headers(accept_json_only=True))
                if resp.status_code == 200:
                    data = resp.json()
                    items = data.get("data", [])

                    text_models = []
                    image_models = []

                    for item in items:
                        if not isinstance(item, dict):
                            continue
                        model_id = item.get("id")
                        if not model_id or model_id == "ok":
                            continue

                        caps = item.get("capabilities", {})
                        is_img = (
                            caps.get("imageOutput") is True
                            or "-image" in model_id.lower()
                            or "image" in model_id.lower()
                            or "dall-e" in model_id.lower()
                            or "flux" in model_id.lower()
                            or "sdxl" in model_id.lower()
                            or model_id in default_image_models
                        )

                        if is_img:
                            if model_id not in image_models:
                                image_models.append(model_id)
                        else:
                            if model_id not in text_models:
                                text_models.append(model_id)

                    for dim in default_image_models:
                        if dim not in image_models:
                            image_models.insert(0, dim)
                        if dim in text_models:
                            text_models.remove(dim)

                    return (
                        True,
                        text_models,
                        image_models,
                        f"Đã phân loại thành công {len(text_models)} text models và {len(image_models)} image models",
                    )
                return False, [], default_image_models, f"Lỗi HTTP {resp.status_code}: {resp.text[:100]}"
        except Exception as e:
            return False, [], default_image_models, f"Lỗi kết nối: {str(e)}"

    def suggest_keyword_topics(self, keyword: str, language: str = "vi", count: int = 10) -> List[Dict[str, Any]]:
        prompt = f'''
        Nghiên cứu từ khóa chính: "{keyword}".
        Hãy tạo ra danh sách {count} chủ đề/tiêu đề bài viết HOT nhất, tìm kiếm cao, chuẩn SEO cho từ khóa này.
        Ngôn ngữ: {language}.

        Trả về duy nhất một danh sách JSON dạng array:
        [
          {{
            "title": "Tiêu đề bài viết cuốn hút chuẩn SEO",
            "focus_keyword": "{keyword}",
            "search_intent": "Khái niệm / Hướng dẫn / So sánh",
            "target_audience": "Đối tượng người đọc",
            "estimated_words": 1200
          }}
        ]
        Chỉ trả về JSON thuần, không kèm văn bản giải thích.
        '''

        raw_res = self.generate_text(prompt=prompt, task_type="suggest_topics")
        clean_res = clean_json_response(raw_res)

        try:
            topics = json.loads(clean_res)
            if isinstance(topics, list):
                return topics
            return []
        except Exception:
            return [
                {"title": f"Hướng dẫn chi tiết về {keyword}", "focus_keyword": keyword},
                {"title": f"Top 10 điều cần biết khi tìm {keyword}", "focus_keyword": keyword},
                {"title": f"Bảng giá và quy trình {keyword} mới nhất", "focus_keyword": keyword},
                {"title": f"Kinh nghiệm và lưu ý quan trọng về {keyword}", "focus_keyword": keyword},
                {"title": f"Giải đáp thắc mắc thường gặp về {keyword}", "focus_keyword": keyword},
            ]

    def generate_text(
        self,
        prompt: str,
        system_prompt: str = "You are a professional blog writer and SEO expert.",
        model: Optional[str] = None,
        job_id: Optional[int] = None,
        task_type: str = "text",
        temperature: float = 0.7,
        max_tokens: int = 4000,
    ) -> str:
        selected_model = model or self.provider.primary_text_model
        fallback_model = self.provider.fallback_text_model

        try:
            return self._call_chat_completion(
                prompt=prompt,
                system_prompt=system_prompt,
                model=selected_model,
                job_id=job_id,
                task_type=task_type,
                temperature=temperature,
                max_tokens=max_tokens,
            )
        except Exception as primary_error:
            if fallback_model and fallback_model != selected_model:
                try:
                    return self._call_chat_completion(
                        prompt=prompt,
                        system_prompt=system_prompt,
                        model=fallback_model,
                        job_id=job_id,
                        task_type=f"{task_type}_fallback",
                        temperature=temperature,
                        max_tokens=max_tokens,
                    )
                except Exception as fallback_error:
                    raise AIServiceError(
                        f"Both primary model ({selected_model}) and fallback model ({fallback_model}) failed. "
                        f"Primary error: {str(primary_error)} | Fallback error: {str(fallback_error)}"
                    )
            raise AIServiceError(f"Model {selected_model} failed: {str(primary_error)}")

    def _call_chat_completion(
        self,
        prompt: str,
        system_prompt: str,
        model: str,
        job_id: Optional[int],
        task_type: str,
        temperature: float,
        max_tokens: int,
    ) -> str:
        url = f"{self.base_url}/chat/completions"
        payload = {
            "model": model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": prompt},
            ],
            "temperature": temperature,
            "max_tokens": max_tokens,
        }

        start_time = time.time()
        success = False
        error_msg = None
        prompt_tokens = 0
        completion_tokens = 0

        try:
            with httpx.Client(timeout=180.0) as client:
                response = client.post(url, json=payload, headers=self._get_headers(accept_json_only=True))
                if response.status_code != 200:
                    try:
                        err_data = response.json()
                        error_msg = err_data.get("error", {}).get("message") or str(err_data)
                    except Exception:
                        error_msg = response.text[:200]
                    raise AIServiceError(f"HTTP {response.status_code}: {error_msg}")

                if isinstance(response.text, str) and response.text.strip():
                    raw_text = response.text.strip()
                    if raw_text.startswith("data:"):
                        raw_text = raw_text[5:].strip()
                    if raw_text.endswith("[DONE]"):
                        raw_text = raw_text[:-6].strip()
                    try:
                        data = json.loads(raw_text)
                    except Exception:
                        data = response.json()
                else:
                    data = response.json()

                choices = data.get("choices", [])
                if not choices:
                    error_msg = "No content choices returned from AI Provider"
                    raise AIServiceError(error_msg)

                content = choices[0].get("message", {}).get("content", "").strip()
                usage = data.get("usage", {})
                prompt_tokens = usage.get("prompt_tokens", 0)
                completion_tokens = usage.get("completion_tokens", 0)
                success = True
                return content
        except Exception as e:
            error_msg = str(e)
            raise
        finally:
            latency_ms = int((time.time() - start_time) * 1000)
            self._log_ai_run(
                job_id=job_id,
                task_type=task_type,
                model_used=model,
                prompt_tokens=prompt_tokens,
                completion_tokens=completion_tokens,
                latency_ms=latency_ms,
                success=success,
                error_message=error_msg,
            )

    def generate_image(
        self,
        prompt: str,
        model: Optional[str] = None,
        job_id: Optional[int] = None,
        size: str = "auto",
        aspect_ratio: str = "16:9",
        max_dimension: int = 1024,
        width: int = 1024,
        height: int = 1024,
        quality: str = "auto",
        background: str = "auto",
        image_detail: str = "high",
        output_format: str = "png",
    ) -> MediaAsset:
        selected_model = model or self.provider.image_model or "cx/gpt-5.5-image"
        url = f"{self.base_url}/images/generations"
        payload = {
            "model": selected_model,
            "prompt": prompt,
            "n": 1,
            "size": size or "auto",
            "quality": quality or "auto",
            "background": background or "auto",
            "image_detail": image_detail or "high",
            "output_format": output_format or "png",
        }

        start_time = time.time()
        success = False
        error_msg = None

        try:
            with httpx.Client(timeout=180.0) as client:
                resp = client.post(url, json=payload, headers=self._get_headers(accept_json_only=True))
                if resp.status_code != 200:
                    try:
                        err_data = resp.json()
                        error_msg = err_data.get("error", {}).get("message") or str(err_data)
                    except Exception:
                        error_msg = resp.text[:300]
                    raise AIServiceError(f"Image API HTTP {resp.status_code}: {error_msg}")

                if isinstance(resp.text, str) and resp.text.strip():
                    raw_text = resp.text.strip()
                    if raw_text.startswith("data:"):
                        raw_text = raw_text[5:].strip()
                    if raw_text.endswith("[DONE]"):
                        raw_text = raw_text[:-6].strip()
                    try:
                        data = json.loads(raw_text)
                    except Exception:
                        data = resp.json()
                else:
                    data = resp.json()

                items = data.get("data", [])
                if not items:
                    error_msg = "No image data returned from AI Image Provider"
                    raise AIServiceError(error_msg)

                item = items[0]
                b64_str = item.get("b64_json")
                if b64_str:
                    if "," in b64_str:
                        b64_str = b64_str.split(",", 1)[1]
                    raw_img_bytes = base64.b64decode(b64_str)
                elif item.get("url"):
                    image_url = item["url"]
                    img_resp = client.get(image_url, timeout=60.0)
                    if img_resp.status_code != 200:
                        raise AIServiceError(f"Failed to download image from URL: HTTP {img_resp.status_code}")
                    raw_img_bytes = img_resp.content
                else:
                    error_msg = "Neither b64_json nor url present in image response"
                    raise AIServiceError(error_msg)

                try:
                    img = Image.open(io.BytesIO(raw_img_bytes))
                    if img.mode in ("RGBA", "P"):
                        img = img.convert("RGB")
                    w, h = img.size
                    target_dim = max(width, height) if (width and height and width != 1024) else max_dimension
                    
                    if w > target_dim or h > target_dim:
                        if w >= h:
                            new_w = target_dim
                            new_h = max(1, int(h * (target_dim / w)))
                        else:
                            new_h = target_dim
                            new_w = max(1, int(w * (target_dim / h)))
                        img = img.resize((new_w, new_h), Image.Resampling.LANCZOS)
                        w, h = new_w, new_h

                    buf = io.BytesIO()
                    img.save(buf, format="JPEG", quality=85, optimize=True)
                    
                    if buf.tell() > 250 * 1024:
                        buf = io.BytesIO()
                        img.save(buf, format="JPEG", quality=75, optimize=True)

                    compressed_bytes = buf.getvalue()
                    mime_type = "image/jpeg"
                except Exception:
                    compressed_bytes = raw_img_bytes
                    mime_type = "image/png"
                    w, h = width, height

                now = datetime.utcnow()
                sub_dir = STORAGE_BASE_DIR / f"{now.year}" / f"{now.month:02d}"
                sub_dir.mkdir(parents=True, exist_ok=True)

                filename = f"img_{uuid.uuid4().hex[:12]}.jpg"
                file_path = sub_dir / filename
                with open(file_path, "wb") as f:
                    f.write(compressed_bytes)

                relative_path = f"storage/images/{now.year}/{now.month:02d}/{filename}"

                media_asset = MediaAsset(
                    file_name=filename,
                    file_path=relative_path,
                    mime_type=mime_type,
                    file_size=len(compressed_bytes),
                    width=w,
                    height=h,
                    alt_text=prompt[:150],
                    prompt_used=prompt,
                    provider_id=self.provider.id,
                )

                if self.db:
                    self.db.add(media_asset)
                    self.db.commit()
                    self.db.refresh(media_asset)

                success = True
                return media_asset

        except Exception as e:
            error_msg = str(e)
            raise
        finally:
            latency_ms = int((time.time() - start_time) * 1000)
            self._log_ai_run(
                job_id=job_id,
                task_type="image",
                model_used=selected_model,
                prompt_tokens=0,
                completion_tokens=0,
                latency_ms=latency_ms,
                success=success,
                error_message=error_msg,
            )

    def _log_ai_run(
        self,
        job_id: Optional[int],
        task_type: str,
        model_used: str,
        prompt_tokens: int,
        completion_tokens: int,
        latency_ms: int,
        success: bool,
        error_message: Optional[str],
    ):
        if not self.db:
            return
        audit = AIRunAudit(
            provider_id=self.provider.id,
            job_id=job_id,
            task_type=task_type,
            model_used=model_used,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            latency_ms=latency_ms,
            success=success,
            error_message=error_message,
        )
        self.db.add(audit)
        try:
            self.db.commit()
        except Exception:
            self.db.rollback()

