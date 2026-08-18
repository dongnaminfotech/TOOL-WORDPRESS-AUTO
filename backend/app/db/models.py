# -*- coding: utf-8 -*-
from typing import List, Optional, Dict, Any
from datetime import datetime
from sqlmodel import SQLModel, Field, Relationship, Column, JSON, Text
from enum import Enum


class CMSType(str, Enum):
    WORDPRESS = "wordpress"
    BLOGGER = "blogger"
    WEBFLOW = "webflow"
    CUSTOM = "custom"


class SourceType(str, Enum):
    RSS = "rss"
    NEWS_API = "news_api"


class PostStatus(str, Enum):
    PENDING = "pending"
    GENERATED = "generated"
    PUBLISHED = "published"
    FAILED = "failed"


class AuthMethod(str, Enum):
    NONE = "none"
    API_KEY = "api_key"
    BEARER = "bearer"
    HMAC = "hmac"


class ScheduleType(str, Enum):
    INTERVAL = "interval"
    SPECIFIC_DAYS = "specific_days"
    CRON = "cron"


class IntervalUnit(str, Enum):
    HOURS = "hours"
    DAYS = "days"


class JobSourceType(str, Enum):
    TITLE_LIST = "title_list"
    URL = "url"
    KEYWORD = "keyword"


class JobStatus(str, Enum):
    PENDING = "pending"
    QUEUED = "queued"
    SEARCHING = "searching"
    SCRAPING = "scraping"
    RESEARCHING = "researching"
    OUTLINING = "outlining"
    WRITING = "writing"
    TRANSLATING = "translating"
    REWRITING = "rewriting"
    SEO_PROCESSING = "seo_processing"
    GENERATING_IMAGE = "generating_image"
    QUALITY_CHECKING = "quality_checking"
    READY = "ready"
    READY_WITH_IMAGE_ERROR = "ready_with_image_error"
    NEEDS_REVIEW = "needs_review"
    SCHEDULED = "scheduled"
    PUBLISHING = "publishing"
    PUBLISHED = "published"
    PAUSED = "paused"
    FAILED = "failed"
    CANCELLED = "cancelled"


class ArticleStatus(str, Enum):
    DRAFT = "draft"
    READY = "ready"
    READY_WITH_IMAGE_ERROR = "ready_with_image_error"
    NEEDS_REVIEW = "needs_review"
    PUBLISHED = "published"
    ARCHIVED = "archived"


class PublishMode(str, Enum):
    LOCAL_ONLY = "local_only"
    DRAFT = "draft"
    PUBLISH_NOW = "publish_now"
    SCHEDULE = "schedule"
    PENDING_REVIEW = "pending_review"


class SyncStatus(str, Enum):
    LOCAL_ONLY = "local_only"
    SYNCED = "synced"
    PENDING_SYNC = "pending_sync"
    LOCAL_CHANGED = "local_changed"
    REMOTE_CHANGED = "remote_changed"
    CONFLICT = "conflict"
    ERROR = "error"


class PublishStatus(str, Enum):
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    SUCCESS = "success"
    FAILED = "failed"
    RETRYING = "retrying"


class User(SQLModel, table=True):
    __tablename__ = "users"
    id: Optional[int] = Field(default=None, primary_key=True)
    email: str = Field(unique=True, index=True)
    hashed_password: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

    projects: List["Project"] = Relationship(back_populates="user")


