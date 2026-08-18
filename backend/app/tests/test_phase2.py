# -*- coding: utf-8 -*-
import unittest
from unittest.mock import patch, MagicMock
import os
from pathlib import Path
from sqlmodel import Session, SQLModel, create_engine, select

from app.db.models import AIProvider, AIRunAudit, MediaAsset
from app.services.ai_adapter import AIAdapter
from app.core.security import encrypt_data
from app.core.config import settings


class TestPhase2AIAdapter(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        SQLModel.metadata.create_all(self.engine)
        self.db = Session(self.engine)

        self.provider = AIProvider(
            name="Test Provider",
            base_url="https://api.openai.com/v1",
            encrypted_api_key=encrypt_data("test_key"),
            primary_text_model="cx/gpt-5.5",
            fallback_text_model="ag/gemini-3.6-flash-high",
            image_model="cx/gpt-5.5-image",
            is_active=True,
            is_default=True,
        )
        self.db.add(self.provider)
        self.db.commit()
        self.db.refresh(self.provider)

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    @patch("httpx.Client.post")
    def test_generate_text_success(self, mock_post):
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "choices": [{"message": {"content": "Generated text content success"}}],
            "usage": {"prompt_tokens": 10, "completion_tokens": 20},
        }
        mock_post.return_value = mock_response

        adapter = AIAdapter(self.provider, db=self.db)
        result = adapter.generate_text("Test prompt")

        self.assertEqual(result, "Generated text content success")

        audits = self.db.exec(select(AIRunAudit).where(AIRunAudit.task_type == "text")).all()
        self.assertEqual(len(audits), 1)
        self.assertTrue(audits[0].success)
        self.assertEqual(audits[0].prompt_tokens, 10)
        self.assertEqual(audits[0].completion_tokens, 20)

    @patch("httpx.Client.post")
    def test_generate_image_b64_json_decoding(self, mock_post):
        dummy_png_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {"data": [{"b64_json": dummy_png_b64}]}
        mock_post.return_value = mock_response

        adapter = AIAdapter(self.provider, db=self.db)
        asset = adapter.generate_image("Test image prompt", width=512, height=512)

        self.assertIsNotNone(asset.id)
        abs_asset_path = settings.ROOT_DIR / asset.file_path
        self.assertTrue(abs_asset_path.exists())
        self.assertIn(asset.mime_type, ["image/jpeg", "image/png"])

        if abs_asset_path.exists():
            abs_asset_path.unlink()


if __name__ == "__main__":
    unittest.main()
