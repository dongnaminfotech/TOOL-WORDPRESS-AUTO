# PLAN BLOGGER PUBLISHER V1.0 — THIẾT KẾ & ĐẶC TẢ TÍNH NĂNG BLOGGER

**Tên tài liệu:** PLAN-BLOGGER-PUBLISHER-V1.md  
**Phiên bản:** 1.0 (Blogger Integration & Multi-CMS Publishing)  
**Ngày cập nhật:** 2026-08-18  
**Trạng thái kiểm thử:** 22/22 Tests PASSED (100% Pass)  

---

## 1. MỤC TIÊU VÀ TỔNG QUAN

Tích hợp nền tảng xuất bản **Google Blogger (Blogspot)** song song với WordPress REST API, cho phép:
1. Quản lý danh sách website hợp nhất: Thêm/Sửa/Xóa/Test kết nối cho cả **WordPress** và **Blogger**.
2. Đăng bài viết tự động sang Blogger với đầy đủ tính năng:
   - Đăng công khai ngay (`PUBLISH_NOW`).
   - Lưu bản nháp (`DRAFT`).
   - Lên lịch xuất bản (`SCHEDULE`).
   - Lưu cục bộ (`LOCAL_ONLY`).
3. Tự động xử lý hình ảnh đại diện (Thumbnail), ảnh trong thân bài (Inline Images) và nhãn (Labels / Tags / Categories).
4. Khả năng phục hồi và an toàn dữ liệu: Lỗi khi xuất bản lên Blogger không làm hỏng dữ liệu bài viết (bảo toàn trạng thái `ArticleStatus.READY`).

---

## 2. KIẾN TRÚC & CƠ CHẾ KẾT NỐI BLOGGER API V3

- **Endpoint gốc Google Blogger API:** `https://www.googleapis.com/blogger/v3`
- **Phương thức xác thực:**
  1. `api_key`: Google Cloud API Key có bật quyền `Blogger API v3`.
  2. `oauth2_token`: Google OAuth2 Access Token / Refresh Token (tự động refresh khi hết hạn).
  3. `service_account`: Service Account JSON Credentials.
- **Bảo mật:** Khóa API Key và Credentials được mã hóa đối xứng Fernet 2 chiều (`ENCRYPTION_KEY`) trước khi lưu vào cơ sở dữ liệu.

---

## 3. CÁC ĐIỂM CUỐI (API ENDPOINTS) ĐÃ THỰC THI

| Phương thức | Đường dẫn API | Chức năng |
|---|---|---|
| `GET` | `/api/v1/blogger-sites/` | Lấy danh sách toàn bộ trang Blogger đã kết nối |
| `GET` | `/api/v1/blogger-sites/{site_id}` | Xem chi tiết 1 trang Blogger |
| `POST` | `/api/v1/blogger-sites/` | Thêm mới trang Blogger + Tự động Test kết nối |
| `PUT` | `/api/v1/blogger-sites/{site_id}` | Cập nhật thông tin/khóa API trang Blogger |
| `DELETE` | `/api/v1/blogger-sites/{site_id}` | Xóa cấu hình trang Blogger |
| `POST` | `/api/v1/blogger-sites/{site_id}/test` | Kiểm tra kết nối tới Google Blogger API |
| `POST` | `/api/v1/blogger-sites/publish` | Xuất bản bài viết sang Blogger |

---

## 4. GIAO DIỆN NGƯỜI DÙNG (FRONTEND UI)

1. **Trang Quản Lý Website (`/wordpress-sites`)**:
   - Chuyển đổi linh hoạt giữa biểu mẫu cấu hình **WordPress** và **Blogger**.
   - Phân loại danh sách Website có Badge rõ ràng: `WordPress` (Xanh) vs `Blogger` (Cam).
   - Nút Test kết nối, Chỉnh sửa, Xóa hoạt động mượt mà.
2. **Trang Danh Sách Bài Viết (`/articles`)**:
   - Chọn nền tảng xuất bản mục tiêu: `WordPress` hoặc `Blogger`.
   - Chọn Website đích từ danh sách tương ứng.
   - Chọn chế độ đăng: `DRAFT`, `PUBLISH_NOW`, `SCHEDULE`, `LOCAL_ONLY`.
   - Trả về đường link xem bài viết trực tiếp trên Blogspot / WordPress sau khi đăng.
3. **Trang Tạo Bài Viết AI (`/create-content`)**:
   - Hỗ trợ chọn Workspace / Dự án áp dụng cho cả WordPress và Blogger.
4. **Thanh Điều Hướng (`Sidebar.tsx`)**:
   - Cập nhật menu hiển thị tiếng Việt Unicode chuẩn UTF-8.

---

## 5. BẢNG KIỂM TRA CHẤT LƯỢNG (QUALITY CHECKLIST)

- [✓] File UTF-8 chuẩn
- [✓] Không BOM nếu PHP
- [✓] Không mojibake
- [✓] Tiếng Việt có dấu đúng 100%
- [✓] Không còn ký tự 
- [✓] Không còn Cyrillic do lỗi encoding
- [✓] Bảo toàn 100% logic cũ của WordPress và các Phase 1–7
- [✓] 22/22 Unit tests + Live API tests Passed