class Project(SQLModel, table=True):
    __tablename__ = "projects"
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id")
    name: str
    cms_type: CMSType = Field(default=CMSType.WORDPRESS)
    cms_credentials: Dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSON))
    description: Optional[str] = None
    primary_domain: Optional[str] = None
    is_pinned: bool = Field(default=False)
    health_status: str = Field(default="healthy")
    health_checked_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    user: User = Relationship(back_populates="projects")
    batches: List["Batch"] = Relationship(back_populates="project")
    jobs: List["Job"] = Relationship(back_populates="project")
    articles: List["Article"] = Relationship(back_populates="project")
    products: List["Product"] = Relationship(back_populates="project")
    categories: List["Category"] = Relationship(back_populates="project")
    wordpress_sites: List["WordPressSite"] = Relationship(back_populates="project")
    blogger_sites: List["BloggerSite"] = Relationship(back_populates="project")
    sources: List["Source"] = Relationship(back_populates="project")
    posts: List["Post"] = Relationship(back_populates="project")
    schedules: List["Schedule"] = Relationship(back_populates="project")


class GenerationSettings(SQLModel, table=True):
    __tablename__ = "generation_settings"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id", unique=True)
    primary_keywords: str
    niche: str
    tone: str = Field(default="professional")
    ai_provider: str = Field(default="openai")
    encrypted_ai_api_key: str


class Schedule(SQLModel, table=True):
    __tablename__ = "schedules"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    schedule_type: str = Field(default=ScheduleType.INTERVAL)
    interval_value: int = Field(default=1)
    interval_unit: str = Field(default=IntervalUnit.DAYS)
    days_of_week: List[int] = Field(default_factory=list, sa_column=Column(JSON))
    publish_times: List[str] = Field(default_factory=list, sa_column=Column(JSON))
    posts_per_run: int = Field(default=1)
    timezone: str = Field(default="UTC")
    cron_expression: Optional[str] = None
    is_active: bool = Field(default=True)
    next_run_time: Optional[datetime] = None
    last_run_time: Optional[datetime] = None

    project: Project = Relationship(back_populates="schedules")


class Source(SQLModel, table=True):
    __tablename__ = "sources"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    type: SourceType = Field(default=SourceType.RSS)
    url: str
    is_active: bool = Field(default=True)

    project: Project = Relationship(back_populates="sources")


class Post(SQLModel, table=True):
    __tablename__ = "posts"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    source_url: str
    generated_title: Optional[str] = None
    status: PostStatus = Field(default=PostStatus.PENDING)
    published_url: Optional[str] = None
    error_log: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

    project: Project = Relationship(back_populates="posts")


class AIProvider(SQLModel, table=True):
    __tablename__ = "ai_providers"
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(default="Default Remote AI")
    base_url: str = Field(default="https://r7l9nre.abc-tunnel.us/v1")
    encrypted_api_key: str
    primary_text_model: str = Field(default="ag/gemini-3.6-flash-high")
    fallback_text_model: str = Field(default="cx/gpt-5.5")
    image_model: str = Field(default="cx/gpt-5.5-image")
    is_active: bool = Field(default=True)
    is_default: bool = Field(default=True)

    status_test_connection: bool = Field(default=False)
    status_test_text: bool = Field(default=False)
    status_test_image: bool = Field(default=False)
    last_tested_at: Optional[datetime] = None

    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class Batch(SQLModel, table=True):
    __tablename__ = "batches"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    name: str
    source_type: JobSourceType
    total_jobs: int = Field(default=0)
    completed_jobs: int = Field(default=0)
    failed_jobs: int = Field(default=0)
    status: str = Field(default="processing")
    created_at: datetime = Field(default_factory=datetime.utcnow)

    project: Project = Relationship(back_populates="batches")
    jobs: List["Job"] = Relationship(back_populates="batch")


class Job(SQLModel, table=True):
    __tablename__ = "jobs"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    batch_id: Optional[int] = Field(default=None, foreign_key="batches.id")

    source_type: JobSourceType
    source_value: str
    content_type: str = Field(default="post")
    sync_status: str = Field(default="local_only")
    remote_id: Optional[str] = None
    remote_url: Optional[str] = None
    last_synced_at: Optional[datetime] = None
    title_hint: Optional[str] = None
    language: str = Field(default="vi")
    tone: str = Field(default="professional")

    status: JobStatus = Field(default=JobStatus.PENDING)
    current_stage: str = Field(default="pending")
    retry_count: int = Field(default=0)
    max_retries: int = Field(default=3)
    error_message: Optional[str] = None

    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    project: Project = Relationship(back_populates="jobs")
    batch: Optional[Batch] = Relationship(back_populates="jobs")
    job_logs: List["JobLog"] = Relationship(back_populates="job")
    article: Optional["Article"] = Relationship(back_populates="job")


