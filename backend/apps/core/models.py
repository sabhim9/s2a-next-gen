"""Shared abstract models and MongoDB helpers."""
from django.db import models


class TimeStampedModel(models.Model):
    """Abstract base providing UTC created/updated timestamps."""

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True
