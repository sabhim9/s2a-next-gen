"""Authentication, profile, and RBAC administration views."""
from datetime import datetime, timezone

from bson import ObjectId
from django.db.models import Q
from rest_framework import generics, permissions, status
from rest_framework.exceptions import NotFound
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import AuditLog, RevokedToken, User, UserProfile
from apps.platform.models import InternshipApplication, InternshipProgram
from .permissions import IsAdministrator, IsMentorOrAdministrator
from .serializers import (
    AdminUserUpdateSerializer,
    AuditLogSerializer,
    ChangePasswordSerializer,
    LogoutSerializer,
    RefreshAndRotateSerializer,
    RegisterSerializer,
    S2ATokenObtainPairSerializer,
    UserSerializer,
    UserSelfUpdateSerializer,
)
from .services import record_audit_event


class AuthRateThrottle(ScopedRateThrottle):
    scope = "auth"


class RegisterView(generics.CreateAPIView):
    """Public student registration. Role is strictly enforced as 'student' server-side."""

    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [AuthRateThrottle]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        refresh = S2ATokenObtainPairSerializer.get_token(user)
        record_audit_event(
            action=AuditLog.Action.USER_REGISTERED,
            request=request,
            actor=user,
            target_user=user,
            metadata={"role": user.role},
        )
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": UserSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(TokenObtainPairView):
    """JWT login returning access/refresh tokens and serialized user profile."""

    serializer_class = S2ATokenObtainPairSerializer
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [AuthRateThrottle]

    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == status.HTTP_200_OK:
            user_data = response.data.get("user", {})
            user = User.objects.filter(pk=user_data.get("id")).first()
            if user:
                record_audit_event(
                    action=AuditLog.Action.USER_LOGIN,
                    request=request,
                    actor=user,
                    target_user=user,
                )
        return response


