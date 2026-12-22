"""Core S2A Next Gen MongoDB domain data models (Phases 2–6 schema foundation).

All models inherit ObjectIdAutoField primary keys via `DEFAULT_AUTO_FIELD`
and store structured nested metadata (rubrics, scores, lab steps, messages)
cleanly in MongoDB-native JSON documents.
"""
from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel
from apps.core.validators import validate_document_upload


class InternshipProgram(TimeStampedModel):
    """Academic, Research, AI Solutions, or Virtual Labs internship track."""

    class Pillar(models.TextChoices):
        ACADEMIC = "academic", "Academic"
        RESEARCH = "research", "Research"
        AI_SOLUTIONS = "ai_solutions", "AI Solutions"
        VIRTUAL_LABS = "virtual_labs", "Virtual Labs"

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        OPEN = "open", "Open"
        CLOSED = "closed", "Closed"
        ARCHIVED = "archived", "Archived"

    slug = models.SlugField(max_length=120, unique=True)
    title = models.CharField(max_length=180)
    pillar = models.CharField(max_length=30, choices=Pillar.choices, db_index=True)
    summary = models.TextField(max_length=600)
    description = models.TextField()
    duration_weeks = models.PositiveSmallIntegerField(default=8)
    capacity = models.PositiveIntegerField(default=50)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT, db_index=True
    )
    eligibility_rules = models.JSONField(default=dict, blank=True)
    skills_gained = models.JSONField(default=list, blank=True)
    application_deadline = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="created_programs",
    )

    class Meta:
        db_table = "s2a_programs"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.title} ({self.get_pillar_display()})"


class InternshipApplication(TimeStampedModel):
    """Student application lifecycle with admin review & mentor assignment."""

    class Status(models.TextChoices):
        SUBMITTED = "submitted", "Submitted"
        UNDER_REVIEW = "under_review", "Under Review"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        WITHDRAWN = "withdrawn", "Withdrawn"

    tracking_code = models.CharField(max_length=32, unique=True, db_index=True)
    program = models.ForeignKey(
        InternshipProgram,
        on_delete=models.PROTECT,
        related_name="applications",
    )
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="applications",
    )
    assigned_mentor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="mentee_applications",
    )
    statement_of_purpose = models.TextField(max_length=3000)
    resume = models.FileField(
        upload_to="applications/resumes/%Y/%m/",
        blank=True,
        null=True,
        validators=[validate_document_upload],
    )
    portfolio_url = models.URLField(max_length=300, blank=True, default="")
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.SUBMITTED, db_index=True
    )
    reviewer_notes = models.TextField(blank=True, default="")
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_applications",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "s2a_applications"
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["program", "student"],
                name="unique_application_per_program_student",
            )
        ]

    def __str__(self) -> str:
        return f"{self.tracking_code} — {self.student_id} ({self.status})"


class ApplicationStatusEvent(TimeStampedModel):
    """Immutable status timeline entry for internship application tracking."""

    application = models.ForeignKey(
        InternshipApplication,
        on_delete=models.CASCADE,
        related_name="status_events",
    )
    from_status = models.CharField(max_length=20, blank=True, default="")
    to_status = models.CharField(
        max_length=20, choices=InternshipApplication.Status.choices
    )
    note = models.CharField(max_length=400, blank=True, default="")
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="application_status_changes",
    )

    class Meta:
        db_table = "s2a_application_events"
        ordering = ["created_at"]

    def __str__(self) -> str:
        return f"{self.application_id}: {self.from_status} -> {self.to_status}"


class Task(TimeStampedModel):
    """Assignable learning task with prerequisites, deadlines, and rubric criteria."""

    class Type(models.TextChoices):
        ASSIGNMENT = "assignment", "Assignment"
        PROJECT = "project", "Project Milestone"
        LAB = "lab", "Virtual Lab"
        FINAL_ASSESSMENT = "final_assessment", "Final Assessment"

    program = models.ForeignKey(
        InternshipProgram,
        on_delete=models.CASCADE,
        related_name="tasks",
    )
    title = models.CharField(max_length=200)
    description = models.TextField()
    task_type = models.CharField(
        max_length=25, choices=Type.choices, default=Type.ASSIGNMENT, db_index=True
    )
    order_index = models.PositiveSmallIntegerField(default=0)
    prerequisite_task_ids = models.JSONField(default=list, blank=True)
    rubric = models.JSONField(default=list, blank=True)
    max_score = models.PositiveSmallIntegerField(default=100)
    passing_score = models.PositiveSmallIntegerField(default=60)
    due_at = models.DateTimeField(null=True, blank=True)
    is_published = models.BooleanField(default=False, db_index=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="created_tasks",
    )

    class Meta:
        db_table = "s2a_tasks"
        ordering = ["program", "order_index", "created_at"]

    def __str__(self) -> str:
        return f"{self.title} ({self.task_type})"


