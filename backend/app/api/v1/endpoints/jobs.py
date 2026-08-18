# -*- coding: utf-8 -*-
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from pydantic import BaseModel
from sqlmodel import Session, select, func

from app.db.session import get_session, engine
from app.db.models import Job, Batch, JobSourceType, JobStatus, AIProvider, JobLog, Article, Project, User, MediaAsset
from app.services.content_pipeline import run_title_list_job_pipeline
from app.services.url_pipeline import run_url_job_pipeline
from app.services.keyword_pipeline import run_keyword_job_pipeline
from app.services.scraper import validate_url_safety
from app.services.ai_adapter import AIAdapter

router = APIRouter()


class TitleBatchCreate(BaseModel):
    project_id: Optional[int] = 1
    provider_id: Optional[int] = None
    titles: List[str]
    language: str = "vi"
    tone: str = "professional"


class URLJobCreate(BaseModel):
    project_id: Optional[int] = 1
    provider_id: Optional[int] = None
    url: str
    language: str = "vi"
    tone: str = "professional"


class KeywordJobCreate(BaseModel):
    project_id: Optional[int] = 1
    provider_id: Optional[int] = None
    keyword: str
    selected_topics: Optional[List[str]] = None
    language: str = "vi"
    tone: str = "professional"


class KeywordSuggestRequest(BaseModel):
    keyword: str
    language: str = "vi"
    count: int = 10


class BatchRead(BaseModel):
    id: int
    project_id: int
    name: str
    source_type: JobSourceType
    total_jobs: int
    completed_jobs: int
    failed_jobs: int
    status: str

    class Config:
        from_attributes = True


class JobRead(BaseModel):
    id: int
    project_id: int
    batch_id: Optional[int]
    source_type: JobSourceType
    source_value: str
    status: JobStatus
    current_stage: str
    error_message: Optional[str]

    class Config:
        from_attributes = True


def get_or_create_default_project(db: Session) -> Project:
    project = db.exec(select(Project)).first()
    if not project:
        user = db.exec(select(User)).first()
        if not user:
            user = User(email="admin@example.com", hashed_password="hashed_default_password")
            db.add(user)
            db.commit()
            db.refresh(user)

        project = Project(user_id=user.id, name="Dự Án Tự Động SEO")
        db.add(project)
        db.commit()
        db.refresh(project)
    return project


def execute_title_job_bg(job_id: int, provider_id: int):
    with Session(engine) as db:
        try:
            run_title_list_job_pipeline(db=db, job_id=job_id, provider_id=provider_id)
        except Exception as e:
            job = db.get(Job, job_id)
            if job:
                job.status = JobStatus.FAILED
                job.error_message = str(e)
                db.add(job)
                db.commit()


def execute_url_job_bg(job_id: int, provider_id: int):
    with Session(engine) as db:
        try:
            run_url_job_pipeline(db=db, job_id=job_id, provider_id=provider_id)
        except Exception as e:
            job = db.get(Job, job_id)
            if job:
                job.status = JobStatus.FAILED
                job.error_message = str(e)
                db.add(job)
                db.commit()


def execute_keyword_job_bg(job_id: int, provider_id: int):
    with Session(engine) as db:
        try:
            run_keyword_job_pipeline(db=db, job_id=job_id, provider_id=provider_id)
        except Exception as e:
            job = db.get(Job, job_id)
            if job:
                job.status = JobStatus.FAILED
                job.error_message = str(e)
                db.add(job)
                db.commit()


@router.post("/keyword-topics")
def suggest_keyword_topics_endpoint(
    req: KeywordSuggestRequest,
    db: Session = Depends(get_session),
):
    if not req.keyword.strip():
        raise HTTPException(status_code=400, detail="Keyword cannot be empty")

    provider = db.exec(select(AIProvider).where(AIProvider.is_default == True)).first()
    if not provider:
        provider = db.exec(select(AIProvider)).first()

    if not provider:
        raise HTTPException(status_code=400, detail="No AI Provider configured")

    adapter = AIAdapter(provider, db=db)
    topics = adapter.suggest_keyword_topics(keyword=req.keyword.strip(), language=req.language, count=req.count)

    return {
        "keyword": req.keyword.strip(),
        "total_topics": len(topics),
        "topics": topics,
    }


