from django.contrib import admin

from .models import (
    AIAssistantSession,
    ApplicationStatusEvent,
    Certificate,
    InternshipApplication,
    InternshipProgram,
    ProjectTeam,
    SubmissionEvaluation,
    Task,
    TaskSubmission,
    VirtualLab,
)

admin.site.register(InternshipProgram)
admin.site.register(InternshipApplication)
admin.site.register(ApplicationStatusEvent)
admin.site.register(Task)
admin.site.register(TaskSubmission)
admin.site.register(SubmissionEvaluation)
admin.site.register(Certificate)
admin.site.register(ProjectTeam)
admin.site.register(VirtualLab)
admin.site.register(AIAssistantSession)
