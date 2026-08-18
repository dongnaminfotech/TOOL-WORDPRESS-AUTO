# -*- coding: utf-8 -*-
import unittest
import uuid
from datetime import datetime
from unittest.mock import patch, MagicMock
from sqlmodel import SQLModel, create_engine, Session

from app.db.models import (
    User,
    Project,
    BloggerSite,
    Article,
    ArticleStatus,
    JobSourceType,
    PublishMode,
    PublishStatus,
    PublishTarget,
    CMSType,
)
from app.core.security import encrypt_data
from app.services.blogger_service import BloggerService, BloggerServiceError

engine = create_engine("sqlite:///:memory:")


class TestBloggerIntegration(unittest.TestCase):
    def setUp(self):
        SQLModel.metadata.create_all(engine)
        self.db = Session(engine)

        unique_email = f"user_{uuid.uuid4().hex[:6]}@example.com"
        user = User(email=unique_email, hashed_password="hashed_pass_123")
        self.db.add(user)
        self.db.commit()

        project = Project(user_id=user.id, name="Test Blogger Project", cms_type=CMSType.BLOGGER)
        self.db.add(project)
        self.db.commit()

        self.site = BloggerSite(
            project_id=project.id,
            name="My Test Blogger",
            blog_id="1234567890123456789",
            blog_url="https://mytestblog.blogspot.com",
            auth_mode="oauth2_token",
            encrypted_api_key=encrypt_data("AIzaSyFakeBloggerApiKey12345"),
            encrypted_credentials_json=encrypt_data('{"access_token": "ya29.mock_oauth_access_token"}'),
            default_labels="Cong Nghe, AI",
        )
        self.db.add(self.site)

        self.article = Article(
            project_id=project.id,
            source_type=JobSourceType.TITLE_LIST,
            source_value="Sample Title for Blogger",
            title="Sample Title for Blogger Publishing",
            slug="sample-title-for-blogger-publishing",
            content_html="<h2>Header</h2><p>Body html for Blogger post</p>",
            category_name="Tin Tuc",
            tags_json=["SEO", "Blogger"],
            meta_description="Mo ta SEO cho bai viet Blogger",
            status=ArticleStatus.READY,
        )
        self.db.add(self.article)
        self.db.commit()

    def tearDown(self):
        self.db.close()

    def test_local_only_publish_mode(self):
        svc = BloggerService(self.site)
        res = svc.publish_article(self.article, publish_mode=PublishMode.LOCAL_ONLY)
        self.assertTrue(res["success"])
        self.assertEqual(res["mode"], "local_only")
        self.assertIsNone(res["post_id"])

    @patch("httpx.Client.get")
    def test_blogger_connection_success(self, mock_get):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {
            "id": "1234567890123456789",
            "name": "My Test Blogger",
            "url": "https://mytestblog.blogspot.com",
            "posts": {"totalItems": 42},
        }
        mock_get.return_value = mock_resp

        svc = BloggerService(self.site)
        success, msg = svc.test_connection()
        self.assertTrue(success)
        self.assertIn("Kết nối thành công", msg)
        self.assertIn("42", msg)

    @patch("httpx.Client.post")
    def test_blogger_draft_publish_mode(self, mock_post):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {
            "id": "9876543210987654321",
            "url": "https://mytestblog.blogspot.com/2026/08/sample-post.html",
        }
        mock_post.return_value = mock_resp

        svc = BloggerService(self.site)
        res = svc.publish_article(self.article, publish_mode=PublishMode.DRAFT)
        self.assertTrue(res["success"])
        self.assertEqual(res["post_id"], "9876543210987654321")
        self.assertEqual(
            res["published_url"], "https://mytestblog.blogspot.com/2026/08/sample-post.html"
        )

    @patch("httpx.Client.post")
    def test_blogger_publish_now_mode(self, mock_post):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {
            "id": "112233445566778899",
            "url": "https://mytestblog.blogspot.com/2026/08/live-post.html",
        }
        mock_post.return_value = mock_resp

        svc = BloggerService(self.site)
        res = svc.publish_article(self.article, publish_mode=PublishMode.PUBLISH_NOW)
        self.assertTrue(res["success"])
        self.assertEqual(res["post_id"], "112233445566778899")

    @patch("httpx.Client.post")
    def test_blogger_error_preserves_article(self, mock_post):
        mock_resp = MagicMock()
        mock_resp.status_code = 403
        mock_resp.text = "Permission denied or API key invalid"
        mock_post.return_value = mock_resp

        svc = BloggerService(self.site)
        with self.assertRaises(BloggerServiceError):
            svc.publish_article(self.article, publish_mode=PublishMode.PUBLISH_NOW)

        # Confirm article remains in READY state
        db_article = self.db.get(Article, self.article.id)
        self.assertEqual(db_article.status, ArticleStatus.READY)


if __name__ == "__main__":
    unittest.main()
