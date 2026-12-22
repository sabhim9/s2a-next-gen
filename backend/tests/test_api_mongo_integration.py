"""End-to-end integration tests against a live MongoDB server.

Automatically skips cleanly if MongoDB is unreachable in the current environment,
so CI/offline runs stay honest without faking MongoDB behavior.
"""
import unittest

import pymongo
from django.conf import settings
from django.test import TransactionTestCase
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.models import User


def _mongo_is_reachable() -> bool:
    try:
        uri = settings.DATABASES["default"]["HOST"]
        client = pymongo.MongoClient(uri, serverSelectionTimeoutMS=800)
        client.admin.command("ping")
        client.close()
        return True
    except Exception:
        return False


MONGO_REACHABLE = _mongo_is_reachable()


@unittest.skipUnless(MONGO_REACHABLE, "Live MongoDB server not reachable on MONGODB_URI")
class AuthAndRBACIntegrationTests(TransactionTestCase):
    def setUp(self):
        self.client = APIClient()

    def test_full_auth_lifecycle_and_role_escalation_blocked(self):
        reg_resp = self.client.post(
            reverse("auth-register"),
            {
                "email": "maya.patel@s2anextgen.edu",
                "full_name": "Maya Patel",
                "password": "StrongStudentPass!2026",
                "password_confirm": "StrongStudentPass!2026",
                "role": "administrator",  # Attempted privilege escalation
                "institution": "S2A Institute of Technology",
            },
            format="json",
        )
        self.assertEqual(reg_resp.status_code, 201)
        self.assertEqual(reg_resp.data["user"]["role"], User.Role.STUDENT)

        access = reg_resp.data["access"]
        refresh = reg_resp.data["refresh"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")

        # Student cannot access admin endpoints
        admin_resp = self.client.get(reverse("admin-users-list"))
        self.assertEqual(admin_resp.status_code, 403)

        # Student can read own profile
        me_resp = self.client.get(reverse("auth-me"))
        self.assertEqual(me_resp.status_code, 200)
        self.assertEqual(me_resp.data["email"], "maya.patel@s2anextgen.edu")

        # Refresh rotates token
        rot_resp = self.client.post(reverse("auth-refresh"), {"refresh": refresh}, format="json")
        self.assertEqual(rot_resp.status_code, 200)
        new_refresh = rot_resp.data["refresh"]

        # Reusing rotated token fails
        reuse_resp = self.client.post(reverse("auth-refresh"), {"refresh": refresh}, format="json")
        self.assertEqual(reuse_resp.status_code, 400)

        # Logout revokes latest refresh token
        logout_resp = self.client.post(reverse("auth-logout"), {"refresh": new_refresh}, format="json")
        self.assertEqual(logout_resp.status_code, 200)
