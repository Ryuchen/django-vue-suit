#!/usr/bin/env python
# -*- coding: utf-8 -*-
# ==================================================
# @Author : Copyright@Ryuchen
# ==================================================

import copy
from importlib import import_module

from django.utils.module_loading import autodiscover_modules, module_has_submodule

from .decorators import register
from .filters import (
    AllValuesFieldListFilter, BooleanFieldListFilter, ChoicesFieldListFilter,
    DateFieldListFilter, FieldListFilter, ListFilter, RelatedFieldListFilter,
    RelatedOnlyFieldListFilter, SimpleListFilter,
)
from .options import (
    HORIZONTAL, VERTICAL, ModelAdmin, StackedInline, TabularInline,
)
from .sites import AdminSite, site

__all__ = [
    "register", "ModelAdmin", "HORIZONTAL", "VERTICAL",
    "StackedInline", "TabularInline", "AdminSite", "site", "ListFilter",
    "SimpleListFilter", "FieldListFilter", "BooleanFieldListFilter",
    "RelatedFieldListFilter", "ChoicesFieldListFilter", "DateFieldListFilter",
    "AllValuesFieldListFilter", "RelatedOnlyFieldListFilter", "autodiscover",
]


def autodiscover():
    # django.contrib.*.admin registers models with django.contrib.admin.
    # Importing those modules crashes when that app is not installed, and they
    # do not register anything on vueAdmin.site.
    from django.apps import apps

    for app_config in apps.get_app_configs():
        if app_config.name.startswith('django.contrib.'):
            continue
        before_import_registry = copy.copy(site._registry)
        try:
            import_module('%s.admin' % app_config.name)
        except Exception:
            site._registry = before_import_registry
            if module_has_submodule(app_config.module, 'admin'):
                raise
    autodiscover_modules('vueAdmin', register_to=site)
