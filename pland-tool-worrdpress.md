# PLAN TOOL WORDPRESS AI CONTENT

**File:** `pland-tool-worrdpress.md`  
**Phiên bản kế hoạch:** 1.0  
**Ngày cập nhật:** 2026-08-14  
**Mục tiêu:** Fork và phát triển từ `sentu1993/autoblogger` thành một công cụ AI Content + AI Image + Queue + WordPress Automation hoàn chỉnh.

---

## 0. NGUYÊN TẮC BẮT BUỘC CHO CODE AGENT / VBEE

Đây là tài liệu đặc tả chính thức của dự án. Khi code phải tuân thủ các nguyên tắc sau:

1. Không viết lại toàn bộ project từ đầu nếu module trong repo gốc vẫn dùng được.
2. Giữ stack chính của `sentu1993/autoblogger`:
   - Backend: FastAPI / Python.
   - Database: PostgreSQL + SQLModel.
   - Queue: Celery + Redis.
   - Frontend: Next.js + Tailwind CSS.
   - Deploy: Docker / Docker Compose.
3. Không hard-code API key, WordPress password, secret hoặc token trong source.
4. Không hard-code URL AI ở nhiều file; tất cả lấy từ cấu hình `AI Provider`.
5. Remote AI phải hoạt động theo cơ chế OpenAI-compatible và có lớp adapter.
6. Ảnh AI:
   - gọi remote endpoint;
   - nhận `b64_json`;
   - decode;
   - validate;
   - chỉ lưu local;
   - KHÔNG tự upload WordPress trong V1.
7. Không được làm mất nội dung đã hoàn thành khi bước sau lỗi.
8. Mỗi stage của pipeline phải có status và log riêng.
9. Bất kỳ feature lớn nào cũng phải có test.
10. Không commit `.env`, API key hoặc Application Password.
11. Mỗi phase phải chạy được end-to-end trước khi chuyển phase tiếp theo.
12. Không sửa schema production trực tiếp; dùng migration.
13. Không để Celery task gọi task kế tiếp một cách cứng nhắc nếu publish mode chưa yêu cầu.
14. Generate xong phải về trạng thái `READY`, không mặc định `publish`.
15. WordPress publishing phải hỗ trợ Draft / Publish Now / Schedule.
16. Một lỗi Image không được làm mất Article.
17. Một lỗi WordPress không được generate lại Article.
18. JSON là format import/export/backup; PostgreSQL là source of truth.
19. Tất cả timeout, retry, concurrency phải cấu hình được.
20. Phải có acceptance test cho từng workflow chính trước khi coi phase hoàn thành.

---

# 1. REPOSITORY NỀN

## 1.1 Repo chính

GitHub:

https://github.com/sentu1993/autoblogger

Fork repo này làm project chính.

Repo cung cấp nền:

- FastAPI backend.
- PostgreSQL + SQLModel.
- Celery.
- Redis.
- Next.js.
- Tailwind.
- Docker.
- AI content.
- RSS / News ingest.
- WordPress/Webflow/custom CMS publishing.
- Scheduling cơ bản.

## 1.2 Nguyên tắc fork

Không phát triển trực tiếp trên branch `main`.

Tạo:

```text
main
develop
feature/*
fix/*
release/*
```

Ví dụ:

```text
feature/ai-provider
feature/title-list
feature/url-import
feature/image-generation
feature/wordpress-sites
feature/scheduler
```

---

# 2. 3 SKILL / REPO KHUYẾN NGHỊ DÙNG CHO VBEE / CODE AGENT

Các skill này không thay source code ứng dụng. Chúng là workflow/engineering skill giúp coding agent làm đúng spec, kiểm thử và review tốt hơn.

## Skill 1 — Superpowers

GitHub:

https://github.com/obra/superpowers

Nên dùng cho:

- brainstorming trước feature lớn;
- writing plan;
- Test-Driven Development;
- systematic debugging;
- subagent-driven development;
- code review trước merge.

Các skill nên ưu tiên:

```text
test-driven-development
systematic-debugging
requesting-code-review
subagent-driven-development
```

Link TDD:

https://github.com/obra/superpowers/blob/main/skills/test-driven-development/SKILL.md

Link debugging:

https://github.com/obra/superpowers/blob/main/skills/systematic-debugging/SKILL.md

Link code review:

https://github.com/obra/superpowers/blob/main/skills/requesting-code-review/SKILL.md

**Cách áp dụng dự án:**

Mỗi feature:

```text
PLAN
↓
TDD
↓
IMPLEMENT
↓
RUN TEST
↓
CODE REVIEW
↓
INTEGRATION TEST
↓
MERGE
```

---

## Skill 2 — Production-grade Agent Skills

GitHub:

https://github.com/addyosmani/agent-skills

Nên dùng để ép coding agent kiểm tra:

- architecture;
- correctness;
- security;
- performance;
- testing;
- documentation;
- ADR;
- task breakdown.

Các skill quan trọng:

Planning:

https://github.com/addyosmani/agent-skills/blob/main/skills/planning-and-task-breakdown/SKILL.md

Code quality:

https://github.com/addyosmani/agent-skills/blob/main/skills/code-review-and-quality/SKILL.md

Documentation / ADR:

https://github.com/addyosmani/agent-skills/blob/main/skills/documentation-and-adrs/SKILL.md

**Dùng đặc biệt ở các phần:**

```text
Database migration
Credentials
AI API
Celery retry
WordPress publisher
Docker
Production deploy
```

---

## Skill 3 — Next.js Skills

GitHub:

https://github.com/laguagu/claude-code-nextjs-skills

Dùng chủ yếu cho frontend:

- Next.js architecture;
- component organization;
- frontend data flow;
- form handling;
- loading/error states;
- frontend performance;
- AI/web application patterns.

Dùng cho các màn hình:

```text
Setup Wizard
Dashboard
Create Content
Article Editor
Queue
Calendar
AI Provider Settings
WordPress Sites
Media
Logs
```

> Nếu Vbee/code agent không hỗ trợ cài trực tiếp Agent Skills, hãy đọc các `SKILL.md` trên như checklist kỹ thuật trước khi implement mỗi phase.

---

# 3. MỤC TIÊU SẢN PHẨM

Tool phải hỗ trợ ba nguồn content chính.

## 3.1 Keyword

User nhập:

```text
dịch vụ thành lập công ty Bình Dương
```

Tool:

```text
Keyword
↓
Search
↓
Collect sources
↓
Scrape
↓
Research
↓
Outline
↓
Write
↓
SEO
↓
Image prompt
↓
Remote image API
↓
Save local
↓
READY
↓
Draft / Publish / Schedule WordPress
```

---

## 3.2 URL

User dán:

```text
https://example.com/article
```

Các mode:

```text
Summary
Rewrite
Translate
Translate + Rewrite
```

Workflow:

```text
URL
↓
Fetch
↓
Extract main article
↓
Detect language
↓
Extract facts
↓
Translate nếu cần
↓
Research bổ sung tùy setting
↓
Outline
↓
Rewrite
↓
SEO
↓
Image
↓
Save local
↓
READY
```

---

## 3.3 Title List

Textarea:

```text
10 cách SEO WordPress
Cách tăng tốc WordPress
Plugin SEO WordPress tốt nhất
WordPress REST API là gì
```

Tool phải tạo batch:

```text
Batch
├── Job 1
├── Job 2
├── Job 3
└── Job 4
```

