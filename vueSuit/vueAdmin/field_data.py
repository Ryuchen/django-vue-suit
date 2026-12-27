"""Structured field and cell descriptors for Vue rendering."""
import json
import re
from decimal import Decimal

from django.core.exceptions import ObjectDoesNotExist
from django.db import models
from django.db.models.fields.related import ManyToManyRel
from django.template.defaultfilters import linebreaksbr
from django.urls import reverse
from django.utils.encoding import force_str
from django.utils.html import conditional_escape
from django.utils.safestring import SafeData

from .utils import display_for_field, display_for_value, lookup_field
from .widgets import (
    AutocompleteSelect,
    AutocompleteSelectMultiple,
    ForeignKeyRawIdWidget,
    ManyToManyRawIdWidget,
    RelatedFieldWidgetWrapper,
)

_COMPARABLE_NUMBER = re.compile(r'^[+-]?\d+(?:\.\d+)?%?$')


def comparable_number(value, text=None):
    if isinstance(value, bool) or value is None:
        return False
    if isinstance(value, (int, float, Decimal)):
        return True
    sample = force_str(value if text is None else text).strip()
    return bool(sample) and _COMPARABLE_NUMBER.match(sample) is not None


def text_cell(value, numeric=False):
    cell = {'kind': 'text', 'text': '' if value is None else force_str(value)}
    if numeric:
        cell['numeric'] = True
    return cell


def html_cell(value):
    return {'kind': 'html', 'html': '' if value is None else force_str(value)}


def boolean_cell(value):
    if value not in (True, False, None):
        value = bool(value)
    return {'kind': 'boolean', 'value': value}


def errors_cell(errors):
    return {'kind': 'errors', 'messages': [force_str(item) for item in errors]}


def link_cell(href, label, popup_opener=None):
    cell = {'kind': 'link', 'href': href, 'label': label}
    if popup_opener is not None:
        cell['popupOpener'] = force_str(popup_opener)
    return cell


def field_cell(descriptor, errors=None):
    return {
        'kind': 'field',
        'field': descriptor,
        'errors': [force_str(item) for item in (errors or [])],
    }


def readonly_cell(descriptor):
    return {'kind': 'readonly', 'readonly': descriptor}


def cell_from_display(value, empty_value_display):
    if value is None:
        return text_cell(empty_value_display)
    if isinstance(value, bool):
        return boolean_cell(value)
    if isinstance(value, dict) and value.get('kind'):
        return value
    if isinstance(value, SafeData) or hasattr(value, '__html__'):
        return html_cell(value)
    text = force_str(value)
    if text == '':
        return text_cell(empty_value_display)
    if text == force_str(empty_value_display):
        return text_cell(text)
    return text_cell(text, numeric=comparable_number(value, text))


def display_cell_for_value(value, empty_value_display, boolean=False):
    if boolean:
        return boolean_cell(value)
    if isinstance(value, bool):
        return text_cell(str(value))
    return cell_from_display(display_for_value(value, empty_value_display, False), empty_value_display)


def display_cell_for_field(value, field, empty_value_display):
    if getattr(field, 'flatchoices', None):
        return cell_from_display(
            dict(field.flatchoices).get(value, empty_value_display),
            empty_value_display,
        )
    if isinstance(field, models.BooleanField):
        return boolean_cell(value)
    if value is None:
        return text_cell(empty_value_display)
    if isinstance(field, models.FileField) and value:
        return link_cell(value.url, text_cell(force_str(value)))
    cell = cell_from_display(display_for_field(value, field, empty_value_display), empty_value_display)
    if (
        cell.get('kind') == 'text'
        and not cell.get('numeric')
        and isinstance(field, (models.IntegerField, models.FloatField, models.DecimalField))
        and cell.get('text') != force_str(empty_value_display)
    ):
        cell['numeric'] = True
    return cell


def _widget_context(widget, name, value, attrs):
    try:
        return widget.get_context(name, value, attrs, getattr(widget, 'vttrs', None))
    except TypeError:
        return widget.get_context(name, value, attrs)


