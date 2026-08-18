# UPDATE TOOL V3 — MULTI-PROJECT CONTENT CRM / EDITOR / SYNC / PUBLISHING

**Tên file:** `update-tool-v3.md`  
**Phiên bản:** V3.0  
**Ngày cập nhật:** 2026-08-18  
**Mục tiêu:** Nâng cấp tool AI Content hiện tại thành giao diện quản trị nhiều dự án/website theo kiểu CRM, cho phép đồng bộ dữ liệu, quản lý bài viết/sản phẩm, chỉnh sửa trực tiếp toàn bộ nội dung, thumbnail/media, danh mục, SEO và xuất bản từ một giao diện thống nhất.

> Đây là kế hoạch NÂNG CẤP trên codebase hiện tại. Không viết lại toàn bộ project nếu module cũ còn dùng được.

---

# 0. MỤC TIÊU V3

V3 phải giải quyết 6 nhu cầu chính:

```text
1. Dashboard tổng quan toàn hệ thống
2. Danh sách dự án / website luôn truy cập nhanh
3. Trang tổng quan riêng cho từng dự án
4. Quản lý Posts / Pages / Products / Categories
5. Editor đầy đủ để sửa bài trực tiếp trong CRM
6. Đồng bộ dữ liệu local ↔ nền tảng publish an toàn
```

Luồng người dùng mục tiêu:

```text
LOGIN
↓
DASHBOARD
↓
CHỌN DỰ ÁN
↓
PROJECT OVERVIEW
↓
POSTS / PAGES / PRODUCTS / CATEGORY
↓
CHỌN NỘI DUNG
↓
FULL EDITOR
↓
SAVE LOCAL
↓
PREVIEW
↓
SYNC / DRAFT / PUBLISH / SCHEDULE
↓
REMOTE PLATFORM
↓
LOG + STATUS
```

---

# 1. NGUYÊN TẮC KIẾN TRÚC BẮT BUỘC

Giữ stack hiện tại:

```text
Backend:
FastAPI / Python

Database:
PostgreSQL + SQLModel

Queue:
Celery + Redis

Frontend:
Next.js + Tailwind CSS

Deploy:
Docker / Docker Compose
```

Không làm:

```text
❌ Rewrite project từ đầu
❌ Để frontend gọi WordPress/Blogger trực tiếp
❌ Hard-code API key/token/password
❌ Đồng bộ bằng cách overwrite mù
❌ Xóa remote khi user chỉ xóa local
❌ Publish khi Article chưa READY
❌ Mỗi lần sync lại download toàn bộ nếu không cần
❌ Editor sửa xong tự publish ngoài ý muốn
❌ Một lỗi thumbnail làm mất nội dung bài
❌ Một lỗi sync làm regenerate bài AI
```

Phải có:

```text
✓ local database là source of truth cho trạng thái CRM
✓ remote platform có remote ID + remote revision/update time
✓ publish/sync từng target độc lập
✓ optimistic concurrency
✓ autosave
✓ version history
✓ audit log
✓ soft delete
✓ confirmation cho action nguy hiểm
✓ retry theo stage
```

---

# 2. THAY ĐỔI KHÁI NIỆM "WEBSITE" THÀNH "PROJECT / DESTINATION"

UI có thể vẫn dùng chữ:

```text
Dự án
Website
```

nhưng backend nên tách rõ:

```text
Project
↓
Publishing Destinations
├── WordPress
├── Blogger
└── platform khác trong tương lai
```

Ví dụ:

```text
Project: Thang máy BVM

Destinations:
├── WordPress: thangmaybvm.com
└── Blogger: optional
```

Một Project có thể có nhiều destination.

---

# 3. GLOBAL LAYOUT V3

Desktop layout đề xuất:

```text
┌─────────────────────────────────────────────────────────────┐
│ TOPBAR                                                      │
├──────────────┬──────────────────────────────────────────────┤
│ PROJECT      │                                              │
│ SIDEBAR      │               MAIN CONTENT                   │
│              │                                              │
│ Search       │                                              │
│ Project 1    │                                              │
│ Project 2    │                                              │
│ Project 3    │                                              │
│ ...          │                                              │
└──────────────┴──────────────────────────────────────────────┘
```

Project Sidebar có thể:

```text
expand
collapse
pin
search
scroll riêng
```

Main Content không scroll theo sidebar.

---

# 4. PROJECT SIDEBAR — DANH SÁCH DỰ ÁN

Bố cục giống ảnh tham chiếu:

```text
DANH SÁCH DỰ ÁN                 [+]

🌐 Tất cả dự án (83)

[ Tìm dự án... ]

Kidohomes                  >
Thủy Sinh LiTi             >
Thang máy BVM              >
Guppy City                 >
HLA Management             >
The WLE Seoul 1975         >
VBN                        >
...
```

## 4.1 Thành phần mỗi item

```text
platform icon
project name
optional health dot
chevron
```

Ví dụ:

```text
🟢 Thang máy BVM >
🟡 Guppy City >
🔴 Website ABC >
```

Không hiển thị quá nhiều dữ liệu trong sidebar.

---

## 4.2 Search sidebar

Search theo:

```text
project name
domain
platform
tag
```

Behavior:

```text
debounce 250–350ms
không reload page
giữ selected project
keyboard navigation optional
```

---

## 4.3 Project favorite

Nên bổ sung:

```text
Pin project
```

Cho user quản lý nhiều website.

Pinned project nằm đầu danh sách.

---

# 5. ROUTING FRONTEND

Đề xuất:

```text
/dashboard

/projects

/projects/[projectId]

/projects/[projectId]/posts
/projects/[projectId]/pages
/projects/[projectId]/products
/projects/[projectId]/categories
/projects/[projectId]/product-categories
/projects/[projectId]/media
/projects/[projectId]/topics
/projects/[projectId]/settings
/projects/[projectId]/sync
/projects/[projectId]/logs

/projects/[projectId]/posts/new
/projects/[projectId]/posts/[articleId]
/projects/[projectId]/posts/[articleId]/edit

/projects/[projectId]/products/new
/projects/[projectId]/products/[productId]/edit
```

URL phải dùng stable database ID hoặc UUID.

Không dùng project name làm ID route.

---

# 6. DASHBOARD TỔNG QUAN TOÀN HỆ THỐNG

Header:

```text
Tổng quan CRM

Báo cáo trạng thái hoạt động & cảnh báo dữ liệu hệ thống.
```

## 6.1 KPI cards

Card đề xuất:

```text
TỔNG DỰ ÁN
83

HOẠT ĐỘNG TỐT
83

KHÔNG TRUY CẬP ĐƯỢC
0

CẦN ĐỒNG BỘ
4
```

Optional nếu tool thật sự có dữ liệu domain expiry:

```text
DOMAIN SẮP HẾT HẠN
0
Trong 30 ngày
```

Không hiển thị card "Domain sắp hết hạn" nếu hệ thống không có nguồn dữ liệu expiry đáng tin cậy.

---

## 6.2 Status Project

Backend status:

```text
ACTIVE
DEGRADED
OFFLINE
AUTH_REQUIRED
SYNC_REQUIRED
SYNCING
DISABLED
```

UI mapping:

```text
ACTIVE          → Hoạt động tốt
DEGRADED        → Có cảnh báo
OFFLINE         → Không truy cập được
AUTH_REQUIRED   → Cần đăng nhập lại
SYNC_REQUIRED   → Cần đồng bộ
SYNCING         → Đang đồng bộ
DISABLED        → Tạm tắt
```

---

# 7. DASHBOARD — BÀI VIẾT GẦN ĐÂY

Tên block:

```text
Bài viết gần đây
```

Header filter:

```text
[Bài viết mới 10]
[Sản phẩm mới 10]
```

Có thể bổ sung:

```text
[Tất cả]
[Đã xuất bản]
[Bản nháp]
[Lỗi]
```

---

# 8. CỘT "BÀI VIẾT GẦN ĐÂY"

Bắt buộc:

```text
DỰ ÁN
BÀI VIẾT
TRẠNG THÁI
CẬP NHẬT
THAO TÁC
```

## 8.1 Dự án

Hiển thị dạng badge:

```text
🌐 Thang máy BVM
```

Tooltip:

```text
Domain
Platform
```

---

## 8.2 Bài viết

Dùng:

```text
[THUMB] Title bài viết
        slug
```

Thumbnail:

```text
40x40 hoặc 44x44
object-cover
rounded
lazy loading
```

Nếu không có ảnh:

```text
generic document icon
```

Không để broken image.

---

## 8.3 Trạng thái

Các badge:

```text
Bản nháp
Sẵn sàng
Đã gửi bản nháp
Đã lên lịch
Đang xuất bản
Đã xuất bản
Cần đồng bộ
Xung đột
Lỗi
```

Không dùng chỉ `publish` tiếng Anh ở UI Việt nếu toàn giao diện là tiếng Việt.

Backend vẫn có thể dùng enum English.

---

## 8.4 Thao tác

Bắt buộc:

```text
Xem
Sửa
Xóa
```

Nên bổ sung:

```text
Đồng bộ
Mở trên website
Nhân bản
Lịch sử
```

Desktop có thể hiện icon + text.

Mobile/tablet:

```text
⋮ More menu
```

---

# 9. XÓA BÀI — SAFETY

Không hard-delete ngay.

Default:

```text
Xóa local
→ soft delete
```

Dialog:

```text
Xóa bài viết?

[ ] Đồng thời xóa bài trên nền tảng đã xuất bản

Hủy
Xóa
```

Checkbox remote delete mặc định:

```text
OFF
```

Nếu remote delete:

```text
secondary confirmation
```

Log đầy đủ.

---

# 10. PAGINATION CHO DASHBOARD

Không load hàng nghìn bài.

Default:

```text
10 recent items
```

Action:

```text
Xem tất cả
```

Dashboard endpoint chỉ trả summary cần thiết.

---

# 11. PROJECT OVERVIEW

Khi user chọn:

```text
Thang máy BVM
```

Header:

```text
← Danh sách dự án

🌐 Thang máy BVM
thangmaybvm.com ↗
```

Right actions:

```text
[Đồng bộ dữ liệu]
[Sửa cấu hình]
[+ Viết bài mới]
[+ Thêm sản phẩm]
```

---

# 12. PROJECT ACTIONS

## 12.1 Đồng bộ dữ liệu

Button:

```text
⟳ Đồng bộ dữ liệu
```

Không block HTTP request tới lúc sync xong.

Flow:

```text
POST sync job
↓
return job ID
↓
Celery
↓
UI polling / SSE / websocket
↓
update counters
```

Button state:

```text
Đồng bộ dữ liệu
↓
Đang đồng bộ...
↓
Đồng bộ hoàn tất
```

---

## 12.2 Sửa cấu hình

Mở:

```text
/projects/[projectId]/settings
```

Tabs:

```text
Thông tin chung
Nền tảng xuất bản
Đồng bộ
AI Content
SEO
Media
Danh mục
Lịch đăng
Bảo mật
```

---

## 12.3 Viết bài mới

Route:

```text
/projects/[projectId]/posts/new
```

Tạo Article local trước.

Không tạo remote post ngay khi mở editor.

---

## 12.4 Thêm sản phẩm

Chỉ hiện nếu:

```text
destination capabilities.product = true
```

Ví dụ:

```text
WordPress + WooCommerce
```

Với Blogger:

```text
hide
```

Không hiện nút chết.

---

# 13. PROJECT KPI CARDS

Theo ảnh tham chiếu:

```text
BÀI VIẾT BLOG
106

TRANG
12

SẢN PHẨM
0

DANH MỤC BÀI
0

DANH MỤC SẢN PHẨM
0
```

Nên bổ sung optional:

```text
BẢN NHÁP
ĐÃ LÊN LỊCH
CẦN ĐỒNG BỘ
LỖI
```

Không cần tất cả cùng hàng nếu viewport nhỏ.

---

# 14. CAPABILITY MATRIX THEO PLATFORM

Không giả định mọi platform giống WordPress.

```text
Feature                  WordPress     Blogger
------------------------------------------------
Posts                     ✓             ✓
Pages                     ✓             ✓
Categories                ✓             labels*
Tags                      ✓             labels*
Products                  optional      ✕
Product Categories        optional      ✕
Featured Image            ✓**           custom/public URL
Draft                     ✓             ✓
Publish Now               ✓             ✓
Schedule                  ✓             ✓
Remote Edit               ✓             ✓
```

Notes:

```text
* Blogger dùng labels, không phải WordPress taxonomy ID.
** tùy publisher/media feature được bật.
```

UI dựa trên capabilities.

---

# 15. PROJECT TAB NAVIGATION

Đề xuất:

```text
Topic Manager
Bài viết
Trang
Sản phẩm
Danh mục bài
Danh mục sản phẩm
Media
Lịch
Logs
```

Tab có counter:

```text
Bài viết 106
Trang 12
Sản phẩm 0
```

---

# 16. TAB BÀI VIẾT

Toolbar:

```text
[Search title / slug / SEO...]

[Trạng thái ▼]
[Danh mục ▼]
[Ngày đăng ▼]
[Nguồn ▼]

[+ Bài viết mới]
```

Columns:

```text
BÀI VIẾT
SEO
TRẠNG THÁI
ĐỒNG BỘ
NGÀY ĐĂNG
THAO TÁC
```

---

# 17. BÀI VIẾT ROW

```text
[thumb] Hệ thống bãi đỗ xe xếp hình...
        he-thong-bai-do-xe...

SEO:
hệ thống bãi đỗ xe...

Status:
Đã xuất bản

Sync:
Đồng bộ

Date:
18/06/2026

Actions:
Đồng bộ | Sửa | Xem | Xóa
```

---

# 18. FILTER POSTS

Filter server-side:

```text
q
status
sync_status
category_id
platform
published_from
published_to
sort
order
page
page_size
```

Default:

```text
sort=updated_at
order=desc
page_size=20
```

---

# 19. SEARCH

Search:

```text
title
slug
meta_title
focus_keyword
excerpt
```

Không search full HTML bằng `%LIKE%` nếu dữ liệu lớn.

Phase sau có thể:

```text
PostgreSQL full-text search
```

---

# 20. SYNC STATUS CHO TỪNG BÀI

Enum:

```text
NOT_SYNCED
IN_SYNC
LOCAL_CHANGED
REMOTE_CHANGED
CONFLICT
SYNCING
SYNC_FAILED
```

UI:

```text
Chưa đồng bộ
Đã đồng bộ
Local đã thay đổi
Remote đã thay đổi
Xung đột
Đang đồng bộ
Lỗi đồng bộ
```

---

# 21. CONTENT STATUS

Không trộn sync status và publish status.

Publish status:

```text
LOCAL_DRAFT
READY
REMOTE_DRAFT
SCHEDULED
PUBLISHING
PUBLISHED
FAILED_PUBLISH
ARCHIVED
```

Sync status riêng.

Ví dụ:

```text
publish_status = PUBLISHED
sync_status = REMOTE_CHANGED
```

hoàn toàn hợp lệ.

---

# 22. NÚT ĐỒNG BỘ TỪNG BÀI

Action:

```text
Đồng bộ
```

Không mặc định quyết định overwrite bên nào.

Flow:

```text
fetch remote metadata
↓
compare remote_updated_at / fingerprint
↓
IN_SYNC?
├── yes → done
└── no
    ↓
conflict?
├── no → apply configured policy
└── yes → show conflict UI
```

---

# 23. CONFLICT RESOLUTION

Modal:

```text
Phát hiện xung đột

Phiên bản CRM:
updated 20:01

Phiên bản Website:
updated 20:05

[Giữ bản CRM]
[Lấy bản Website]
[So sánh]
[Hủy]
```

"Giữ CRM":

```text
explicit push
```

"Lấy Website":

```text
create local version first
then replace local fields
```

Không mất dữ liệu.

---

# 24. SYNC TOÀN PROJECT

Không luôn pull toàn bộ content.

Modes:

```text
QUICK SYNC
FULL SYNC
```

Quick:

```text
metadata
IDs
timestamps
status
changed items
```

Full:

```text
content HTML
excerpt
taxonomy
media references
```

UI:

```text
Đồng bộ nhanh
Đồng bộ toàn bộ
```

Button chính có thể default quick sync.

---

# 25. SYNC CHECKPOINT / CURSOR

Table:

```text
sync_states

id
destination_id
resource_type
last_cursor
last_remote_updated_at
last_success_at
last_error
updated_at
```

Giảm tải API.

---

# 26. FULL ARTICLE EDITOR

Khi bấm:

```text
Sửa
```

Route:

```text
/projects/[projectId]/posts/[articleId]/edit
```

Layout:

```text
┌────────────────────────────────────┬───────────────────┐
│ MAIN EDITOR                        │ RIGHT SIDEBAR     │
│                                    │                   │
│ Title                              │ Publish           │
│ Editor                             │ Category          │
│ Excerpt                            │ Tags              │
│ SEO                                │ Thumbnail         │
│                                    │ Target            │
└────────────────────────────────────┴───────────────────┘
```

Desktop:

```text
main: ~75–80%
sidebar: ~20–25%
```

Editor phải ưu tiên chiều rộng.

---

# 27. HEADER EDITOR

```text
← Quay lại

Sửa bài viết
(Project Name)
```

Top actions optional sticky:

```text
Đã lưu lúc 20:31

[Preview]
[Lưu]
[Publish]
```

---

# 28. TITLE FIELD

```text
Tiêu đề bài viết *
```

Rules:

```text
required
max length soft warning
auto slug only if slug chưa manually locked
do not rewrite slug after published unless confirmed
```

---

# 29. SLUG

Field:

```text
Đường dẫn / Slug
```

Example:

```text
cach-nuoi-ca-canh-o-van-phong
```

Button:

```text
Tạo lại slug
```

Warning nếu published:

```text
Thay slug có thể làm thay đổi URL.
```

---

# 30. RICH TEXT EDITOR

Editor bắt buộc có:

```text
Bold
Italic
Strike
H2
H3
H4
Bullet list
Ordered list
Quote
Link
Image
Undo
Redo
Table optional
Code block optional
Horizontal rule optional
```

Không cần H1 trong body.

Title page là H1.

Nếu user paste H1:

```text
warn / normalize to H2
```

---

# 31. WYSIWYG + HTML MODE

Tabs:

```text
Trực quan
Mã HTML
```

Nút:

```text
Xem trước
```

State phải dùng chung một source.

Không tạo:

```text
wysiwyg_content
html_content
```

hai bản độc lập.

Canonical:

```text
content_html
```

Editor parse/render từ cùng data.

---

# 32. HTML SANITIZATION

Không strip HTML một cách phá bài.

Allow list:

```text
p
br
h2-h6
strong
em
s
ul
ol
li
blockquote
a
img
figure
figcaption
table
thead
tbody
tr
th
td
hr
pre
code
```

Reject:

```text
script
iframe không whitelist
onerror
onclick
javascript:
dangerous style/url
```

Sanitize cả:

```text
paste
save
remote import
```

---

# 33. CHÈN ẢNH TRONG EDITOR

Button:

```text
Chèn ảnh
```

Options:

```text
Chọn từ Media
Upload ảnh
Upload nhiều ảnh
Dùng ảnh AI đã tạo
URL ảnh
```

Sau insert:

```text
<img
 src="..."
 alt="..."
 width="..."
 height="..."
 loading="lazy"
/>
```

---

# 34. IMAGE DIALOG

Fields:

```text
Ảnh
Alt text
Title optional
Caption
Alignment
Size
Link
```

Alt text nên có warning nếu rỗng.

Không auto nhồi keyword vào alt của mọi ảnh.

---

# 35. THUMBNAIL / ẢNH ĐẠI DIỆN

Right sidebar:

```text
Ảnh đại diện bài viết

[preview]

[Thay ảnh]
[Xóa ảnh]
[Chọn từ Media]
[Upload]
```

Thêm:

```text
alt text
dimensions
file size
source
```

---

# 36. IMAGE VALIDATION

Upload phải check:

```text
mime thật
extension
file size
dimensions
pixel count
filename
malformed image
```

Allowed mặc định:

```text
jpg
jpeg
png
webp
gif optional
```

Không trust extension.

---

# 37. WEBP / RESIZE

Có setting:

```text
Convert uploaded images to WebP
ON/OFF
```

Default tùy project.

Có preset:

```text
Thumbnail:
1200x630

Content:
max width 1600

Custom:
1000px
```

Không upscale ảnh nhỏ mặc định.

---

# 38. UPLOAD ZIP ẢNH

Nếu giữ tính năng giống ảnh:

```text
Upload File Zip Ảnh
```

Flow an toàn:

```text
upload zip
↓
check max zip size
↓
inspect entry count
↓
block zip-slip
↓
block executable
↓
extract images only
↓
validate each image
↓
create MediaAsset
```

Không extract arbitrary path.

---

# 39. UPLOAD NHIỀU ẢNH

Support:

```text
drag & drop
multi-select
progress
retry từng file
cancel
```

Một file lỗi không làm fail tất cả.

---

# 40. EXCERPT

Field:

```text
Tóm tắt (Excerpt)
```

Có modes:

```text
Visual
HTML
```

Nên có:

```text
character count
```

Không dùng raw HTML entities hiển thị sai cho user.

---

# 41. CATEGORY

Right panel:

```text
Danh mục bài viết
```

UI:

```text
Tất cả danh mục
Đã chọn
Search category

☐ Uncategorized
☑ Kiến thức
```

Nên hỗ trợ:

```text
1 primary category
multiple categories
```

Nếu platform không support primary category:

```text
primary chỉ dùng local/SEO
```

---

# 42. ADD CATEGORY INLINE

Button:

```text
+ Thêm danh mục
```

Không cần rời editor.

Form:

```text
Name
Slug
Parent
```

Save remote:

```text
optional
```

Default:

```text
create local taxonomy
sync when publishing
```

---

# 43. TAGS / LABELS

Field:

```text
Tags
```

WordPress:

```text
map tags
```

Blogger:

```text
map labels
```

UI dùng wording:

```text
Thẻ / Nhãn
```

nếu project multi-platform.

---

# 44. SEO PANEL

Fields:

```text
Focus Keyword
Secondary Keywords

SEO Title
Meta Description

Canonical URL optional
Index / Noindex
Follow / Nofollow

Schema
FAQ
```

Không phải mọi remote platform đều hỗ trợ tất cả.

Store local regardless.

---

# 45. SEO PREVIEW

Button:

```text
Xem trước SEO
```

Preview:

```text
Desktop Google snippet
Mobile Google snippet
```

Warning:

```text
title too long
description too long
focus keyword missing
```

Không coi SEO score là truth tuyệt đối.

---

# 46. PUBLISH SIDEBAR

Block:

```text
Xuất bản & Trạng thái
```

Fields:

```text
Publish destination
Status
Publish mode
Schedule
```

Buttons:

```text
Lưu bài viết
Gửi bản nháp
Xuất bản ngay
Lên lịch
```

---

# 47. SAVE VS PUBLISH

Phải phân biệt:

```text
LƯU
→ database local

PUBLISH
→ remote platform
```

Không để button "Lưu bài viết" vừa save local vừa publish ngầm.

---

# 48. AUTOSAVE

Editor autosave:

```text
debounce 2–5 seconds
```

State indicator:

```text
Đang lưu...
Đã lưu
Lỗi lưu
Có thay đổi chưa lưu
```

Autosave chỉ local.

Không auto publish.

---

# 49. DIRTY STATE

Nếu user rời trang khi chưa save:

```text
Bạn có thay đổi chưa được lưu.
```

Nếu autosave success:

```text
không hiện warning
```

---

# 50. ARTICLE VERSION HISTORY

Mỗi manual save quan trọng:

```text
create version
```

Autosave không nhất thiết create version mỗi 3 giây.

Policy:

```text
autosave → latest working snapshot
manual save → version
before remote sync overwrite → version
before AI regenerate → version
before restore remote → version
```

---

# 51. VERSION UI

Button:

```text
Lịch sử phiên bản
```

List:

```text
20:32 — User edited title
20:10 — Synced from WordPress
19:55 — AI generated
```

Actions:

```text
Preview
Compare
Restore
```

---

# 52. PREVIEW

Có 2 loại:

```text
CRM Preview
Remote Preview
```

CRM Preview:

```text
render local article
```

Remote Preview:

```text
preview URL nếu platform hỗ trợ
```

Không gọi publish chỉ để preview.

---

# 53. TITLE LIST / TOPIC MANAGER

Giao diện 2 cột giống ảnh:

```text
┌──────────────────────┬──────────────────────────────────────┐
│ DANH SÁCH TIÊU ĐỀ    │ BIÊN SOẠN NỘI DUNG                  │
│                      │                                      │
│ title 1              │ title                                │
│ title 2              │ rich editor                          │
│ title 3              │                                      │
│ title 4              │ preview                              │
└──────────────────────┴──────────────────────────────────────┘
```

---

# 54. TITLE LIST ITEM

Mỗi title:

```text
Title
Focus keyword
Duplicate check status
Generation status
```

Example:

```text
Cá Cảnh Phong Thủy: 5 Loài...
Từ khóa: cá cảnh phong thủy

✓ Tiêu đề mới 100%
[Đã tạo] [Viết]
```

---

# 55. TITLE LIST ACTIONS

Per item:

```text
Viết
Xóa
Regenerate title
Edit title
```

Global:

```text
Viết tất cả
Xóa đã chọn
Export
```

---

# 56. SELECT TITLE → EDITOR

Khi click title:

```text
load draft/editor state bên phải
```

Không route reload toàn page nếu workspace mode.

URL nên cập nhật:

```text
?topic=<id>
```

để refresh không mất selection.

---

# 57. "VIẾT TẤT CẢ"

Không synchronous.

Flow:

```text
selected topics
↓
create batch
↓
create jobs
↓
queue
↓
update status từng title
```

UI:

```text
Đang chờ
Đang viết
Đã tạo
Lỗi
```

---

# 58. SAVE TO CRM

Button giống ảnh:

```text
Lưu Kho Nháp CRM
```

Đổi wording gọn hơn:

```text
Lưu nháp CRM
```

Meaning:

```text
save local Article
not remote
```

---

# 59. POSTS / PAGES / PRODUCTS — RESOURCE MODEL

Không viết 3 UI hoàn toàn riêng nếu có thể reuse.

Common resource table:

```text
content item
title
slug
thumbnail
status
sync
updated
actions
```

Common editor primitives:

```text
title
slug
content
excerpt
media
status
taxonomy
```

Resource-specific extensions.

---

# 60. PAGE MANAGEMENT

Pages tab:

```text
Title
Slug
Status
Updated
Actions
```

Pages khác Posts:

```text
không bắt buộc category
hierarchy optional
parent page optional
```

---

# 61. PRODUCT MANAGEMENT

Chỉ bật khi destination support product.

Cards:

```text
Sản phẩm
Danh mục sản phẩm
```

Product list:

```text
Thumbnail
Name
SKU
Price
Stock
Status
Sync
Updated
Actions
```

---

# 62. PRODUCT EDITOR

Common:

```text
Name
Slug
Short Description
Description
Thumbnail
Gallery

Regular Price
Sale Price
SKU
Stock
Status

Categories
Tags
```