@router.post("/title-batch", response_model=BatchRead, status_code=status.HTTP_201_CREATED)
def create_title_batch(
    batch_in: TitleBatchCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_session),
):
    if not batch_in.titles:
        raise HTTPException(status_code=400, detail="Title list cannot be empty")

    project = get_or_create_default_project(db)
    project_id = project.id

    provider_id = batch_in.provider_id
    if not provider_id:
        default_provider = db.exec(select(AIProvider).where(AIProvider.is_default == True)).first()
        if not default_provider:
            default_provider = db.exec(select(AIProvider)).first()
        if not default_provider:
            raise HTTPException(
                status_code=400,
                detail="No AI Provider configured. Please configure an AI Provider in setup first.",
            )
        provider_id = default_provider.id

    batch = Batch(
        project_id=project_id,
        name=f"Title Batch ({len(batch_in.titles)} titles)",
        source_type=JobSourceType.TITLE_LIST,
        total_jobs=len(batch_in.titles),
    )
    db.add(batch)
    db.commit()
    db.refresh(batch)

    created_jobs = []
    for title in batch_in.titles:
        clean_title = title.strip()
        if not clean_title:
            continue
        job = Job(
            project_id=project_id,
            batch_id=batch.id,
            source_type=JobSourceType.TITLE_LIST,
            source_value=clean_title,
            language=batch_in.language,
            tone=batch_in.tone,
            status=JobStatus.QUEUED,
        )
        db.add(job)
        created_jobs.append(job)

    db.commit()

    for job in created_jobs:
        background_tasks.add_task(execute_title_job_bg, job.id, provider_id)

    return batch


@router.post("/url", response_model=JobRead, status_code=status.HTTP_201_CREATED)
def create_url_job(
    job_in: URLJobCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_session),
):
    try:
        validate_url_safety(job_in.url)
    except Exception as err:
        raise HTTPException(status_code=400, detail=str(err))

    project = get_or_create_default_project(db)
    project_id = project.id

    provider_id = job_in.provider_id
    if not provider_id:
        default_provider = db.exec(select(AIProvider).where(AIProvider.is_default == True)).first()
        if not default_provider:
            default_provider = db.exec(select(AIProvider)).first()
        if not default_provider:
            raise HTTPException(
                status_code=400,
                detail="No AI Provider configured. Please configure an AI Provider in setup first.",
            )
        provider_id = default_provider.id

    job = Job(
        project_id=project_id,
        source_type=JobSourceType.URL,
        source_value=job_in.url,
        language=job_in.language,
        tone=job_in.tone,
        status=JobStatus.QUEUED,
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    background_tasks.add_task(execute_url_job_bg, job.id, provider_id)

    return job


@router.post("/keyword", response_model=List[JobRead], status_code=status.HTTP_201_CREATED)
def create_keyword_job(
    job_in: KeywordJobCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_session),
):
    if not job_in.keyword.strip():
        raise HTTPException(status_code=400, detail="Keyword cannot be empty")

    project = get_or_create_default_project(db)
    project_id = project.id

    provider_id = job_in.provider_id
    if not provider_id:
        default_provider = db.exec(select(AIProvider).where(AIProvider.is_default == True)).first()
        if not default_provider:
            default_provider = db.exec(select(AIProvider)).first()
        if not default_provider:
            raise HTTPException(
                status_code=400,
                detail="No AI Provider configured. Please configure an AI Provider in setup first.",
            )
        provider_id = default_provider.id

    created_jobs = []
    topics_to_queue = job_in.selected_topics if job_in.selected_topics else [job_in.keyword.strip()]

    batch = Batch(
        project_id=project_id,
        name=f"Keyword Batch ({len(topics_to_queue)} topics)",
        source_type=JobSourceType.KEYWORD,
        total_jobs=len(topics_to_queue),
    )
    db.add(batch)
    db.commit()
    db.refresh(batch)

    for topic in topics_to_queue:
        clean_topic = topic.strip()
        if not clean_topic:
            continue
        job = Job(
            project_id=project_id,
            batch_id=batch.id,
            source_type=JobSourceType.KEYWORD,
            source_value=clean_topic,
            language=job_in.language,
            tone=job_in.tone,
            status=JobStatus.QUEUED,
        )
        db.add(job)
        created_jobs.append(job)

    db.commit()

    for job in created_jobs:
        background_tasks.add_task(execute_keyword_job_bg, job.id, provider_id)

    return created_jobs