Chạy theo thứ tự mặc định từ trên xuống dưới.

Có setting:

```text
Concurrency:
1
2
3
5
```

Default:

```text
2
```

---

# 4. PHẠM VI V1

V1 bắt buộc có:

- Login.
- Project.
- Setup Wizard.
- AI Provider Settings.
- Test AI connection.
- Test Text model.
- Test Image model.
- Keyword input.
- URL input.
- Title List input.
- Content generation.
- Rewrite.
- Translation.
- Research.
- Outline.
- SEO.
- Image prompt.
- Remote image generation.
- Decode `b64_json`.
- Save image local.
- Article Editor.
- Queue.
- Retry.
- Pause/Resume.
- WordPress Sites.
- WordPress Draft.
- WordPress Publish.
- WordPress Schedule.
- Logs.
- JSON Import.
- JSON Export.

Không bắt buộc V1:

- SaaS billing.
- Team roles nâng cao.
- Auto social posting.
- Auto upload AI image lên WordPress.
- Vector DB.
- Semantic search toàn site.
- Analytics nâng cao.

---

# 5. KIẾN TRÚC HỆ THỐNG

```text
                         NEXT.JS FRONTEND
                               │
                               ▼
                            FASTAPI
                               │
          ┌────────────────────┼─────────────────────┐
          │                    │                     │
          ▼                    ▼                     ▼
     POSTGRESQL              REDIS            LOCAL STORAGE
          │                    │               /storage
          │                    │                     │
          │                 CELERY                   │
          │                    │                     │
          │        ┌───────────┼───────────┐         │
          │        ▼           ▼           ▼         │
          │     SEARCH      CONTENT      IMAGE ──────┘
          │        │           │           │
          │        └───────────┴─────┬─────┘
          │                          ▼
          │                    AI PROVIDER
          │                          │
          │                          ▼
          │             REMOTE OPENAI-COMPATIBLE API
          │                          │
          │             ┌────────────┴────────────┐
          │             ▼                         ▼
          │          TEXT API                 IMAGE API
          │             │                         │
          │             ▼                         ▼
          │          CONTENT                   b64_json
          │                                       │
          │                                       ▼
          │                                  Decode Image
          │                                       │
          │                                       ▼
          │                                  Local Storage
          │
          └─────────────────────┬───────────────────────
                                ▼
                           ARTICLE READY
                                │
                ┌───────────────┼────────────────┐
                ▼               ▼                ▼
              DRAFT          PUBLISH          SCHEDULE
                                │
                                ▼
                            WORDPRESS
```

---

# 6. REMOTE AI CONFIGURATION

## 6.1 Base URL mặc định

```text
https://r7l9nre.abc-tunnel.us/v1
```

Không hard-code trong business logic.

Chỉ dùng làm default lúc setup.

## 6.2 API Key

KHÔNG ghi API key thật vào repository.

Setup dùng:

```text
REMOTE_AI_API_KEY=<SECRET>
```

Nếu key đã từng được chia sẻ công khai/chat/log, phải rotate trước production.

## 6.3 Text models mặc định

```text
Primary:
ag/gemini-3.6-flash-high

Alternative / Fallback:
cx/gpt-5.5
```

## 6.4 Image model mặc định

```text
cx/gpt-5.5-image
```

## 6.5 Toàn bộ model phải editable

Không viết:

```python
MODEL = "cx/gpt-5.5"
```

ở nhiều service.

Phải đọc:

```text
provider.text_model
provider.fallback_model
provider.image_model
```

từ database/config.

---

# 7. SETUP WIZARD

Lần đầu truy cập:

```text
/first-run
```

Wizard:

```text
STEP 1
Welcome

STEP 2
Database check

STEP 3
Remote AI Provider

STEP 4
Text Models

STEP 5
Image Model

STEP 6
WordPress

STEP 7
Search Provider

STEP 8
Finish
```

---

## 7.1 AI Provider screen

Fields:

```text
Provider Name
API Type
Base URL
API Key

Text Endpoint
Primary Text Model
Fallback Text Model

Image Endpoint
Image Model

Text Timeout
Image Timeout

Max Retry
Streaming
Active
```

Defaults:

```text
API Type:
OpenAI Compatible

Base URL:
https://r7l9nre.abc-tunnel.us/v1

Text Endpoint:
/chat/completions

Image Endpoint:
/images/generations

Primary:
ag/gemini-3.6-flash-high

Fallback:
cx/gpt-5.5

Image:
cx/gpt-5.5-image

Text Timeout:
120

Image Timeout:
300

Retry:
3
```

---

# 8. TEST API TRONG SETUP

Không cho user lưu provider mà không có lựa chọn test.

## 8.1 Test Connection

Button:

```text
TEST CONNECTION
```

Kiểm tra:

```text
DNS
HTTPS
Endpoint reachable
Authorization
Response parsing
```

Output UI:

```text
API Reachable: YES
Auth: OK
Latency: 420ms
Last Test: ...
```

---

## 8.2 Test Text

Prompt test:

```text
Reply exactly with:
CONTENT_API_OK
```

Test primary và fallback độc lập.

Output:

```text
Model:
ag/gemini-3.6-flash-high

Status:
ONLINE

Response:
CONTENT_API_OK

Latency:
...
```

---

## 8.3 Test Image

Endpoint:

```text
POST {base_url}/images/generations
```

Payload mặc định:

```json
{
  "model": "cx/gpt-5.5-image",
  "prompt": "A minimal blue circle centered on a clean white background",
  "n": 1,
  "size": "auto",
  "quality": "auto",
  "background": "auto",
  "image_detail": "high",
  "output_format": "png"
}
```

Success yêu cầu:

- HTTP success;
- có `data`;
- có `data[0].b64_json`;
- base64 decode thành công;
- Pillow/decoder nhận dạng ảnh hợp lệ;
- file test lưu được local.

Test file:

```text
storage/tests/images/
```

UI preview thumbnail.

---

# 9. AI PROVIDER DATABASE

Table:

```text
ai_providers
```

Fields:

```text
id
name
provider_type

base_url
api_key_encrypted

text_endpoint
image_endpoint

primary_text_model
fallback_text_model
image_model

temperature
max_tokens

text_timeout_seconds
image_timeout_seconds

max_retries

streaming_enabled
is_active

last_connection_test_at
last_connection_test_status
last_connection_error

created_at
updated_at
```

API key:

- encrypted at rest;
- masked when returned frontend;
- never logged;
- never returned plaintext after saving.

---

# 10. AI SERVICE ARCHITECTURE

Directory:

```text
backend/app/services/ai/
├── __init__.py
├── base.py
├── provider.py
├── text_client.py
├── image_client.py
├── response_parser.py
├── retry.py
└── exceptions.py
```

## 10.1 Base interface

Pseudo interface:

```python
class AIProvider:
    async def generate_text(...):
        ...

    async def generate_image(...):
        ...

    async def test_connection(...):
        ...

    async def test_text_model(...):
        ...

    async def test_image_model(...):
        ...
```

Không cho article service tự `requests.post()` trực tiếp.

---

# 11. TEXT GENERATION CONTRACT

Default:

```text
POST
{base_url}/chat/completions
```

Request dạng OpenAI-compatible.

Pseudo:

```json
{
  "model": "<configured_model>",
  "messages": [
    {
      "role": "system",
      "content": "..."
    },
    {
      "role": "user",
      "content": "..."
    }
  ]
}
```

Hệ thống phải hỗ trợ:

