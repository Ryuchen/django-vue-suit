from io import StringIO

from django.contrib.auth import get_user_model
from django.contrib.staticfiles import finders
from django.core.management import call_command
from django.core.management.base import SystemCheckError
from django.db import connection
from django.test import TestCase, override_settings
from django.urls import reverse

from tests.testapp.models import Note
from vueSuit.vueAdmin.models import LogEntry


User = get_user_model()


class PluginInstallTests(TestCase):
    def test_system_check_passes(self):
        stdout = StringIO()
        call_command("check", stdout=stdout)
        self.assertIn("no issues", stdout.getvalue().lower())

    def test_check_requires_vueforms(self):
        apps = [
            "django.contrib.auth",
            "django.contrib.contenttypes",
            "django.contrib.sessions",
            "django.contrib.messages",
            "django.contrib.staticfiles",
            "vueSuit.vueAdmin",
            "tests.testapp.apps.TestAppConfig",
        ]
        with override_settings(INSTALLED_APPS=apps):
            with self.assertRaises(SystemCheckError) as raised:
                call_command("check")
            self.assertIn("vueSuit.vueForms", str(raised.exception))
            self.assertIn("admin.E411", str(raised.exception))

    def test_migrate_creates_vue_admin_log(self):
        tables = connection.introspection.table_names()
        self.assertIn("vue_admin_log", tables)
        self.assertNotIn("django_admin_log", tables)
        self.assertEqual(LogEntry.objects.count(), 0)

    def test_static_files_are_discoverable(self):
        for path in (
            "vueAdmin/css/density.css",
            "vueAdmin/css/base-surface.css",
            "vueAdmin/js/theme.js",
            "vueAdmin/js/form-submit.js",
        ):
            self.assertIsNotNone(finders.find(path), path)


class PluginAdminTests(TestCase):
    def setUp(self):
        self.password = "plugin-test-pass"
        self.user = User.objects.create_superuser(
            "admin",
            "admin@example.com",
            self.password,
        )

    def test_login_page_renders_vue_form(self):
        response = self.client.get(reverse("admin:login"))
        self.assertEqual(response.status_code, 200)
        content = response.content.decode()
        self.assertIn("vue-admin-form", content)
        self.assertIn("density.css", content)
        self.assertIn("base-surface.css", content)
        self.assertNotIn("<form", content)

    def test_login_with_staff_account(self):
        response = self.client.post(
            reverse("admin:login"),
            {"username": "admin", "password": self.password, "next": reverse("admin:index")},
        )
        self.assertEqual(response.status_code, 302)
        self.assertEqual(response.url, reverse("admin:index"))
        index = self.client.get(reverse("admin:index"))
        self.assertEqual(index.status_code, 200)

    def test_login_rejects_bad_password(self):
        response = self.client.post(
            reverse("admin:login"),
            {"username": "admin", "password": "wrong-password"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "vue-admin-form")

    def test_note_create_list_change_and_delete(self):
        self.client.force_login(self.user)

        add_url = reverse("admin:testapp_note_add")
        add_page = self.client.get(add_url)
        self.assertEqual(add_page.status_code, 200)
        self.assertContains(add_page, "vue-admin-form")
        self.assertNotContains(add_page, "<form")

        created = self.client.post(
            add_url,
            {"title": "Release note", "body": "first draft", "_save": "Save"},
        )
        self.assertEqual(created.status_code, 302)
        note = Note.objects.get()
        self.assertEqual(note.title, "Release note")
        self.assertEqual(note.body, "first draft")
        self.assertEqual(LogEntry.objects.filter(action_flag=1).count(), 1)

        changelist = self.client.get(reverse("admin:testapp_note_changelist"))
        self.assertEqual(changelist.status_code, 200)
        self.assertContains(changelist, "vue-admin-table")
        self.assertContains(changelist, "Release note")

        change_url = reverse("admin:testapp_note_change", args=[note.pk])
        change_page = self.client.get(change_url)
        self.assertEqual(change_page.status_code, 200)
        self.assertContains(change_page, "Release note")

        changed = self.client.post(
            change_url,
            {"title": "Updated note", "body": "second draft", "_save": "Save"},
        )
        self.assertEqual(changed.status_code, 302)
        note.refresh_from_db()
        self.assertEqual(note.title, "Updated note")
        self.assertEqual(note.body, "second draft")
        self.assertEqual(LogEntry.objects.filter(action_flag=2).count(), 1)

        delete_url = reverse("admin:testapp_note_delete", args=[note.pk])
        confirm = self.client.get(delete_url)
        self.assertEqual(confirm.status_code, 200)
        self.assertContains(confirm, "vue-admin-form")

        deleted = self.client.post(delete_url, {"post": "yes"})
        self.assertEqual(deleted.status_code, 302)
        self.assertEqual(Note.objects.count(), 0)
        self.assertEqual(LogEntry.objects.filter(action_flag=3).count(), 1)

    def test_anonymous_user_is_redirected_to_login(self):
        response = self.client.get(reverse("admin:testapp_note_changelist"))
        self.assertEqual(response.status_code, 302)
        self.assertIn(reverse("admin:login"), response.url)
