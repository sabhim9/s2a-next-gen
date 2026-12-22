"""Unit tests for RBAC permissions, upload validators, and ObjectId serialization."""
from types import SimpleNamespace
from unittest.mock import patch

from bson import ObjectId
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase
from rest_framework.test import APIRequestFactory

from apps.accounts.models import User
from apps.accounts.permissions import (
    IsAdministrator,
    IsMentor,
    IsMentorOrAdministrator,
    IsOwnerOrAdministrator,
    IsStudent,
)
from apps.accounts.serializers import AdminUserUpdateSerializer, RegisterSerializer, S2ATokenObtainPairSerializer
from apps.core.serializers import ObjectIdField
from apps.core.validators import sanitize_filename, validate_avatar_upload, validate_document_upload


def _make_user(role: str, *, active: bool = True, pk=None):
    oid = pk or ObjectId()
    return SimpleNamespace(
        id=oid,
        pk=oid,
        email=f"{role}@s2anextgen.edu",
        full_name=f"Test {role.title()}",
        role=role,
        is_active=active,
        is_authenticated=True,
    )


class RBACPermissionTests(SimpleTestCase):
    def setUp(self):
        self.factory = APIRequestFactory()

    def _req(self, user=None):
        req = self.factory.get("/")
        req.user = user or SimpleNamespace(is_authenticated=False)
        return req

    def test_unauthenticated_denied_for_all_role_permissions(self):
        req = self._req(None)
        for perm_cls in (IsStudent, IsMentor, IsAdministrator, IsMentorOrAdministrator, IsOwnerOrAdministrator):
            self.assertFalse(perm_cls().has_permission(req, None))

    def test_inactive_user_denied_even_with_valid_role(self):
        inactive_admin = _make_user(User.Role.ADMINISTRATOR, active=False)
        self.assertFalse(IsAdministrator().has_permission(self._req(inactive_admin), None))

    def test_role_permissions_strictly_enforced(self):
        student = _make_user(User.Role.STUDENT)
        mentor = _make_user(User.Role.MENTOR)
        admin = _make_user(User.Role.ADMINISTRATOR)

        self.assertTrue(IsStudent().has_permission(self._req(student), None))
        self.assertFalse(IsStudent().has_permission(self._req(mentor), None))
        self.assertFalse(IsStudent().has_permission(self._req(admin), None))

        self.assertTrue(IsMentor().has_permission(self._req(mentor), None))
        self.assertFalse(IsMentor().has_permission(self._req(student), None))

        self.assertTrue(IsAdministrator().has_permission(self._req(admin), None))
        self.assertFalse(IsAdministrator().has_permission(self._req(mentor), None))
        self.assertFalse(IsAdministrator().has_permission(self._req(student), None))

        self.assertTrue(IsMentorOrAdministrator().has_permission(self._req(mentor), None))
        self.assertTrue(IsMentorOrAdministrator().has_permission(self._req(admin), None))
        self.assertFalse(IsMentorOrAdministrator().has_permission(self._req(student), None))

    def test_owner_or_administrator_object_permission(self):
        owner = _make_user(User.Role.STUDENT)
        other = _make_user(User.Role.STUDENT)
        admin = _make_user(User.Role.ADMINISTRATOR)
        profile_obj = SimpleNamespace(pk=ObjectId(), user=owner)
        perm = IsOwnerOrAdministrator()

        self.assertTrue(perm.has_object_permission(self._req(owner), None, profile_obj))
        self.assertTrue(perm.has_object_permission(self._req(admin), None, profile_obj))
        self.assertFalse(perm.has_object_permission(self._req(other), None, profile_obj))


class UploadValidatorTests(SimpleTestCase):
    def test_sanitize_filename_strips_path_traversal(self):
        self.assertEqual(sanitize_filename("../../etc/passwd.pdf"), "passwd.pdf")
        self.assertEqual(sanitize_filename("my report (final).pdf"), "my_report_final_.pdf")

    def test_valid_pdf_passes(self):
        pdf = SimpleUploadedFile("report.pdf", b"%PDF-1.7 sample content", content_type="application/pdf")
        validate_document_upload(pdf)

    def test_disallowed_extension_rejected(self):
        exe = SimpleUploadedFile("malware.exe", b"MZ\x90\x00", content_type="application/octet-stream")
        with self.assertRaises(ValidationError):
            validate_document_upload(exe)

    def test_spoofed_magic_bytes_rejected(self):
        fake_pdf = SimpleUploadedFile("fake.pdf", b"not really a pdf", content_type="application/pdf")
        with self.assertRaises(ValidationError):
            validate_document_upload(fake_pdf)

    def test_oversized_avatar_rejected(self):
        png_header = b"\x89PNG\r\n\x1a\n"
        huge = SimpleUploadedFile("big.png", png_header + b"0" * (3 * 1024 * 1024), content_type="image/png")
        with self.assertRaises(ValidationError):
            validate_avatar_upload(huge)

    def test_valid_png_avatar_passes(self):
        png = SimpleUploadedFile("avatar.png", b"\x89PNG\r\n\x1a\nDATA", content_type="image/png")
        validate_avatar_upload(png)


class SerializerSecurityTests(SimpleTestCase):
    def test_objectid_field_validates_hex_strings(self):
        field = ObjectIdField()
        oid = str(ObjectId())
        self.assertEqual(field.to_internal_value(oid), oid)
        with self.assertRaises(Exception):
            field.to_internal_value("not-an-object-id")

    def test_register_serializer_does_not_expose_role_field(self):
        self.assertNotIn("role", RegisterSerializer().fields)
        self.assertNotIn("is_staff", RegisterSerializer().fields)
        self.assertNotIn("is_superuser", RegisterSerializer().fields)

    def test_jwt_token_contains_role_and_string_user_id(self):
        user = _make_user(User.Role.MENTOR)
        token = S2ATokenObtainPairSerializer.get_token(user)
        self.assertEqual(token["user_id"], str(user.pk))
        self.assertEqual(token["role"], User.Role.MENTOR)
        self.assertEqual(token["email"], user.email)

    def test_admin_cannot_demote_or_deactivate_self(self):
        admin = _make_user(User.Role.ADMINISTRATOR)
        req = APIRequestFactory().patch("/")
        req.user = admin
        ser = AdminUserUpdateSerializer(
            instance=admin,
            data={"is_active": False},
            partial=True,
            context={"request": req},
        )
        self.assertFalse(ser.is_valid())
        self.assertIn("is_active", ser.errors)

        ser2 = AdminUserUpdateSerializer(
            instance=admin,
            data={"role": User.Role.STUDENT},
            partial=True,
            context={"request": req},
        )
        self.assertFalse(ser2.is_valid())
        self.assertIn("role", ser2.errors)

    def test_register_password_mismatch_rejected(self):
        with (
            patch("rest_framework.validators.qs_exists", return_value=False),
            patch("apps.accounts.serializers.User.objects") as mock_qs,
        ):
            mock_qs.filter.return_value.exists.return_value = False
            ser = RegisterSerializer(
                data={
                    "email": "student@example.edu",
                    "full_name": "Aarav Rao",
                    "password": "StrongPassword!2026",
                    "password_confirm": "DifferentPassword!2026",
                }
            )
            self.assertFalse(ser.is_valid())
            self.assertIn("password_confirm", ser.errors)
