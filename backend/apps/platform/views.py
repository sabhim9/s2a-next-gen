"""Phase 2 API views: public program catalog, applications, status tracking, and admin review."""
from bson import ObjectId
from django.db.models import Q
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import AuditLog, User
from apps.accounts.permissions import IsAdministrator, IsMentorOrAdministrator, IsStudent
from apps.accounts.serializers import UserSerializer
from apps.accounts.services import record_audit_event
from .models import ApplicationStatusEvent, InternshipApplication, InternshipProgram
from .serializers import (
    AdminApplicationReviewSerializer,
    AdminProgramWriteSerializer,
    ApplicationCreateSerializer,
    ApplicationDetailSerializer,
    InternshipProgramSerializer,
    PublicApplicationTrackSerializer,
)
from .services import WITHDRAWABLE_STATUSES


# ---------------------------------------------------------------------------
# Public Program Catalog
# ---------------------------------------------------------------------------


class PublicProgramListView(generics.ListAPIView):
    """Publicly browse open internship tracks with pillar & keyword filters."""

    serializer_class = InternshipProgramSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        qs = InternshipProgram.objects.filter(status=InternshipProgram.Status.OPEN)
        pillar = self.request.query_params.get("pillar")
        if pillar in dict(InternshipProgram.Pillar.choices):
            qs = qs.filter(pillar=pillar)

        search = (self.request.query_params.get("q") or "").strip()
        if search:
            qs = qs.filter(
                Q(title__icontains=search)
                | Q(summary__icontains=search)
                | Q(description__icontains=search)
            )
        return qs.order_by("-created_at")


class PublicProgramDetailView(generics.RetrieveAPIView):
    """Public detail page for a single internship program by slug."""

    serializer_class = InternshipProgramSerializer
    permission_classes = [permissions.AllowAny]
    lookup_field = "slug"

    def get_queryset(self):
        user = self.request.user
        if user and user.is_authenticated and getattr(user, "role", None) == User.Role.ADMINISTRATOR:
            return InternshipProgram.objects.all()
        return InternshipProgram.objects.filter(status=InternshipProgram.Status.OPEN)


# ---------------------------------------------------------------------------
# Public Privacy-Safe Application Status Tracker
# ---------------------------------------------------------------------------


class PublicApplicationTrackView(APIView):
    """Look up non-PII application status and timeline using its tracking code."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request, code: str):
        normalized = (code or "").strip().upper()
        application = (
            InternshipApplication.objects.select_related("program", "student")
            .prefetch_related("status_events")
            .filter(tracking_code=normalized)
            .first()
        )
        if not application:
            raise NotFound("No application matched that tracking code.")
        return Response(PublicApplicationTrackSerializer(application).data)


# ---------------------------------------------------------------------------
# Student Application Workflow
# ---------------------------------------------------------------------------


class StudentApplicationCreateView(generics.CreateAPIView):
    """Student-only submission endpoint supporting validated resume upload."""

    serializer_class = ApplicationCreateSerializer
    permission_classes = [IsStudent]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        application = serializer.save()

        record_audit_event(
            action=AuditLog.Action.PROFILE_UPDATED,
            request=request,
            actor=request.user,
            target_user=request.user,
            metadata={
                "event": "application_submitted",
                "tracking_code": application.tracking_code,
                "program_slug": application.program.slug,
            },
        )
        return Response(
            ApplicationDetailSerializer(application, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class StudentApplicationListView(generics.ListAPIView):
    """List applications owned by the authenticated student."""

    serializer_class = ApplicationDetailSerializer
    permission_classes = [IsStudent]

    def get_queryset(self):
        return (
            InternshipApplication.objects.select_related("program", "student", "assigned_mentor")
            .prefetch_related("status_events")
            .filter(student=self.request.user)
            .order_by("-created_at")
        )


class StudentApplicationDetailView(generics.RetrieveAPIView):
    """Retrieve a single application owned by the authenticated student."""

    serializer_class = ApplicationDetailSerializer
    permission_classes = [IsStudent]

    def get_queryset(self):
        return (
            InternshipApplication.objects.select_related("program", "student", "assigned_mentor")
            .prefetch_related("status_events")
            .filter(student=self.request.user)
        )

    def get_object(self):
        pk = self.kwargs.get("pk", "")
        if not ObjectId.is_valid(str(pk)):
            raise NotFound("Application not found.")
        return super().get_object()


class StudentApplicationWithdrawView(APIView):
    """Allow students to withdraw an application while submitted or under review."""

    permission_classes = [IsStudent]

    def post(self, request, pk: str):
        if not ObjectId.is_valid(str(pk)):
            raise NotFound("Application not found.")
        application = (
            InternshipApplication.objects.select_related("program", "student", "assigned_mentor")
            .filter(pk=pk, student=request.user)
            .first()
        )
        if not application:
            raise NotFound("Application not found.")
        if application.status not in WITHDRAWABLE_STATUSES:
            raise ValidationError(
                f"Cannot withdraw an application with status '{application.status}'."
            )

        old_status = application.status
        application.status = InternshipApplication.Status.WITHDRAWN
        application.save(update_fields=["status", "updated_at"])
        ApplicationStatusEvent.objects.create(
            application=application,
            from_status=old_status,
            to_status=InternshipApplication.Status.WITHDRAWN,
            note="Withdrawn by applicant.",
            changed_by=request.user,
        )
        return Response(
            ApplicationDetailSerializer(application, context={"request": request}).data
        )


# ---------------------------------------------------------------------------
# Mentor Assigned Applications
# ---------------------------------------------------------------------------


class MentorAssignedApplicationsView(generics.ListAPIView):
    """Approved applications assigned to the current mentor (all for admins)."""

    serializer_class = ApplicationDetailSerializer
    permission_classes = [IsMentorOrAdministrator]

    def get_queryset(self):
        qs = InternshipApplication.objects.select_related(
            "program", "student", "assigned_mentor"
        ).prefetch_related("status_events")
        if self.request.user.is_administrator:
            return qs.filter(status=InternshipApplication.Status.APPROVED)
        return qs.filter(
            assigned_mentor=self.request.user,
            status=InternshipApplication.Status.APPROVED,
        )


# ---------------------------------------------------------------------------
# Administrator Program & Application Management
# ---------------------------------------------------------------------------


class AdminProgramListCreateView(generics.ListCreateAPIView):
    """Admin list (all statuses) and create internship programs."""

    permission_classes = [IsAdministrator]

    def get_queryset(self):
        qs = InternshipProgram.objects.all().order_by("-created_at")
        status_filter = self.request.query_params.get("status")
        if status_filter in dict(InternshipProgram.Status.choices):
            qs = qs.filter(status=status_filter)
        return qs

    def get_serializer_class(self):
        if self.request.method == "POST":
            return AdminProgramWriteSerializer
        return InternshipProgramSerializer

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class AdminProgramDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Admin retrieve, update, or safely delete a program without applications."""

    permission_classes = [IsAdministrator]
    queryset = InternshipProgram.objects.all()

    def get_object(self):
        pk = self.kwargs.get("pk", "")
        if not ObjectId.is_valid(str(pk)):
            raise NotFound("Program not found.")
        return super().get_object()

    def get_serializer_class(self):
        if self.request.method in ("PATCH", "PUT"):
            return AdminProgramWriteSerializer
        return InternshipProgramSerializer

    def destroy(self, request, *args, **kwargs):
        program = self.get_object()
        if program.applications.exists():
            raise ValidationError(
                "Cannot delete a program that already has applications. Archive it instead."
            )
        return super().destroy(request, *args, **kwargs)


