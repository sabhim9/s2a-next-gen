"""MongoDB-native User, Profile, RevokedToken, and AuditLog models."""
from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from django.db import models

from apps.core.models import TimeStampedModel
from apps.core.validators import validate_avatar_upload
from .managers import UserManager


class User(AbstractBaseUser, PermissionsMixin, TimeStampedModel):
    """Primary identity document with strict Role-Based Access Control (RBAC)."""

    class Role(models.TextChoices):
        STUDENT = "student", "Student"
        MENTOR = "mentor", "Mentor"
        ADMINISTRATOR = "administrator", "Administrator"

    email = models.EmailField(max_length=254, unique=True, db_index=True)
    full_name = models.CharField(max_length=150)
    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.STUDENT,
        db_index=True,
    )
    phone = models.CharField(max_length=25, blank=True, default="")
    institution = models.CharField(max_length=200, blank=True, default="")
    department = models.CharField(max_length=150, blank=True, default="")

    is_active = models.BooleanField(default=True, db_index=True)
    is_staff = models.BooleanField(default=False)
    is_email_verified = models.BooleanField(default=False)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["full_name"]

    class Meta:
        db_table = "s2a_users"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["role", "is_active"]),
        ]

    def __str__(self) -> str:
        return f"{self.full_name} <{self.email}> ({self.role})"

    def clean(self) -> None:
        super().clean()
        if self.email:
            self.email = self.email.strip().lower()
        if self.full_name:
            self.full_name = " ".join(self.full_name.split())

    def save(self, *args, **kwargs):
        if self.email:
            self.email = self.email.strip().lower()
        if self.is_superuser:
            self.role = self.Role.ADMINISTRATOR
            self.is_staff = True
        else:
            self.is_staff = self.role == self.Role.ADMINISTRATOR
        super().save(*args, **kwargs)

    @property
    def is_student(self) -> bool:
        return self.role == self.Role.STUDENT

    @property
    def is_mentor(self) -> bool:
        return self.role == self.Role.MENTOR

    @property
    def is_administrator(self) -> bool:
        return self.role == self.Role.ADMINISTRATOR


class UserProfile(TimeStampedModel):
    """Extended profile data for students, mentors, and administrators."""

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name="profile",
    )
    bio = models.TextField(max_length=1000, blank=True, default="")
    avatar = models.FileField(
        upload_to="avatars/%Y/%m/",
        blank=True,
        null=True,
        validators=[validate_avatar_upload],
    )
    linkedin_url = models.URLField(max_length=300, blank=True, default="")
    github_url = models.URLField(max_length=300, blank=True, default="")
    skills = models.JSONField(default=list, blank=True)
    research_interests = models.JSONField(default=list, blank=True)
    academic_year = models.CharField(max_length=40, blank=True, default="")
    student_id_number = models.CharField(max_length=60, blank=True, default="")
    mentor_specialization = models.CharField(max_length=180, blank=True, default="")
    mentor_max_mentees = models.PositiveSmallIntegerField(default=10)

    class Meta:
        db_table = "s2a_user_profiles"

    def __str__(self) -> str:
        return f"Profile({self.user.email})"


class RevokedToken(TimeStampedModel):
    """MongoDB-native refresh token revocation store for secure logout & rotation."""

    jti = models.CharField(max_length=128, unique=True, db_index=True)
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="revoked_tokens",
    )
    expires_at = models.DateTimeField(db_index=True)
    reason = models.CharField(max_length=80, default="logout")

    class Meta:
        db_table = "s2a_revoked_tokens"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"RevokedToken({self.jti[:8]}... - {self.reason})"


class AuditLog(TimeStampedModel):
    """Immutable audit trail for authentication, role changes, and admin actions."""

    class Action(models.TextChoices):
        USER_REGISTERED = "user_registered", "User Registered"
        USER_LOGIN = "user_login", "User Login"
        USER_LOGOUT = "user_logout", "User Logout"
        TOKEN_REFRESHED = "token_refreshed", "Token Refreshed"
        PASSWORD_CHANGED = "password_changed", "Password Changed"
        PROFILE_UPDATED = "profile_updated", "Profile Updated"
        ROLE_UPDATED = "role_updated", "Role Updated"
        ACCOUNT_STATUS_CHANGED = "account_status_changed", "Account Status Changed"

    actor = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="audit_actions",
    )
    target_user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="audit_targets",
    )
    action = models.CharField(max_length=40, choices=Action.choices, db_index=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.CharField(max_length=300, blank=True, default="")
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        db_table = "s2a_audit_logs"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["action", "created_at"]),
        ]

    def __str__(self) -> str:
        return f"{self.action} ({self.created_at})"
