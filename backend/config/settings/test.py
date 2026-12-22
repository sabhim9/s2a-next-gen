"""Test settings for S2A Next Gen."""
import os

from .base import *  # noqa: F401,F403

DEBUG = False
SECRET_KEY = os.getenv("DJANGO_SECRET_KEY") or "test-secret-key-for-automated-tests-only-1234567890"
SIMPLE_JWT["SIGNING_KEY"] = SECRET_KEY

# Use dedicated test database name when running against MongoDB
MONGODB_NAME = os.getenv("MONGODB_TEST_NAME", "s2a_next_gen_test")
DATABASES["default"]["NAME"] = MONGODB_NAME

# Fast password hashing during test runs
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.MD5PasswordHasher",
]

# Relax throttling during automated test runs
REST_FRAMEWORK["DEFAULT_THROTTLE_CLASSES"] = ()