```text
application/json
text/event-stream
```

Response parser phải tách khỏi HTTP client.

---

# 12. IMAGE GENERATION CONTRACT

Endpoint:

```text
POST
{base_url}/images/generations
```

Default request:

```json
{
  "model": "cx/gpt-5.5-image",
  "prompt": "...",
  "n": 1,
  "size": "auto",
  "quality": "auto",
  "background": "auto",
  "image_detail": "high",
  "output_format": "png"
}
```

Expected response:

```json
{
  "created": 1786681806,
  "data": [
    {
      "b64_json": "<BASE64>"
    }
  ]
}
```

Không assume response luôn nhỏ.

Phải có:

- request timeout;
- max response safeguards;
- parse error;
- invalid base64 handling;
- empty data handling;
- file validation.

---

# 13. QUY TRÌNH IMAGE MỚI

## 13.1 Bắt buộc

```text
Article
↓
Generate Image Prompt
↓
Remote Image API
↓
Receive b64_json
↓
Decode
↓
Validate image
↓
Generate filename
↓
Save local
↓
Create MediaAsset DB record
↓
READY
```

## 13.2 KHÔNG làm trong V1 image worker

Không:

```text
POST /wp-json/wp/v2/media
```

Không tự upload WordPress.

Không tự set featured_media.

Không dùng localhost image API.

---

# 14. LOCAL IMAGE STORAGE

Root:

```text
storage/articles/
```

Structure:

```text
storage/
└── articles/
    └── 2026/
        └── 08/
            └── article-385/
                ├── featured.png
                ├── content-01.png
                └── content-02.png
```

Hoặc filename SEO:

```text
385-cach-seo-wordpress-featured.png
385-cach-seo-wordpress-01.png
385-cach-seo-wordpress-02.png
```

Không lưu base64 vào PostgreSQL.

DB chỉ lưu metadata/path.

---

# 15. MEDIA ASSET TABLE

```text
media_assets

id
article_id

media_type
position_index

prompt
negative_prompt

provider_id
model

local_path
filename

mime_type
file_size

width
height

alt_text
caption

generation_status
generation_attempts
generation_error

generated_at
created_at
updated_at
```

`media_type`:

```text
featured
content
test
```

---

# 16. IMAGE ERROR RULE

Nếu Article xong nhưng Image lỗi:

Không:

```text
ARTICLE_FAILED
```

Dùng:

```text
READY_WITH_IMAGE_ERROR
```

UI:

```text
Article ✓
SEO ✓
Image ✕

[Retry Image]
```

Retry chỉ chạy image stage.

---

# 17. CONTENT PIPELINE

Không dùng một prompt khổng lồ cho tất cả.

Pipeline:

```text
INPUT
↓
NORMALIZE
↓
RESEARCH
↓
FACT EXTRACTION
↓
OUTLINE
↓
WRITE
↓
SEO
↓
FAQ
↓
SCHEMA
↓
IMAGE PROMPT
↓
IMAGE
↓
QUALITY CHECK
↓
READY
```

Mỗi bước lưu kết quả riêng.

---

# 18. MODEL ROUTING

Settings simple mode:

```text
Use same model for all text tasks
ON/OFF
```

Advanced mode:

```text
Research Model
Outline Model
Writing Model
Rewrite Model
Translation Model
SEO Model
FAQ Model
Schema Model
Image Prompt Model
Image Model
```

Ví dụ preset:

```text
Research:
ag/gemini-3.6-flash-high

Outline:
ag/gemini-3.6-flash-high

Writing:
cx/gpt-5.5

SEO:
ag/gemini-3.6-flash-high

Image:
cx/gpt-5.5-image
```

---

# 19. FALLBACK MODEL

Flow:

```text
Primary model
↓
attempt 1 fail
↓
retry
↓
attempt 2 fail
↓
retry
↓
attempt 3 fail
↓
Fallback model
```

Không restart toàn pipeline.

Ví dụ:

```text
Research ✓
Outline ✓
Writing ✕
```

Chỉ retry:

```text
Writing
```

---

# 20. PROMPT MANAGER

Không hard-code prompt dài trong `ai.py`.

Tables:

```text
prompt_templates
prompt_versions
```

Prompt types:

```text
research
fact_extraction
outline
article
rewrite
translate
seo
faq
schema
featured_image
content_image
quality_check
```

Fields:

```text
id
name
prompt_type
content
model_override
version
is_active
created_at
updated_at
```

UI:

```text
Settings
→ Prompt Manager
```

Functions:

- create;
- edit;
- duplicate;
- restore previous version;
- test prompt;
- enable/disable.

---

# 21. KEYWORD WORKFLOW

Input screen:

```text
Keyword
Language
Country
Number of sources
Article length
Tone
Category
Image count
Project
Target WordPress
Publish mode
```

Options:

```text
Generate Image
Generate SEO
Generate FAQ
Generate Schema
Internal Link
```

Default source count:

```text
5
```

Max configurable.

Pipeline:

```text
Keyword
↓
SearchProvider.search()
↓
URLs
↓
Deduplicate URLs
↓
Scrape
↓
Clean
↓
Research corpus
↓
AI Research
↓
Facts
↓
Outline
↓
Article
↓
SEO
↓
Image prompt
↓
Image API
↓
Local file
↓
Quality Gate
↓
READY
```

---

# 22. SEARCH PROVIDER

Interface:

```python
class SearchProvider:
    async def search(
        keyword: str,
        language: str,
        country: str,
        limit: int
    ):
        ...
```

Directory:

```text
services/search/
├── base.py
├── provider.py
├── serper.py
├── bing.py
├── brave.py
└── custom.py
```

Không khóa tool vào một nhà cung cấp.

Settings:

```text
Search Provider
API Key
Country
Language
Safe Search
Result Limit
```

---

# 23. URL WORKFLOW

Screen:

```text
URL
Mode
Output Language
Research Additional Sources
Generate Image
SEO
FAQ
Schema
```

Modes:

```text
summary
rewrite
translate
translate_rewrite
```

Pipeline:

```text
URL
↓
HTTP fetch
↓
Content extractor
↓
Main text
↓
Language detection
↓
Facts
↓
Optional extra research
↓
Translate if needed
↓
Rewrite
↓
SEO
↓
Image
↓
READY
```

---

# 24. SCRAPER

Directory:

```text
services/scraper/
├── base.py
├── generic.py
├── wordpress.py
├── article_cleaner.py
└── exceptions.py
```

Remove:

```text
nav
footer
sidebar
ads
cookie banners
related widgets
script
style
```

Store:

```text
source_url
source_title
clean_text
detected_language
retrieved_at
content_hash
```

---

# 25. SOURCE / RESEARCH TABLES

```text
article_sources

id
article_id

url
title
publisher

retrieved_at

raw_hash
clean_hash

detected_language

clean_text
status
error
```

Không cần lưu full raw HTML lâu dài nếu không cần.

Có cleanup policy.

---

# 26. TITLE LIST WORKFLOW

Input:

```text
Title 1
Title 2
Title 3
...
```

Parse rule:

- một dòng = một title;
- trim whitespace;
- bỏ dòng rỗng;
- preserve order;
- detect duplicate;
- preview trước khi tạo queue.

Batch model:

```text
input_batches

id
project_id
name
input_type
total_items
processed_items
failed_items
status
concurrency
created_at
started_at
finished_at
```

Jobs giữ:

```text
batch_position
```