class JobLog(SQLModel, table=True):
    __tablename__ = "job_logs"
    id: Optional[int] = Field(default=None, primary_key=True)
    job_id: int = Field(foreign_key="jobs.id")
    stage: str
    status: str
    message: str
    detail_json: Optional[Dict[str, Any]] = Field(default=None, sa_column=Column(JSON))
    created_at: datetime = Field(default_factory=datetime.utcnow)

    job: Job = Relationship(back_populates="job_logs")


class MediaAsset(SQLModel, table=True):
    __tablename__ = "media_assets"
    id: Optional[int] = Field(default=None, primary_key=True)
    file_name: str
    file_path: str
    mime_type: str = Field(default="image/png")
    file_size: int = Field(default=0)
    width: Optional[int] = None
    height: Optional[int] = None
    alt_text: Optional[str] = None
    prompt_used: Optional[str] = None
    provider_id: Optional[int] = Field(default=None, foreign_key="ai_providers.id")
    created_at: datetime = Field(default_factory=datetime.utcnow)


class Article(SQLModel, table=True):
    __tablename__ = "articles"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    batch_id: Optional[int] = Field(default=None, foreign_key="batches.id")
    job_id: Optional[int] = Field(default=None, foreign_key="jobs.id")

    source_type: JobSourceType
    source_value: str
    content_type: str = Field(default="post")
    sync_status: str = Field(default="local_only")
    remote_id: Optional[str] = None
    remote_url: Optional[str] = None
    last_synced_at: Optional[datetime] = None

    title: str
    slug: str
    excerpt: Optional[str] = None
    content_html: str = Field(sa_column=Column(Text))

    language: str = Field(default="vi")
    tone: str = Field(default="professional")

    focus_keyword: Optional[str] = None
    secondary_keywords_json: List[str] = Field(default_factory=list, sa_column=Column(JSON))

    meta_title: Optional[str] = None
    meta_description: Optional[str] = None

    faq_json: List[Dict[str, str]] = Field(default_factory=list, sa_column=Column(JSON))
    schema_markup_json: Optional[Dict[str, Any]] = Field(default=None, sa_column=Column(JSON))

    category_name: Optional[str] = None
    tags_json: List[str] = Field(default_factory=list, sa_column=Column(JSON))

    seo_score: int = Field(default=0)
    featured_image_id: Optional[int] = Field(default=None, foreign_key="media_assets.id")

    status: ArticleStatus = Field(default=ArticleStatus.READY)

    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    project: Project = Relationship(back_populates="articles")
    job: Optional[Job] = Relationship(back_populates="article")
    featured_image: Optional[MediaAsset] = Relationship()
    versions: List["ArticleVersion"] = Relationship(back_populates="article")
    publish_targets: List["PublishTarget"] = Relationship(back_populates="article")


class ArticleVersion(SQLModel, table=True):
    __tablename__ = "article_versions"
    id: Optional[int] = Field(default=None, primary_key=True)
    article_id: int = Field(foreign_key="articles.id")
    version_number: int
    title: str
    content_html: str = Field(sa_column=Column(Text))
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    change_summary: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

    article: Article = Relationship(back_populates="versions")


class WordPressSite(SQLModel, table=True):
    __tablename__ = "wordpress_sites"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    name: str
    site_url: str
    username: str
    encrypted_application_password: str
    is_active: bool = Field(default=True)
    is_verified: bool = Field(default=False)
    last_synced_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

    project: Project = Relationship(back_populates="wordpress_sites")
    publish_targets: List["PublishTarget"] = Relationship(back_populates="wordpress_site")


