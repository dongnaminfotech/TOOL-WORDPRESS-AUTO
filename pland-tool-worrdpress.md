# PLAN TOOL WORDPRESS AI CONTENT

**File:** pland-tool-worrdpress.md  
**Phiên bản kế hoạch & Hiện trạng:** 2.0 (Cập nhật đồng bộ mã nguồn)  
**Ngày cập nhật:** 2026-08-18  
**Mục tiêu:** Hệ thống tự động hóa viết bài AI (AI Content + AI Image + Pipeline Queue + Multi-WordPress Publishing & Media Automation).

---

## 0. NGUYÊN TẮC BẮT BUỘC CHO CODE AGENT / VBEE

Đây là tài liệu đặc tả và trạng thái thực thi chính thức của dự án. Khi phát triển và mở rộng code phải tuân thủ:

1. **Giữ nguyên và tối ưu stack chính:**
   - Backend: FastAPI / Python 3.10+ (hỗ trợ Python 3.12+ / 3.14).
   - Database: PostgreSQL (hoặc SQLite local dev) + SQLModel ORM.
   - Task Queue: Celery + Redis (kết hợp FastAPI BackgroundTasks cho local dev).
   - Frontend: Next.js (React 18 / Tailwind CSS / Lucide React).
   - Deploy: Docker / Docker Compose / Local Native.
2. **Bảo mật tuyệt đối:**
   - Không hard-code API key, mật khẩu WordPress Application Password, Secret Key trong mã nguồn.
   - Dùng mã hóa Fernet hai chiều (ENCRYPTION_KEY) để lưu credentials trong cơ sở dữ liệu.
3. **Cơ chế Remote AI linh hoạt:**
   - Hoạt động theo chuẩn OpenAI-Compatible API (/v1/chat/completions, /v1/images/generations, /v1/models).
   - Hỗ trợ Primary Text Model, Fallback Text Model và Image Model cấu hình động qua giao diện.
4. **Xử lý Hình ảnh AI & Tối ưu Media:**
   - Gọi remote image model, nhận 64_json, decode binary.
   - Tối ưu và nén kích thước bằng Pillow (PIL) về dung lượng **50KB - 200KB**.
   - Lưu trữ an toàn tại thư mục local /storage/images/YYYY/MM/.
   - Sinh 1 ảnh đại diện (Thumbnail) và n ảnh nội dung (Inline images) chèn ngẫu nhiên giữa các đoạn <p>.
5. **Cơ chế An toàn dữ liệu & Pipeline:**
   - Bài viết hoàn thành được lưu ở trạng thái READY trước khi xuất bản.
   - Một lỗi sinh ảnh không làm hủy bài viết (chuyển sang READY_WITH_IMAGE_ERROR).
   - Một lỗi khi đăng WordPress không làm mất hay tạo lại nội dung bài viết.
   - Mỗi giai đoạn (Stage) có log riêng (JobLog) và timeline trực quan.
6. **Đăng bài đa dạng sang WordPress:**
   - Hỗ trợ đầy đủ các chế độ: LOCAL_ONLY, DRAFT, PUBLISH_NOW, SCHEDULE, PENDING_REVIEW.
   - Tự động upload hình Thumbnail và Inline Images sang Thư viện Media WordPress REST API và thay thế URL ảnh nội bộ thành URL WordPress chính thức.
   - Tự động chèn liên kết nội bộ (Internal Linking) dạng tìm kiếm sản phẩm hoặc bài viết liên quan.

---

# 1. TRẠNG THÁI HIỆN THỰC THỰC TẾ (PHASE IMPLEMENTATION AUDIT)

| Phase | Nội dung công việc | Trạng thái Code | File/Module hiện thực | Test Suite |
|---|---|:---:|---|---|
| **Phase 0** | Fork, Audit & Thiết lập hệ thống | **HOÀN THÀNH** | ackend/app/main.py, docker-compose.yml, .env | Kết nối API & DB |
| **Phase 1** | Schema Database & State Machine | **HOÀN THÀNH** | pp/db/models.py, pp/core/state_machine.py | 	est_phase1.py (Pass) |
| **Phase 2** | AI Provider & AI Adapter | **HOÀN THÀNH** | pp/api/v1/endpoints/ai_providers.py, pp/services/ai_adapter.py | 	est_phase2.py (Pass) |
| **Phase 3** | Title List Batch Pipeline | **HOÀN THÀNH** | pp/services/content_pipeline.py, pp/api/v1/endpoints/jobs.py | 	est_phase3.py (Pass) |
| **Phase 4** | URL Scraper & Rewrite Pipeline | **HOÀN THÀNH** | pp/services/scraper.py, pp/services/url_pipeline.py | 	est_phase4.py (Pass) |
| **Phase 5** | WordPress Site CRUD & Publishing | **HOÀN THÀNH** | pp/services/wordpress_service.py, pp/api/v1/endpoints/wordpress_sites.py | 	est_phase5.py (Pass) |
| **Phase 6** | Keyword Research & Topics Suggestion | **HOÀN THÀNH** | pp/services/keyword_pipeline.py, jobs/keyword-topics | 	est_phase6.py (Pass) |
| **Phase 7** | Giao diện Quản lý, Editor & Queue | **HOÀN THÀNH** | rontend/src/app/, pp/api/v1/endpoints/articles.py | 	est_phase7.py (Pass) |
| **Phase 8** | Cấu hình Bài Viết & Tối ưu Media | **HOÀN THÀNH** | pp/api/v1/endpoints/settings.py, /article-settings | End-to-end Verified |
| **Phase 9** | Production Hardening & Anti-Cache | **HOÀN THÀNH** | alidate_url_safety, Anti-Cache Next.js Header | 17/17 Tests Passed |