Optional advanced:

```text
Attributes
Variations
Dimensions
Weight
Shipping class
```

Không làm variation trong V3 MVP nếu repo hiện tại chưa có.

---

# 63. PRODUCT API CAPABILITY

Nếu WordPress project không có WooCommerce:

```text
Products:
Unavailable
```

UI:

```text
"Sản phẩm không được hỗ trợ bởi dự án này."
```

Không fake data.

---

# 64. CATEGORY MANAGEMENT

Tab:

```text
Danh mục bài
```

Columns:

```text
Name
Slug
Count
Remote ID
Sync
Actions
```

Actions:

```text
Edit
Sync
Delete
```

---

# 65. PRODUCT CATEGORY

Tương tự nhưng namespace riêng.

Không dùng chung ID với post category.

---

# 66. MEDIA LIBRARY

Bổ sung tab:

```text
Media
```

Grid/List toggle.

Fields:

```text
Thumbnail
Filename
Type
Dimensions
Size
Used by
Source
Status
Created
```

Filters:

```text
image/video/file
used/unused
source
date
```

---

# 67. MEDIA SOURCE

Enum:

```text
AI_GENERATED
USER_UPLOAD
REMOTE_SYNC
ZIP_IMPORT
URL_IMPORT
```

---

# 68. MEDIA REFERENCES

Table:

```text
media_references

id
media_asset_id
content_type
content_id
usage_type
position_index
created_at
```

usage:

```text
FEATURED
CONTENT
GALLERY
PRODUCT_GALLERY
```

Delete media phải check reference.

---

# 69. REMOTE MEDIA V3 FEATURE FLAG

V1 có thể giữ local-only.

V3 có thể thêm:

```text
MEDIA_REMOTE_PUBLISH_ENABLED
```

Default:

```text
OFF
```

Khi ON:

WordPress:

```text
local media
↓
upload remote media
↓
remote_media_id
↓
remote_url
↓
render/publish
```

Blogger:

```text
chỉ chèn public_url
```

Không upload `/storage/...` trực tiếp vào Blogger HTML.

---

# 70. PROJECT SETTINGS

Sections:

```text
Thông tin dự án
Destination
Credentials
Sync
Publishing
AI
SEO
Media
Schedule
Advanced
```

---

# 71. PROJECT GENERAL SETTINGS

Fields:

```text
Project Name
Description
Primary Domain
Timezone
Default Language
Country
Active
```

---

# 72. DESTINATION SETTINGS

WordPress:

```text
URL
Username
Application Password
Verify SSL
Default Category
Timezone
```

Blogger:

```text
Google Account
Blog ID
Blog Name
Blog URL
Timezone
```

Never expose secret plaintext after saving.

---

# 73. TEST CONNECTION

Per destination:

```text
Kiểm tra kết nối
```

Result:

```text
API reachable
Auth
Permissions
Read content
Write capability
Latency
Last test
```

Không tạo real post để test.

---

# 74. SYNC SETTINGS

```text
Sync Mode:
Manual
Scheduled

Pull:
Posts
Pages
Products
Categories
Media metadata

Push:
Explicit only

Conflict Strategy:
Ask
Prefer Local
Prefer Remote
```

Default:

```text
Conflict Strategy = Ask
```

An toàn nhất.

---

# 75. SCHEDULED SYNC

Optional:

```text
Every 15 min
Every 30 min
Hourly
Every 6h
Daily
```

Không sync quá thường nếu API quota hạn chế.

---

# 76. CONTENT FINGERPRINT

Để biết content thay đổi:

```text
content_hash
```

Hash normalized:

```text
title
slug
content_html
excerpt
taxonomy IDs/names
featured media reference
```

Không hash volatile fields.

---

# 77. REMOTE SNAPSHOT

Store minimal:

```text
remote_updated_at
remote_hash
remote_status
remote_revision optional
```

Có thể lưu snapshot trước overwrite nếu conflict.

---

# 78. DATABASE — PROJECTS

`projects` bổ sung nếu chưa có:

```text
id
name
description
primary_domain
timezone
default_language
country
is_active
is_pinned

health_status
health_checked_at

created_at
updated_at
deleted_at
```

---

# 79. DATABASE — DESTINATIONS

```text
publishing_destinations

id
project_id
platform
name
base_url
is_active

capabilities_json

last_test_at
last_test_status
last_test_error

created_at
updated_at
deleted_at
```

Platform:

```text
wordpress
blogger
```

---

# 80. DATABASE — ARTICLES

`articles` đảm bảo có:

```text
id
project_id

content_type

title
slug
excerpt
content_html

language

focus_keyword
secondary_keywords_json
meta_title
meta_description

category_name
tags_json

featured_media_id

status

created_at
updated_at
deleted_at
```

`content_type`:

```text
post
page
```

Không nhét product vào articles nếu product model có schema riêng đáng kể.

---

# 81. DATABASE — ARTICLE SYNC

```text
article_destination_states

id
article_id
destination_id

external_id
external_url

publish_status
sync_status

local_hash
remote_hash

remote_updated_at
last_synced_at

last_error

created_at
updated_at
```

Unique:

```text
(article_id, destination_id)
```

---

# 82. DATABASE — AUTOSAVE

Option A:

```text
article_working_drafts
```

Fields:

```text
article_id
title
slug
excerpt
content_html
metadata_json
saved_at
saved_by
```

Hoặc lưu trực tiếp article + version policy.

Ưu tiên đơn giản:

```text
article = current working state
article_versions = historical checkpoints
```

---

# 83. DATABASE — ARTICLE VERSION

```text
article_versions

id
article_id
version_number

title
slug
excerpt
content_html

meta_title
meta_description

taxonomy_json
media_json

reason
created_by
created_at
```

Reasons:

```text
MANUAL_SAVE
BEFORE_SYNC_OVERWRITE
BEFORE_AI_REGENERATE
BEFORE_RESTORE
REMOTE_IMPORT
```

---

# 84. DATABASE — PRODUCTS

Nếu product feature tồn tại:

```text
products

id
project_id

name
slug
sku

short_description_html
description_html

regular_price
sale_price
currency

stock_status
stock_quantity

featured_media_id
gallery_json

status

created_at
updated_at
deleted_at
```

Platform-specific fields ở extension table/json nhỏ, không nhồi tất cả vào core.

---

# 85. API — DASHBOARD

```text
GET /api/v1/dashboard/summary
```

Return:

```json
{
  "projects": {
    "total": 83,
    "active": 82,
    "offline": 1,
    "sync_required": 4
  },
  "recent_content": []
}
```

---

# 86. API — PROJECTS

```text
GET    /api/v1/projects
POST   /api/v1/projects
GET    /api/v1/projects/{id}
PATCH  /api/v1/projects/{id}
DELETE /api/v1/projects/{id}
```

Query:

```text
q
status
pinned
page
page_size
```

---

# 87. API — PROJECT SUMMARY

```text
GET /api/v1/projects/{id}/summary
```

Return:

```text
posts
pages
products
categories
product_categories

drafts
scheduled
published
sync_required
failed
```

Counts phải dùng optimized aggregate query.

Không fetch entire rows để count.

---

# 88. API — ARTICLES LIST

```text
GET /api/v1/projects/{projectId}/articles
```

Query:

```text
content_type=post
q
status
sync_status
category
date_from
date_to
sort
order
page
page_size
```

---

# 89. API — ARTICLE CRUD

```text
POST   /api/v1/projects/{projectId}/articles
GET    /api/v1/articles/{id}
PATCH  /api/v1/articles/{id}
DELETE /api/v1/articles/{id}
```

PATCH support partial save/autosave.

---

# 90. API — ARTICLE VERSION

```text
GET  /api/v1/articles/{id}/versions
GET  /api/v1/articles/{id}/versions/{versionId}
POST /api/v1/articles/{id}/versions/{versionId}/restore
```

---

# 91. API — MEDIA

```text
POST /api/v1/media/upload
POST /api/v1/media/upload-many
POST /api/v1/media/import-zip

GET /api/v1/projects/{id}/media
GET /api/v1/media/{id}
PATCH /api/v1/media/{id}
DELETE /api/v1/media/{id}
```

---

# 92. API — TAXONOMY

```text
GET  /api/v1/projects/{id}/categories
POST /api/v1/projects/{id}/categories

PATCH  /api/v1/categories/{id}
DELETE /api/v1/categories/{id}
```

Product category separate route/resource.

---

# 93. API — SYNC

Project:

```text
POST /api/v1/projects/{id}/sync
GET  /api/v1/projects/{id}/sync/status
```

Article:

```text
POST /api/v1/articles/{id}/sync
```

Conflict:

```text
GET  /api/v1/articles/{id}/sync/conflict
POST /api/v1/articles/{id}/sync/resolve
```

---

# 94. API — PUBLISH

Generic:

```text
POST /api/v1/articles/{id}/publish-targets
POST /api/v1/publish-targets/{id}/draft
POST /api/v1/publish-targets/{id}/publish
POST /api/v1/publish-targets/{id}/schedule
POST /api/v1/publish-targets/{id}/update
```

Không đặt WordPress logic trong article endpoint.

---

# 95. API — PRODUCT

Nếu enabled:

```text
GET    /api/v1/projects/{id}/products
POST   /api/v1/projects/{id}/products
GET    /api/v1/products/{id}
PATCH  /api/v1/products/{id}
DELETE /api/v1/products/{id}
```

---

# 96. FRONTEND COMPONENTS

Đề xuất:

```text
frontend/
├── app/
│   ├── dashboard/
│   └── projects/
│       └── [projectId]/
│
├── components/
│   ├── layout/
│   │   ├── AppShell.tsx
│   │   ├── ProjectSidebar.tsx
│   │   └── Topbar.tsx
│   │
│   ├── dashboard/
│   │   ├── SummaryCard.tsx
│   │   └── RecentContentTable.tsx
│   │
│   ├── project/
│   │   ├── ProjectHeader.tsx
│   │   ├── ProjectStats.tsx
│   │   └── ProjectTabs.tsx
│   │
│   ├── content/
│   │   ├── ContentTable.tsx
│   │   ├── ContentRow.tsx
│   │   ├── StatusBadge.tsx
│   │   └── SyncBadge.tsx
│   │
│   ├── editor/
│   │   ├── ArticleEditor.tsx
│   │   ├── EditorToolbar.tsx
│   │   ├── HtmlEditor.tsx
│   │   ├── ExcerptEditor.tsx
│   │   ├── PublishPanel.tsx
│   │   ├── TaxonomyPanel.tsx
│   │   ├── FeaturedImagePanel.tsx
│   │   └── SeoPanel.tsx
│   │
│   ├── media/
│   ├── sync/
│   └── shared/
│
├── hooks/
├── lib/
└── types/
```

---

# 97. EDITOR LIBRARY

Rule:

```text
Nếu editor hiện tại ổn:
→ reuse

Nếu editor hiện tại quá hạn chế:
→ migrate có kiểm soát
```

Có thể cân nhắc:

```text
Tiptap
Lexical
```

Không đổi editor chỉ vì "framework mới".

Acceptance quan trọng hơn library.

---

# 98. EDITOR STATE

State separation:

```text
server article
working editor state
autosave status
publish state
media dialogs
```

Không dùng một component 2.000 dòng.

---

# 99. DATA FETCHING

Frontend nên có abstraction:

```text
projectApi
articleApi
mediaApi
syncApi
publishApi
```

Không rải `fetch("/api/...")` khắp component.

---

# 100. TABLE UX

Table cần:

```text
sticky header
pagination
skeleton loading
empty state
error state
retry
responsive
```

Không render 1.000 rows một lần.

---

# 101. EMPTY STATE

Ví dụ:

```text
Chưa có bài viết

Bạn có thể tạo bài viết mới hoặc đồng bộ dữ liệu từ website.

[Viết bài mới]
[Đồng bộ]
```

---

# 102. ERROR STATE

Ví dụ:

```text
Không tải được danh sách bài viết.

[Thử lại]
```

Không chỉ `console.error`.

---

# 103. OPTIMISTIC UPDATE

Có thể dùng cho:

```text
pin project
simple category selection
local draft title
```

Không dùng optimistic cho:

```text
remote publish
delete remote
sync conflict resolve
```

---

# 104. TOAST

Dùng toast cho:

```text
Đã lưu
Đã tạo danh mục
Đã bắt đầu đồng bộ
```

Không dùng toast làm nơi duy nhất hiển thị critical error.

Critical error phải nằm trong UI state/log.

---

# 105. BULK ACTIONS

Posts:

```text
select multiple
```

Actions:

```text
Sync
Move to category
Mark review
Archive
Publish optional
```

Bulk Publish phải confirmation.

---

# 106. TOPIC / AI WORKSPACE

Đưa AI generation về:

```text
Topic Manager
```

Không trộn với danh sách remote posts.

Pipeline:

```text
Topic
↓
AI job
↓
Article local
↓
Editor
↓
READY
↓
Publish
```

---

# 107. PROJECT HEALTH CHECK

Check:

```text
destination URL/API
auth state
remote permissions
latest sync age
worker availability
```

Status được cache.

Không gọi remote API mỗi dashboard refresh.

---

# 108. PROJECT "HOẠT ĐỘNG TỐT"

Chỉ ACTIVE nếu:

```text
has enabled destination
AND last health check success
AND auth valid
```

Không lấy domain HTTP 200 làm toàn bộ health.

---

# 109. LOGS

Project log:

```text
Sync
Publish
Auth
AI
Media
Error
```

Columns:

```text
Time
Project
Article
Stage
Level
Message
Request ID
```

---

# 110. AUDIT LOG

Audit user actions:

```text
ARTICLE_EDIT
ARTICLE_DELETE
REMOTE_DELETE
PUBLISH
SYNC
CONFLICT_RESOLVE
CREDENTIAL_UPDATE
PROJECT_UPDATE
```

---

# 111. PERMISSION PREP

Dù V3 single-user, schema nên future-ready:

```text
created_by
updated_by
```

Không cần build full RBAC nếu chưa có yêu cầu.

---

# 112. KEYBOARD SHORTCUTS EDITOR

Optional:

```text
Ctrl/Cmd + S
→ save local

Ctrl/Cmd + K
→ link

Ctrl/Cmd + Shift + P
→ preview optional
```

Không map shortcut trực tiếp Publish.

---

# 113. UNSAVED + REMOTE SYNC

Nếu editor dirty và user click:

```text
Sync from remote
```

Phải:

```text
save local
or
confirm discard
```

Không overwrite unsaved buffer.

---

# 114. AI REGENERATE

Action:

```text
Regenerate Content
```

Flow:

```text
create version
↓
run AI
↓
preview generated result
↓
user accept/reject
```

Nên không replace current article ngay nếu regeneration lớn.

---

# 115. AI SIDE ACTIONS

Editor optional:

```text
Viết lại đoạn
Rút gọn
Mở rộng
Sửa chính tả
Tạo FAQ
Tạo SEO
Tạo alt text
```

Chỉ gửi selected content nếu action selection-based.

---

# 116. REMOTE PUBLISH SAFETY

Before publish:

```text
Article status valid?
Destination enabled?
Auth valid?
Required title/content?
Conflict unresolved?
```

Nếu conflict:

```text
block publish
```

trừ explicit override có confirmation.

---

# 117. SCHEDULE

UI:

```text
Ngày
Giờ
Timezone
```

Store:

```text
UTC
```

Display:

```text
project/destination timezone
```

---

# 118. CALENDAR

Calendar data:

```text
scheduled articles
published articles optional
```

Color/category optional.

Click event:

```text
open Article editor
```

---

# 119. RESPONSIVE

Breakpoints behavior:

Desktop:

```text
sidebar permanent
editor 2-column
```

Tablet:

```text
sidebar collapsible
editor sidebar drawer
```

Mobile:

```text
project selector dropdown
article table → cards
editor sidebar → bottom sheet/sections
```

---

# 120. VISUAL DESIGN

Style theo ảnh:

```text
clean
white/light gray background
thin borders
small radius
subtle shadows
compact data density
blue primary action
green success
red danger
amber warning
```

Không dùng quá nhiều gradient.

---

# 121. DESIGN TOKENS

Centralize:

```text
background
surface
border
text
muted
primary
success
warning
danger
radius
spacing
shadow
```

Không hard-code hex khắp component.

---

# 122. STATUS COLORS

Example semantic:

```text
success → green
draft → gray
scheduled → purple/blue
syncing → blue
warning → amber
error → red
```

Color không là tín hiệu duy nhất.

Luôn có text/icon.

---

# 123. ACCESSIBILITY

Bắt buộc:

```text
button labels
aria-label icon buttons
keyboard focus
proper form label
contrast
dialog focus trap
escape close
```

Thumbnail cần alt nếu meaningful.

---

# 124. PERFORMANCE

Dashboard:

```text
aggregate endpoints
cache project health
lazy thumbnail
pagination
```

Editor:

```text
lazy media dialog
debounced autosave
avoid whole-editor rerender
```

---

# 125. API CONCURRENCY

List request cancel previous search:

```text
AbortController
```

Không để response search cũ override response mới.

---

# 126. BACKEND TRANSACTION

Critical save:

```text
article
version
audit
```

dùng transaction phù hợp.

Publish remote API không giữ DB transaction mở quá lâu.

Pattern:

```text
create publish state
commit
remote call
new transaction update result
```

---

# 127. IDPOTENCY PUBLISH

Mỗi target có:

```text
external_post_id
```

Nếu tồn tại:

```text
update/publish existing
```

Không create lại remote post khi retry.

---

# 128. PRODUCT PUBLISH IDPOTENCY

Tương tự:

```text
external_product_id
```

Không duplicate product trên retry.

---

# 129. BACKGROUND JOBS

Job types:

```text
PROJECT_SYNC
ARTICLE_SYNC
ARTICLE_PUBLISH
ARTICLE_SCHEDULE
PRODUCT_SYNC
MEDIA_UPLOAD
AI_GENERATE
```

---

# 130. JOB PROGRESS

Store:

```text
current
total
percent
stage
message
```

UI:

```text
Đồng bộ 43 / 106 bài
```

---

# 131. CANCEL JOB

Cho sync/import:

```text
Cancel requested
```

