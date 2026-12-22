"""Phase 2 unit tests: program validation, tracking privacy, state transitions, and RBAC."""
from datetime import timedelta
import re
from types import SimpleNamespace
from unittest.mock import patch

from bson import ObjectId
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase
from django.urls import resolve, reverse
from django.utils import timezone
from rest_framework.test import APIRequestFactory

from apps.accounts.models import User
from apps.platform.models import InternshipApplication, InternshipProgram
from apps.platform.serializers import (
    AdminApplicationReviewSerializer,
    AdminProgramWriteSerializer,
    ApplicationCreateSerializer,
    PublicApplicationTrackSerializer,
)
from apps.platform.services import (
    can_transition_status,
    generate_tracking_code,
    mask_full_name,
)


def _mock_user(role: str, full_name: str = "Priya Nair"):
    oid = ObjectId()
    return SimpleNamespace(
        id=oid,
        pk=oid,
        email=f"{role}@s2anextgen.edu",
        full_name=full_name,
        role=role,
        is_active=True,
        is_authenticated=True,
    )


class Phase2ServiceTests(SimpleTestCase):
    def test_tracking_code_format_and_entropy(self):
        code1 = generate_tracking_code(2026)
        code2 = generate_tracking_code(2026)
        self.assertRegex(code1, re.compile(r"^S2A-2026-[A-Z0-9]{6}$"))
        self.assertNotEqual(code1, code2)

    def test_mask_full_name_hides_pii(self):
        self.assertEqual(mask_full_name("Priya Nair"), "P. N.")
        self.assertEqual(mask_full_name("Aarav"), "A.")
        self.assertEqual(mask_full_name(""), "Applicant")

    def test_application_state_transitions(self):
        S = InternshipApplication.Status
        self.assertTrue(can_transition_status(S.SUBMITTED, S.UNDER_REVIEW))
        self.assertTrue(can_transition_status(S.SUBMITTED, S.APPROVED))
        self.assertTrue(can_transition_status(S.UNDER_REVIEW, S.REJECTED))
        self.assertTrue(can_transition_status(S.REJECTED, S.UNDER_REVIEW))
        self.assertFalse(can_transition_status(S.WITHDRAWN, S.APPROVED))
        self.assertFalse(can_transition_status(S.WITHDRAWN, S.UNDER_REVIEW))
        self.assertFalse(can_transition_status(S.APPROVED, S.REJECTED))


