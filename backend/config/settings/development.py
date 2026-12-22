"""Development settings for S2A Next Gen."""
import os

from .base import *  # noqa: F401,F403

DEBUG = True

if not SECRET_KEY:
    SECRET_KEY = "dev-only-insecure-key-override-via-DJANGO_SECRET_KEY-in-env-file"
    SIMPLE_JWT["SIGNING_KEY"] = os.getenv("JWT_SIGNING_KEY") or SECRET_KEY

# Allow browsable API in local dev for easy inspection
REST_FRAMEWORK["DEFAULT_RENDERER_CLASSES"] = (
    "rest_framework.renderers.JSONRenderer",
    "rest_framework.renderers.BrowsableAPIRenderer",
)
