# -*- coding: utf-8 -*-
import unittest
import base64
import os
from pathlib import Path
from unittest.mock import patch, MagicMock
from sqlmodel import SQLModel, create_engine, Session, select

from app.db.models import AIProvider, AIRunAudit, MediaAsset
from app.core.security import encrypt_data, decrypt_data
from app.services.ai_adapter import AIAdapter

engine = create_engine("sqlite:///:memory:")


class TestPhase2AIAdapter(unittest.TestCase):
    def setUp(self):
        SQLModel.metadata.create_all(engine)
        self.db = Session(engine)

        self.provider = AIProvider(
            name="Test AI Provider",
            base_url="https://r7l9nre.abc-tunnel.us/v1",
            encrypted_api_key=encrypt_data("test_key_12345"),
            primary_text_model="ag/gemini-3.6-flash-high",
            fallback_text_model="cx/gpt-5.5",
            image_model="cx/gpt-5.5-image",
        )
        self.db.add(self.provider)
        self.db.commit()
        self.db.refresh(self.provider)

    def tearDown(self):
        self.db.close()

    def test_encryption_decryption(self):
        raw_key = "sk-test-secret-key-xyz"
        encrypted = encrypt_data(raw_key)
        self.assertNotEqual(raw_key, encrypted)
        decrypted = decrypt_data(encrypted)
        self.assertEqual(raw_key, decrypted)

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
        self.assertTrue(os.path.exists(asset.file_path))
        self.assertIn(asset.mime_type, ["image/jpeg", "image/png"])

        if os.path.exists(asset.file_path):
            os.remove(asset.file_path)


if __name__ == "__main__":
    unittest.main()

