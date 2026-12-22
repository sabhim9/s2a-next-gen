"""Serializers for authentication, registration, profiles, and admin RBAC."""
from datetime import datetime, timezone

from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from apps.core.serializers import ObjectIdField
from apps.core.validators import validate_avatar_upload
from .models import AuditLog, RevokedToken, User, UserProfile


def _validate_string_list(value, field_label: str, max_items: int = 25) -> list[str]:
    if not isinstance(value, list):
        raise serializers.ValidationError(f"{field_label} must be a list of strings.")
    cleaned = []
    for item in value:
        if not isinstance(item, str):
            raise serializers.ValidationError(f"Each item in {field_label} must be text.")
        trimmed = item.strip()
        if trimmed:
            if len(trimmed) > 60:
                raise serializers.ValidationError(
                    f"Each item in {field_label} must be at most 60 characters."
                )
            cleaned.append(trimmed)
    if len(cleaned) > max_items:
        raise serializers.ValidationError(
            f"{field_label} cannot contain more than {max_items} items."
        )
    # Deduplicate preserving order
    return list(dict.fromkeys(cleaned))


class UserProfileSerializer(serializers.ModelSerializer):
    id = ObjectIdField(read_only=True)
    avatar = serializers.FileField(
        required=False, allow_null=True, validators=[validate_avatar_upload]
    )

    class Meta:
        model = UserProfile
        fields = [
            "id",
            "bio",
            "avatar",
            "linkedin_url",
            "github_url",
            "skills",
            "research_interests",
            "academic_year",
            "student_id_number",
            "mentor_specialization",
            "mentor_max_mentees",
            "updated_at",
        ]
        read_only_fields = ["id", "updated_at"]

    def validate_skills(self, value):
        return _validate_string_list(value, "skills")

    def validate_research_interests(self, value):
        return _validate_string_list(value, "research_interests")

    def validate_mentor_max_mentees(self, value):
        if value < 1 or value > 100:
            raise serializers.ValidationError("mentor_max_mentees must be between 1 and 100.")
        return value


class UserSerializer(serializers.ModelSerializer):
    id = ObjectIdField(read_only=True)
    profile = UserProfileSerializer(read_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "full_name",
            "role",
            "phone",
            "institution",
            "department",
            "is_active",
            "is_email_verified",
            "last_login",
            "created_at",
            "updated_at",
            "profile",
        ]
        read_only_fields = [
            "id",
            "email",
            "role",
            "is_active",
            "is_email_verified",
            "last_login",
            "created_at",
            "updated_at",
            "profile",
        ]


class UserSelfUpdateSerializer(serializers.ModelSerializer):
    """Allows authenticated users to update only safe personal fields (never role)."""

    profile = UserProfileSerializer(required=False)

    class Meta:
        model = User
        fields = ["full_name", "phone", "institution", "department", "profile"]

    def validate_full_name(self, value: str) -> str:
        cleaned = " ".join(value.split())
        if len(cleaned) < 2:
            raise serializers.ValidationError("Full name must be at least 2 characters.")
        return cleaned

    def update(self, instance, validated_data):
        profile_data = validated_data.pop("profile", None)
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()

        if profile_data is not None:
            profile, _ = UserProfile.objects.get_or_create(user=instance)
            for attr, val in profile_data.items():
                setattr(profile, attr, val)
            profile.save()

        return instance


class RegisterSerializer(serializers.ModelSerializer):
    """Public self-registration endpoint. Role is ALWAYS locked to 'student' server-side."""

    password = serializers.CharField(
        write_only=True,
        style={"input_type": "password"},
        trim_whitespace=False,
    )
    password_confirm = serializers.CharField(
        write_only=True,
        style={"input_type": "password"},
        trim_whitespace=False,
    )

    class Meta:
        model = User
        fields = [
            "email",
            "full_name",
            "password",
            "password_confirm",
            "phone",
            "institution",
            "department",
        ]

    def validate_email(self, value: str) -> str:
        normalized = value.strip().lower()
        if User.objects.filter(email=normalized).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return normalized

    def validate_full_name(self, value: str) -> str:
        cleaned = " ".join(value.split())
        if len(cleaned) < 2:
            raise serializers.ValidationError("Full name must be at least 2 characters.")
        return cleaned

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})
        candidate_user = User(
            email=attrs.get("email", ""),
            full_name=attrs.get("full_name", ""),
        )
        validate_password(attrs["password"], user=candidate_user)
        return attrs

    def create(self, validated_data):
        validated_data.pop("password_confirm")
        password = validated_data.pop("password")
        # Never trust any role supplied by client during self-registration
        user = User.objects.create_user(
            password=password,
            role=User.Role.STUDENT,
            **validated_data,
        )
        UserProfile.objects.create(user=user)
        return user


