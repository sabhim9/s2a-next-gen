"""Serializers for internship programs, applications, and public status tracking."""
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import serializers

from apps.accounts.models import User
from apps.core.serializers import ObjectIdField
from apps.core.validators import validate_document_upload
from .models import ApplicationStatusEvent, InternshipApplication, InternshipProgram
from .services import can_transition_status, generate_tracking_code, mask_full_name


class InternshipProgramSerializer(serializers.ModelSerializer):
    """Public read representation of an internship program."""

    id = ObjectIdField(read_only=True)
    pillar_display = serializers.CharField(source="get_pillar_display", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    is_accepting_applications = serializers.SerializerMethodField()
    user_application = serializers.SerializerMethodField()

    class Meta:
        model = InternshipProgram
        fields = [
            "id",
            "slug",
            "title",
            "pillar",
            "pillar_display",
            "summary",
            "description",
            "duration_weeks",
            "capacity",
            "status",
            "status_display",
            "eligibility_rules",
            "skills_gained",
            "application_deadline",
            "is_accepting_applications",
            "user_application",
            "created_at",
            "updated_at",
        ]

    def get_is_accepting_applications(self, obj) -> bool:
        if obj.status != InternshipProgram.Status.OPEN:
            return False
        if obj.application_deadline and obj.application_deadline < timezone.now():
            return False
        return True

    def get_user_application(self, obj):
        request = self.context.get("request")
        if not request or not request.user or not request.user.is_authenticated:
            return None
        if getattr(request.user, "role", None) != User.Role.STUDENT:
            return None
        app = InternshipApplication.objects.filter(program=obj, student=request.user).first()
        if not app:
            return None
        return {
            "id": str(app.pk),
            "tracking_code": app.tracking_code,
            "status": app.status,
            "status_display": app.get_status_display(),
        }


class AdminProgramWriteSerializer(serializers.ModelSerializer):
    """Administrator serializer for creating or updating internship programs."""

    id = ObjectIdField(read_only=True)
    slug = serializers.SlugField(max_length=120, required=False, allow_blank=True)

    class Meta:
        model = InternshipProgram
        fields = [
            "id",
            "slug",
            "title",
            "pillar",
            "summary",
            "description",
            "duration_weeks",
            "capacity",
            "status",
            "eligibility_rules",
            "skills_gained",
            "application_deadline",
        ]

    def validate_title(self, value: str) -> str:
        cleaned = " ".join(value.split())
        if len(cleaned) < 4:
            raise serializers.ValidationError("Program title must be at least 4 characters.")
        return cleaned

    def validate_duration_weeks(self, value: int) -> int:
        if value < 1 or value > 52:
            raise serializers.ValidationError("Duration must be between 1 and 52 weeks.")
        return value

    def validate_capacity(self, value: int) -> int:
        if value < 1 or value > 5000:
            raise serializers.ValidationError("Capacity must be between 1 and 5000.")
        return value

    def validate_skills_gained(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError("skills_gained must be a list of strings.")
        return [str(s).strip() for s in value if str(s).strip()][:20]

    def validate_eligibility_rules(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("eligibility_rules must be a JSON object.")
        return value

    def validate(self, attrs):
        if not self.instance and not attrs.get("slug"):
            base_slug = slugify(attrs.get("title", "program"))[:100] or "program"
            candidate = base_slug
            counter = 1
            while InternshipProgram.objects.filter(slug=candidate).exists():
                counter += 1
                candidate = f"{base_slug}-{counter}"
            attrs["slug"] = candidate
        return attrs


class ApplicationStatusEventSerializer(serializers.ModelSerializer):
    id = ObjectIdField(read_only=True)
    to_status_display = serializers.CharField(source="get_to_status_display", read_only=True)

    class Meta:
        model = ApplicationStatusEvent
        fields = ["id", "from_status", "to_status", "to_status_display", "note", "created_at"]


class PublicApplicationTrackSerializer(serializers.ModelSerializer):
    """Privacy-safe status tracking response (zero PII / no email, phone, SOP, or resume)."""

    program_title = serializers.CharField(source="program.title", read_only=True)
    program_slug = serializers.CharField(source="program.slug", read_only=True)
    program_pillar = serializers.CharField(source="program.get_pillar_display", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    applicant_initials = serializers.SerializerMethodField()
    timeline = ApplicationStatusEventSerializer(source="status_events", many=True, read_only=True)

    class Meta:
        model = InternshipApplication
        fields = [
            "tracking_code",
            "applicant_initials",
            "program_title",
            "program_slug",
            "program_pillar",
            "status",
            "status_display",
            "created_at",
            "updated_at",
            "reviewed_at",
            "timeline",
        ]

    def get_applicant_initials(self, obj) -> str:
        return mask_full_name(obj.student.full_name)


class ApplicationCreateSerializer(serializers.ModelSerializer):
    """Student submission serializer enforcing open program, deadline, uniqueness & upload safety."""

    program_id = ObjectIdField(write_only=True)
    resume = serializers.FileField(
        required=False, allow_null=True, validators=[validate_document_upload]
    )

    class Meta:
        model = InternshipApplication
        fields = ["program_id", "statement_of_purpose", "portfolio_url", "resume"]

    def validate_statement_of_purpose(self, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 40:
            raise serializers.ValidationError(
                "Please write at least 40 characters explaining your motivation and goals."
            )
        return cleaned

    def validate(self, attrs):
        program_id = attrs.pop("program_id")
        program = InternshipProgram.objects.filter(pk=program_id).first()
        if not program:
            raise serializers.ValidationError({"program_id": "Selected program does not exist."})
        if program.status != InternshipProgram.Status.OPEN:
            raise serializers.ValidationError(
                {"program_id": "This program is not currently accepting applications."}
            )
        if program.application_deadline and program.application_deadline < timezone.now():
            raise serializers.ValidationError(
                {"program_id": "The application deadline for this program has passed."}
            )

        student = self.context["request"].user
        if InternshipApplication.objects.filter(program=program, student=student).exists():
            raise serializers.ValidationError(
                {"program_id": "You have already submitted an application for this program."}
            )

        attrs["program"] = program
        return attrs

    def create(self, validated_data):
        student = self.context["request"].user
        code = generate_tracking_code()
        while InternshipApplication.objects.filter(tracking_code=code).exists():
            code = generate_tracking_code()

        application = InternshipApplication.objects.create(
            tracking_code=code,
            student=student,
            status=InternshipApplication.Status.SUBMITTED,
            **validated_data,
        )
        ApplicationStatusEvent.objects.create(
            application=application,
            from_status="",
            to_status=InternshipApplication.Status.SUBMITTED,
            note="Application received and queued for review.",
            changed_by=student,
        )
        return application


class ApplicationDetailSerializer(serializers.ModelSerializer):
    """Full application detail for owning student, assigned mentor, or administrator."""

    id = ObjectIdField(read_only=True)
    program = serializers.SerializerMethodField()
    student = serializers.SerializerMethodField()
    assigned_mentor = serializers.SerializerMethodField()
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    timeline = ApplicationStatusEventSerializer(source="status_events", many=True, read_only=True)

    class Meta:
        model = InternshipApplication
        fields = [
            "id",
            "tracking_code",
            "program",
            "student",
            "assigned_mentor",
            "statement_of_purpose",
            "portfolio_url",
            "resume",
            "status",
            "status_display",
            "reviewer_notes",
            "reviewed_at",
            "created_at",
            "updated_at",
            "timeline",
        ]

    def get_program(self, obj):
        return {
            "id": str(obj.program.pk),
            "slug": obj.program.slug,
            "title": obj.program.title,
            "pillar": obj.program.pillar,
            "pillar_display": obj.program.get_pillar_display(),
            "duration_weeks": obj.program.duration_weeks,
        }

    def get_student(self, obj):
        return {
            "id": str(obj.student.pk),
            "full_name": obj.student.full_name,
            "email": obj.student.email,
            "institution": obj.student.institution,
            "department": obj.student.department,
        }

    def get_assigned_mentor(self, obj):
        if not obj.assigned_mentor:
            return None
        return {
            "id": str(obj.assigned_mentor.pk),
            "full_name": obj.assigned_mentor.full_name,
            "email": obj.assigned_mentor.email,
        }


class AdminApplicationReviewSerializer(serializers.Serializer):
    """Administrator review payload with validated state transitions and mentor assignment."""

    status = serializers.ChoiceField(
        choices=InternshipApplication.Status.choices, required=False
    )
    reviewer_notes = serializers.CharField(
        max_length=2000, required=False, allow_blank=True
    )
    assigned_mentor_id = ObjectIdField(required=False, allow_null=True, allow_blank=True)

    def validate_assigned_mentor_id(self, value):
        if not value:
            return None
        mentor = User.objects.filter(
            pk=value, role=User.Role.MENTOR, is_active=True
        ).first()
        if not mentor:
            raise serializers.ValidationError("Selected user is not an active mentor.")
        return mentor

    def validate(self, attrs):
        app = self.instance
        new_status = attrs.get("status")
        if new_status and not can_transition_status(app.status, new_status):
            raise serializers.ValidationError(
                {
                    "status": f"Cannot transition application from '{app.status}' to '{new_status}'."
                }
            )
        return attrs
