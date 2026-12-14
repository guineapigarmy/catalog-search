from io import StringIO
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase

ENV = {
    "DJANGO_SUPERUSER_USERNAME": "boss",
    "DJANGO_SUPERUSER_PASSWORD": "a-dev-password",
    "DJANGO_SUPERUSER_EMAIL": "boss@example.com",
}

NO_CREDENTIALS = {"DJANGO_SUPERUSER_USERNAME": "", "DJANGO_SUPERUSER_PASSWORD": ""}


class EnsureSuperuserTests(TestCase):
    def run_command(self):
        out = StringIO()
        call_command("ensure_superuser", stdout=out)
        return out.getvalue()

    @mock.patch.dict("os.environ", ENV)
    def test_creates_the_user_once(self):
        self.assertIn("Created", self.run_command())
        self.assertIn("already exists", self.run_command())
        user = get_user_model().objects.get(username="boss")
        self.assertTrue(user.is_superuser)
        self.assertTrue(user.check_password("a-dev-password"))

    @mock.patch.dict("os.environ", NO_CREDENTIALS)
    def test_does_nothing_without_credentials(self):
        self.assertIn("skipping", self.run_command())
        self.assertFalse(get_user_model().objects.exists())
