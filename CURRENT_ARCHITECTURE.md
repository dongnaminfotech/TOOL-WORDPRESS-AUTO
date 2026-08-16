# CURRENT ARCHITECTURE AUDIT (Phase 0)

**Date:** 2026-08-14  
**Source Baseline:** `sentu1993/autoblogger` (fork baseline)

## 1. System Overview
The base project is an automated RSS/News-to-CMS posting engine structured with:
- **Backend:** FastAPI (Python 3.10+)
- **Database:** PostgreSQL with SQLModel / SQLAlchemy ORM
- **Async Workers:** Celery with Redis broker
- **Frontend:** Next.js (React / Tailwind CSS)
- **Containerization:** Docker & Docker Compose (`db`, `redis`, `backend`, `worker`, `frontend`)

## 2. Models & Schema Audit
Currently present models in `backend/app/db/models.py`:
- `User`: User accounts.
- `Project`: Project workspaces linked to CMS credentials (`cms_type`, `cms_credentials`).
- `Source`: Ingestion targets (`RSS`, `NEWS_API`).
- `GenerationSettings`: Single AI settings per project (hardcoded `ai_provider` string + `encrypted_ai_api_key`).
- `Schedule`: Interval / Days / Cron post scheduling.
- `Post`: Basic post status (`PENDING`, `GENERATED`, `PUBLISHED`, `FAILED`) and stored HTML.

### Gaps / Code to replace or upgrade:
1. **AI Provider Management**: Replace single hardcoded `GenerationSettings.encrypted_ai_api_key` with dedicated `AIProvider` model supporting:
   - Configurable `base_url` (OpenAI-compatible)
   - Primary text model, fallback text model, image model
   - Encrypted API key
   - Connection/Text/Image test status flags
2. **Article & Job Lifecycle**: Replace simplistic `Post` model with:
   - `Batch` (groups jobs, e.g., Title list batch)
   - `Job` (tracks input source: `KEYWORD`, `URL`, `TITLE_LIST` & stage execution)
   - `Article` (rich content metadata, versions, `READY` state gate, local image refs)
   - `JobLog` & `AIRunAudit` (stage execution logs, prompt/token usage audit)
3. **WordPress Integration**: Separate generic `cms_credentials` into dedicated `WordPressSite` and `PublishTarget` models with support for `LOCAL_ONLY`, `DRAFT`, `PUBLISH_NOW`, `SCHEDULE`, `PENDING_REVIEW`.
4. **Media Asset System**: New `MediaAsset` table storing local file paths, `b64_json` decode metadata, dimensions, and mime types.

## 3. Worker & Tasks Audit
Current tasks in `backend/app/worker/tasks.py`:
- Simple RSS fetch -> AI generation -> CMS publishing in one monolithic task flow.

### Planned Architecture:
- Stage-isolated Celery tasks with independent retries (`stage_research`, `stage_outline`, `stage_write`, `stage_image`, `stage_publish`).
- Failed image stage does not abort generated article.
- Article state moves to `READY` before user-triggered or scheduled publish.

## 4. Retained Baseline Components
- FastAPI routing pattern and dependencies (`app/api/v1/`).
- Celery + Redis worker configuration (`app/worker/celery_app.py`).
- SQLModel database session & connection pattern (`app/db/session.py`).
- Security / password hashing utilities (`app/core/security.py`).
- Next.js UI structure (`frontend/`).

---
