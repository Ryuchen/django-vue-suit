#!/usr/bin/env python
# -*- coding: utf-8 -*-
# ==================================================
# @Time : 2019-08-04 00:29
# @Author : ryuchen
# @File : vuetags.py
# @Desc :
# ==================================================
import os
import json
import datetime

from django import template
from django.conf import settings
from vueSuit.vueAdmin.views.main import PAGE_VAR
from django.utils.encoding import force_str
from django.utils.functional import Promise
from django.core.serializers.json import DjangoJSONEncoder
from django.utils.safestring import mark_safe

from ..settings import VueAdminSettings

vsettings = VueAdminSettings()
register = template.Library()

VUEADMIN_LINK_PREFIX = 'vueadmin-link:'


@register.filter
def vueadmin_field_wide(field):
    widget = getattr(getattr(field, 'field', None), 'widget', None)
    if widget is None:
        return False
    from django import forms
    from vueSuit.vueForms import widgets as vue_widgets
    return isinstance(widget, (
        forms.Textarea,
        forms.FileInput,
        forms.ClearableFileInput,
        forms.SelectMultiple,
        forms.CheckboxSelectMultiple,
        vue_widgets.Textarea,
        vue_widgets.FileInput,
        vue_widgets.ClearableFileInput,
        vue_widgets.SelectMultiple,
        vue_widgets.CheckboxSelectMultiple,
    ))


@register.filter
def vueadmin_message_link(message):
    tags = getattr(message, 'extra_tags', '') or ''
    if not tags.startswith(VUEADMIN_LINK_PREFIX):
        return None
    try:
        payload = json.loads(tags[len(VUEADMIN_LINK_PREFIX):])
    except (TypeError, ValueError):
        return None
    if not isinstance(payload, dict) or not payload.get('href'):
        return None
    return payload


def unicode_to_str(u):
    return u.encode()


def _field_display(model, field_name):
    for f in model._meta.fields:
        if f.name == field_name:
            if hasattr(f, 'verbose_name'):
                return getattr(f, 'verbose_name')

    return field_name


def __get_config(name):
    value = os.environ.get(name, getattr(settings, name, None))
    return value


def _import_reload(_modules):
    _obj = __import__(_modules, fromlist=_modules.split('.'))
    return _obj


class LazyEncoder(DjangoJSONEncoder):
    """
    解决json __proxy__ 问题
    """

    def default(self, obj):
        if isinstance(obj, Promise):
            return force_str(obj)
        return super(LazyEncoder, self).default(obj)


@register.simple_tag
def vue_logo():
    logo = {
        "full": {
            "src": vsettings.get_config('VUEADMIN_HEADER_LOGOFULL')
        },
        "mini": {
            "src": vsettings.get_config('VUEADMIN_HEADER_LOGOMINI')
        },
        "alt": "logo"
    }
    return mark_safe(json.dumps(logo, cls=LazyEncoder))


@register.simple_tag
def vue_toolbox():
    toolbox = {
        "lock": {
            "enable": vsettings.get_config('VUEADMIN_HEADER_TOOLBOX_LOCK'),
            "verify": "email"
        },
        "github": {
            "enable": vsettings.get_config('VUEADMIN_HEADER_TOOLBOX_GITHUB'),
            "link": "https://github.com/ryuchen"
        },
        "search": {
            "enable": vsettings.get_config('VUEADMIN_HEADER_TOOLBOX_SEARCH'),
        },
        "notice": {
            "enable": vsettings.get_config('VUEADMIN_HEADER_TOOLBOX_NOTICE'),
        },
        "utility": {
            "enable": vsettings.get_config('VUEADMIN_HEADER_TOOLBOX_UTILITY'),
        }
    }
    return mark_safe(json.dumps(toolbox, cls=LazyEncoder))


@register.simple_tag
def vue_footer():
    footer = {
        "author": "Ryuchen",
        "year": datetime.datetime.now().year,
        "link": "https://github.com/ryuchen"
    }
    year = __get_config('VUEADMIN_FOOTER_COPYRIGHT_YEAR')
    if year is not None:
        footer["year"] = year

    author = __get_config('VUEADMIN_FOOTER_COPYRIGHT_AUTHOR')
    if author is not None:
        footer["author"] = author

    link = __get_config('VUEADMIN_FOOTER_COPYRIGHT_LINK')
    if link is not None:
        footer["link"] = link

    return mark_safe(json.dumps(footer, cls=LazyEncoder))


@register.simple_tag(takes_context=True)
def adv_search_placeholder(context):
    cl = context.get('cl')
    verboses = []

    # 取消递归，只获取2级
    if cl:
        for sf in cl.search_fields:
            verboses.append(_field_display(cl.model, sf))

    return mark_safe("，".join(verboses))


@register.simple_tag
def adv_list_filter(cl, spec):
    style = {}
    if getattr(cl, 'model_admin', None) is not None:
        style = cl.model_admin.get_vue_style().get('filter') or {}
    list_filter = {
        'title': spec.title,
        'choices': list(spec.choices(cl)),
        'size': style.get('size') or 'middle',
        'allowClear': bool(style.get('allowClear')),
        'style': style.get('style') or {'width': '160px'},
    }
    return mark_safe(json.dumps(list_filter, cls=LazyEncoder))


@register.filter
def config(key):
    return __get_config(key)


@register.filter
def vue_debug(value):
    return value


@register.filter
def vue_style_css(style):
    from ..style import css_text
    return css_text(style if isinstance(style, dict) else {})


@register.simple_tag(name='adv_pagination')
def pagination_tag(cl):
    """
    Generate the series of links to the pages in a paginated list.
    """
    paginator, page_num = cl.paginator, cl.page_num
    return mark_safe(json.dumps({
        'current': page_num,
        'total': paginator.count,
        'size': cl.list_per_page,
        'pages': [
            cl.get_query_string({PAGE_VAR: index})
            for index in range(paginator.num_pages)
        ],
    }))
