"""Standardized error envelope for all DRF API responses."""
import logging

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import DatabaseError
from pymongo.errors import ConnectionFailure, ServerSelectionTimeoutError
from rest_framework import status
from rest_framework.exceptions import APIException
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


def _is_mongo_unavailable(exc: Exception) -> bool:
    current = exc
    while current is not None:
        if isinstance(current, (ServerSelectionTimeoutError, ConnectionFailure)):
            return True
        if isinstance(current, DatabaseError) and "WinError 10061" in str(current):
            return True
        current = current.__cause__ or current.__context__
    return False


def custom_exception_handler(exc, context):
    if _is_mongo_unavailable(exc):
        logger.warning("MongoDB unavailable during API request: %s", exc)
        return Response(
            {
                "error": {
                    "code": "database_unavailable",
                    "message": (
                        "MongoDB is not reachable on MONGODB_URI. "
                        "Start MongoDB (e.g. docker compose up -d mongodb) and refresh."
                    ),
                    "details": None,
                }
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    if isinstance(exc, DjangoValidationError):
        detail = exc.message_dict if hasattr(exc, "message_dict") else exc.messages
        return Response(
            {
                "error": {
                    "code": "validation_error",
                    "message": "One or more fields failed validation.",
                    "details": detail,
                }
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    response = exception_handler(exc, context)
    if response is None:
        logger.exception("Unhandled API exception in %s", context.get("view"))
        return Response(
            {
                "error": {
                    "code": "server_error",
                    "message": "An unexpected internal error occurred.",
                    "details": None,
                }
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    code = getattr(exc, "default_code", "api_error")
    if isinstance(exc, APIException) and isinstance(response.data, dict):
        message = response.data.get("detail")
        if message:
            details = None
        else:
            message = "Request validation failed."
            details = response.data
    elif isinstance(response.data, list):
        message = str(response.data[0]) if response.data else "Request failed."
        details = response.data
    else:
        message = str(response.data)
        details = None

    response.data = {
        "error": {
            "code": str(code),
            "message": str(message),
            "details": details,
        }
    }
    return response
