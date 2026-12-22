"""Idempotent management command to seed the four flagship S2A Next Gen internship tracks."""
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.accounts.models import User
from apps.platform.models import InternshipProgram

FLAGSHIP_PROGRAMS = [
    {
        "slug": "full-stack-academic-capstone",
        "title": "Full-Stack Academic Capstone Track",
        "pillar": InternshipProgram.Pillar.ACADEMIC,
        "summary": "Build a production web system with Django, React, and MongoDB using milestone reviews and rubric grading.",
        "description": (
            "Designed for undergraduate and graduate learners seeking structured industry experience. "
            "Participants progress through requirements modeling, REST API design, authentication, testing, "
            "and deployment under weekly mentor evaluations leading to a QR-verifiable certificate."
        ),
        "duration_weeks": 8,
        "capacity": 60,
        "skills_gained": ["React", "Django REST Framework", "MongoDB", "RBAC Security", "Automated Testing"],
        "eligibility_rules": {
            "minimum_year": "2nd Year Undergraduate or equivalent",
            "prerequisites": "Basic Python and JavaScript familiarity",
            "weekly_commitment_hours": 10,
        },
    },
    {
        "slug": "applied-research-sprint",
        "title": "Applied Research & Reproducibility Sprint",
        "pillar": InternshipProgram.Pillar.RESEARCH,
        "summary": "Execute literature synthesis, experimental design, and peer-reviewed technical reporting with research mentors.",
        "description": (
            "Work alongside domain mentors to formulate testable research questions, build reproducible "
            "notebooks and benchmark pipelines, and publish an open research dossier reviewed against "
            "rigorous academic rubrics."
        ),
        "duration_weeks": 10,
        "capacity": 40,
        "skills_gained": ["Literature Review", "Experimental Design", "Statistical Analysis", "Technical Writing"],
        "eligibility_rules": {
            "minimum_year": "3rd Year Undergraduate, Master's, or PhD",
            "prerequisites": "Data analysis fundamentals",
            "weekly_commitment_hours": 12,
        },
    },
    {
        "slug": "ai-solutions-engineering",
        "title": "AI Solutions & Applied LLM Engineering",
        "pillar": InternshipProgram.Pillar.AI_SOLUTIONS,
        "summary": "Ship end-to-end RAG, evaluation, and responsible AI workflows with structured latency and accuracy benchmarks.",
        "description": (
            "Move beyond toy demos to build reliable AI services. You will design evaluation harnesses, "
            "retrieval pipelines, safety guardrails, and user-facing AI assistants evaluated by senior "
            "AI engineers and documented in your team repository."
        ),
        "duration_weeks": 12,
        "capacity": 50,
        "skills_gained": ["Python", "Applied LLMs", "RAG Pipelines", "Model Evaluation", "API Engineering"],
        "eligibility_rules": {
            "minimum_year": "Any degree learner or early-career developer",
            "prerequisites": "Comfortable with Python and REST APIs",
            "weekly_commitment_hours": 14,
        },
    },
    {
        "slug": "virtual-labs-cloud-mlops",
        "title": "Virtual Labs: Cloud, Data & MLOps",
        "pillar": InternshipProgram.Pillar.VIRTUAL_LABS,
        "summary": "Complete hands-on containerized lab exercises covering Docker, MongoDB indexing, CI/CD, and observability.",
        "description": (
            "Master deployment and operations inside guided virtual labs. Students complete progressive, "
            "prerequisite-gated labs including database indexing, automated test pipelines, secret management, "
            "and production monitoring."
        ),
        "duration_weeks": 6,
        "capacity": 80,
        "skills_gained": ["Docker", "CI/CD", "MongoDB Operations", "Observability", "Security Hardening"],
        "eligibility_rules": {
            "minimum_year": "Open to all registered students",
            "prerequisites": "Command-line and Git basics",
            "weekly_commitment_hours": 8,
        },
    },
]


class Command(BaseCommand):
    help = "Seed the four flagship S2A Next Gen internship programs (idempotent)."

    def handle(self, *args, **options):
        admin = User.objects.filter(role=User.Role.ADMINISTRATOR).first()
        deadline = timezone.now() + timedelta(days=90)
        created_count = 0

        for data in FLAGSHIP_PROGRAMS:
            _, created = InternshipProgram.objects.get_or_create(
                slug=data["slug"],
                defaults={
                    **data,
                    "status": InternshipProgram.Status.OPEN,
                    "application_deadline": deadline,
                    "created_by": admin,
                },
            )
            if created:
                created_count += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {created_count} new program(s) ({len(FLAGSHIP_PROGRAMS)} total defined)."
            )
        )