@router.post("/{job_id}/retry")
def retry_job(
    job_id: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_session),
):
    job = db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    provider = db.exec(select(AIProvider).where(AIProvider.is_default == True)).first()
    if not provider:
        provider = db.exec(select(AIProvider)).first()

    if not provider:
        raise HTTPException(status_code=400, detail="No AI Provider configured")

    job.status = JobStatus.QUEUED
    job.error_message = None
    db.add(job)
    db.commit()

    if job.source_type == JobSourceType.TITLE_LIST:
        background_tasks.add_task(execute_title_job_bg, job.id, provider.id)
    elif job.source_type == JobSourceType.URL:
        background_tasks.add_task(execute_url_job_bg, job.id, provider.id)
    elif job.source_type == JobSourceType.KEYWORD:
        background_tasks.add_task(execute_keyword_job_bg, job.id, provider.id)

    return {"success": True, "message": f"Job {job_id} re-queued for execution"}


@router.get("/stats")
def get_job_stats(project_id: Optional[int] = None, db: Session = Depends(get_session)):
    query = select(Job)
    if project_id:
        query = query.where(Job.project_id == project_id)
    jobs = db.exec(query).all()

    media_assets = db.exec(select(MediaAsset)).all()

    stats: Dict[str, int] = {
        "total": len(jobs),
        "pending": 0,
        "queued": 0,
        "processing": 0,
        "ready": 0,
        "published": 0,
        "failed": 0,
        "images_created": len(media_assets),
    }

    for j in jobs:
        st = j.status
        if st in (JobStatus.PENDING,):
            stats["pending"] += 1
        elif st in (JobStatus.QUEUED,):
            stats["queued"] += 1
        elif st in (
            JobStatus.SEARCHING,
            JobStatus.SCRAPING,
            JobStatus.RESEARCHING,
            JobStatus.OUTLINING,
            JobStatus.WRITING,
            JobStatus.TRANSLATING,
            JobStatus.REWRITING,
            JobStatus.SEO_PROCESSING,
            JobStatus.GENERATING_IMAGE,
            JobStatus.QUALITY_CHECKING,
        ):
            stats["processing"] += 1
        elif st in (JobStatus.READY, JobStatus.READY_WITH_IMAGE_ERROR, JobStatus.NEEDS_REVIEW):
            stats["ready"] += 1
        elif st in (JobStatus.PUBLISHED,):
            stats["published"] += 1
        elif st in (JobStatus.FAILED,):
            stats["failed"] += 1

    return stats


@router.get("/", response_model=List[JobRead])
def list_jobs(project_id: Optional[int] = None, db: Session = Depends(get_session)):
    query = select(Job)
    if project_id:
        query = query.where(Job.project_id == project_id)
    return db.exec(query).all()


@router.get("/{job_id}")
def get_job(job_id: int, db: Session = Depends(get_session)):
    job = db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    logs = db.exec(select(JobLog).where(JobLog.job_id == job_id).order_by(JobLog.created_at)).all()
    return {
        "job": job,
        "logs": logs,
    }
