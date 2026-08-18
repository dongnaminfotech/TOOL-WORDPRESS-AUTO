# -*- coding: utf-8 -*-
import unittest
import uuid
from unittest.mock import patch, MagicMock
from sqlmodel import SQLModel, create_engine, Session

from app.db.models import User, Project, AIProvider, Job, JobStatus, JobSourceType, ArticleStatus
from app.core.security import encrypt_data
from app.services.keyword_pipeline import run_keyword_job_pipeline

engine = create_engine("sqlite:///:memory:")


class TestPhase6KeywordPipeline(unittest.TestCase):
    def setUp(self):
        SQLModel.metadata.create_all(engine)
        self.db = Session(engine)

        unique_email = f"user_{uuid.uuid4().hex[:6]}@example.com"
        user = User(email=unique_email, hashed_password="hashed_pass_123")
        self.db.add(user)
        self.db.commit()

        project = Project(user_id=user.id, name="Test Project")
        self.db.add(project)
        self.db.commit()
        self.project_id = project.id

        provider = AIProvider(
            name="Test AI Provider",
            base_url="https://r7l9nre.abc-tunnel.us/v1",
            encrypted_api_key=encrypt_data("test_key_123"),
        )
        self.db.add(provider)
        self.db.commit()
        self.provider_id = provider.id

        job = Job(
            project_id=self.project_id,
            source_type=JobSourceType.KEYWORD,
            source_value="dịch vụ thành lập công ty Bình Dương",
            status=JobStatus.PENDING,
        )
        self.db.add(job)
        self.db.commit()
        self.job_id = job.id

    def tearDown(self):
        self.db.close()

    @patch("app.services.ai_adapter.AIAdapter.generate_text")
    @patch("app.services.ai_adapter.AIAdapter.generate_image")
    def test_keyword_pipeline_success(self, mock_gen_img, mock_gen_text):
        mock_gen_text.side_effect = [
            "Research summary: key points, pain points, FAQs.",
            "Outline: H2 1, H2 2, H2 3",
            "<h2>Full Keyword Article</h2><p>Detailed guide about Bình Dương company registration.</p>",
            '{"title": "Hướng Dẫn Thành Lập Công Ty Bình Dương 2026", "meta_title": "Meta Title", "meta_description": "Meta Desc", "focus_keyword": "dịch vụ thành lập công ty Bình Dương", "secondary_keywords": [], "slug": "dich-vu-thanh-lap-cong-ty-binh-duong", "excerpt": "Excerpt", "faq": [], "category_name": "Doanh Nghiệp", "tags": [], "image_prompt": "Prompt"}',
        ]

        dummy_asset = MagicMock()
        dummy_asset.id = 1
        dummy_asset.file_path = "storage/images/2026/08/keyword_img.png"
        mock_gen_img.return_value = dummy_asset

        article = run_keyword_job_pipeline(self.db, self.job_id, self.provider_id)

        self.assertIsNotNone(article)
        self.assertEqual(article.status, ArticleStatus.READY)
        self.assertEqual(article.title, "Hướng Dẫn Thành Lập Công Ty Bình Dương 2026")
        self.assertIn("Full Keyword Article", article.content_html)

        job = self.db.get(Job, self.job_id)
        self.assertEqual(job.status, JobStatus.READY)


if __name__ == "__main__":
    unittest.main()