Worker mặc định ưu tiên position nhỏ trước.

---

# 27. JOB STATE MACHINE

Các trạng thái:

```text
PENDING
QUEUED

SEARCHING
SCRAPING
RESEARCHING
OUTLINING
WRITING
TRANSLATING
REWRITING
SEO_PROCESSING
GENERATING_IMAGE
QUALITY_CHECKING

READY
READY_WITH_IMAGE_ERROR
NEEDS_REVIEW

SCHEDULED
PUBLISHING
PUBLISHED

PAUSED
FAILED
CANCELLED
```

Không chuyển state tùy tiện.

Mỗi transition phải validate.

---

# 28. CELERY QUEUES

Tách logical queue:

```text
search
scrape
research
content
seo
image
publish
maintenance
```

Task files:

```text
backend/app/workers/
├── celery_app.py
├── search_tasks.py
├── scrape_tasks.py
├── research_tasks.py
├── content_tasks.py
├── seo_tasks.py
├── image_tasks.py
├── publish_tasks.py
└── maintenance_tasks.py
```

---

# 29. RETRY POLICY

Text:

```text
attempt 1
↓
30 sec
attempt 2
↓
120 sec
attempt 3
↓
fallback model
```

Image:

```text
attempt 1
↓
30 sec
attempt 2
↓
120 sec
attempt 3
↓
IMAGE_ERROR
```

WordPress:

```text
attempt 1
↓
5 min
attempt 2
↓
15 min
attempt 3
↓
30 min
FAILED_PUBLISH
```

Retry config phải chỉnh được.

---

# 30. ARTICLE MODEL

```text
articles

id
project_id
batch_id
job_id

input_type
input_value

source_keyword
source_url
source_title

title
slug
excerpt

content_html

language
tone

focus_keyword
secondary_keywords_json

meta_title
meta_description

faq_json
schema_json

category_name
tags_json

seo_score

text_provider_id
writing_model

status

publish_mode
publish_at

created_at
updated_at
```

Không nhét mọi thứ vào một JSON lớn nếu field cần query/filter.

---

# 31. ARTICLE VERSIONING

Table:

```text
article_versions

id
article_id
version_number

title
content_html
meta_title
meta_description
faq_json
schema_json

reason
created_at
```

Regenerate không xóa bản cũ.

Button:

```text
Version History
Restore
Compare
```

---

# 32. QUALITY GATE

Trước READY:

Check:

```text
title exists
slug exists
content exists
minimum word count
no empty placeholder
no accidental ``` fences
no malformed HTML
no empty H2
valid output language
meta title exists
meta description exists
focus keyword exists
no duplicate title in project
```

Nếu image bật:

```text
image exists OR image status explicitly failed
```

Nếu quality score thấp:

```text
NEEDS_REVIEW
```

Không auto publish.

---

# 33. DUPLICATE DETECTION

Tầng 1:

```text
source URL hash
```

Tầng 2:

```text
normalized title similarity
```

Tầng 3 optional:

```text
semantic similarity
```

V1 bắt buộc URL + title duplicate.

Semantic có thể Phase 2.

---

# 34. WORDPRESS SITE MANAGEMENT

Table:

```text
wordpress_sites

id
project_id

name
base_url

username
application_password_encrypted

default_category_id
default_author_id

timezone

verify_ssl
is_active

last_test_at
last_test_status
last_test_error

created_at
updated_at
```

Không dùng password wp-admin chính nếu có thể dùng WordPress Application Password.

---

# 35. TEST WORDPRESS

Button:

```text
TEST CONNECTION
```

Kiểm tra:

```text
base URL
/wp-json/
/wp-json/wp/v2/users/me
posts endpoint
categories endpoint
tags endpoint
```

UI:

```text
Site reachable ✓
Authentication ✓
Post API ✓
Category API ✓
Tag API ✓
```

Không test bằng cách tạo post thật.

---

# 36. WORDPRESS PUBLISH MODES

Modes:

```text
LOCAL_ONLY
DRAFT
PUBLISH_NOW
SCHEDULE
PENDING_REVIEW
```

Mapping:

```text
LOCAL_ONLY
→ không gọi WordPress

DRAFT
→ status=draft

PUBLISH_NOW
→ status=publish

SCHEDULE
→ status=future + date

PENDING_REVIEW
→ status=pending
```

---

# 37. QUY TẮC ẢNH VỚI WORDPRESS

V1:

```text
AI generated image
→ LOCAL ONLY
```

WordPress publisher:

```text
KHÔNG tự gọi /media
KHÔNG tự set featured_media
KHÔNG đưa đường dẫn file local vào HTML WordPress
```

Lý do:

```text
/storage/... trên server tool
```

không phải public WordPress URL.

Nếu Article có local media:

UI chỉ hiển thị:

```text
Local image available
```

Phase sau có thể thêm:

```text
Upload images when publishing:
OFF / ON
```

Nhưng V1 default luôn OFF.

---

# 38. MULTI WORDPRESS

Một Project có nhiều site.

```text
Project
├── Site A
├── Site B
└── Site C
```

Một Article có nhiều publish target.

Table:

```text
publish_targets

id
article_id
wordpress_site_id

publish_mode
publish_at

status

wp_post_id
wp_post_url

attempt_count
last_error

published_at
created_at
updated_at
```

Không lưu duy nhất `article.wp_post_id`.

---

# 39. CATEGORY / TAGS

Khi publish:

```text
AI category name
↓
lookup WP
↓
found → use ID
not found → setting decides
```

Settings:

```text
Unknown Category:
Use default
Create category
Fail and review
```

Tags:

```text
lookup
create if allowed
use ID
```

Cache:

```text
wordpress_taxonomy_cache
```

---

# 40. SCHEDULER

Modes:

## Fixed times

```text
08:00
11:00
14:00
17:00
```

## Interval

```text
30 min
1 hour
2 hours
4 hours
8 hours
```

## Manual timestamp

```text
2026-08-15 08:00
```

Timezone phải lấy từ site/project.

Không assume UTC ở UI.

Lưu UTC trong database, convert UI theo timezone.

---

# 41. JSON EXPORT / IMPORT

PostgreSQL là source of truth.

JSON phục vụ:

```text
backup
migration
batch import
external automation
queue recovery
```

Example:

```json
{
  "version": 1,
  "batch": {
    "name": "wordpress-seo-001",
    "project_id": 1
  },
  "articles": [
    {
      "title": "Cách SEO WordPress",
      "status": "READY",
      "publish_mode": "SCHEDULE",
      "publish_at": "2026-08-15T08:00:00+07:00"
    }
  ]
}
```

Import phải:

- validate schema;
- report invalid rows;
- not partially corrupt DB;
- offer dry-run.

---

# 42. LOGGING

Có 2 loại log.

## Application Log

```text
API
database
worker
redis
http
exception
```

## Job Timeline

Ví dụ:

```text
12:00 Job created
12:00 Search queued
12:01 Search completed: 7 URLs
12:01 Scrape started
12:02 6/7 sources usable
12:03 Research completed
12:03 Outline completed
12:05 Article generated
12:05 SEO completed
12:06 Image generation started
12:07 Image saved
12:07 Quality score: 91
12:07 READY
```

Table:

```text
job_logs

id
job_id
article_id
stage
level
message
metadata_json
created_at
```

Không log secrets.

---

# 43. AI RUN AUDIT

Table:

```text
ai_runs

id
article_id
job_id

task_type

provider_id
model

request_id

status

