# -*- coding: utf-8 -*-
import unittest
import uuid
from unittest.mock import patch, MagicMock
from sqlmodel import SQLModel, create_engine, Session

from app.db.models import (
    User,
    Project,
    AIProvider,
    Job,
    JobStatus,
    JobSourceType,
    ArticleStatus,
)
from app.core.security import encrypt_data
from app.services.content_pipeline import run_title_list_job_pipeline

engine = create_engine("sqlite:///:memory:")


class TestPhase3ContentPipeline(unittest.TestCase):
    def setUp(self):
        SQLModel.metadata.create_all(engine)
        self.db = Session(engine)

        unique_email = f"user_{uuid.uuid4().hex[:6]}@example.com"
        user = User(email=unique_email, hashed_password="hashed_pass_123")
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)

        project = Project(user_id=user.id, name="Test Project")
        self.db.add(project)
        self.db.commit()
        self.db.refresh(project)
        self.project_id = project.id

        provider = AIProvider(
            name="Test AI Provider",
            base_url="https://r7l9nre.abc-tunnel.us/v1",
            encrypted_api_key=encrypt_data("test_key_123"),
        )
        self.db.add(provider)
        self.db.commit()
        self.db.refresh(provider)
        self.provider_id = provider.id

        job = Job(
            project_id=self.project_id,
            source_type=JobSourceType.TITLE_LIST,
            source_value="Top 10 Dịch Vụ Thành Lập Công Ty Bình Dương Uy Tín",
            status=JobStatus.PENDING,
        )
        self.db.add(job)
        self.db.commit()
        self.db.refresh(job)
        self.job_id = job.id

    def tearDown(self):
        self.db.close()

    @patch("app.services.ai_adapter.AIAdapter.generate_text")
    @patch("app.services.ai_adapter.AIAdapter.generate_image")
    def test_pipeline_success_ready_state(self, mock_gen_img, mock_gen_text):
        mock_gen_text.side_effect = [
            "Outline: 1. Introduction 2. Details 3. Conclusion",
            "<h2>Introduction</h2><p>This is a full article about Bình Dương business service.</p>",
            '{"meta_title": "Dịch Vụ Thành Lập Công Ty", "meta_description": "Mô tả", "focus_keyword": "Bình Dương", "secondary_keywords": ["thành lập công ty"], "slug": "dich-vu-thanh-lap-cong-ty", "excerpt": "Tóm tắt", "faq": [], "category_name": "Doanh Nghiệp", "tags": ["Bình Dương"], "image_prompt": "Prompt"}',
        ]

        dummy_asset = MagicMock()
        dummy_asset.id = 1
        dummy_asset.file_path = "storage/images/2026/08/test.png"
        mock_gen_img.return_value = dummy_asset

        article = run_title_list_job_pipeline(self.db, self.job_id, self.provider_id)

        self.assertIsNotNone(article)
        self.assertEqual(article.status, ArticleStatus.READY)
        self.assertEqual(article.title, "Top 10 Dịch Vụ Thành Lập Công Ty Bình Dương Uy Tín")

        job = self.db.get(Job, self.job_id)
        self.assertEqual(job.status, JobStatus.READY)

    @patch("app.services.ai_adapter.AIAdapter.generate_text")
    @patch("app.services.ai_adapter.AIAdapter.generate_image")
    def test_pipeline_image_error_preserves_article(self, mock_gen_img, mock_gen_text):
        mock_gen_text.side_effect = [
            "Outline content",
            "<p>Article content written successfully.</p>",
            '{"meta_title": "Title", "meta_description": "Desc", "focus_keyword": "Keyword", "secondary_keywords": [], "slug": "slug", "excerpt": "Excerpt", "faq": [], "category_name": "Category", "tags": []}',
        ]
        mock_gen_img.side_effect = Exception("Remote Image API Timeout")

        article = run_title_list_job_pipeline(self.db, self.job_id, self.provider_id)

        self.assertIsNotNone(article)
        self.assertEqual(article.status, ArticleStatus.READY_WITH_IMAGE_ERROR)
        self.assertIn("Article content written successfully.", article.content_html)

        job = self.db.get(Job, self.job_id)
        self.assertEqual(job.status, JobStatus.READY_WITH_IMAGE_ERROR)


if __name__ == "__main__":
    unittest.main()
