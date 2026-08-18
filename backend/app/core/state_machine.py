# -*- coding: utf-8 -*-
from typing import Set, Dict
from app.db.models import JobStatus

ALLOWED_TRANSITIONS: Dict[JobStatus, Set[JobStatus]] = {
    JobStatus.PENDING: {
        JobStatus.QUEUED,
        JobStatus.SEARCHING,
        JobStatus.SCRAPING,
        JobStatus.RESEARCHING,
        JobStatus.OUTLINING,
        JobStatus.WRITING,
        JobStatus.CANCELLED,
        JobStatus.FAILED,
    },
    JobStatus.QUEUED: {
        JobStatus.SEARCHING,
        JobStatus.SCRAPING,
        JobStatus.RESEARCHING,
        JobStatus.OUTLINING,
        JobStatus.WRITING,
        JobStatus.TRANSLATING,
        JobStatus.REWRITING,
        JobStatus.FAILED,
        JobStatus.CANCELLED,
    },
    JobStatus.SEARCHING: {JobStatus.SCRAPING, JobStatus.RESEARCHING, JobStatus.FAILED, JobStatus.CANCELLED},
    JobStatus.SCRAPING: {JobStatus.RESEARCHING, JobStatus.OUTLINING, JobStatus.WRITING, JobStatus.REWRITING, JobStatus.TRANSLATING, JobStatus.FAILED},
    JobStatus.RESEARCHING: {JobStatus.OUTLINING, JobStatus.WRITING, JobStatus.FAILED},
    JobStatus.OUTLINING: {JobStatus.WRITING, JobStatus.FAILED},
    JobStatus.WRITING: {
        JobStatus.TRANSLATING,
        JobStatus.REWRITING,
        JobStatus.SEO_PROCESSING,
        JobStatus.GENERATING_IMAGE,
        JobStatus.READY,
        JobStatus.FAILED,
    },
    JobStatus.TRANSLATING: {JobStatus.SEO_PROCESSING, JobStatus.GENERATING_IMAGE, JobStatus.FAILED},
    JobStatus.REWRITING: {JobStatus.SEO_PROCESSING, JobStatus.GENERATING_IMAGE, JobStatus.FAILED},
    JobStatus.SEO_PROCESSING: {JobStatus.GENERATING_IMAGE, JobStatus.QUALITY_CHECKING, JobStatus.READY, JobStatus.FAILED},
    JobStatus.GENERATING_IMAGE: {
        JobStatus.QUALITY_CHECKING,
        JobStatus.READY,
        JobStatus.READY_WITH_IMAGE_ERROR,
        JobStatus.FAILED,
    },
    JobStatus.QUALITY_CHECKING: {JobStatus.READY, JobStatus.NEEDS_REVIEW, JobStatus.FAILED},
    JobStatus.READY: {JobStatus.SCHEDULED, JobStatus.PUBLISHING, JobStatus.PUBLISHED, JobStatus.PAUSED},
    JobStatus.READY_WITH_IMAGE_ERROR: {
        JobStatus.GENERATING_IMAGE,
        JobStatus.SCHEDULED,
        JobStatus.PUBLISHING,
        JobStatus.PUBLISHED,
        JobStatus.PAUSED,
    },
    JobStatus.NEEDS_REVIEW: {JobStatus.READY, JobStatus.FAILED},
    JobStatus.SCHEDULED: {JobStatus.PUBLISHING, JobStatus.CANCELLED, JobStatus.PAUSED},
    JobStatus.PUBLISHING: {JobStatus.PUBLISHED, JobStatus.FAILED},
    JobStatus.PAUSED: {JobStatus.QUEUED, JobStatus.PENDING, JobStatus.CANCELLED},
    JobStatus.FAILED: {JobStatus.QUEUED, JobStatus.PENDING},
    JobStatus.CANCELLED: {JobStatus.PENDING},
    JobStatus.PUBLISHED: set(),
}


class InvalidStateTransitionError(ValueError):
    pass


def validate_transition(current_status: JobStatus, target_status: JobStatus) -> bool:
    if current_status == target_status:
        return True

    allowed = ALLOWED_TRANSITIONS.get(current_status, set())
    if target_status not in allowed:
        raise InvalidStateTransitionError(
            f"Invalid transition from state '{current_status.value}' to '{target_status.value}'"
        )
    return True