class Phase2SerializerAndPrivacyTests(SimpleTestCase):
    def test_public_tracking_serializer_never_exposes_pii(self):
        fields = set(PublicApplicationTrackSerializer().fields.keys())
        for forbidden in ("student", "email", "phone", "resume", "statement_of_purpose", "reviewer_notes"):
            self.assertNotIn(forbidden, fields)
        self.assertIn("tracking_code", fields)
        self.assertIn("applicant_initials", fields)
        self.assertIn("timeline", fields)

    def test_application_create_rejects_short_statement(self):
        ser = ApplicationCreateSerializer(
            data={
                "program_id": str(ObjectId()),
                "statement_of_purpose": "Too short",
            },
            context={"request": SimpleNamespace(user=_mock_user(User.Role.STUDENT))},
        )
        self.assertFalse(ser.is_valid())
        self.assertIn("statement_of_purpose", ser.errors)

    def test_application_create_rejects_closed_program(self):
        closed_program = SimpleNamespace(
            pk=ObjectId(),
            status=InternshipProgram.Status.CLOSED,
            application_deadline=timezone.now() + timedelta(days=10),
        )
        with patch("apps.platform.serializers.InternshipProgram.objects") as mock_prog:
            mock_prog.filter.return_value.first.return_value = closed_program
            ser = ApplicationCreateSerializer(
                data={
                    "program_id": str(closed_program.pk),
                    "statement_of_purpose": "I am deeply motivated to contribute to research and AI engineering milestones.",
                },
                context={"request": SimpleNamespace(user=_mock_user(User.Role.STUDENT))},
            )
            self.assertFalse(ser.is_valid())
            self.assertIn("program_id", ser.errors)

    def test_application_create_rejects_expired_deadline(self):
        expired_program = SimpleNamespace(
            pk=ObjectId(),
            status=InternshipProgram.Status.OPEN,
            application_deadline=timezone.now() - timedelta(days=1),
        )
        with patch("apps.platform.serializers.InternshipProgram.objects") as mock_prog:
            mock_prog.filter.return_value.first.return_value = expired_program
            ser = ApplicationCreateSerializer(
                data={
                    "program_id": str(expired_program.pk),
                    "statement_of_purpose": "I am deeply motivated to contribute to research and AI engineering milestones.",
                },
                context={"request": SimpleNamespace(user=_mock_user(User.Role.STUDENT))},
            )
            self.assertFalse(ser.is_valid())
            self.assertIn("program_id", ser.errors)

    def test_application_create_rejects_duplicate_submission(self):
        open_program = SimpleNamespace(
            pk=ObjectId(),
            status=InternshipProgram.Status.OPEN,
            application_deadline=timezone.now() + timedelta(days=10),
        )
        with (
            patch("apps.platform.serializers.InternshipProgram.objects") as mock_prog,
            patch("apps.platform.serializers.InternshipApplication.objects") as mock_app,
        ):
            mock_prog.filter.return_value.first.return_value = open_program
            mock_app.filter.return_value.exists.return_value = True
            ser = ApplicationCreateSerializer(
                data={
                    "program_id": str(open_program.pk),
                    "statement_of_purpose": "I am deeply motivated to contribute to research and AI engineering milestones.",
                },
                context={"request": SimpleNamespace(user=_mock_user(User.Role.STUDENT))},
            )
            self.assertFalse(ser.is_valid())
            self.assertIn("program_id", ser.errors)

    def test_application_create_rejects_invalid_resume_type(self):
        bad_file = SimpleUploadedFile("virus.exe", b"MZ\x90", content_type="application/octet-stream")
        ser = ApplicationCreateSerializer(
            data={
                "program_id": str(ObjectId()),
                "statement_of_purpose": "I am deeply motivated to contribute to research and AI engineering milestones.",
                "resume": bad_file,
            },
            context={"request": SimpleNamespace(user=_mock_user(User.Role.STUDENT))},
        )
        self.assertFalse(ser.is_valid())
        self.assertIn("resume", ser.errors)

    def test_admin_review_rejects_non_mentor_assignment(self):
        app_instance = SimpleNamespace(status=InternshipApplication.Status.SUBMITTED)
        with patch("apps.platform.serializers.User.objects") as mock_users:
            mock_users.filter.return_value.first.return_value = None
            ser = AdminApplicationReviewSerializer(
                instance=app_instance,
                data={"assigned_mentor_id": str(ObjectId())},
                partial=True,
            )
            self.assertFalse(ser.is_valid())
            self.assertIn("assigned_mentor_id", ser.errors)

    def test_admin_review_blocks_invalid_transition_from_withdrawn(self):
        app_instance = SimpleNamespace(status=InternshipApplication.Status.WITHDRAWN)
        ser = AdminApplicationReviewSerializer(
            instance=app_instance,
            data={"status": InternshipApplication.Status.APPROVED},
            partial=True,
        )
        self.assertFalse(ser.is_valid())
        self.assertIn("status", ser.errors)

    def test_admin_program_serializer_generates_slug_and_bounds(self):
        with (
            patch("rest_framework.validators.qs_exists", return_value=False),
            patch("apps.platform.serializers.InternshipProgram.objects") as mock_prog,
        ):
            mock_prog.filter.return_value.exists.return_value = False
            ser = AdminProgramWriteSerializer(
                data={
                    "title": "Applied AI Systems",
                    "pillar": InternshipProgram.Pillar.AI_SOLUTIONS,
                    "summary": "Build real AI services with rubric reviews.",
                    "description": "Longer description of theApplied AI Systems internship track.",
                    "duration_weeks": 10,
                    "capacity": 40,
                    "skills_gained": ["Python", "RAG", "Evaluation"],
                    "eligibility_rules": {"minimum_year": "2nd year"},
                }
            )
            self.assertTrue(ser.is_valid(), ser.errors)
            self.assertEqual(ser.validated_data["slug"], "applied-ai-systems")

    def test_phase2_routes_resolve_cleanly(self):
        self.assertEqual(resolve(reverse("programs-list")).route, "api/v1/programs/")
        self.assertEqual(resolve(reverse("applications-create")).route, "api/v1/applications/")
        self.assertEqual(resolve(reverse("applications-mine")).route, "api/v1/applications/mine/")
        self.assertEqual(
            resolve(reverse("applications-track", kwargs={"code": "S2A-2026-ABC123"})).route,
            "api/v1/applications/track/<str:code>/",
        )
        self.assertEqual(resolve(reverse("admin-programs-list")).route, "api/v1/admin/programs/")
        self.assertEqual(resolve(reverse("admin-applications-list")).route, "api/v1/admin/applications/")