input_tokens
output_tokens

duration_ms

attempt_number
fallback_used

error_code
error_message

created_at
```

Không lưu API key.

Có thể lưu prompt snapshot nếu setting cho phép.

---

# 44. BACKEND API ROUTES

Versioned API:

```text
/api/v1
```

Routes:

```text
/auth

/projects

/ai-providers
/ai-providers/{id}/test
/ai-providers/{id}/test-text
/ai-providers/{id}/test-image

/prompts

/content/keyword
/content/url
/content/title-list

/batches
/jobs
/queue

/articles
/articles/{id}
/articles/{id}/regenerate
/articles/{id}/regenerate-image
/articles/{id}/versions

/media

/wordpress-sites
/wordpress-sites/{id}/test

/publish-targets
/schedules

/logs

/import
/export
```

---

# 45. API: CREATE KEYWORD JOB

Example:

```text
POST /api/v1/content/keyword
```

Body:

```json
{
  "project_id": 1,
  "keyword": "cách SEO WordPress",
  "language": "vi",
  "country": "VN",
  "source_limit": 5,
  "word_target": 2500,
  "generate_image": true,
  "publish_mode": "LOCAL_ONLY"
}
```

Response:

```json
{
  "job_id": 1001,
  "status": "QUEUED"
}
```

Không chạy synchronous toàn article trong request HTTP.

---

# 46. API: CREATE URL JOB

```text
POST /api/v1/content/url
```

```json
{
  "project_id": 1,
  "url": "https://example.com/article",
  "mode": "translate_rewrite",
  "output_language": "vi",
  "additional_research": true,
  "generate_image": true
}
```

---

# 47. API: TITLE BATCH

```text
POST /api/v1/content/title-list
```

```json
{
  "project_id": 1,
  "titles": [
    "Title A",
    "Title B",
    "Title C"
  ],
  "concurrency": 2,
  "generate_image": true
}
```

Response:

```json
{
  "batch_id": 50,
  "total": 3
}
```

---

# 48. API IMAGE SERVICE

Internal method:

```text
generate_image(article_id, prompt, config)
```

Flow:

```text
load provider
↓
construct endpoint
↓
POST
↓
parse JSON/SSE
↓
get b64_json
↓
decode
↓
validate
↓
save local
↓
create media row
```

Return:

```json
{
  "media_id": 912,
  "local_path": "storage/articles/2026/08/article-385/featured.png",
  "mime_type": "image/png",
  "width": 1536,
  "height": 1024
}
```

---

# 49. FRONTEND SIDEBAR

```text
Dashboard

Create Content
├── Keyword
├── URL
├── Title List
├── RSS
└── News

Articles

Queue

Calendar

Media

WordPress Sites

Projects

AI Providers

Prompts

Logs

Settings
```

---

# 50. DASHBOARD

Cards:

```text
Generated Today
Ready
Scheduled
Published
Failed
API Health
```

Recent Jobs:

```text
Title
Input Type
Stage
Progress
Site
Created
Actions
```

API health:

```text
Remote API         ONLINE
Primary Text       ONLINE
Fallback Text      ONLINE
Image Model        ONLINE
WordPress Site A   ONLINE
```

---

# 51. CREATE CONTENT UI

Tabs:

```text
Keyword
URL
Title List
```

Common settings:

```text
Project
Language
Tone
Length
Text model
Image
WordPress target
Publish mode
Schedule
```

Advanced collapsible:

```text
Research source limit
Prompt preset
SEO options
FAQ
Schema
Internal links
```

---

# 52. QUEUE UI

Columns:

```text
ID
Batch
Title
Input
Stage
Progress
Image
Publish Mode
Target
Schedule
Updated
Actions
```

Actions:

```text
Pause
Resume
Retry
Cancel
Open Article
Retry Image
Publish
```

Filters:

```text
Status
Project
Site
Input Type
Date
Batch
```

---

# 53. ARTICLE EDITOR

Fields:

```text
Title
Slug
Excerpt
Meta Title
Meta Description

Focus Keyword
Secondary Keywords

Content HTML / Rich Editor

FAQ
Schema

Category
Tags

Local Media

SEO Score

Publish Targets
Publish Mode
Schedule
```

Buttons:

```text
Save
Preview
Regenerate Content
Regenerate SEO
Regenerate Image
Send Draft
Publish Now
Schedule
```

---

# 54. MEDIA UI

Grid:

```text
Thumbnail
Article
Type
Model
Resolution
File size
Created
Status
```

Actions:

```text
View
Open article
Regenerate
Delete
```

Delete phải:

- check reference;
- soft delete hoặc confirm;
- remove file safely.

---

# 55. WORDPRESS SITES UI

List:

```text
Site Name
URL
User
Status
Last Test
Posts Published
Actions
```

Add form:

```text
Name
URL
Username
Application Password
Timezone
Default Category
SSL Verify
```

---

# 56. DATABASE TABLES TỔNG

V1:

```text
users

projects

ai_providers

prompt_templates
prompt_versions

search_providers

sources

input_batches

jobs
job_logs

articles
article_versions
article_sources

media_assets

wordpress_sites
wordpress_taxonomy_cache

publish_targets
publish_runs

schedules

ai_runs

app_settings
```

---

# 57. MIGRATIONS

Dùng Alembic hoặc migration mechanism phù hợp với repo.

Rules:

- migration có tên rõ;
- reversible nếu có thể;
- không drop data production vô lý;
- backup trước destructive migration.

---

# 58. DIRECTORY STRUCTURE ĐỀ XUẤT

```text
autoblogger/
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   └── v1/
│   │   │       ├── endpoints/
│   │   │       │   ├── auth.py
│   │   │       │   ├── projects.py
│   │   │       │   ├── ai_providers.py
│   │   │       │   ├── prompts.py
│   │   │       │   ├── keyword.py
│   │   │       │   ├── url_content.py
│   │   │       │   ├── title_batches.py
│   │   │       │   ├── articles.py
│   │   │       │   ├── media.py
│   │   │       │   ├── queue.py
│   │   │       │   ├── wordpress.py
│   │   │       │   ├── schedules.py
│   │   │       │   └── logs.py
│   │   │       └── router.py
│   │   │
│   │   ├── db/
│   │   │   ├── models/
│   │   │   ├── session.py
│   │   │   └── migrations/
│   │   │
│   │   ├── services/
│   │   │   ├── ai/
│   │   │   │   ├── base.py
│   │   │   │   ├── provider.py
│   │   │   │   ├── text_client.py
│   │   │   │   ├── image_client.py
│   │   │   │   ├── response_parser.py
│   │   │   │   └── retry.py
│   │   │   │
│   │   │   ├── search/
│   │   │   ├── scraper/
│   │   │   ├── content/
│   │   │   ├── seo/
│   │   │   ├── translation/
│   │   │   ├── images/
│   │   │   ├── wordpress/
│   │   │   └── quality/
│   │   │
│   │   ├── workers/
│   │   │   ├── celery_app.py
│   │   │   ├── search_tasks.py
│   │   │   ├── scrape_tasks.py
│   │   │   ├── research_tasks.py
│   │   │   ├── content_tasks.py
│   │   │   ├── seo_tasks.py
│   │   │   ├── image_tasks.py
│   │   │   ├── publish_tasks.py
│   │   │   └── maintenance_tasks.py
│   │   │
│   │   ├── security/
│   │   │   ├── encryption.py
│   │   │   └── secrets.py
│   │   │
│   │   ├── core/
│   │   │   ├── config.py
│   │   │   ├── logging.py
│   │   │   └── exceptions.py
│   │   │
│   │   └── main.py
│   │
│   └── tests/
│       ├── unit/
│       ├── integration/
│       └── e2e/
│
├── frontend/
│   ├── app/
│   ├── components/
│   ├── lib/
│   ├── hooks/
│   ├── types/
│   └── tests/
│
├── storage/
│   ├── articles/
│   ├── tests/
│   └── exports/
│
├── docker-compose.yml
├── .env.example
└── README.md
```

---

# 59. DOCKER

Services:

```text
postgres
redis