def _style_props(widget, context_widget):
    props = dict(context_widget.get('vue_props') or getattr(widget, 'vue_props', {}) or {})
    style = {}
    if props.get('size'):
        style['size'] = props['size']
    if props.get('button_type'):
        style['buttonType'] = props['button_type']
    if props.get('allow_clear') in ('true', True, 'True'):
        style['allowClear'] = True
    if props.get('component_class'):
        style['componentClass'] = props['component_class']
    if props.get('component_style'):
        style['componentStyle'] = props['component_style']
    if props.get('rows'):
        style['rows'] = props['rows']
    return style


def _choice_lists(widget, name, value, context_widget):
    if 'options' in context_widget and 'selected' in context_widget:
        return context_widget.get('options') or [], context_widget.get('selected')
    options = []
    selected = []
    for group_name, group_choices, group_index in widget.optgroups(name, widget.format_value(value)):
        for option in group_choices:
            option_value = '' if option['value'] is None else str(option['value'])
            options.append({'value': option_value, 'label': force_str(option['label'])})
            if option.get('selected'):
                selected.append(option_value)
    if getattr(widget, 'allow_multiple_selected', False):
        return options, selected
    return options, (selected[0] if selected else '')


def _related_links(wrapper, name):
    context = wrapper.get_context(name, None, {})
    links = []
    if context.get('is_hidden'):
        return links
    model = force_str(context.get('model') or '')
    url_params = context.get('url_params') or ''
    if wrapper.can_change_related:
        links.append({
            'action': 'change',
            'id': 'change_id_%s' % name,
            'hrefTemplate': '%s?%s' % (context.get('change_related_template_url'), url_params),
            'popup': True,
            'title': 'Change selected %s' % model,
            'icon': 'edit',
        })
    if wrapper.can_add_related:
        links.append({
            'action': 'add',
            'id': 'add_id_%s' % name,
            'href': '%s?%s' % (context.get('add_related_url'), url_params),
            'popup': True,
            'title': 'Add another %s' % model,
            'icon': 'plus-circle',
        })
    if wrapper.can_delete_related:
        links.append({
            'action': 'delete',
            'id': 'delete_id_%s' % name,
            'hrefTemplate': '%s?%s' % (context.get('delete_related_template_url'), url_params),
            'popup': True,
            'title': 'Delete selected %s' % model,
            'icon': 'close-circle',
        })
    if wrapper.can_view_related:
        links.append({
            'action': 'view',
            'id': 'view_id_%s' % name,
            'hrefTemplate': '%s?%s' % (
                context.get('change_related_template_url'),
                context.get('view_related_url_params') or '',
            ),
            'popup': False,
            'title': 'View selected %s' % model,
            'icon': 'link',
        })
    return links


