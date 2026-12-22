from django.urls import path

from .views import (
    AdminAuditLogListView,
    AdminUserDetailView,
    AdminUserListView,
    DashboardSummaryView,
    MentorRosterView,
)

urlpatterns = [
    path("dashboard/summary/", DashboardSummaryView.as_view(), name="dashboard-summary"),
    path("admin/users/", AdminUserListView.as_view(), name="admin-users-list"),
    path("admin/users/<str:pk>/", AdminUserDetailView.as_view(), name="admin-users-detail"),
    path("admin/audit-logs/", AdminAuditLogListView.as_view(), name="admin-audit-logs"),
    path("mentor/students/", MentorRosterView.as_view(), name="mentor-students-list"),
]