backend

worker-search
worker-content
worker-image
worker-publish

celery-beat

frontend
```

Development có thể dùng một worker.

Production tách worker theo queue.

Volumes:

```text
postgres_data
local_media_storage
```

---

# 60. ENVIRONMENT

`.env.example`:

```text
APP_ENV=development

DATABASE_URL=
REDIS_URL=

MASTER_ENCRYPTION_KEY=

STORAGE_ROOT=/app/storage

DEFAULT_AI_BASE_URL=https://r7l9nre.abc-tunnel.us/v1
DEFAULT_AI_API_KEY=

DEFAULT_TEXT_MODEL=ag/gemini-3.6-flash-high
DEFAULT_FALLBACK_TEXT_MODEL=cx/gpt-5.5
DEFAULT_IMAGE_MODEL=cx/gpt-5.5-image

TEXT_TIMEOUT_SECONDS=120
IMAGE_TIMEOUT_SECONDS=300

CELERY_DEFAULT_CONCURRENCY=2
```

Không commit `.env`.

---

# 61. SECURITY

Bắt buộc:

```text
Encrypt AI API keys
Encrypt WP Application Password
Mask secrets in frontend
Mask secrets in logs
CSRF strategy if applicable
CORS restricted
Input validation
URL validation
SSRF protection for pasted URL
Request timeouts
File size limits
Content type validation
Rate limits
Authentication
Authorization
```

Đặc biệt URL scraper phải chống SSRF.

Không cho crawl:

```text
127.0.0.1
localhost
169.254.*
private LAN
metadata endpoints
file://
ftp://
```

trừ khi admin explicitly whitelist.

---

# 62. URL FETCH SAFETY

Chỉ allow:

```text
http
https
```

Before fetch:

```text
parse hostname
resolve DNS
reject private IP
reject loopback
reject link-local
limit redirects
repeat validation after redirect
```

Max page size configurable.

---

# 63. IMAGE FILE SAFETY

Sau base64 decode:

- không tin extension;
- detect real image format;
- reject malformed;
- calculate dimensions;
- max pixel count;
- max output file size;
- sanitized filename.

Không thực thi file.

---

# 64. ERROR MODEL

Backend error response:

```json
{
  "error": {
    "code": "AI_IMAGE_INVALID_BASE64",
    "message": "Image API returned invalid base64",
    "retryable": true,
    "request_id": "..."
  }
}
```

Error code groups:

```text
AI_*
SEARCH_*
SCRAPE_*
CONTENT_*
IMAGE_*
WORDPRESS_*
DB_*
QUEUE_*
VALIDATION_*
```

---

# 65. OBSERVABILITY

Log fields:

```text
request_id
job_id
article_id
batch_id
user_id
provider_id
site_id
stage
duration
```

Health endpoints:

```text
/health
/health/db
/health/redis
/health/worker
```

AI test không nên chạy mỗi health check vì tốn quota.

---

# 66. TEST STRATEGY

## Unit

Test:

```text
provider config
encryption
response parsing
base64 image parsing
filename
slug
state transition
retry policy
JSON import validation
WP payload
```

## Integration

```text
FastAPI + test DB
Redis/Celery eager mode
AI mock server
WordPress mock server
storage
```

## E2E

Workflow:

```text
Title
↓
Article
↓
Image
↓
READY
↓
Draft WP
```

---

# 67. AI MOCK SERVER

Không dùng remote paid API cho mọi test.

Tạo mock fixture trả:

Text:

```json
{
  "choices": [
    {
      "message": {
        "content": "CONTENT_API_OK"
      }
    }
  ]
}
```

Image:

```json
{
  "data": [
    {
      "b64_json": "<small valid PNG base64>"
    }
  ]
}
```

Remote endpoint chỉ dùng smoke test/manual test.

---

# 68. ACCEPTANCE TEST — AI SETUP

Pass khi:

- nhập Base URL;
- nhập secret;
- primary test success;
- fallback test success;
- image test success;
- image preview xuất hiện;
- save provider;
- refresh browser;
- key vẫn masked;
- service vẫn dùng được key decrypted backend.

---

# 69. ACCEPTANCE TEST — TITLE LIST

Input 10 title.

Pass khi:

- tạo đúng 10 job;
- thứ tự đúng;
- concurrency đúng;
- mỗi job có log;
- lỗi job 3 không block vĩnh viễn job 4;
- retry job 3 riêng;
- bài xong có Article;
- image local nếu enabled.

---

# 70. ACCEPTANCE TEST — URL

Pass khi:

- URL fetch được;
- main content extracted;
- detect language;
- translate/rewrite;
- output đúng ngôn ngữ;
- source URL lưu;
- source content không bị publish nguyên xi;
- image local;
- READY.

---

# 71. ACCEPTANCE TEST — KEYWORD

Pass khi:

- search trả sources;
- duplicate source bị bỏ;
- scrape thành công tối thiểu threshold;
- research data tạo;
- outline tạo;
- article tạo;
- SEO metadata tạo;
- image local;
- job READY.

---

# 72. ACCEPTANCE TEST — IMAGE

Pass khi:

- request dùng model từ settings;
- request dùng configured URL;
- không hard-code localhost;
- `b64_json` decode;
- image valid;
- local file tồn tại;
- media row tồn tại;
- retry chỉ image khi fail;
- WordPress media endpoint KHÔNG bị gọi.

---

# 73. ACCEPTANCE TEST — WORDPRESS DRAFT

Pass khi:

- article READY;
- choose Draft;
- POST WordPress;
- WP post status draft;
- local AI image không bị tự upload;
- wp_post_id lưu;
- URL/ID lưu;
- timeline log lưu.

---

# 74. ACCEPTANCE TEST — SCHEDULE

Pass khi:

- user chọn timezone;
- chọn local datetime;
- DB lưu canonical time;
- WP nhận future date đúng;
- UI hiển thị lại đúng timezone.

---

# 75. CI CHECKLIST

Mỗi PR:

```text
Backend lint
Backend type check
Backend unit tests

Frontend lint
Frontend type check
Frontend tests

Docker build

Migration check

