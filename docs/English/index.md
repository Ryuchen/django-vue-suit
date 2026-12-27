# Integrating vueSuit

vueSuit is the installable package for django-vue-suit. A host project registers models and admin options in Python. Vue and Ant Design Vue render the interface. Runtime does not need Node; the browser builds ship with the package.

The current version is `0.1.0`, and the development status is Alpha. This package is not published on PyPI yet.

## Installation

Python 3.12 or newer is required, together with Django 5.2 LTS through 6.1, that is `django>=5.2,<6.2`.

Until the package is on PyPI, install it from source or from a locally built distribution:

```bash
pip install /path/to/django-vue-suit
```

Or build a wheel and install that file:

```bash
python -m pip install -U pip setuptools wheel build
python -m build
pip install dist/vuesuit-0.1.0-py3-none-any.whl
```

For development from a checkout:

```bash
pip install -e .
```

After installation, the host project does not need this repository on `PYTHONPATH`. `pip install vueSuit` becomes valid only after a PyPI release.

## Configuration

Add both `vueSuit.vueAdmin` and `vueSuit.vueForms` to `INSTALLED_APPS`. Admin widget templates live in `vueSuit.vueForms`. If `vueSuit.vueForms` is missing, the system check reports `admin.E411`. `vueSuit.vuePacks` ships with the package and is unused by the current admin pages. Do not install `django.contrib.admin` alongside vueSuit. The two log models share reverse accessor names, and the system check reports `fields.E304`.

```python
INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "vueSuit.vueAdmin",
    "vueSuit.vueForms",
    "myapp",
]
```

Keep the session, auth, and messages middleware, and the auth and messages template context processors. The admin shell opens pages in same-origin iframes, and the plugin adds a same-origin embedding header to those responses. If the host overrides `X_FRAME_OPTIONS`, same-origin pages still need to be embeddable.

Mount the admin in the project `urls.py`:

```python
from django.urls import path
from vueSuit import vueAdmin

urlpatterns = [
    path("admin/", vueAdmin.site.urls),
]
```

Permission errors and unknown admin URLs inside the admin already return Vue pages. To use the same Vue pages for site-wide 400, 403, 404, 500, and CSRF failures, wire these handlers in `urls.py` and `settings.py`:

```python
handler400 = "vueSuit.vueAdmin.views.errors.bad_request"
handler403 = "vueSuit.vueAdmin.views.errors.permission_denied"
handler404 = "vueSuit.vueAdmin.views.errors.page_not_found"
handler500 = "vueSuit.vueAdmin.views.errors.server_error"
```

```python
CSRF_FAILURE_VIEW = "vueSuit.vueAdmin.views.errors.csrf_failure"
```

Then run migrations. `vueSuit.vueAdmin` creates `vue_admin_log` for admin creates, changes, and deletes.

```bash
python manage.py migrate
python manage.py check
```

Register models in the business app's `admin.py`. `vueSuit.vueAdmin` imports each app's `admin.py`. Existing projects that register models in `vueAdmin.py` are imported as well. Do not register the same model in both files.

```python
from vueSuit import vueAdmin
from .models import Note

@vueAdmin.register(Note)
class NoteAdmin(vueAdmin.ModelAdmin):
    list_display = ("title",)
```

An app `AppConfig` may set `vueAdmin_icon` and `vueAdmin_order`. The admin menu still opens when those attributes are omitted.

Admin copy follows Django `LANGUAGE_CODE`. When the active language is `zh-hans` or `zh-cn`, the bundled Chinese catalogs are used. Other languages use the source strings.

## Static files

Templates load packaged `vueAdmin/` assets with `{% static %}`, including `density.css`, `base-surface.css`, `theme.js`, and `form-submit.js`. During development, `django.contrib.staticfiles` serves those files from installed apps. For deployment, collect them into `STATIC_ROOT`:

```bash
python manage.py collectstatic
```

Make sure `STATIC_URL`, the staticfiles finders, and the web server can serve the collected files. Runtime does not need a frontend rebuild.

## Extension

Default Django widgets for model fields are replaced with matching Vue widgets. Host widget subclasses are kept as they are, including their templates, rendered output, and `Media`. A custom widget that still emits native `input`, `select`, or `textarea` elements submits those named fields. Subclassing a `vueForms` widget and rendering a Vue component that already registers with the form is more reliable.

A list filter can keep customizing only `choices()` and still use the default dropdown. To replace the interface, set `template` on the filter to a Vue template. HTML changelist templates written for Django admin cannot be used on this Vue changelist.

`ModelAdmin` and `InlineModelAdmin` subclasses may declare a nested `class Media`. When the subclass does not override the `media` property, those CSS and JS files are merged into the page. Change and changelist pages emit the merged media. The login page emits `form.media`.

Component styles can be declared in Python. Site defaults go in `VUE_STYLE`, `ModelAdmin.vue_style` overrides the site defaults, and a field widget's `vttrs` override the model declaration. Only the allow-listed attributes are accepted. `style` must be a dictionary and cannot set colors.

See the repository [README.md](../../README.md) for fuller registration, style, and extension examples.

## Known limitations

- The package is not on PyPI yet, so `pip install vueSuit` cannot install it.
- vueSuit cannot be enabled together with `django.contrib.admin`.
- Development status is Alpha. Front-end prompts do not replace server-side field validation or permission checks.
- Custom HTML returned by the host in list cells, readonly fields, help text, and `message_user` is treated as trusted content.
- Search parameters and table payloads are passed to the front end as JSON scripts.
- File widgets still contain a hidden `<input type="file">` behind a Vue button.
- Delete confirmation and password change pages do not emit `ModelAdmin.media`.
- Custom filter templates must be Vue templates.
- `vueSuit.vueForms` has no dedicated `AppConfig` yet, and it still must be listed in `INSTALLED_APPS`.
- The plugin does not register user admin. A host that wants to manage users in the admin must register the user model itself.
- "View on site" requires the model to define `get_absolute_url`.
- Password reset requires the host to configure email delivery.
- Site-wide error pages require the host to wire the matching handlers. Without that, only admin permission pages and unknown admin URLs use the Vue pages.
- The `demo/` project is for trying this repository and is not included in the wheel. Do not use the demo database in production.