def _descriptor_for_widget(widget, name, value, attrs):
    related = []
    raw_lookup = None
    if isinstance(widget, RelatedFieldWidgetWrapper):
        related = _related_links(widget, name)
        widget = widget.widget

    context = _widget_context(widget, name, value, attrs)
    context_widget = context.get('widget') or {}
    attrs_out = context_widget.get('attrs') or {}
    input_id = attrs_out.get('id') or ''
    formatted = context_widget.get('value')
    descriptor = {
        'name': name,
        'id': input_id,
        'style': _style_props(widget, context_widget),
        'related': related,
    }

    if isinstance(widget, (ForeignKeyRawIdWidget, ManyToManyRawIdWidget)):
        descriptor.update({
            'type': 'raw_id',
            'value': '' if formatted is None else force_str(formatted),
            'lookupUrl': force_str(context.get('related_url') or ''),
            'lookupTitle': force_str(context.get('link_title') or ''),
            'linkLabel': force_str(context.get('link_label') or ''),
            'linkUrl': force_str(context.get('link_url') or ''),
        })
        return descriptor

    if isinstance(widget, (AutocompleteSelect, AutocompleteSelectMultiple)):
        options, selected = _choice_lists(widget, name, value, context_widget)
        descriptor.update({
            'type': 'autocomplete',
            'value': selected,
            'options': options,
            'ajaxUrl': context_widget.get('ajax_url') or widget.get_url(),
            'multiple': bool(getattr(widget, 'allow_multiple_selected', False)),
            'allowClear': bool(context_widget.get('allow_clear')),
        })
        return descriptor

    template_name = context_widget.get('template_name') or getattr(widget, 'template_name', '')
    input_type = context_widget.get('type') or getattr(widget, 'input_type', '')

    if context_widget.get('is_hidden') or input_type == 'hidden' or template_name.endswith('hidden.html'):
        if isinstance(formatted, (list, tuple)):
            values = ['' if item is None else force_str(item) for item in formatted]
        else:
            values = ['' if formatted is None else force_str(formatted)]
        descriptor.update({'type': 'hidden', 'value': values[0] if len(values) == 1 else values, 'values': values})
        return descriptor

    if template_name.endswith('checkbox.html') or input_type == 'checkbox':
        descriptor.update({
            'type': 'checkbox',
            'checked': bool(attrs_out.get('checked')),
            'value': force_str(context_widget.get('value') or 'on') or 'on',
        })
        return descriptor

    if template_name.endswith('clearable_file_input.html') or template_name.endswith('file.html') or input_type == 'file':
        current = context_widget.get('value')
        current_url = ''
        current_label = ''
        if current and hasattr(current, 'url'):
            current_url = current.url
            current_label = force_str(current)
        descriptor.update({
            'type': 'file',
            'currentUrl': current_url,
            'currentLabel': current_label,
            'clearName': context_widget.get('checkbox_name') or '',
            'clearId': context_widget.get('checkbox_id') or '',
            'clearLabel': force_str(context_widget.get('clear_checkbox_label') or 'Clear'),
            'required': bool(getattr(widget, 'is_required', False)),
        })
        if descriptor['required']:
            descriptor['clearName'] = ''
        return descriptor

    if 'options' in context_widget or hasattr(widget, 'optgroups'):
        options, selected = _choice_lists(widget, name, value, context_widget)
        multiple = bool(attrs_out.get('multiple') or getattr(widget, 'allow_multiple_selected', False))
        if template_name.endswith('radio.html'):
            widget_type = 'radio'
        elif template_name.endswith('checkbox_select.html'):
            widget_type = 'checkbox_group'
            multiple = True
        else:
            widget_type = 'select'
        descriptor.update({
            'type': widget_type,
            'value': selected,
            'options': options,
            'multiple': multiple,
        })
        return descriptor

    if template_name.endswith('textarea.html'):
        descriptor.update({'type': 'textarea', 'value': '' if formatted is None else force_str(formatted)})
        return descriptor
    if template_name.endswith('number.html') or input_type == 'number':
        descriptor.update({'type': 'number', 'value': '' if formatted is None else force_str(formatted)})
        return descriptor
    if template_name.endswith('date.html'):
        descriptor.update({
            'type': 'date',
            'value': '' if formatted is None else force_str(formatted),
            'format': 'YYYY-MM-DD',
            'showTime': False,
        })
        return descriptor
    if template_name.endswith('datetime.html'):
        descriptor.update({
            'type': 'date',
            'value': '' if formatted is None else force_str(formatted),
            'format': 'YYYY-MM-DD HH:mm:ss',
            'showTime': True,
        })
        return descriptor
    if template_name.endswith('time.html'):
        descriptor.update({'type': 'time', 'value': '' if formatted is None else force_str(formatted)})
        return descriptor

    subwidgets = context_widget.get('subwidgets')
    if subwidgets:
        descriptor.update({
            'type': 'multi',
            'widgets': [
                _descriptor_for_widget(sub.field.widget if hasattr(sub, 'field') else widget, sub.get('name', name), sub.get('value'), sub.get('attrs') or {})
                if isinstance(sub, dict) else sub
                for sub in subwidgets
            ],
        })
        # MultiWidget subwidgets are already context dicts, not BoundFields.
        descriptor['widgets'] = [
            _descriptor_from_context_widget(widget.widgets[index] if hasattr(widget, 'widgets') and index < len(widget.widgets) else widget, item)
            for index, item in enumerate(subwidgets)
        ]
        return descriptor

    descriptor.update({
        'type': 'input',
        'value': '' if formatted is None else force_str(formatted),
        'inputType': input_type or 'text',
        'autocomplete': force_str(attrs_out.get('autocomplete') or ''),
    })
    return descriptor