No secrets scan
```

Không merge nếu fail.

---

# 76. CODING RULES

Backend:

- type hints;
- Pydantic schemas;
- service layer;
- repository/db layer rõ;
- không business logic trong route;
- async HTTP client phù hợp;
- timeout mọi external request;
- structured exceptions.

Frontend:

- typed API client;
- loading state;
- error state;
- empty state;
- no duplicated form logic;
- reusable form fields;
- server/client component boundaries rõ.

---

# 77. PHASE IMPLEMENTATION

## Phase 0 — Fork + Audit

Tasks:

- fork repo;
- build existing repo;
- run Docker;
- list current routes;
- list current models;
- list current Celery tasks;
- identify code to keep;
- identify code to replace;
- write `CURRENT_ARCHITECTURE.md`.

Acceptance:

```text
docker compose up
```

chạy được baseline.

---

## Phase 1 — Database / State Machine

Implement:

- new Article model;
- Batch;
- Job;
- JobLog;
- AIProvider;
- MediaAsset;
- WordPressSite;
- PublishTarget;
- migrations;
- state machine.

Test transitions.

---

## Phase 2 — AI Provider

Implement:

- provider CRUD;
- encryption;
- remote Base URL;
- Text endpoint;
- Image endpoint;
- primary/fallback;
- test connection;
- test text;
- test image.

Acceptance:

Remote image test lưu local.

---

## Phase 3 — Title List FIRST

Làm Title List trước vì dễ test end-to-end.

Implement:

```text
textarea
batch
jobs
content generation
image
READY
```

Chưa cần search.

---

## Phase 4 — URL

Implement:

```text
safe fetch
extract
language
rewrite
translate
image
READY
```

---

## Phase 5 — WordPress

Implement:

```text
site CRUD
credential encryption
test connection
category/tag
draft
publish
schedule
publish target
retry
```

Không upload AI image.

---

## Phase 6 — Keyword Search

Implement:

```text
search provider
scraper
source storage
research
content
image
READY
```

---

## Phase 7 — Editor + Queue + Calendar

Implement:

```text
article editor
versions
queue UI
filters
pause/resume
retry
calendar
```

---

## Phase 8 — Prompt Manager + Quality

Implement:

```text
prompt versioning
SEO scoring
quality gate
duplicate detection
FAQ/schema
```

---

## Phase 9 — Hardening

Implement:

```text
security
SSRF defense
rate limiting
health checks
structured logging
CI
backup
cleanup tasks
```

---

# 78. TASK ORDER CHO VBEE

Không làm ngẫu nhiên.

Thứ tự bắt buộc:

```text
01 Audit repo
02 Run baseline
03 Database migration
04 Job state machine
05 AI Provider table
06 Secret encryption
07 AI Provider API
08 Test Connection
09 Test Text
10 Test Image
11 Image local storage
12 AI Run logging
13 Prompt abstraction
14 Title List API
15 Batch queue
16 Content pipeline
17 Image task
18 READY state
19 Title List UI
20 URL safe fetch
21 URL extraction
22 Rewrite
23 Translation
24 URL UI
25 WordPress Site CRUD
26 WP connection test
27 WP Draft
28 WP Publish
29 WP Schedule
30 PublishTarget
31 Keyword SearchProvider
32 Scraper
33 Research
34 Keyword UI
35 Article Editor
36 Version History
37 Queue UI
38 Calendar
39 JSON Import/Export
40 Quality Gate
41 Security audit
42 E2E test
43 Production Docker
44 Documentation
```

---

# 79. CHECKPOINTS

Sau task 1–10:

```text
AI setup hoạt động
```

Sau task 11–19:

```text
Title List → AI → Image local → READY
```

Sau task 20–24:

```text
URL → Rewrite/Translate → READY
```

Sau task 25–30:

```text
READY → WordPress Draft/Publish/Schedule
```

Sau task 31–34:

```text
Keyword → Research → Article → READY
```

Sau task 35–44:

```text
Production-ready V1
```

Không chuyển checkpoint nếu core flow đang broken.

---

# 80. DEFINITION OF DONE

Một feature chỉ DONE khi:

- source implemented;
- migration nếu cần;
- validation;
- error state;
- retry logic nếu external API;
- logs;
- unit test;
- integration test nếu phù hợp;
- frontend state;
- README/spec update;
- no secrets;
- code review.

---

# 81. FINAL V1 USER FLOW

```text
LOGIN
↓
PROJECT
↓
SETUP AI

Base URL
https://r7l9nre.abc-tunnel.us/v1

API Key
********

Primary
ag/gemini-3.6-flash-high

Fallback
cx/gpt-5.5

Image
cx/gpt-5.5-image

↓
TEST ALL
↓
SAVE
↓

CREATE CONTENT
├── KEYWORD
├── URL
└── TITLE LIST

↓
QUEUE
↓
RESEARCH
↓
OUTLINE
↓
CONTENT
↓
SEO
↓
IMAGE PROMPT
↓
REMOTE IMAGE API
↓
b64_json
↓
DECODE
↓
LOCAL STORAGE
↓
QUALITY CHECK
↓
READY
↓
ARTICLE EDITOR
↓
CHOOSE

LOCAL ONLY
DRAFT
PUBLISH NOW
SCHEDULE

↓
WORDPRESS
↓
LOG RESULT
```

---

# 82. CÁC ĐIỂM KHÔNG ĐƯỢC LÀM SAI

## Sai 1

```text
Generate article → auto publish
```

Đúng:

```text
Generate article → READY → publish decision
```

## Sai 2

Hard-code:

```text
localhost:20128
```

Đúng:

```text
provider.base_url
```

## Sai 3

Hard-code API key.

Đúng:

```text
encrypted secret from DB
```

## Sai 4

Image lỗi → regenerate cả article.

Đúng:

```text
retry image stage only
```

## Sai 5

WP lỗi → generate article mới.

Đúng:

```text
retry publish stage only
```

## Sai 6

Lưu base64 image trong Postgres.

Đúng:

```text
decode → local file
DB → metadata/path
```

## Sai 7

Đưa `/storage/image.png` vào WordPress article.

Đúng:

```text
V1 local media không insert vào WP content
```

## Sai 8

Dùng JSON làm DB.

Đúng:

```text
PostgreSQL source of truth
JSON import/export
```

---

# 83. TÀI LIỆU / GITHUB REFERENCE

## Repo nền

https://github.com/sentu1993/autoblogger

## Engineering workflow

https://github.com/obra/superpowers

## Production engineering skills

https://github.com/addyosmani/agent-skills

## Next.js skills

https://github.com/laguagu/claude-code-nextjs-skills

## Agent Skills tham khảo thêm

https://github.com/anthropics/skills

https://github.com/VoltAgent/awesome-agent-skills

---

# 84. PROMPT KHỞI ĐỘNG CHO VBEE / CODING AGENT

Copy phần này khi bắt đầu code:

```text
Bạn đang phát triển một fork của:
https://github.com/sentu1993/autoblogger

Đọc toàn bộ file:
pland-tool-worrdpress.md

File này là source of truth cho kiến trúc và acceptance criteria.

Yêu cầu:
1. Không viết lại toàn bộ repo nếu module hiện tại dùng được.
2. Trước tiên audit code hiện tại và tạo CURRENT_ARCHITECTURE.md.
3. Chia implementation thành các phase đúng thứ tự trong plan.
4. Mỗi phase phải có test và acceptance check.
5. Không hard-code Base URL/API key/model.
6. Remote AI config phải lấy từ AI Provider settings.
7. Image API nhận b64_json, decode và chỉ lưu local.
8. Không auto upload image lên WordPress ở V1.
9. Generate xong phải READY, không auto publish.
10. WordPress hỗ trợ LOCAL_ONLY, DRAFT, PUBLISH_NOW, SCHEDULE và PENDING_REVIEW.
11. PostgreSQL là source of truth.
12. Celery task phải retry độc lập từng stage.
13. Không mất dữ liệu stage trước khi stage sau lỗi.
14. Không commit secrets.
15. Sau mỗi 2–3 task chạy test và report kết quả.