class BloggerSite(SQLModel, table=True):
    __tablename__ = "blogger_sites"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    name: str
    blog_id: str
    blog_url: str
    auth_mode: str = Field(default="api_key")
    encrypted_api_key: Optional[str] = None
    encrypted_credentials_json: Optional[str] = None
    default_labels: Optional[str] = None
    is_active: bool = Field(default=True)
    is_verified: bool = Field(default=False)
    last_synced_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

    project: Project = Relationship(back_populates="blogger_sites")
    publish_targets: List["PublishTarget"] = Relationship(back_populates="blogger_site")


class PublishTarget(SQLModel, table=True):
    __tablename__ = "publish_targets"
    id: Optional[int] = Field(default=None, primary_key=True)
    article_id: int = Field(foreign_key="articles.id")
    wordpress_site_id: Optional[int] = Field(default=None, foreign_key="wordpress_sites.id")
    blogger_site_id: Optional[int] = Field(default=None, foreign_key="blogger_sites.id")
    cms_type: str = Field(default="wordpress")
    published_blogger_post_id: Optional[str] = None

    publish_mode: PublishMode = Field(default=PublishMode.DRAFT)
    status: PublishStatus = Field(default=PublishStatus.PENDING)

    scheduled_at: Optional[datetime] = None
    published_wp_id: Optional[int] = None
    published_url: Optional[str] = None
    last_error: Optional[str] = None

    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    article: Article = Relationship(back_populates="publish_targets")
    wordpress_site: Optional[WordPressSite] = Relationship(back_populates="publish_targets")
    blogger_site: Optional[BloggerSite] = Relationship(back_populates="publish_targets")


class AIRunAudit(SQLModel, table=True):
    __tablename__ = "ai_runs"
    id: Optional[int] = Field(default=None, primary_key=True)
    provider_id: Optional[int] = Field(default=None, foreign_key="ai_providers.id")
    job_id: Optional[int] = Field(default=None, foreign_key="jobs.id")
    task_type: str
    model_used: str
    prompt_tokens: int = Field(default=0)
    completion_tokens: int = Field(default=0)
    latency_ms: int = Field(default=0)
    success: bool = Field(default=True)
    error_message: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)


class AppSettings(SQLModel, table=True):
    __tablename__ = "app_settings"
    id: Optional[int] = Field(default=None, primary_key=True)
    key: str = Field(unique=True, index=True)
    value_json: Dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSON))
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class Product(SQLModel, table=True):
    __tablename__ = "products"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    name: str
    slug: str
    sku: Optional[str] = None
    short_description_html: Optional[str] = Field(default=None, sa_column=Column(Text))
    description_html: Optional[str] = Field(default=None, sa_column=Column(Text))
    regular_price: Optional[float] = None
    sale_price: Optional[float] = None
    currency: str = Field(default="VND")
    stock_status: str = Field(default="instock")
    stock_quantity: Optional[int] = None
    category_name: Optional[str] = None
    tags_json: List[str] = Field(default_factory=list, sa_column=Column(JSON))
    featured_media_id: Optional[int] = Field(default=None, foreign_key="media_assets.id")
    gallery_json: List[str] = Field(default_factory=list, sa_column=Column(JSON))
    status: str = Field(default="draft")
    sync_status: str = Field(default="local_only")
    remote_id: Optional[str] = None
    remote_url: Optional[str] = None
    last_synced_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    project: Project = Relationship(back_populates="products")

class Category(SQLModel, table=True):
    __tablename__ = "categories"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id")
    name: str
    slug: str
    description: Optional[str] = None
    parent_id: Optional[int] = None
    type: str = Field(default="post")
    remote_id: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    project: Project = Relationship(back_populates="categories")

