# -*- coding: utf-8 -*-
import unittest
import uuid
from datetime import datetime
from sqlmodel import SQLModel, create_engine, Session
from fastapi.testclient import TestClient

from app.main import app
from app.db.models import User, Project, Article, Product, Category, ArticleStatus


class TestV3CRMAndEndpoints(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_dashboard_summary_api(self):
        resp = self.client.get("/api/v1/dashboard/summary")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("projects", data)
        self.assertIn("content_kpis", data)
        self.assertIn("recent_content", data)
        self.assertIn("total", data["projects"])

    def test_project_summary_and_pin(self):
        # Create a project
        p_resp = self.client.post("/api/v1/projects/", json={
            "name": "Dự Án Test CRM V3",
            "description": "Mô tả dự án",
            "primary_domain": "https://testcrmv3.com",
            "is_pinned": True,
        })
        self.assertEqual(p_resp.status_code, 201)
        p_id = p_resp.json()["id"]

        # Test project summary
        s_resp = self.client.get(f"/api/v1/projects/{p_id}/summary")
        self.assertEqual(s_resp.status_code, 200)
        s_data = s_resp.json()
        self.assertIn("counts", s_data)
        self.assertIn("destinations", s_data)

        # Test project sync trigger
        sync_resp = self.client.post(f"/api/v1/projects/{p_id}/sync")
        self.assertEqual(sync_resp.status_code, 200)
        self.assertTrue(sync_resp.json()["success"])

        # Delete project
        del_resp = self.client.delete(f"/api/v1/projects/{p_id}")
        self.assertEqual(del_resp.status_code, 200)

    def test_product_crud_api(self):
        # Create project first
        p_resp = self.client.post("/api/v1/projects/", json={"name": "Project for Products"})
        p_id = p_resp.json()["id"]

        # Create product
        prod_resp = self.client.post("/api/v1/products/", json={
            "project_id": p_id,
            "name": "Sản Phẩm Máy Lọc Nước RO V3",
            "slug": "san-pham-may-loc-nuoc-ro-v3",
            "sku": "RO-V3-2026",
            "regular_price": 5500000.0,
            "sale_price": 4900000.0,
            "stock_status": "instock",
            "category_name": "Thiết Bị Gia Đình",
        })
        self.assertEqual(prod_resp.status_code, 201)
        prod_id = prod_resp.json()["id"]

        # List products
        list_resp = self.client.get(f"/api/v1/products/?project_id={p_id}")
        self.assertEqual(list_resp.status_code, 200)
        self.assertTrue(len(list_resp.json()) >= 1)

        # Update product
        up_resp = self.client.patch(f"/api/v1/products/{prod_id}", json={
            "sale_price": 4500000.0,
            "stock_status": "instock"
        })
        self.assertEqual(up_resp.status_code, 200)
        self.assertEqual(up_resp.json()["sale_price"], 4500000.0)

        # Delete product
        del_resp = self.client.delete(f"/api/v1/products/{prod_id}")
        self.assertEqual(del_resp.status_code, 200)

        # Clean project
        self.client.delete(f"/api/v1/projects/{p_id}")

    def test_category_crud_api(self):
        p_resp = self.client.post("/api/v1/projects/", json={"name": "Project for Category"})
        p_id = p_resp.json()["id"]

        # Create category
        cat_resp = self.client.post("/api/v1/categories/", json={
            "project_id": p_id,
            "name": "Công Nghệ & AI",
            "slug": "cong-nghe-va-ai",
            "description": "Chuyên mục tin tức công nghệ",
            "type": "post",
        })
        self.assertEqual(cat_resp.status_code, 201)
        cat_id = cat_resp.json()["id"]

        # List categories
        list_resp = self.client.get(f"/api/v1/categories/?project_id={p_id}")
        self.assertEqual(list_resp.status_code, 200)
        self.assertEqual(len(list_resp.json()), 1)

        # Delete category
        del_resp = self.client.delete(f"/api/v1/categories/{cat_id}")
        self.assertEqual(del_resp.status_code, 200)

        # Clean project
        self.client.delete(f"/api/v1/projects/{p_id}")


if __name__ == "__main__":
    unittest.main()