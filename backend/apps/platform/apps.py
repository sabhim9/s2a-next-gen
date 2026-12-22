from django.apps import AppConfig


class PlatformConfig(AppConfig):
    default_auto_field = "django_mongodb_backend.fields.ObjectIdAutoField"
    name = "apps.platform"
    verbose_name = "S2A Platform Domain"
