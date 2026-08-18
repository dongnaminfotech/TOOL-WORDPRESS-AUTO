# KẾ HOẠCH & BÁO CÁO CẬP NHẬT TOOL WORDPRESS & BLOGGER AUTO V1.1

**Tài liệu:** pland-tool-wordpress-blogger-v1.1.md  
**Phiên bản:** 1.1 (Multi-CMS Content Engine: WordPress REST API + Google Blogger API v3)  
**Ngày cập nhật:** 2026-08-18  

---

## 1. TỔNG HỢP TÍNH NĂNG MỚI ĐÃ HOÀN THÀNH

### 1.1 Thêm tính năng chọn loại Web khi thêm mới
- Người dùng có thể chọn **WordPress** hoặc **Blogger**.
- Giao diện tự động chuyển đổi các trường nhập liệu tương ứng:
  - **WordPress**: Tên Website, Site URL, Username, Application Password.
  - **Blogger**: Tên Blog, Blog ID, Blog URL, Phương thức xác thực (API Key / OAuth2), Nhãn mặc định.

### 1.2 Tính năng đăng bài cho Blogger
- Tích hợp chuẩn Google Blogger API v3:
  - Đăng ngay (`PUBLISH_NOW`).
  - Đăng nháp (`DRAFT`).
  - Lên lịch xuất bản (`SCHEDULE`).
  - Lưu cục bộ (`LOCAL_ONLY`).
- Tự động gắn nhãn (Labels) từ chuyên mục và thẻ bài viết.
- Tự động tối ưu và nhúng ảnh đại diện (Thumbnail) vào đầu bài viết Blogger.

---

## 2. DANH SÁCH TẬP TIN ĐÃ PHÁT TRIỂN & CHỈNH SỬA

1. `backend/app/db/models.py`: Thêm model `BloggerSite`, mở rộng `PublishTarget` và `CMSType`.
2. `backend/app/services/blogger_service.py`: Xử lý toàn bộ kết nối & đăng bài Google Blogger API v3.
3. `backend/app/api/v1/endpoints/blogger_sites.py`: CRUD Blogger sites + Test connection + Publish endpoint.
4. `backend/app/api/v1/api.py`: Đăng ký router `/api/v1/blogger-sites`.
5. `backend/app/db/session.py`: Cập nhật cấu hình database engine mượt mà.
6. `backend/app/tests/test_blogger_service.py`: Bộ unit test toàn diện cho dịch vụ Blogger.
7. `frontend/src/app/wordpress-sites/page.tsx`: Giao diện quản lý website đa nền tảng WordPress & Blogger.
8. `frontend/src/app/articles/page.tsx`: Giao diện xem bài viết & bảng xuất bản sang WordPress hoặc Blogger.
9. `frontend/src/app/create-content/page.tsx`: Giao diện tạo bài viết AI tối ưu tiếng Việt UTF-8.
10. `frontend/src/components/Sidebar.tsx`: Thanh điều hướng tiếng Việt chuẩn.

---

## 3. KẾT QUẢ KIỂM THỬ (TEST RESULTS)

- **Backend Unit Tests:** 22/22 Passed (`test_phase1` -> `test_phase7` + `test_blogger_service`).
- **Live REST API Tests:** 100% Passed (Create Site, Test Connection, Publish, Update, Delete).
- **Frontend Build (Next.js):** `Compiled successfully` with 0 type errors.
- **Tiêu chuẩn UTF-8:** 100% tệp bảo toàn tiếng Việt Unicode có dấu, không còn mojibake.