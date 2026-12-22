"""JWT authentication tailored for MongoDB ObjectId primary keys and token claims."""
from bson import ObjectId
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import AuthenticationFailed, InvalidToken


class MongoJWTAuthentication(JWTAuthentication):
    """Validates ObjectId user_id claims cleanly against MongoDB."""

    def get_user(self, validated_token):
        try:
            user_id = validated_token["user_id"]
        except KeyError as exc:
            raise InvalidToken("Token contained no recognizable user identification.") from exc

        if not ObjectId.is_valid(str(user_id)):
            raise AuthenticationFailed("Invalid user identifier in token.", code="user_not_found")

        return super().get_user(validated_token)