Worker check between items.

Không kill process đột ngột nếu dễ corrupt.

---

# 132. RETRY

Retry per item.

Ví dụ project sync 106 posts:

```text
105 success
1 fail
```

Result:

```text
PARTIAL_SUCCESS
```

Không fail cả batch.

---

# 133. SYNC REPORT

Sau sync:

```text
Đã kiểm tra: 106
Mới: 3
Cập nhật: 5
Không đổi: 97
Xung đột: 1
Lỗi: 0
```

Button:

```text
Xem chi tiết
```

---

# 134. IMPORT REMOTE CONTENT

Khi lần đầu sync:

```text
remote post
↓
create local Article
↓
store external ID
↓
create REMOTE_IMPORT version
↓
sync_status = IN_SYNC
```

---

# 135. REMOTE THUMBNAIL

Nếu remote has thumbnail:

```text
download metadata/reference
```

Không nhất thiết download full binary ngay.

Can store:

```text
remote_url
```

Local media import optional.

---

# 136. DUPLICATE DETECTION

Không dựa title duy nhất.

Priority:

```text
destination_id + external_id
```

Fallback import detection:

```text
canonical URL
slug
title similarity
```

Không merge tự động bằng similarity nếu không chắc chắn.

---

# 137. PROJECT DELETE

Default:

```text
archive project
```

Không xóa remote website.

Confirmation:

```text
Việc này chỉ xóa/ẩn dữ liệu CRM.
Website từ xa không bị xóa.
```

---

# 138. SETTINGS VALIDATION

URLs:

```text
http/https only
```

Credentials:

```text
masked
```

Timezone:

```text
IANA timezone
```

Language:

```text
valid code
```

---

# 139. SECURITY — REMOTE URL

Nếu destination URL user-controlled:

```text
SSRF protection
DNS resolve
block private IP
block loopback
block link-local
revalidate redirects
```

---

# 140. SECURITY — MEDIA

Block:

```text
php
exe
js
html upload nếu không cần
svg mặc định off hoặc sanitize
```

---

# 141. SECURITY — HTML EDITOR

Editor có HTML mode không đồng nghĩa trusted HTML.

Phải sanitize server-side.

---

# 142. SECURITY — CREDENTIALS

Encrypt:

```text
WordPress Application Password
Google refresh token
API keys
```

Never:

```text
return plaintext after save
```

---

# 143. FRONTEND SECRET RULE

Frontend chỉ nhận:

```text
credential_configured: true
masked_value: ****1234
```

Không nhận secret.

---

# 144. DELETE CONFIRM WORDING

Không dùng generic:

```text
Bạn có chắc không?
```

Dùng:

```text
Xóa bài "Cách nuôi cá cảnh ở văn phòng"?

Bài sẽ được chuyển vào thùng rác CRM.
Bài trên website không bị xóa.

[Hủy] [Xóa]
```

---

# 145. UTF-8 / TIẾNG VIỆT — NGUYÊN TẮC BẮT BUỘC

Toàn bộ source và data text:

```text
UTF-8
```

Không dùng:

```text
ANSI
Windows-1258
Latin-1
```

Không dùng encode/decode hack để "sửa tiếng Việt".

---

# 146. VS CODE — SETTINGS

Tạo:

```text
.vscode/settings.json
```

Đề xuất:

```json
{
  "files.encoding": "utf8",
  "files.autoGuessEncoding": false,
  "files.eol": "\n",
  "editor.formatOnSave": true
}
```

Lưu ý:

```text
files.autoGuessEncoding=false
```

giúp VSCode không tự đoán nhầm encoding của file source mới.

---

# 147. EDITORCONFIG

Tạo `.editorconfig`:

```ini
root = true

[*]
charset = utf-8
end_of_line = lf
insert_final_newline = true
trim_trailing_whitespace = true

[*.md]
trim_trailing_whitespace = false
```

---

# 148. GIT ATTRIBUTES

`.gitattributes`:

```gitattributes
* text=auto

*.py   text eol=lf
*.js   text eol=lf
*.jsx  text eol=lf
*.ts   text eol=lf
*.tsx  text eol=lf
*.json text eol=lf
*.md   text eol=lf
*.yml  text eol=lf
*.yaml text eol=lf
```

CRLF/LF warning không phải lỗi Unicode tiếng Việt.

Không sửa lỗi tiếng Việt bằng cách đổi line ending.

---

# 149. PYTHON UTF-8

Python 3 source mặc định UTF-8.

Khi đọc/ghi file text, viết rõ:

```python
Path(path).read_text(encoding="utf-8")
Path(path).write_text(text, encoding="utf-8")
```

Hoặc:

```python
with open(path, "r", encoding="utf-8") as f:
    ...
```

Không:

```python
open(path)
```

cho các workflow quan trọng nếu environment có thể khác nhau.

---

# 150. JSON UTF-8

Khi tự serialize JSON trong Python:

```python
json.dumps(data, ensure_ascii=False)
```

Nếu export file:

```python
json.dump(data, f, ensure_ascii=False, indent=2)
```

File mở:

```text
encoding=utf-8
```

---

# 151. FASTAPI RESPONSE

FastAPI/JSON phải giữ Unicode.

Không manually:

```text
latin1 encode/decode
```

Header HTML/text nếu custom response:

```text
Content-Type: text/html; charset=utf-8
```

---

# 152. NEXT.JS UTF-8

Source `.ts/.tsx/.json/.md`:

```text
UTF-8
```

Khi Node ghi file:

```javascript
await fs.writeFile(path, text, "utf8")
```

Không chuyển Buffer qua encoding không rõ.

---

# 153. HTML

Đảm bảo document có:

```html
<meta charSet="utf-8" />
```

Next.js thường xử lý, nhưng template custom không được xóa.

---

# 154. POSTGRESQL UTF-8

Kiểm tra:

```sql
SHOW server_encoding;
SHOW client_encoding;
```

Expected:

```text
UTF8
UTF8
```

Database mới phải tạo UTF8.

Không migrate text qua CSV ANSI.

---

# 155. DATABASE TEXT TYPE

Dùng:

```text
TEXT
VARCHAR
JSONB
```

PostgreSQL Unicode-aware.

Không cắt text theo byte.

Validation length nên theo character/business rule.

---

# 156. DOCKER UTF-8

Backend container env đề xuất:

```text
LANG=C.UTF-8
LC_ALL=C.UTF-8
PYTHONUTF8=1
```

Không phụ thuộc Windows host locale.

---

# 157. WINDOWS TERMINAL

Nếu console hiển thị lỗi:

PowerShell:

```powershell
chcp 65001
```

hoặc:

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
```

Nhưng:

```text
terminal encoding ≠ file encoding
```

`chcp 65001` không tự sửa file đã hỏng.

---

# 158. UNICODE NORMALIZATION

User input có thể dùng Unicode composition khác nhau.

Normalize cho:

```text
slug generation
duplicate title comparison
search normalization
```

Nên dùng:

```text
Unicode NFC
```

Không normalize content HTML phá formatting.

---

# 159. VIETNAMESE SLUG

Example:

```text
"Cách nuôi cá cảnh ở văn phòng"
↓
"cach-nuoi-ca-canh-o-van-phong"
```

Handle:

```text
đ → d
Đ → d
```

Slug function có unit test.

Không làm mất title gốc.

---

# 160. TEST CHUỖI TIẾNG VIỆT

Golden string:

```text
Tiếng Việt đầy đủ:
ă â ê ô ơ ư đ
Ă Â Ê Ô Ơ Ư Đ
á à ả ã ạ
ấ ầ ẩ ẫ ậ
ế ề ể ễ ệ
ố ồ ổ ỗ ộ
ớ ờ ở ỡ ợ
ứ ừ ử ữ ự
"Thủy Sinh LiTi – Cá cảnh phong thủy ở Hải Phòng"
```

Roundtrip test:

```text
Frontend
↓
FastAPI
↓
PostgreSQL
↓
FastAPI
↓
Frontend
```

Expected exact same string.

---

# 161. TEST UTF-8 EXPORT/IMPORT

Export JSON:

```text
Vietnamese article
emoji
HTML
```

Import lại.

Expected:

```text
exact semantic content
no mojibake
```

---

# 162. MOJIBAKE KHÔNG ĐƯỢC FIX MÙ

Ví dụ text hỏng:

```text
Tiáº¿ng Viá»‡t
```

Không chạy bulk:

```python
text.encode(...).decode(...)
```

trên toàn repo.

Procedure:

```text
1. xác định file/source gốc
2. xác định encoding thật
3. backup
4. convert targeted file
5. diff
6. test Vietnamese
```

Nếu source đã mất byte gốc:

```text
restore từ Git/backup
```

---

# 163. DATABASE EXISTING MOJIBAKE

Không UPDATE toàn DB bằng script guess.

Phải:

```text
sample rows
identify exact corruption
backup DB
dry-run transform
verify
transaction
```

---

# 164. LOGGING UTF-8

Log JSON/Text:

```text
UTF-8
```

Không log HTML content toàn bài mặc định.

Tránh terminal logger convert sai charset.

---

# 165. CSV

Nếu export CSV cho Excel Windows:

Có 2 mode:

```text
UTF-8
UTF-8 BOM
```

CSV dành cho Excel có thể chọn BOM.

Source code/Markdown:

```text
UTF-8 không BOM
```

---

# 166. TEST SUITE UTF-8

Bắt buộc có test:

```text
create article Vietnamese
edit Vietnamese
autosave Vietnamese
version Vietnamese
sync mock Vietnamese
JSON export/import Vietnamese
slug Vietnamese
category Vietnamese
media alt Vietnamese
product Vietnamese
```

---

# 167. V3 FILE STRUCTURE BACKEND

Đề xuất thêm:

```text
backend/app/
├── api/v1/endpoints/
│   ├── dashboard.py
│   ├── projects.py
│   ├── articles.py
│   ├── products.py
│   ├── media.py
│   ├── taxonomies.py
│   ├── sync.py
│   └── publish.py
│
├── services/
│   ├── projects/
│   ├── content/
│   ├── media/
│   ├── sync/
│   ├── publishers/
│   └── dashboard/
│
├── workers/
│   ├── sync_tasks.py
│   ├── media_tasks.py
│   └── publish_tasks.py
│
└── db/models/
    ├── project.py
    ├── article.py
    ├── article_version.py
    ├── destination.py
    ├── sync_state.py
    ├── media.py
    └── product.py