class S2ATokenObtainPairSerializer(TokenObtainPairSerializer):
    """Issues JWT pair enriched with role and basic identity claims."""

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["user_id"] = str(user.pk)
        token["email"] = user.email
        token["role"] = user.role
        token["full_name"] = user.full_name
        return token

    def validate(self, attrs):
        if "email" in attrs and isinstance(attrs["email"], str):
            attrs["email"] = attrs["email"].strip().lower()
        data = super().validate(attrs)
        UserProfile.objects.get_or_create(user=self.user)
        data["user"] = UserSerializer(self.user).data
        return data


class RefreshAndRotateSerializer(serializers.Serializer):
    """Validates refresh token against MongoDB RevokedToken store and rotates it."""

    refresh = serializers.CharField(write_only=True)

    def validate(self, attrs):
        raw_refresh = attrs["refresh"]
        try:
            old_token = RefreshToken(raw_refresh)
        except TokenError as exc:
            raise serializers.ValidationError({"refresh": f"Invalid or expired token: {exc}"})

        jti = str(old_token.get("jti", ""))
        user_id = str(old_token.get("user_id", ""))
        if not jti or RevokedToken.objects.filter(jti=jti).exists():
            raise serializers.ValidationError({"refresh": "This refresh token has been revoked."})

        user = User.objects.filter(pk=user_id, is_active=True).first()
        if user is None:
            raise serializers.ValidationError({"refresh": "Account is unavailable or deactivated."})

        exp_ts = old_token.get("exp")
        expires_at = datetime.fromtimestamp(exp_ts, tz=timezone.utc)
        RevokedToken.objects.get_or_create(
            jti=jti,
            defaults={"user": user, "expires_at": expires_at, "reason": "rotated"},
        )

        new_refresh = S2ATokenObtainPairSerializer.get_token(user)
        return {
            "access": str(new_refresh.access_token),
            "refresh": str(new_refresh),
            "user": user,
        }


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField(write_only=True)

    def validate_refresh(self, value: str):
        try:
            token = RefreshToken(value)
        except TokenError as exc:
            raise serializers.ValidationError(f"Invalid or expired refresh token: {exc}")
        return token


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True, trim_whitespace=False)
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)
    new_password_confirm = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_current_password(self, value: str) -> str:
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def validate(self, attrs):
        if attrs["new_password"] != attrs["new_password_confirm"]:
            raise serializers.ValidationError(
                {"new_password_confirm": "New passwords do not match."}
            )
        if attrs["current_password"] == attrs["new_password"]:
            raise serializers.ValidationError(
                {"new_password": "New password must differ from current password."}
            )
        validate_password(attrs["new_password"], user=self.context["request"].user)
        return attrs


class AdminUserUpdateSerializer(serializers.ModelSerializer):
    """Administrator-only serializer to manage user roles and activation state."""

    class Meta:
        model = User
        fields = ["role", "is_active", "is_email_verified"]

    def validate(self, attrs):
        request = self.context.get("request")
        target = self.instance
        if request and target and str(request.user.pk) == str(target.pk):
            if "is_active" in attrs and attrs["is_active"] is False:
                raise serializers.ValidationError(
                    {"is_active": "Administrators cannot deactivate their own account."}
                )
            if "role" in attrs and attrs["role"] != User.Role.ADMINISTRATOR:
                raise serializers.ValidationError(
                    {"role": "Administrators cannot remove their own administrator role."}
                )
        return attrs


class AuditLogSerializer(serializers.ModelSerializer):
    id = ObjectIdField(read_only=True)
    actor_email = serializers.SerializerMethodField()
    target_email = serializers.SerializerMethodField()

    class Meta:
        model = AuditLog
        fields = [
            "id",
            "action",
            "actor_email",
            "target_email",
            "ip_address",
            "metadata",
            "created_at",
        ]

    def get_actor_email(self, obj) -> str | None:
        return obj.actor.email if obj.actor else None

    def get_target_email(self, obj) -> str | None:
        return obj.target_user.email if obj.target_user else None
