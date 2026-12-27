"""Merge and whitelist Vue component styles declared in Python."""
import json
import re
import warnings

from django.conf import settings

CLASS_RE = re.compile(r'^[A-Za-z0-9_-]+$')
CSS_VALUE_RE = re.compile(r'^(0|\d+(\.\d+)?(px|%|em))$')
STYLE_KEYS = ('width', 'minWidth', 'maxWidth', 'margin', 'padding')
SIZES = ('small', 'middle', 'large')
BUTTON_TYPES = ('default', 'primary', 'dashed', 'link', 'text')
COMPONENT_GROUPS = (
    'form', 'input', 'select', 'date', 'checkbox',
    'list', 'filter', 'button', 'inline',
)

WIDGET_GROUPS = {
    'TextInput': 'input',
    'NumberInput': 'input',
    'EmailInput': 'input',
    'URLInput': 'input',
    'PasswordInput': 'input',
    'Textarea': 'input',
    'Select': 'select',
    'SelectMultiple': 'select',
    'RadioSelect': 'select',
    'CheckboxSelectMultiple': 'checkbox',
    'CheckboxInput': 'checkbox',
    'DateInput': 'date',
    'DateTimeInput': 'date',
    'TimeInput': 'date',
    'FileInput': 'button',
    'ClearableFileInput': 'button',
}


def _report(message):
    if settings.DEBUG:
        warnings.warn(message, stacklevel=3)


def sanitize_component_style(raw, group='input'):
    """Return a safe style dict. Illegal keys and values are dropped."""
    if raw is None:
        return {}
    if not isinstance(raw, dict):
        _report('vue style must be a dict, got %r' % (type(raw).__name__,))
        return {}

    clean = {}
    for key, value in raw.items():
        if key == 'class':
            if isinstance(value, str) and CLASS_RE.match(value):
                clean['class'] = value
            else:
                _report('ignored invalid style class: %r' % (value,))
        elif key == 'style':
            style = _sanitize_css(value)
            if style:
                clean['style'] = style
        elif key == 'size':
            if value in SIZES:
                clean['size'] = value
            else:
                _report('ignored invalid size: %r' % (value,))
        elif key == 'type':
            if group == 'button' and value in BUTTON_TYPES:
                clean['type'] = value
            else:
                _report('ignored invalid type: %r' % (value,))
        elif key == 'allowClear':
            if isinstance(value, bool):
                clean['allowClear'] = value
            else:
                _report('ignored invalid allowClear: %r' % (value,))
        elif key == 'labelWidth' and group == 'form':
            if isinstance(value, int) and value > 0:
                clean['labelWidth'] = value
            else:
                _report('ignored invalid labelWidth: %r' % (value,))
        elif key == 'rows' and group == 'input':
            if isinstance(value, int) and value > 0:
                clean['rows'] = value
            else:
                _report('ignored invalid rows: %r' % (value,))
        else:
            _report('ignored unsupported style key: %r' % (key,))
    return clean


def _sanitize_css(value):
    if isinstance(value, str):
        _report('style must be a dict of whitelisted CSS properties, not a string')
        return {}
    if not isinstance(value, dict):
        _report('ignored invalid style value: %r' % (value,))
        return {}
    clean = {}
    for key, item in value.items():
        if key not in STYLE_KEYS:
            _report('ignored unsupported CSS key: %r' % (key,))
            continue
        text = str(item)
        if CSS_VALUE_RE.match(text):
            clean[key] = text
        else:
            _report('ignored invalid CSS value for %s: %r' % (key, item))
    return clean


def merge_style(*layers):
    merged = {}
    for layer in layers:
        if not layer:
            continue
        for key, value in layer.items():
            if key == 'style' and isinstance(value, dict):
                current = dict(merged.get('style') or {})
                current.update(value)
                merged['style'] = current
            else:
                merged[key] = value
    return merged


def site_style():
    from .settings import VueAdminSettings
    raw = VueAdminSettings().get_config('VUE_STYLE') or {}
    return raw if isinstance(raw, dict) else {}


def merged_admin_style(model_admin):
    site = site_style()
    admin = getattr(model_admin, 'vue_style', None) or {}
    if not isinstance(admin, dict):
        _report('ModelAdmin.vue_style must be a dict')
        admin = {}
    merged = {}
    for group in COMPONENT_GROUPS:
        merged[group] = sanitize_component_style(
            merge_style(
                sanitize_component_style(site.get(group), group),
                sanitize_component_style(admin.get(group), group),
            ),
            group,
        )
    fields = {}
    site_fields = site.get('fields') if isinstance(site.get('fields'), dict) else {}
    admin_fields = admin.get('fields') if isinstance(admin.get('fields'), dict) else {}
    for name in set(site_fields) | set(admin_fields):
        fields[name] = sanitize_component_style(
            merge_style(
                sanitize_component_style(site_fields.get(name), 'input'),
                sanitize_component_style(admin_fields.get(name), 'input'),
            ),
            'input',
        )
    merged['fields'] = fields
    return merged


def widget_group(widget):
    name = widget.__class__.__name__
    return WIDGET_GROUPS.get(name, 'input')


def style_for_widget(model_admin, field_name, widget):
    admin_style = merged_admin_style(model_admin)
    group = widget_group(widget)
    declared = getattr(widget, 'vttrs', None) or {}
    layers = [admin_style.get(group)]
    parent_model = getattr(model_admin, 'parent_model', None)
    admin_site = getattr(model_admin, 'admin_site', None)
    if parent_model is not None and admin_site is not None:
        parent_admin = admin_site._registry.get(parent_model)
        if parent_admin is not None:
            layers.append(merged_admin_style(parent_admin).get('inline'))
    # Widget vttrs override the component group. Field declarations stay last.
    layers.append(sanitize_component_style(declared, group))
    layers.append(admin_style.get('fields', {}).get(field_name))
    return sanitize_component_style(merge_style(*layers), group)


def props_for_template(style):
    props = {}
    if style.get('size'):
        props['size'] = style['size']
    if style.get('type'):
        props['button_type'] = style['type']
    if 'allowClear' in style:
        props['allow_clear'] = 'true' if style['allowClear'] else 'false'
    if style.get('class'):
        props['component_class'] = style['class']
    if style.get('style'):
        props['component_style'] = json.dumps(style['style'], separators=(',', ':'))
    if style.get('rows'):
        props['rows'] = style['rows']
    return props


def apply_widget_style(widget, model_admin, field_name):
    inner = getattr(widget, 'widget', None)
    if inner is not None and inner is not widget:
        apply_widget_style(inner, model_admin, field_name)
    widgets = getattr(widget, 'widgets', None)
    if widgets:
        for sub in widgets:
            apply_widget_style(sub, model_admin, field_name)
    style = style_for_widget(model_admin, field_name, widget)
    widget.vue_props = props_for_template(style)
    widget.vue_style = style
    return widget


def css_text(style):
    if not style:
        return ''
    parts = []
    mapping = {
        'width': 'width',
        'minWidth': 'min-width',
        'maxWidth': 'max-width',
        'margin': 'margin',
        'padding': 'padding',
    }
    for key, css_key in mapping.items():
        if key in style:
            parts.append('%s:%s' % (css_key, style[key]))
    return ';'.join(parts)
