# -*- coding: utf-8 -*-
import unittest
from app.db.models import JobStatus, JobSourceType, ArticleStatus, PublishMode
from app.core.state_machine import validate_transition, InvalidStateTransitionError

class TestPhase1StateMachine(unittest.TestCase):
    def test_valid_job_transitions(self):
        self.assertTrue(validate_transition(JobStatus.PENDING, JobStatus.QUEUED))
        self.assertTrue(validate_transition(JobStatus.QUEUED, JobStatus.WRITING))
        self.assertTrue(validate_transition(JobStatus.WRITING, JobStatus.SEO_PROCESSING))
        self.assertTrue(validate_transition(JobStatus.SEO_PROCESSING, JobStatus.GENERATING_IMAGE))
        self.assertTrue(validate_transition(JobStatus.GENERATING_IMAGE, JobStatus.READY))
        self.assertTrue(validate_transition(JobStatus.READY, JobStatus.PUBLISHED))

    def test_image_error_transition(self):
        self.assertTrue(validate_transition(JobStatus.GENERATING_IMAGE, JobStatus.READY_WITH_IMAGE_ERROR))
        self.assertTrue(validate_transition(JobStatus.READY_WITH_IMAGE_ERROR, JobStatus.PUBLISHED))

    def test_invalid_transitions(self):
        with self.assertRaises(InvalidStateTransitionError):
            validate_transition(JobStatus.PENDING, JobStatus.PUBLISHED)
        with self.assertRaises(InvalidStateTransitionError):
            validate_transition(JobStatus.PUBLISHED, JobStatus.WRITING)

if __name__ == "__main__":
    unittest.main()

