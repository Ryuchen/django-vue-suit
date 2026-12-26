# Changelog

## Unreleased

- Upgrade the demo stack to Django 6.1.4, Vue 3.5.48, Ant Design Vue 4.2.6, and Vuex 4.1.0.
- Require Python 3.12 or newer.
- Vendor browser builds so runtime still does not need Node.
- Render ModelAdmin add and change forms with vueForms Ant Design Vue widgets.
- Fix the dashboard, add/change pages, password change page, and changelist modal warnings.
- Package vueSuit so a host project can install it and enable vueAdmin through INSTALLED_APPS and urls.
- Autodiscover each app's admin.py, and keep discovering vueAdmin.py, without requiring django.contrib.admin.
- Restore LogEntry user and content type fields, and ship the vue_admin_log migration.
- Let a default host AppConfig open the admin index, and allow the admin shell to embed its own pages.
