"""Shared DRF serializer helpers for MongoDB ObjectId fields."""
from bson import ObjectId
from rest_framework import serializers


class ObjectIdField(serializers.CharField):
    """Serializes MongoDB BSON ObjectIds as 24-char hex strings and validates input."""

    default_error_messages = {
        "invalid_object_id": "Must be a valid 24-character hexadecimal ObjectId.",
    }

    def to_representation(self, value) -> str:
        return str(value)

    def to_internal_value(self, data):
        value = super().to_internal_value(data).strip()
        if not ObjectId.is_valid(value):
            self.fail("invalid_object_id")
        return value
