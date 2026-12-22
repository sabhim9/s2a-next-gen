"""Role-Based Access Control (RBAC) permission classes enforced server-side."""
from rest_framework.permissions import BasePermission

from .models import User


class HasActiveRole(BasePermission):
    """Base permission requiring authenticated, active user with an allowed role."""

    allowed_roles: tuple[str, ...] = ()

    def has_permission(self, request, view) -> bool:
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated or not getattr(user, "is_active", False):
            return False
        if not self.allowed_roles:
            return True
        return getattr(user, "role", None) in self.allowed_roles


class IsStudent(HasActiveRole):
    allowed_roles = (User.Role.STUDENT,)
    message = "This action is restricted to student accounts."


class IsMentor(HasActiveRole):
    allowed_roles = (User.Role.MENTOR,)
    message = "This action is restricted to mentor accounts."


class IsAdministrator(HasActiveRole):
    allowed_roles = (User.Role.ADMINISTRATOR,)
    message = "This action is restricted to administrator accounts."


class IsMentorOrAdministrator(HasActiveRole):
    allowed_roles = (User.Role.MENTOR, User.Role.ADMINISTRATOR)
    message = "This action is restricted to mentors and administrators."


class IsOwnerOrAdministrator(BasePermission):
    """Allows object access only to its owning user or an administrator."""

    message = "You do not have permission to access this resource."

    def has_permission(self, request, view) -> bool:
        user = getattr(request, "user", None)
        return bool(user and user.is_authenticated and getattr(user, "is_active", False))

    def has_object_permission(self, request, view, obj) -> bool:
        user = request.user
        if getattr(user, "role", None) == User.Role.ADMINISTRATOR:
            return True
        owner = getattr(obj, "user", None)
        if owner is not None:
            return str(owner.pk) == str(user.pk)
        return str(obj.pk) == str(user.pk)
