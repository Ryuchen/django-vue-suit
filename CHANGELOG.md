# Changelog

## [0.1.0] - Unreleased

First packaged release of vueSuit. The package is not on PyPI yet.

- Support Django 5.2 LTS through 6.1 (`django>=5.2,<6.2`), keep the demo on Django 6.1.4, and require Python 3.12 or newer.
- Keep host widget subclasses, custom Vue filter templates, and ModelAdmin Media declarations.
- Unify admin typography on Inter, MiSans, and the bundled system fallbacks, including Ant Design Vue components and homepage charts.
- Use 16px spacing for form fields, login and password-change titles, and error messages; use 32px between homepage sections; set chart tooltip padding to 8px 12px.
- Let declared widget widths show on the change form instead of forcing every control to full width.
- Upgrade the demo stack to Django 6.1.4, Vue 3.5.48, Ant Design Vue 4.2.6, and Vuex 4.1.0.
- Vendor browser builds so runtime still does not need Node.
- Render ModelAdmin add and change forms with vueForms Ant Design Vue widgets.
- Fix the dashboard, add/change pages, password change page, and changelist modal warnings.
- Package vueSuit so a host project can install it and enable vueAdmin through INSTALLED_APPS and urls.
- Autodiscover each app's admin.py, and keep discovering vueAdmin.py, without requiring django.contrib.admin.
- Restore LogEntry user and content type fields, and ship the vue_admin_log migration.
- Let a default host AppConfig open the admin index, and allow the admin shell to embed its own pages.
- Replace remaining admin tables, delete lists, messages, field errors, and readonly labels with Vue components.
- Add the app index, bulk delete confirmation, password reset confirm and complete pages, reset email templates, and view_on_site.
- Render 403, 404, 500, 400, and CSRF failures with Vue admin error pages, and fix the password reset done template and readonly boolean import.
- Render changelist, history, and tabular inline tables with Ant Design Vue `a-table`, keeping the existing form field names.
- Submit admin forms from Vue with the existing field names, form encoding, multipart uploads, and `csrfmiddlewaretoken`, then follow Django redirects or full-page responses.
- Render list, history, inline, and stacked inline cells from structured data instead of server-generated cell HTML.
- Render built-in delete, success-message, and file links with Vue, and keep host custom HTML trusted.
- Follow the Django language for admin copy, including the bundled Chinese catalogs and Ant Design Vue locale packs.
- Count visible registered models for the homepage charts, and restore quick links, notices, screen lock, and the overview page.
