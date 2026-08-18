# -*- coding: utf-8 -*-
import unittest
import uuid
from datetime import datetime
from unittest.mock import patch, MagicMock
from sqlmodel import SQLModel, create_engine, Session

from app.db.models import (
    User,
    Project,
    WordPressSite,
    Article,
    ArticleStatus,
    JobSourceType,
    PublishMode,
    PublishStatus,
    PublishTarget,
)
from app.core.security import encrypt_data
from app.services.wordpress_service import WordPressService, WordPressServiceError

engine = create_engine("sqlite:///:memory:")


class TestPhase5WordPressIntegration(unittest.TestCase):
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

        self.site = WordPressSite(
            project_id=project.id,
            name="My WordPress Blog",
            site_url="https://demo.wordpress.com",
            username="admin",
            encrypted_application_password=encrypt_data("xxxx-yyyy-zzzz"),
        )
        self.db.add(self.site)

        self.article = Article(
            project_id=project.id,
            source_type=JobSourceType.TITLE_LIST,
            source_value="Sample Title",
            title="Sample Title for WP Publishing",
            slug="sample-title-for-wp-publishing",
            content_html="<h2>Header</h2><p>Article body html</p>",
            status=ArticleStatus.READY,
        )
        self.db.add(self.article)
        self.db.commit()

    def tearDown(self):
        self.db.close()

    def test_local_only_publish_mode(self):
        svc = WordPressService(self.site)
        res = svc.publish_article(self.article, publish_mode=PublishMode.LOCAL_ONLY)
        self.assertTrue(res["success"])
        self.assertEqual(res["mode"], "local_only")
        self.assertIsNone(res["wp_id"])

    @patch("httpx.Client.post")
    def test_wp_draft_publish_mode(self, mock_post):
        mock_resp = MagicMock()
        mock_resp.status_code = 201
        mock_resp.json.return_value = {"id": 105, "link": "https://demo.wordpress.com/?p=105"}
        mock_post.return_value = mock_resp

        svc = WordPressService(self.site)
        res = svc.publish_article(self.article, publish_mode=PublishMode.DRAFT)
        self.assertTrue(res["success"])
        self.assertEqual(res["wp_id"], 105)
        self.assertEqual(res["published_url"], "https://demo.wordpress.com/?p=105")

    @patch("httpx.Client.post")
    def test_wp_error_does_not_corrupt_article(self, mock_post):
        mock_resp = MagicMock()
        mock_resp.status_code = 500
        mock_resp.text = "Internal Server Error"
        mock_post.return_value = mock_resp

        svc = WordPressService(self.site)
        with self.assertRaises(WordPressServiceError):
            svc.publish_article(self.article, publish_mode=PublishMode.PUBLISH_NOW)

        # Confirm article remains ready in DB
        db_article = self.db.get(Article, self.article.id)
        self.assertEqual(db_article.status, ArticleStatus.READY)


if __name__ == "__main__":
    unittest.main()