class TaskSubmission(TimeStampedModel):
    """Versioned student submission tied to evaluation history."""

    class Status(models.TextChoices):
        SUBMITTED = "submitted", "Submitted"
        IN_REVIEW = "in_review", "In Review"
        REVISION_REQUESTED = "revision_requested", "Revision Requested"
        APPROVED = "approved", "Approved"

    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="submissions")
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="submissions",
    )
    version = models.PositiveSmallIntegerField(default=1)
    content = models.TextField(blank=True, default="")
    repository_url = models.URLField(max_length=300, blank=True, default="")
    attachment = models.FileField(
        upload_to="submissions/%Y/%m/",
        blank=True,
        null=True,
        validators=[validate_document_upload],
    )
    status = models.CharField(
        max_length=25, choices=Status.choices, default=Status.SUBMITTED, db_index=True
    )
    submitted_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "s2a_submissions"
        ordering = ["-submitted_at"]

    def __str__(self) -> str:
        return f"Submission v{self.version} for {self.task_id}"


class SubmissionEvaluation(TimeStampedModel):
    """Mentor rubric marks, feedback, and revision/approval decision."""

    class Decision(models.TextChoices):
        REVISION_REQUESTED = "revision_requested", "Revision Requested"
        APPROVED = "approved", "Approved"

    submission = models.ForeignKey(
        TaskSubmission,
        on_delete=models.CASCADE,
        related_name="evaluations",
    )
    evaluator = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="evaluations_given",
    )
    rubric_scores = models.JSONField(default=dict, blank=True)
    total_score = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    decision = models.CharField(max_length=25, choices=Decision.choices)
    feedback = models.TextField()

    class Meta:
        db_table = "s2a_evaluations"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"Eval({self.decision}, {self.total_score})"


class Certificate(TimeStampedModel):
    """Verifiable completion certificate with unique ID, QR code, and revocation."""

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        REVOKED = "revoked", "Revoked"

    certificate_id = models.CharField(max_length=40, unique=True, db_index=True)
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="certificates",
    )
    program = models.ForeignKey(
        InternshipProgram,
        on_delete=models.PROTECT,
        related_name="certificates",
    )
    final_score = models.DecimalField(max_digits=5, decimal_places=2)
    issued_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="issued_certificates",
    )
    issued_at = models.DateTimeField(auto_now_add=True)
    verification_hash = models.CharField(max_length=64, unique=True)
    pdf_file = models.FileField(upload_to="certificates/pdf/%Y/%m/", blank=True, null=True)
    qr_code_image = models.FileField(upload_to="certificates/qr/%Y/%m/", blank=True, null=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.ACTIVE, db_index=True
    )
    revoked_at = models.DateTimeField(null=True, blank=True)
    revocation_reason = models.TextField(blank=True, default="")

    class Meta:
        db_table = "s2a_certificates"
        ordering = ["-issued_at"]

    def __str__(self) -> str:
        return f"{self.certificate_id} ({self.status})"


class ProjectTeam(TimeStampedModel):
    """Collaborative project repository team managed under a program."""

    program = models.ForeignKey(
        InternshipProgram,
        on_delete=models.CASCADE,
        related_name="teams",
    )
    name = models.CharField(max_length=150)
    mentor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="led_teams",
    )
    member_ids = models.JSONField(default=list, blank=True)
    repository_url = models.URLField(max_length=300, blank=True, default="")
    summary = models.TextField(max_length=1000, blank=True, default="")
    visibility = models.CharField(max_length=20, default="private")

    class Meta:
        db_table = "s2a_project_teams"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.name


class VirtualLab(TimeStampedModel):
    """Interactive virtual lab workspace definition (Phase 6)."""

    slug = models.SlugField(max_length=120, unique=True)
    title = models.CharField(max_length=180)
    category = models.CharField(max_length=60, db_index=True)
    difficulty = models.CharField(max_length=25, default="intermediate")
    description = models.TextField()
    steps = models.JSONField(default=list, blank=True)
    environment_config = models.JSONField(default=dict, blank=True)
    is_published = models.BooleanField(default=False)

    class Meta:
        db_table = "s2a_virtual_labs"
        ordering = ["title"]

    def __str__(self) -> str:
        return self.title


class AIAssistantSession(TimeStampedModel):
    """Conversation transcript for the AI learning assistant (Phase 6)."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="ai_sessions",
    )
    title = models.CharField(max_length=180, default="New Learning Session")
    context_type = models.CharField(max_length=40, default="general")
    messages = models.JSONField(default=list, blank=True)

    class Meta:
        db_table = "s2a_ai_sessions"
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return f"{self.title} ({self.user_id})"
