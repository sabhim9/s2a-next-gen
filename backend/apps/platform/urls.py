from django.urls import path

from .views import (
    AdminApplicationDetailView,
    AdminApplicationListView,
    AdminMentorListView,
    AdminProgramDetailView,
    AdminProgramListCreateView,
    MentorAssignedApplicationsView,
    PublicApplicationTrackView,
    PublicProgramDetailView,
    PublicProgramListView,
    StudentApplicationCreateView,
    StudentApplicationDetailView,
    StudentApplicationListView,
    StudentApplicationWithdrawView,
)

urlpatterns = [
    # Public catalog & tracking
    path("programs/", PublicProgramListView.as_view(), name="programs-list"),
    path("programs/<slug:slug>/", PublicProgramDetailView.as_view(), name="programs-detail"),
    path(
        "applications/track/<str:code>/",
        PublicApplicationTrackView.as_view(),
        name="applications-track",
    ),
    # Student applications
    path("applications/", StudentApplicationCreateView.as_view(), name="applications-create"),
    path("applications/mine/", StudentApplicationListView.as_view(), name="applications-mine"),
    path(
        "applications/mine/<str:pk>/",
        StudentApplicationDetailView.as_view(),
        name="applications-mine-detail",
    ),
    path(
        "applications/mine/<str:pk>/withdraw/",
        StudentApplicationWithdrawView.as_view(),
        name="applications-withdraw",
    ),
    # Mentor view
    path(
        "mentor/applications/",
        MentorAssignedApplicationsView.as_view(),
        name="mentor-applications-list",
    ),
    # Admin management
    path("admin/programs/", AdminProgramListCreateView.as_view(), name="admin-programs-list"),
    path("admin/programs/<str:pk>/", AdminProgramDetailView.as_view(), name="admin-programs-detail"),
    path("admin/mentors/", AdminMentorListView.as_view(), name="admin-mentors-list"),
    path("admin/applications/", AdminApplicationListView.as_view(), name="admin-applications-list"),
    path(
        "admin/applications/<str:pk>/",
        AdminApplicationDetailView.as_view(),
        name="admin-applications-detail",
    ),
]
