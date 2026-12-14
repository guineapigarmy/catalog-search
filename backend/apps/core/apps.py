from django.apps import AppConfig


class CoreConfig(AppConfig):
    """Project-wide pieces with no domain of their own, like ensure_superuser."""

    name = "apps.core"
    label = "core"