Trước khi thay đổi code:
- đọc repo hiện tại;
- liệt kê file sẽ giữ;
- liệt kê file sẽ sửa;
- liệt kê file sẽ tạo mới;
- xác định migration cần thiết;
- xác định test cần tạo.

Sau đó bắt đầu Phase 0.
```

---

# 85. KẾT QUẢ CUỐI CÙNG MONG MUỐN

Khi V1 hoàn chỉnh, user có thể:

1. Cài app bằng Docker.
2. Mở Setup Wizard.
3. Cấu hình remote AI endpoint.
4. Test từng model.
5. Thêm WordPress.
6. Test WordPress.
7. Nhập keyword.
8. Dán URL.
9. Dán hàng trăm title.
10. Theo dõi queue.
11. AI research/write/SEO.
12. AI tạo hình remote.
13. Tool decode ảnh về local.
14. Preview/edit Article.
15. Retry riêng từng bước lỗi.
16. Export/import JSON.
17. Gửi bài sang WordPress Draft.
18. Publish ngay.
19. Schedule.
20. Xem log đầy đủ từng bài.

Đó là phạm vi chuẩn để biến `sentu1993/autoblogger` từ một autoblogger mẫu thành một **AI Content Production + WordPress Automation Tool** có kiến trúc đủ sạch để tiếp tục mở rộng.


---

# 86. ĐẶC TẢ CẤU HÌNH BÀI VIẾT & TỐI ƯU HÌNH ẢNH AI (ARTICLE & IMAGE CONFIGURATION)

Màn hình cấu hình: `/article-settings`
API Endpoint: `GET/POST /api/v1/settings/article-config`

## 86.1 Quy tắc sinh ảnh & nén dung lượng (50KB - 200KB)
- **Tự động nén ảnh bằng Pillow (PIL)**: Mọi hình ảnh AI trả về dạng `b64_json` được decode và nén lại dưới định dạng JPEG/WEBP chất lượng cao.
- **Dung lượng mục tiêu**: Đảm bảo mỗi hình ảnh lưu đĩa cục bộ nằm trong khoảng **50KB - 200KB**.
- **Quy tắc số lượng ảnh**:
  - Luôn luôn bắt buộc sinh **1 Hình đại diện Thumbnail** (`featured_image_id`).
  - Nếu `enable_inline_images = True`: Sinh thêm `inline_image_count` hình ảnh cho thân bài viết.
  - Tổng số ảnh sinh = `inline_image_count + 1`.

## 86.2 Quy tắc chèn ảnh ngẫu nhiên trong thân bài
- Vị trí chèn: Ngẫu nhiên giữa các thẻ đoạn văn `<p>` từ **đoạn 3 đến đoạn 15**, cách nhau từ **2 đến 3 thẻ `<p>`**.
- Cấu trúc thẻ HTML chèn:
  ```html
  <figure class="my-8 text-center bg-slate-50 border border-slate-200 rounded-2xl p-4 shadow-sm">
    <img src="http://127.0.0.1:8000/storage/images/..." alt="..." title="..." class="mx-auto rounded-xl shadow-md" style="max-width:100%; width:{image_size}; height:auto;" />
    <figcaption class="text-xs text-slate-500 mt-2 font-medium">Caption mô tả hình ảnh</figcaption>
  </figure>
  ```
- **Kích thước hình**: `1024px` (Rộng), `786px` (Vừa), `500px` (Nhỏ).
- **Tỷ lệ khung hình**: `16:9` (Chữ nhật nằm), `1:1` (Vuông), `9:16` (Chữ nhật dọc).

---

# 87. LOGIC NGHIÊN CỨU TỪ KHÓA MỚI (KEYWORD TOPICS SUGGESTION WORKFLOW)

Màn hình: `/create-content` (Tab Nghiên Cứu Từ Khóa)
API Endpoints:
- `POST /api/v1/jobs/keyword-topics` (Tìm kiếm 5 - 10 chủ đề Hot SEO)
- `POST /api/v1/jobs/keyword` (Đưa các chủ đề đã chọn vào hàng chờ)

## 87.1 Quy trình thực thi
1. Người dùng nhập từ khóa chính (vd: `thành lập công ty Bình Dương`).
2. Bấm **"Tìm Kiếm Chủ Đề Hot (SEO)"** -> AI phân tích và trả về danh sách 5 - 10 tiêu đề bài viết cuốn hút chuẩn SEO.
3. Giao diện hiển thị danh sách dạng Checkbox (`Chọn Tất Cả` / `Bỏ Chọn Tất Cả` / Tích chọn từng bài).
4. Bấm **"Bắt Đầu Viết Bài"** -> Khởi tạo batch job hàng loạt và đưa vào hàng chờ xử lý ngầm.
5. Hiển thị thông báo kèm link bấm trực tiếp: *"Bài viết đã list vào bài viết vào hàng chờ tự động! Bấm [Hàng chờ & Tiến độ](/queue) để xem bài viết"*.

---

# 88. QUY TRÌNH ĐĂNG BÀI WORDPRESS & TỰ ĐỘNG UPLOAD MEDIA

API Endpoint: `POST /api/v1/wordpress-sites/publish`

## 88.1 Upload tự động sang Thư viện Media WordPress
Khi bấm Đăng bài sang WordPress (`Draft`, `Publish Now`, `Schedule`):
1. **Tự động Upload Thumbnail**: Upload file ảnh thumbnail cục bộ sang WordPress REST API (`POST /wp-json/wp/v2/media`), lấy `wp_media_id` và gán vào `payload["featured_media"]`.
2. **Tự động Upload Inline Images**: Quét tất cả các thẻ `<img>` trong thân bài viết, upload file ảnh thực tế sang Thư viện Media WordPress và thay thế toàn bộ URL local thành URL chính thức trên WordPress (`https://domain.com/wp-content/uploads/...`).
3. **Chuẩn hóa Link Bài Viết Cùng Chuyên Mục (Internal Interlinking)**: Quét địa chỉ website của dự án (`WordPressSite.site_url`), chuyển đổi các link bài cùng chuyên mục thành link thực tế trên miền mục tiêu (`https://domain.com/slug-bai-viet.html`).

---

# 89. GIAO DIỆN HẰNG CHỜ & THỐNG KÊ HIGH-TECH (HIGH-TECH QUEUE MONITOR & ANTI-CACHE CSS)

Màn hình: `/queue` và `/`
API Endpoint: `GET /api/v1/jobs/stats`

## 89.1 Bảng thống kê High-Tech
Hiển thị 7 chỉ số thời gian thực:
- `Tổng Số` (Total Jobs)
- `Chờ Xử Lý` (Queued Jobs)
- `Đang Chạy AI` (Processing AI Jobs)
- `Hoàn Thành (READY)` (Ready State Articles)
- `Đã Đăng WP` (Published to WP)
- `Thất Bại` (Failed Jobs)
- `Số Hình Được Tạo` (AI Assets Decoded)

## 89.2 Cơ chế chống Cache CSS (Anti-Cache)
- Cấu hình `generateBuildId` trong `next.config.js` sinh Build ID động mỗi lần build.
- Cấu hình HTTP Header `Cache-Control: no-cache, no-store, must-revalidate, max-age=0` cho file CSS `/_next/static/css/:path*`, ép trình duyệt luôn nạp file CSS mới nhất ngay khi cập nhật giao diện.
- Cơ chế tự động phân loại và ẩn các Model không hỗ trợ sinh văn bản / sinh ảnh từ danh sách Remote Models.