---

# 2. CẤU TRÚC THƯ MỤC DỰ ÁN

`	ext
TOOL-WORDPRESS-AUTO/
├── backend/
│   ├── app/
│   │   ├── api/v1/
│   │   │   ├── endpoints/
│   │   │   │   ├── ai_providers.py        # Quản lý AI Provider & kiểm tra kết nối/model
│   │   │   │   ├── articles.py            # Quản lý bài viết, Editor, Export/Import JSON
│   │   │   │   ├── jobs.py                # Khởi tạo Job Title, URL, Keyword & Thống kê
│   │   │   │   ├── projects.py            # Dự án nội dung
│   │   │   │   ├── schedules.py           # Lịch trình đăng bài
│   │   │   │   ├── settings.py            # Cấu hình bài viết, ảnh inline, liên kết nội bộ
│   │   │   │   └── wordpress_sites.py     # Kết nối & xuất bản bài viết sang WordPress
│   │   │   └── api.py                     # Đăng ký routes API v1
│   │   ├── core/
│   │   │   ├── config.py                  # Cấu hình môi trường Settings
│   │   │   ├── security.py                # Mã hóa 2 chiều Fernet credentials
│   │   │   └── state_machine.py           # Máy trạng thái kiểm soát vòng đời Job/Article
│   │   ├── db/
│   │   │   ├── models.py                  # SQLModel schemas (AIProvider, Article, Job, v.v.)
│   │   │   └── session.py                 # Quản lý session DB SQLAlchemy/SQLModel
│   │   ├── services/
│   │   │   ├── ai_adapter.py              # Adapter gọi OpenAI-compatible API & sinh ảnh b64
│   │   │   ├── content_formatter.py       # Dọn dẹp, chuẩn hóa HTML bài viết
│   │   │   ├── content_pipeline.py        # Pipeline xử lý bài viết theo Title List
│   │   │   ├── keyword_pipeline.py        # Pipeline nghiên cứu từ khóa & viết bài
│   │   │   ├── scraper.py                 # Cào dữ liệu bài viết an toàn (chống SSRF)
│   │   │   ├── seo_validator.py           # Chấm điểm SEO, mật độ từ khóa, tiêu đề, meta
│   │   │   ├── url_pipeline.py            # Pipeline viết lại/dịch bài từ URL nguồn
│   │   │   └── wordpress_service.py       # REST API client WordPress, upload Media tự động
│   │   ├── tests/                         # Suite 7 tests tương ứng các Phase
│   │   └── main.py                        # Điểm khởi động FastAPI
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── ai-providers/page.tsx      # Giao diện cấu hình AI Provider, quét model, test
│   │   │   ├── article-settings/page.tsx  # Cấu hình số lượng ảnh inline, kích thước, liên kết
│   │   │   ├── articles/page.tsx          # Danh sách bài viết, xem trước, xuất bản WP
│   │   │   ├── create-content/page.tsx    # Giao diện tạo bài (Title list, URL, Keyword topics)
│   │   │   ├── queue/page.tsx             # Hàng chờ tiến độ xử lý & bảng thống kê High-Tech
│   │   │   ├── wordpress-sites/page.tsx   # Quản trị danh sách Website WordPress kết nối
│   │   │   ├── layout.tsx & page.tsx      # Dashboard tổng quan
│   │   ├── components/                    # Sidebar, Cards, UI elements
│   │   └── lib/api.ts                     # Axios client
│   └── package.json
├── storage/                               # Lưu trữ cục bộ hình ảnh AI sinh ra
├── autoblogger.db                         # Database SQLite
└── pland-tool-worrdpress.md               # Tài liệu kế hoạch & đặc tả kiến trúc
`

---

# 3. CHI TIẾT CÁC TÍNH NĂNG VÀ WORKFLOW ĐÃ HOÀN THIỆN