```

Điều chỉnh theo code repo thật sau audit.

---

# 168. KHÔNG TẠO DUPLICATE MODEL

Trước migration:

```text
search model hiện tại
```

Nếu có:

```text
Website
Site
Project
Article
Post
```

phải map/migrate.

Không tạo `Project2`, `ArticleNew`.

---

# 169. MIGRATION STRATEGY

Mỗi migration:

```text
small
named clearly
reversible where possible
data migration separate from destructive cleanup
```

Example:

```text
001_add_project_health_fields
002_add_publishing_destinations
003_add_article_sync_state
004_add_featured_media_reference
```

---

# 170. BACKWARD COMPATIBILITY

Existing WordPress flow phải vẫn hoạt động sau refactor.

Before merge:

```text
old WP connection
old post list
old article editor
old publish
```

có regression tests.

---

# 171. FEATURE FLAGS

V3 features có thể bật dần:

```text
V3_PROJECT_SIDEBAR
V3_NEW_EDITOR
V3_SYNC_ENGINE
V3_PRODUCTS
V3_REMOTE_MEDIA
```

Giúp rollout không phá production.

---

# 172. PHASE V3-0 — AUDIT

Tasks:

```text
V3-001 Read full repo
V3-002 Run current app
V3-003 Capture current routes
V3-004 Capture DB models
V3-005 Capture WordPress/Blogger publisher code
V3-006 Capture editor implementation
V3-007 Capture sync logic
V3-008 List reusable components
V3-009 List technical debt blocking V3
V3-010 Create CURRENT_V3_BASELINE.md
```

Output:

```text
files keep
files modify
files create
migrations
tests
```

Không code UI lớn trước audit.

---

# 173. PHASE V3-1 — UTF-8 BASELINE

Tasks:

```text
V3-011 Add .editorconfig
V3-012 Add .gitattributes
V3-013 Add VSCode UTF-8 settings
V3-014 Check Postgres encoding
V3-015 Add UTF-8 roundtrip tests
V3-016 Add Vietnamese slug test
V3-017 Audit suspicious mojibake
```

Checkpoint:

```text
Vietnamese text passes source/API/DB/UI roundtrip
```

---

# 174. PHASE V3-2 — PROJECT NAVIGATION

Tasks:

```text
V3-018 Project list API
V3-019 Project health fields
V3-020 Project Sidebar
V3-021 Project search
V3-022 Pin/favorite
V3-023 Project route shell
V3-024 Project summary API
V3-025 Project header
V3-026 Project KPI cards
```

Checkpoint:

```text
Dashboard → select project → project overview
```

---

# 175. PHASE V3-3 — DASHBOARD

Tasks:

```text
V3-027 Dashboard summary API
V3-028 KPI cards
V3-029 Recent content query
V3-030 Recent content table
V3-031 Thumbnails fallback
V3-032 Status badges
V3-033 View/Edit/Delete actions
V3-034 Recent products switch
```

Checkpoint:

```text
Dashboard loads without N+1
```

---

# 176. PHASE V3-4 — CONTENT LIST

Tasks:

```text
V3-035 Posts list
V3-036 Pages list
V3-037 Search
V3-038 Filters
V3-039 Pagination
V3-040 Sync status
V3-041 Row actions
V3-042 Bulk select
```

Checkpoint:

```text
Project with 100+ posts usable
```

---

# 177. PHASE V3-5 — EDITOR CORE

Tasks:

```text
V3-043 Audit/reuse editor
V3-044 Title
V3-045 Slug
V3-046 WYSIWYG
V3-047 HTML mode
V3-048 Excerpt
V3-049 Autosave
V3-050 Dirty state
V3-051 Local save
V3-052 Preview
```

Checkpoint:

```text
Open existing article
edit Vietnamese
save
reload
content exact
```

---

# 178. PHASE V3-6 — EDITOR SIDEBAR

Tasks:

```text
V3-053 Publish panel
V3-054 Category
V3-055 Tags/labels
V3-056 Featured image
V3-057 SEO fields
V3-058 Schedule
V3-059 Destination selector
```

Checkpoint:

```text
full edit without leaving page
```

---

# 179. PHASE V3-7 — MEDIA

Tasks:

```text
V3-060 Media browser
V3-061 Single upload
V3-062 Multi upload
V3-063 Insert image
V3-064 Thumbnail replace
V3-065 Image validation
V3-066 WebP/resize optional
V3-067 Zip import hardened
V3-068 Media references
```

Checkpoint:

```text
upload → insert → save → preview
```

---

# 180. PHASE V3-8 — VERSIONING

Tasks:

```text
V3-069 Article versions
V3-070 Version list
V3-071 Compare
V3-072 Restore
V3-073 Version before sync overwrite
V3-074 Version before AI regenerate
```

Checkpoint:

```text
no destructive edit without recovery
```

---

# 181. PHASE V3-9 — SYNC ENGINE

Tasks:

```text
V3-075 Sync state model
V3-076 Remote hash/update metadata
V3-077 Quick project sync
V3-078 Full sync
V3-079 Article sync
V3-080 Conflict detect
V3-081 Conflict UI
V3-082 Conflict resolve
V3-083 Sync progress
V3-084 Partial failure report
```

Checkpoint:

```text
remote changed ≠ silent overwrite
```

---

# 182. PHASE V3-10 — TOPIC MANAGER

Tasks:

```text
V3-085 Topic list
V3-086 Two-pane workspace
V3-087 Select topic
V3-088 AI write one
V3-089 Write all batch
V3-090 Save draft CRM
V3-091 Generation status
V3-092 Duplicate title status
```

---

# 183. PHASE V3-11 — PRODUCTS

Only if capability exists.

Tasks:

```text
V3-093 Product capability detect
V3-094 Product list
V3-095 Product editor
V3-096 Product media
V3-097 Product taxonomy
V3-098 Product sync
V3-099 Product publish
```

If unavailable:

```text
skip phase
```

---

# 184. PHASE V3-12 — PUBLISH INTEGRATION

Tasks:

```text
V3-100 Generic destination selector
V3-101 Draft
V3-102 Publish now
V3-103 Schedule
V3-104 Update remote
V3-105 Idempotency
V3-106 Retry
V3-107 Publish logs
```

Support:

```text
WordPress
Blogger
```

---

# 185. PHASE V3-13 — HARDENING

Tasks:

```text
V3-108 XSS audit
V3-109 HTML sanitizer tests
V3-110 SSRF audit
V3-111 Media security
V3-112 Credential security
V3-113 Delete safety
V3-114 Auth/ownership
V3-115 Rate limit sensitive routes
```

---

# 186. PHASE V3-14 — PERFORMANCE

Tasks:

```text
V3-116 Query audit
V3-117 Remove N+1
V3-118 Aggregate count optimization
V3-119 Pagination indexes
V3-120 Lazy thumbnails
V3-121 Editor render profiling
V3-122 Sync batching
```

Do not optimize without measurements.

---

# 187. PHASE V3-15 — E2E

Flows:

```text
Dashboard
→ Project
→ Posts
→ Edit
→ Upload thumbnail
→ Category
→ Save
→ Preview
→ Publish
```

Sync flow:

```text
Remote post changed
→ sync
→ conflict
→ compare
→ choose version
→ save
```

Vietnamese flow:

```text
Create Vietnamese title/content/category
→ save
→ reload
→ publish mock
→ sync back
→ exact Unicode
```

---

# 188. ACCEPTANCE — DASHBOARD

PASS:

```text
KPI loads
recent posts show project
thumbnail
title
status
actions

no broken image
no N+1
```

---

# 189. ACCEPTANCE — PROJECT SIDEBAR

PASS:

```text
list projects
search
select
active highlight
scroll
pin optional
route persistence
```

---

# 190. ACCEPTANCE — PROJECT OVERVIEW

PASS:

```text
Project header
domain
sync
settings
new post
product capability