class AdminMentorListView(generics.ListAPIView):
    """Active mentors available for application assignment."""

    serializer_class = UserSerializer
    permission_classes = [IsAdministrator]

    def get_queryset(self):
        return User.objects.filter(role=User.Role.MENTOR, is_active=True).order_by("full_name")


class AdminApplicationListView(generics.ListAPIView):
    """Admin filterable list of all student internship applications."""

    serializer_class = ApplicationDetailSerializer
    permission_classes = [IsAdministrator]

    def get_queryset(self):
        qs = (
            InternshipApplication.objects.select_related("program", "student", "assigned_mentor")
            .prefetch_related("status_events")
            .order_by("-created_at")
        )
        status_filter = self.request.query_params.get("status")
        if status_filter in dict(InternshipApplication.Status.choices):
            qs = qs.filter(status=status_filter)

        search = (self.request.query_params.get("q") or "").strip()
        if search:
            qs = qs.filter(
                Q(tracking_code__icontains=search)
                | Q(student__email__icontains=search)
                | Q(student__full_name__icontains=search)
                | Q(program__title__icontains=search)
            )
        return qs


class AdminApplicationDetailView(generics.RetrieveUpdateAPIView):
    """Admin review, approve/reject, add notes, and assign a mentor."""

    permission_classes = [IsAdministrator]
    http_method_names = ["get", "patch", "head", "options"]
    queryset = InternshipApplication.objects.select_related(
        "program", "student", "assigned_mentor"
    ).prefetch_related("status_events")

    def get_object(self):
        pk = self.kwargs.get("pk", "")
        if not ObjectId.is_valid(str(pk)):
            raise NotFound("Application not found.")
        return super().get_object()

    def get_serializer_class(self):
        if self.request.method == "PATCH":
            return AdminApplicationReviewSerializer
        return ApplicationDetailSerializer

    def patch(self, request, *args, **kwargs):
        application = self.get_object()
        serializer = AdminApplicationReviewSerializer(
            instance=application,
            data=request.data,
            partial=True,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        old_status = application.status
        changed_fields = ["updated_at"]

        if "status" in data:
            application.status = data["status"]
            application.reviewed_by = request.user
            application.reviewed_at = timezone.now()
            changed_fields.extend(["status", "reviewed_by", "reviewed_at"])

        if "reviewer_notes" in data:
            application.reviewer_notes = data["reviewer_notes"]
            changed_fields.append("reviewer_notes")

        if "assigned_mentor_id" in data:
            application.assigned_mentor = data["assigned_mentor_id"]
            changed_fields.append("assigned_mentor")

        application.save(update_fields=list(dict.fromkeys(changed_fields)))

        if "status" in data and data["status"] != old_status:
            ApplicationStatusEvent.objects.create(
                application=application,
                from_status=old_status,
                to_status=application.status,
                note=(data.get("reviewer_notes") or f"Status updated to {application.get_status_display()}.")[:400],
                changed_by=request.user,
            )

        return Response(
            ApplicationDetailSerializer(application, context={"request": request}).data
        )
