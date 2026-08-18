# -*- coding: utf-8 -*-
import unittest
import uuid
from unittest.mock import patch, MagicMock
from sqlmodel import SQLModel, create_engine, Session

from app.db.models import User, Project, AIProvider, Job, JobStatus, JobSourceType, ArticleStatus
from app.core.security import encrypt_data
from app.services.scraper import validate_url_safety, SafeScraperError
from app.services.url_pipeline import run_url_job_pipeline

engine = create_engine("sqlite:///:memory:")


class TestPhase4URLPipeline(unittest.TestCase):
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
            source_type=JobSourceType.URL,
            source_value="https://example.com/blog/sample-article",
            status=JobStatus.PENDING,
        )
        self.db.add(job)
        self.db.commit()
        self.db.refresh(job)
        self.job_id = job.id

    def tearDown(self):
        self.db.close()

    def test_ssrf_safety_validation(self):
        with self.assertRaises(SafeScraperError):
            validate_url_safety("http://localhost:8000/secret")
        with self.assertRaises(SafeScraperError):
            validate_url_safety("http://127.0.0.1/admin")
        with self.assertRaises(SafeScraperError):
            validate_url_safety("http://192.168.1.1/router")

        self.assertEqual(validate_url_safety("https://example.com/article"), "https://example.com/article")

    @patch("app.services.url_pipeline.scrape_url_content")
    @patch("app.services.ai_adapter.AIAdapter.generate_text")
    @patch("app.services.ai_adapter.AIAdapter.generate_image")
    def test_url_pipeline_success(self, mock_gen_img, mock_gen_text, mock_scrape):
        mock_scrape.return_value = {
            "url": "https://example.com/blog/sample-article",
            "title": "Original Scraped Title",
            "clean_text": "Paragraph 1 original article content. Paragraph 2 text.",
        }

        mock_gen_text.side_effect = [
            "<h2>Rewritten Title</h2><p>Unique rewritten content in HTML.</p>",
            '{"title": "New Unique Title", "meta_title": "Meta Title", "meta_description": "Meta Desc", "focus_keyword": "Keyword", "secondary_keywords": [], "slug": "new-unique-title", "excerpt": "Excerpt", "faq": [], "category_name": "Tech", "tags": [], "image_prompt": "Prompt"}',
        ]

        dummy_asset = MagicMock()
        dummy_asset.id = 1
        dummy_asset.file_path = "storage/images/2026/08/url_img.png"
        mock_gen_img.return_value = dummy_asset

        article = run_url_job_pipeline(self.db, self.job_id, self.provider_id)

        self.assertIsNotNone(article)
        self.assertEqual(article.status, ArticleStatus.READY)
        self.assertEqual(article.title, "New Unique Title")
        self.assertIn("Unique rewritten content in HTML.", article.content_html)

        job = self.db.get(Job, self.job_id)
        self.assertEqual(job.status, JobStatus.READY)


if __name__ == "__main__":
    unittest.main()