## 3.1 Cấu hình AI Provider Linh Hoạt (AI Provider Management)
- **Chuẩn kết nối**: Tương thích hoàn toàn OpenAI-compatible Endpoint.
- **Tự động quét Models**: Nút Quét Danh Sách Model tự động gọi /v1/models, lọc và phân loại danh sách Model Văn bản (Text) và Model Hình ảnh (Image).
- **Cấu hình độc lập**:
  - Base URL (vd: https://r7l9nre.abc-tunnel.us/v1).
  - API Key (Mã hóa trước khi lưu).
  - Primary Text Model (vd: g/gemini-3.7-flash-high hoặc cx/gpt-5.5).
  - Fallback Text Model (Tự động chuyển sang khi model chính quá tải).
  - Image Model (vd: cx/gpt-5.5-image).
- **Bộ 3 Test Xác Thực**:
  1. *Test Kết Nối*: Đo độ trễ ms đến endpoint.
  2. *Test Sinh Văn Bản*: Gửi prompt mẫu và kiểm tra phản hồi.
  3. *Test Sinh Hình Ảnh*: Sinh ảnh remote, decode 64_json và lưu thử vào local storage.

## 3.2 Bộ 3 Nguồn Dữ Liệu Tạo Bài Viết (Content Generation Workflows)
1. **Danh Sách Tiêu Đề (Title List)**: Nhập hàng chục/hàng trăm tiêu đề (mỗi dòng 1 tiêu đề), hệ thống phân tách batch và chạy ngầm song song.
2. **Đường Dẫn URL (URL Scraper)**: Tự động cào nội dung bài viết gốc, lọc bỏ rác quảng cáo/thẻ điều hướng, phân tích ý chính và viết lại 100% không trùng lặp (hỗ trợ chuyển đổi ngôn ngữ/dịch thuật).
3. **Nghiên Cứu Từ Khóa Hot (Keyword Research & Topics Suggestion)**: Nhập từ khóa mục tiêu -> AI gợi ý 5-10 chủ đề SEO nổi bật -> Tích chọn các chủ đề muốn viết -> Đưa vào hàng chờ xử lý tự động.

## 3.3 Quy Tắc Tối Ưu Hình Ảnh AI & Chèn Ảnh Thân Bài
- **Nén ảnh tự động**: Mọi ảnh sinh từ AI được nén chất lượng cao về dung lượng **50KB - 200KB**.
- **Cơ chế sinh ảnh**:
  - 1 ảnh Thumbnail đại diện (eatured_image_id).
  - N ảnh thân bài (inline_image_count) chèn ngẫu nhiên giữa các đoạn văn từ đoạn 3 đến đoạn 15.
- **Cấu hình kích thước & khung hình**: Hỗ trợ 1024px, 786px, 500px theo các tỷ lệ 16:9, 1:1, 9:16.

## 3.4 Quy Trình Xuất Bản Sang WordPress & Upload Media Tự Động
- **Quản lý đa Website WordPress**: Thêm không giới hạn website với Domain, Username và WordPress Application Password.
- **Tự động hóa Media**:
  - Tự động upload ảnh Thumbnail lên WordPress Media REST API (POST /wp-json/wp/v2/media), lấy wp_media_id gán vào bài viết.
  - Quét toàn bộ ảnh inline trong bài, upload sang WordPress và tự động đổi src thành URL chính thức của website.
- **Chèn Liên Kết Nội Bộ Tự Động (Internal Linking)**:
  - Tự động tạo backlink sản phẩm/bài viết liên quan dạng /?s={từ_khóa}&post_type=product hoặc link bài viết cùng chuyên mục trên website.

## 3.5 Bảng Thống Kê & Giám Sát Hàng Chờ High-Tech
- Theo dõi thời gian thực 7 chỉ số: Tổng số, Chờ xử lý, Đang chạy AI, Hoàn thành (READY), Đã đăng WP, Thất bại, Số hình ảnh đã tạo.
- Hỗ trợ lọc theo trạng thái, xem log chi tiết từng công đoạn, xem trước bài viết đã hoàn thiện.

---

# 4. HƯỚNG DẪN KHỞI ĐỘNG DỰ ÁN NHANH (QUICK START)

### Cách 1: Chạy trực tiếp (Local Development)

1. **Khởi động Backend (FastAPI)**:
`powershell
cd J:\TOOL-VIET-CONTENT-AUTOackend
.env\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
`
API Documentation: http://127.0.0.1:8000/docs

2. **Khởi động Frontend (Next.js Dashboard)**:
`powershell
cd J:\TOOL-VIET-CONTENT-AUTOrontend
npm run dev
`
Giao diện người dùng: http://localhost:3000

### Cách 2: Chạy qua Docker Compose
`ash
docker-compose up --build -d
`

---

# 5. KẾT LUẬN & ĐỊNH HƯỚNG MỞ RỘNG TIẾP THEO

Toàn bộ các Phase từ 0 đến 9 và các tiêu chuẩn kiểm thử đã được hiện thực đầy đủ, chạy ổn định và vượt qua toàn bộ 17/17 automated test cases.

Các tính năng tiềm năng cho bản cập nhật tiếp theo:
1. Mở rộng bộ kết nối CMS sang Shopify, Ghost, Webflow.
2. Tích hợp AI SEO Audit chuyên sâu hỗ trợ Google Search Console Indexing API.
3. Bộ sinh giọng đọc tự động (Text-to-Speech) tạo Podcast đính kèm bài viết.
