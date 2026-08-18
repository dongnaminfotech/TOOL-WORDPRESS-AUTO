# -*- coding: utf-8 -*-
import unittest
import uuid
from sqlmodel import SQLModel, create_engine, Session, select

from app.db.models import User, Project, Article, ArticleStatus, ArticleVersion, Job, JobStatus, JobSourceType
from app.api.v1.endpoints.articles import export_article_json, import_article_json, ArticleImportJSON, update_article, ArticleUpdate
from app.api.v1.endpoints.jobs import get_job_stats

engine = create_engine("sqlite:///:memory:")


class TestPhase7EditorAndExport(unittest.TestCase):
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

        article = Article(
            project_id=project.id,
            source_type=JobSourceType.TITLE_LIST,
            source_value="Original Title",
            title="Original Title Version 1",
            slug="original-title-version-1",
            content_html="<p>Original content</p>",
            status=ArticleStatus.READY,
        )
        self.db.add(article)
        self.db.commit()
        self.article_id = article.id

    def tearDown(self):
        self.db.close()

    def test_version_history_created_on_update(self):
        upd = ArticleUpdate(
            title="Updated Title Version 2",
            content_html="<p>Updated content line 2</p>",
            change_summary="Edited headline and body text",
        )
        updated_art = update_article(self.article_id, upd, self.db)
        self.assertEqual(updated_art.title, "Updated Title Version 2")

        versions = self.db.exec(
            select(ArticleVersion).where(ArticleVersion.article_id == self.article_id)
        ).all()
        self.assertEqual(len(versions), 1)
        self.assertEqual(versions[0].version_number, 1)
        self.assertEqual(versions[0].title, "Original Title Version 1")

    def test_export_and_import_json(self):
        exported = export_article_json(self.article_id, self.db)
        self.assertEqual(exported["export_version"], "1.0")
        self.assertEqual(exported["article"]["title"], "Original Title Version 1")

        imp_data = ArticleImportJSON(
            project_id=self.project_id,
            title="Imported Title from JSON Backup",
            slug="imported-title-from-json-backup",
            content_html="<p>Imported html body</p>",
            category_name="Backup Category",
        )
        imported_art = import_article_json(imp_data, self.db)
        self.assertIsNotNone(imported_art.id)
        self.assertEqual(imported_art.title, "Imported Title from JSON Backup")

    def test_job_queue_stats(self):
        j1 = Job(project_id=self.project_id, source_type=JobSourceType.TITLE_LIST, source_value="T1", status=JobStatus.QUEUED)
        j2 = Job(project_id=self.project_id, source_type=JobSourceType.TITLE_LIST, source_value="T2", status=JobStatus.WRITING)
        j3 = Job(project_id=self.project_id, source_type=JobSourceType.TITLE_LIST, source_value="T3", status=JobStatus.READY)
        j4 = Job(project_id=self.project_id, source_type=JobSourceType.TITLE_LIST, source_value="T4", status=JobStatus.FAILED)
        self.db.add(j1)
        self.db.add(j2)
        self.db.add(j3)
        self.db.add(j4)
        self.db.commit()

        stats = get_job_stats(self.project_id, self.db)
        self.assertEqual(stats["total"], 4)
        self.assertEqual(stats["queued"], 1)
        self.assertEqual(stats["processing"], 1)
        self.assertEqual(stats["ready"], 1)
        self.assertEqual(stats["failed"], 1)


if __name__ == "__main__":
    unittest.main()