class RefreshTokenView(APIView):
    """Rotates refresh tokens using the MongoDB-native RevokedToken store."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        serializer = RefreshAndRotateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(
            {
                "access": serializer.validated_data["access"],
                "refresh": serializer.validated_data["refresh"],
            },
            status=status.HTTP_200_OK,
        )


class LogoutView(APIView):
    """Revokes the supplied refresh token in MongoDB."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        token = serializer.validated_data["refresh"]

        jti = str(token.get("jti", ""))
        token_user_id = str(token.get("user_id", ""))
        if token_user_id != str(request.user.pk):
            return Response(
                {
                    "error": {
                        "code": "permission_denied",
                        "message": "You can only revoke your own refresh token.",
                        "details": None,
                    }
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        expires_at = datetime.fromtimestamp(token.get("exp"), tz=timezone.utc)
        RevokedToken.objects.get_or_create(
            jti=jti,
            defaults={
                "user": request.user,
                "expires_at": expires_at,
                "reason": "logout",
            },
        )
        record_audit_event(
            action=AuditLog.Action.USER_LOGOUT,
            request=request,
            actor=request.user,
            target_user=request.user,
        )
        return Response({"detail": "Successfully signed out."}, status=status.HTTP_200_OK)


class MeView(APIView):
    """Retrieve or update the currently authenticated user's profile."""

    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request):
        UserProfile.objects.get_or_create(user=request.user)
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        UserProfile.objects.get_or_create(user=request.user)
        serializer = UserSelfUpdateSerializer(
            request.user,
            data=request.data,
            partial=True,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        record_audit_event(
            action=AuditLog.Action.PROFILE_UPDATED,
            request=request,
            actor=request.user,
            target_user=request.user,
            metadata={"updated_fields": sorted(serializer.validated_data.keys())},
        )
        return Response(UserSerializer(request.user).data)


class ChangePasswordView(APIView):
    """Allows an authenticated user to change their own password."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["password", "updated_at"])
        record_audit_event(
            action=AuditLog.Action.PASSWORD_CHANGED,
            request=request,
            actor=request.user,
            target_user=request.user,
        )
        return Response(
            {"detail": "Password updated successfully."},
            status=status.HTTP_200_OK,
        )


class DashboardSummaryView(APIView):
    """Role-scoped overview returned to the authenticated user's dashboard."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        base = {
            "role": user.role,
            "full_name": user.full_name,
            "email": user.email,
            "phase": "Phase 2 — Programs, Applications & Status Tracking",
            "capabilities": [],
            "metrics": {},
        }

        if user.is_administrator:
            base["capabilities"] = [
                "Manage user accounts and assign roles",
                "Create, open, and archive internship programs",
                "Review applications, approve/reject, and assign mentors",
                "Inspect security & authentication audit logs",
            ]
            base["metrics"] = {
                "total_users": User.objects.count(),
                "open_programs": InternshipProgram.objects.filter(
                    status=InternshipProgram.Status.OPEN
                ).count(),
                "pending_applications": InternshipApplication.objects.filter(
                    status__in=[
                        InternshipApplication.Status.SUBMITTED,
                        InternshipApplication.Status.UNDER_REVIEW,
                    ]
                ).count(),
                "approved_applications": InternshipApplication.objects.filter(
                    status=InternshipApplication.Status.APPROVED
                ).count(),
                "mentors": User.objects.filter(role=User.Role.MENTOR).count(),
                "audit_events": AuditLog.objects.count(),
            }
        elif user.is_mentor:
            base["capabilities"] = [
                "Manage your mentor specialization & capacity",
                "Review approved mentees assigned to you",
                "Create and assign tasks with rubrics (Phase 3)",
                "Evaluate submissions and request revisions (Phase 3)",
            ]
            base["metrics"] = {
                "assigned_students": InternshipApplication.objects.filter(
                    assigned_mentor=user,
                    status=InternshipApplication.Status.APPROVED,
                ).count(),
                "open_programs": InternshipProgram.objects.filter(
                    status=InternshipProgram.Status.OPEN
                ).count(),
                "active_tasks": 0,
                "total_students_on_platform": User.objects.filter(
                    role=User.Role.STUDENT, is_active=True
                ).count(),
            }
        else:
            base["capabilities"] = [
                "Browse internship programs and submit applications",
                "Track application status with unique tracking codes",
                "Maintain your academic profile, skills, and portfolio links",
                "Complete prerequisite tasks and earn certificates (Phases 3–4)",
            ]
            profile, _ = UserProfile.objects.get_or_create(user=user)
            completed_fields = sum(
                bool(val)
                for val in [
                    user.phone,
                    user.institution,
                    user.department,
                    profile.bio,
                    profile.skills,
                    profile.github_url or profile.linkedin_url,
                ]
            )
            base["metrics"] = {
                "profile_completion_pct": round((completed_fields / 6) * 100),
                "applications_count": InternshipApplication.objects.filter(
                    student=user
                ).count(),
                "open_programs": InternshipProgram.objects.filter(
                    status=InternshipProgram.Status.OPEN
                ).count(),
                "certificates_earned": 0,
            }

        return Response(base)


class AdminUserListView(generics.ListAPIView):
    """Administrator-only paginated user directory with role/status/search filters."""

    serializer_class = UserSerializer
    permission_classes = [IsAdministrator]

    def get_queryset(self):
        qs = User.objects.select_related("profile").order_by("-created_at")
        role = self.request.query_params.get("role")
        if role in dict(User.Role.choices):
            qs = qs.filter(role=role)

        is_active = self.request.query_params.get("is_active")
        if is_active in {"true", "false"}:
            qs = qs.filter(is_active=(is_active == "true"))

        search = (self.request.query_params.get("q") or "").strip()
        if search:
            qs = qs.filter(
                Q(email__icontains=search)
                | Q(full_name__icontains=search)
                | Q(institution__icontains=search)
            )
        return qs


class AdminUserDetailView(generics.RetrieveUpdateAPIView):
    """Administrator-only endpoint to inspect or update a user's role or status."""

    permission_classes = [IsAdministrator]
    queryset = User.objects.select_related("profile")
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        pk = self.kwargs.get("pk", "")
        if not ObjectId.is_valid(str(pk)):
            raise NotFound("User not found.")
        return super().get_object()

    def get_serializer_class(self):
        if self.request.method == "PATCH":
            return AdminUserUpdateSerializer
        return UserSerializer

    def patch(self, request, *args, **kwargs):
        target = self.get_object()
        old_role = target.role
        old_active = target.is_active

        serializer = AdminUserUpdateSerializer(
            target,
            data=request.data,
            partial=True,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()

        if updated.role != old_role:
            record_audit_event(
                action=AuditLog.Action.ROLE_UPDATED,
                request=request,
                actor=request.user,
                target_user=updated,
                metadata={"old_role": old_role, "new_role": updated.role},
            )
        if updated.is_active != old_active:
            record_audit_event(
                action=AuditLog.Action.ACCOUNT_STATUS_CHANGED,
                request=request,
                actor=request.user,
                target_user=updated,
                metadata={"old_is_active": old_active, "new_is_active": updated.is_active},
            )

        return Response(UserSerializer(updated).data)


class MentorRosterView(generics.ListAPIView):
    """Read-only list of active students accessible to mentors and administrators."""

    serializer_class = UserSerializer
    permission_classes = [IsMentorOrAdministrator]

    def get_queryset(self):
        return (
            User.objects.select_related("profile")
            .filter(role=User.Role.STUDENT, is_active=True)
            .order_by("full_name")
        )


class AdminAuditLogListView(generics.ListAPIView):
    """Administrator-only security audit log feed."""

    serializer_class = AuditLogSerializer
    permission_classes = [IsAdministrator]

    def get_queryset(self):
        qs = AuditLog.objects.select_related("actor", "target_user").order_by("-created_at")
        action = self.request.query_params.get("action")
        if action in dict(AuditLog.Action.choices):
            qs = qs.filter(action=action)
        return qs
