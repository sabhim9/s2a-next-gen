"""Idempotent management command to seed the initial administrator account from env vars."""
import os

from django.core.management.base import BaseCommand, CommandError

from apps.accounts.models import User, UserProfile


class Command(BaseCommand):
    help = "Create or verify the initial S2A Next Gen administrator account from environment variables."

    def handle(self, *args, **options):
        email = os.getenv("SEED_ADMIN_EMAIL", "").strip().lower()
        password = os.getenv("SEED_ADMIN_PASSWORD", "")
        full_name = os.getenv("SEED_ADMIN_NAME", "S2A Administrator").strip()

        if not email or not password:
            raise CommandError(
                "SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD environment variables must be set."
            )

        user, created = User.objects.get_or_create(
            email=email,
            defaults={
                "full_name": full_name,
                "role": User.Role.ADMINISTRATOR,
                "is_active": True,
                "is_staff": True,
                "is_superuser": True,
                "is_email_verified": True,
            },
        )
        if created:
            user.set_password(password)
            user.save()
            UserProfile.objects.get_or_create(user=user)
            self.stdout.write(self.style.SUCCESS(f"Created administrator account: {email}"))
        else:
            changed = False
            if user.role != User.Role.ADMINISTRATOR:
                user.role = User.Role.ADMINISTRATOR
                changed = True
            if not user.is_active:
                user.is_active = True
                changed = True
            if changed:
                user.save()
            UserProfile.objects.get_or_create(user=user)
            self.stdout.write(self.style.WARNING(f"Administrator account already exists: {email}"))