def _descriptor_from_context_widget(widget, context_widget):
    name = context_widget.get('name') or ''
    value = context_widget.get('value')
    attrs = context_widget.get('attrs') or {}
    return _descriptor_for_widget(widget, name, value, attrs)


def field_descriptor(bound_field):
    widget = bound_field.field.widget
    attrs = bound_field.build_widget_attrs({}, widget)
    if bound_field.auto_id and 'id' not in getattr(widget, 'attrs', {}):
        attrs.setdefault('id', bound_field.auto_id)
    descriptor = _descriptor_for_widget(widget, bound_field.html_name, bound_field.value(), attrs)
    descriptor['errors'] = [force_str(item) for item in bound_field.errors]
    return descriptor


def management_fields(formset):
    fields = []
    for bound_field in formset.management_form:
        value = bound_field.value()
        fields.append({
            'name': bound_field.html_name,
            'value': '' if value is None else force_str(value),
            'id': bound_field.auto_id or '',
        })
    return fields


def readonly_descriptor(readonly_field):
    field_name = readonly_field.field['field']
    obj = readonly_field.form.instance
    model_admin = readonly_field.model_admin
    empty_value_display = readonly_field.empty_value_display
    try:
        f, attr, value = lookup_field(field_name, obj, model_admin)
    except (AttributeError, ValueError, ObjectDoesNotExist):
        return {'type': 'text', 'text': force_str(empty_value_display)}

    if field_name in readonly_field.form.fields:
        widget = readonly_field.form[field_name].field.widget
        if getattr(widget, 'read_only', False):
            return {'type': 'html', 'html': force_str(widget.render(field_name, value))}

    if f is None:
        if getattr(attr, 'boolean', False):
            return {'type': 'boolean', 'value': value}
        if hasattr(value, '__html__'):
            return {'type': 'html', 'html': force_str(value)}
        return {'type': 'html', 'html': force_str(linebreaksbr(value))}

    if isinstance(f.remote_field, ManyToManyRel) and value is not None:
        text = ', '.join(map(str, value.all()))
    else:
        cell = display_cell_for_field(value, f, empty_value_display)
        if cell['kind'] == 'boolean':
            return {'type': 'boolean', 'value': cell['value']}
        if cell['kind'] == 'html':
            return {'type': 'html', 'html': cell['html']}
        if cell['kind'] == 'link':
            label = cell['label']
            text = label.get('text') if isinstance(label, dict) else force_str(label)
            return {
                'type': 'link',
                'href': cell['href'],
                'text': text,
            }
        text = cell.get('text', '')
    return {'type': 'html', 'html': force_str(linebreaksbr(text))}


def original_cell(inline_admin_form, inline_admin_formset):
    links = []
    fields = []
    text = ''
    if inline_admin_form.original or inline_admin_form.show_url:
        if inline_admin_form.original:
            text = force_str(inline_admin_form.original)
            if (
                inline_admin_form.model_admin.show_change_link
                and inline_admin_form.model_admin.has_registered_model
            ):
                change_url = reverse(
                    'admin:%s_%s_change' % (
                        inline_admin_form.model_admin.opts.app_label,
                        inline_admin_form.model_admin.opts.model_name,
                    ),
                    args=[inline_admin_form.original.pk],
                )
                label = 'Change' if inline_admin_formset.has_change_permission else 'View'
                from django.utils.translation import gettext as _
                links.append({'href': change_url, 'label': force_str(_(label))})
        if inline_admin_form.show_url:
            from django.utils.translation import gettext as _
            links.append({'href': inline_admin_form.absolute_url, 'label': force_str(_('View on site'))})
    if inline_admin_form.needs_explicit_pk_field():
        fields.append(field_descriptor(inline_admin_form.pk_field().field))
    fk_field = inline_admin_form.fk_field()
    if fk_field:
        fields.append(field_descriptor(fk_field.field))
    return {
        'kind': 'original',
        'text': text,
        'links': links,
        'fields': fields,
    }


def dumps(payload):
    return json.dumps(payload, ensure_ascii=False).replace('<', '\\u003c')
