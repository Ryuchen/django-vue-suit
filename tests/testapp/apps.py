from django.apps import AppConfig


class TestAppConfig(AppConfig):
    default_auto_field = "django.db.models.AutoField"
    name = "tests.testapp"
    label = "testapp"
    verbose_name = "Test notes"