post/page/product/category counters
tabs
```

---

# 191. ACCEPTANCE — POSTS LIST

PASS:

```text
thumbnail
title
slug
SEO field
publish status
sync status
date
view/edit/delete
pagination
filter
search
```

---

# 192. ACCEPTANCE — EDITOR

PASS:

```text
edit title
edit HTML content
WYSIWYG
HTML mode
insert image
replace thumbnail
excerpt
category
tags
SEO
save local
preview
publish controls
```

Vietnamese exact after reload.

---

# 193. ACCEPTANCE — AUTOSAVE

PASS:

```text
type
wait
autosave
reload
data preserved
```

Network failure:

```text
show autosave error
retain editor buffer
```

---

# 194. ACCEPTANCE — VERSIONING

PASS:

```text
manual save creates checkpoint
sync overwrite creates backup
restore works
compare available
```

---

# 195. ACCEPTANCE — SYNC

PASS:

```text
sync job background
progress visible
remote ID preserved
no duplicate
changed detection
conflict not overwritten
partial failure reported
```

---

# 196. ACCEPTANCE — MEDIA

PASS:

```text
single upload
multi upload
invalid type rejected
thumbnail change
insert image
alt text
media reference
safe delete
```

---

# 197. ACCEPTANCE — PRODUCT

If enabled:

```text
list
create
edit
image
category
save
sync
publish
```

If unsupported:

```text
UI hides/disables cleanly
```

---

# 198. ACCEPTANCE — UTF-8

PASS exact string:

```text
"Thủy Sinh LiTi – Cá cảnh phong thủy ở Hải Phòng"
```

through:

```text
editor
autosave
API
DB
API
page reload
JSON export
JSON import
mock sync
logs
```

Không có:

```text
Thá»§y
Háº£i
Viá»‡t
```

---

# 199. DEFINITION OF DONE V3

Feature chỉ DONE khi:

```text
backend implemented
frontend implemented

validation
loading state
empty state
error state

migration nếu cần
indexes nếu cần

logs
audit nếu consequential

unit tests
integration tests
E2E nếu workflow chính

Vietnamese/UTF-8 tested

no secret
no destructive overwrite
no duplicate remote object

docs updated
code review
fresh verification
```

---

# 200. CHECKPOINTS

```text
Checkpoint A
UTF-8 baseline + Project navigation

Checkpoint B
Dashboard + Project Overview

Checkpoint C
Posts/Pages list + Full Editor

Checkpoint D
Media + Thumbnail + Categories + SEO

Checkpoint E
Versioning + Safe Sync

Checkpoint F
Topic Manager + AI workflow

Checkpoint G
Products if supported

Checkpoint H
WordPress/Blogger publish integration

Checkpoint I
Security + Performance + E2E

Checkpoint J
Production-ready V3
```

Không qua checkpoint khi core flow đang broken.

---

# 201. PRIORITY MVP V3

Nếu muốn ra bản dùng được nhanh nhất, code theo thứ tự:

```text
P0
Project Sidebar
Dashboard
Project Overview

P0
Posts List
Full Article Editor
Autosave
Thumbnail
Category
Save Local

P0
Sync single article
Sync whole project
Conflict protection

P0
WordPress/Blogger publish existing flow

P1
Media Library
Version History
Topic Manager

P1
Products

P2
Bulk actions
Advanced SEO
Remote media automation
Advanced analytics
```

---

# 202. FILES ƯU TIÊN AUDIT TRƯỚC KHI CODE

Agent phải tìm thực tế trong repo:

```text
frontend layout
sidebar
dashboard
website/project pages
post list
post editor
media upload
category selector

FastAPI routers
project/site models
article/post models
WordPress client
Blogger client
Celery publish tasks
sync tasks

database migrations
docker-compose
.env.example
```

Không đoán filename nếu repo hiện tại khác.

---

# 203. PROMPT KHỞI ĐỘNG CHO VS CODE / CODE AGENT

Copy:

```text
Bạn đang nâng cấp project hiện tại theo file update-tool-v3.md.

QUY TẮC:

1. Đọc toàn bộ update-tool-v3.md trước khi code.
2. Đọc plan gốc của project để không phá kiến trúc hiện tại.
3. Không rewrite project từ đầu.
4. Audit code thực tế trước.
5. Tạo CURRENT_V3_BASELINE.md.
6. Liệt kê:
   - file giữ nguyên;
   - file sửa;
   - file tạo;
   - migration;
   - test.
7. Code theo phase V3, không làm random.
8. Sau mỗi task nhỏ chạy test liên quan.
9. Không hard-code secret.
10. Không publish ngầm khi Save.
11. Không overwrite remote/local khi có conflict chưa resolve.
12. Không tạo duplicate remote post khi retry.
13. Toàn bộ source/text dùng UTF-8.
14. Không dùng encode/decode hack để sửa tiếng Việt.
15. Phải test chuỗi tiếng Việt qua Frontend → API → PostgreSQL → API → Frontend.
16. Không đổi line ending để sửa lỗi Unicode.
17. Không báo DONE nếu chưa có verification mới.

BẮT ĐẦU:

- Audit repository.
- Run baseline.
- Kiểm tra encoding.
- Kiểm tra database UTF8.
- Kiểm tra editor hiện tại.
- Kiểm tra project/website models.
- Kiểm tra WordPress/Blogger publish modules.
- Sau đó thực hiện Phase V3-0.
```

---

# 204. GỢI Ý UX BỔ SUNG NÊN LÀM

Các tính năng nhỏ nhưng rất hữu ích:

```text
1. Command/Search nhanh project
2. Pin project
3. Recently opened projects
4. Autosave indicator
5. "Open on website" link
6. Duplicate article
7. Copy slug
8. Copy public URL
9. Version compare
10. Conflict center
11. Sync report
12. Media usage counter
13. Keyboard Ctrl+S
14. Sticky publish sidebar
15. Sticky table header
16. Empty states có CTA
17. Filter lưu theo URL
18. Remember last selected project
```

---

# 205. GỢI Ý LOGIC QUAN TRỌNG

## 205.1 Không coi "Đã xuất bản" = "Đã đồng bộ"

Ví dụ:

```text
Bài đã xuất bản
nhưng user sửa trên website
```

Status:

```text
PUBLISHED
REMOTE_CHANGED
```

Đây là hai state khác nhau.

---

## 205.2 Không coi local Editor là bản sao tạm

CRM local là nơi user có thể:

```text
edit
version
preview
AI rewrite
prepare publish
```

Remote là destination.

---

## 205.3 Sync không được đồng nghĩa overwrite

Sync:

```text
compare
detect
resolve
apply
```

không phải:

```text
fetch → replace
```

---

## 205.4 Thumbnail và inline image khác nhau

```text
featured_media_id
```

khác:

```text
content inline images
```

Không lấy ảnh đầu tiên làm thumbnail nếu user đã chọn explicit thumbnail.

---

## 205.5 Save và Publish tuyệt đối tách riêng

```text
Ctrl+S
→ save local

Publish
→ explicit button
```

---

# 206. FINAL TARGET UI

## Global Dashboard

```text
Tổng quan CRM

[Total Projects] [Active] [Offline] [Need Sync]

Bài viết gần đây

Project | Thumbnail + Title | Status | Updated | Actions
```

## Project View

```text
← Danh sách dự án

Thang máy BVM
thangmaybvm.com

[Đồng bộ dữ liệu]
[Sửa cấu hình]
[+ Viết bài mới]
[+ Thêm sản phẩm]

[Posts] [Pages] [Products] [Category] [Product Category]

Topic Manager | Posts | Pages | Products | Categories | Media | Logs
```

## Article List

```text
Thumbnail + Title
SEO Title / Keyword
Publish Status
Sync Status
Date
Sync | Edit | View | Delete
```

## Editor

```text
Title

Rich Editor
Visual | HTML | Preview

Excerpt

SEO

Right Sidebar:
Publish
Category
Tags
Featured Image
Destination
Schedule

[Save Local]
[Draft]
[Publish]
[Schedule]
```

---

# 207. KẾT LUẬN

V3 không chỉ là "đổi giao diện".

V3 cần trở thành:

```text
MULTI-PROJECT CONTENT CRM
        +
FULL ARTICLE EDITOR
        +
SAFE SYNC ENGINE
        +
MEDIA MANAGER
        +
AI TOPIC WORKSPACE
        +
MULTI-PUBLISHER CONTROL
```

Kiến trúc cuối:

```text
PROJECT
   │
   ├── Local Content Database
   │       ├── Posts
   │       ├── Pages
   │       ├── Products
   │       ├── Media
   │       └── Versions
   │
   ├── AI Content Pipeline
   │
   ├── Sync Engine
   │
   └── Publishing Destinations
           ├── WordPress
           └── Blogger
```

Ưu tiên cao nhất khi code:

```text
1. Không mất dữ liệu
2. Không lỗi tiếng Việt
3. Không tạo bài remote trùng
4. Không publish ngoài ý muốn
5. Không overwrite conflict
6. Editor dùng ổn với bài dài + ảnh
7. Quản lý nhiều dự án nhanh
8. Trạng thái rõ ràng
9. Mỗi action có log
10. Có test trước khi coi DONE
```

**Đây là source plan V3 cho việc triển khai UI/UX + backend logic trong VS Code.**
