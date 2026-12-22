"""Health and platform metadata endpoints."""
import django
import django_mongodb_backend
import pymongo
from django.conf import settings
from django.db import connection
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView


class HealthCheckView(APIView):
    """Public liveness/readiness endpoint reporting backend & MongoDB status."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        db_status = "ok"
        db_error = None
        try:
            connection.ensure_connection()
            # django-mongodb-backend exposes the PyMongo Database via connection.database
            # and the MongoClient via connection.connection.
            client = connection.connection
            client.admin.command("ping")
        except Exception as exc:  # pragma: no cover - depends on external mongod
            db_status = "unavailable"
            db_error = str(exc)

        payload = {
            "status": "ok" if db_status == "ok" else "degraded",
            "app": settings.APP_METADATA,
            "stack": {
                "django": django.get_version(),
                "django_mongodb_backend": getattr(
                    django_mongodb_backend, "__version__", "installed"
                ),
                "pymongo": pymongo.__version__,
                "database_engine": settings.DATABASES["default"]["ENGINE"],
            },
            "database": {
                "status": db_status,
                "name": settings.DATABASES["default"]["NAME"],
            },
        }
        if db_error and settings.DEBUG:
            payload["database"]["detail"] = db_error

        http_status = 200 if db_status == "ok" else 503
        return Response(payload, status=http_status)
