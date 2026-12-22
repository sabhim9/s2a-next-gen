"""Verify Django 6.0 <-> django-mongodb-backend 6.0 compatibility & wiring."""
import django
import django_mongodb_backend
import pymongo
from django.apps import apps
from django.conf import settings
from django.core.management import call_command
from django.test import SimpleTestCase
from django_mongodb_backend.fields import ObjectIdAutoField


class MongoDjangoCompatibilityTests(SimpleTestCase):
    def test_django_and_mongodb_backend_major_minor_match(self):
        dj_major, dj_minor = django.VERSION[:2]
        backend_ver = django_mongodb_backend.__version__.split(".")
        self.assertEqual(
            (int(backend_ver[0]), int(backend_ver[1])),
            (dj_major, dj_minor),
            f"django-mongodb-backend ({django_mongodb_backend.__version__}) "
            f"must match Django ({django.get_version()}).",
        )
        self.assertGreaterEqual(int(pymongo.__version__.split(".")[0]), 4)

    def test_database_engine_uses_official_mongodb_backend(self):
        default_db = settings.DATABASES["default"]
        self.assertEqual(default_db["ENGINE"], "django_mongodb_backend")
        self.assertEqual(
            settings.DEFAULT_AUTO_FIELD,
            "django_mongodb_backend.fields.ObjectIdAutoField",
        )

    def test_all_project_and_contrib_models_use_objectid_primary_key(self):
        checked = []
        for app_label in ("accounts", "platform", "auth", "admin", "contenttypes"):
            app_config = apps.get_app_config(app_label)
            for model in app_config.get_models():
                pk_field = model._meta.pk
                self.assertIsInstance(
                    pk_field,
                    ObjectIdAutoField,
                    f"{model._meta.label} uses {type(pk_field).__name__} instead of ObjectIdAutoField",
                )
                checked.append(model._meta.label)
        self.assertIn("accounts.User", checked)
        self.assertIn("accounts.RevokedToken", checked)
        self.assertIn("platform.Certificate", checked)

    def test_django_system_checks_pass(self):
        # Raises CommandError if any configuration issue exists
        call_command("check")

    def test_migration_modules_configured_for_contrib_apps(self):
        self.assertEqual(settings.MIGRATION_MODULES["admin"], "mongo_migrations.admin")
        self.assertEqual(settings.MIGRATION_MODULES["auth"], "mongo_migrations.auth")
        self.assertEqual(
            settings.MIGRATION_MODULES["contenttypes"],
            "mongo_migrations.contenttypes",
        )
