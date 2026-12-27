import datetime
import json

from .vueAdmin_urls import add_preserved_filters
from vueSuit.vueAdmin.utils import (
    label_for_field, lookup_field,
)
from vueSuit.vueAdmin.views.main import (
    ORDER_VAR, SEARCH_VAR,
)
from django.core.exceptions import ObjectDoesNotExist
from django.core.serializers.json import DjangoJSONEncoder
from django.db import models
from django.template import Library
from django.template.loader import get_template
from django.urls import NoReverseMatch, reverse
from django.utils import formats
from django.utils.encoding import force_str
from django.utils.functional import Promise
from django.utils.safestring import mark_safe
from django.utils.text import capfirst
from django.utils.translation import gettext as _

from .base import InclusionAdminNode
from vueSuit.vueAdmin.field_data import (
    display_cell_for_field,
    display_cell_for_value,
    errors_cell,
    field_cell,
    field_descriptor,
    html_cell,
    link_cell,
    management_fields,
    original_cell,
    readonly_cell,
    text_cell,
)

register = Library()

DOT = '.'


class TableJSONEncoder(DjangoJSONEncoder):
    def default(self, obj):
        if isinstance(obj, Promise):
            return force_str(obj)
        return super().default(obj)


def table_json(payload):
    return json.dumps(payload, cls=TableJSONEncoder, ensure_ascii=False).replace('<', '\\u003c')


@register.filter
def table_cell_json(value):
    return table_json(value)


def result_headers(cl):
    """
    Generate the list column headers.
    """
    ordering_field_columns = cl.get_ordering_field_columns()
    for i, field_name in enumerate(cl.list_display):
        text, attr = label_for_field(
            field_name, cl.model,
            model_admin=cl.model_admin,
            return_attr=True
        )
        is_field_sortable = cl.sortable_by is None or field_name in cl.sortable_by
        if attr:
            field_name = _coerce_field_name(field_name, i)
            # Potentially not sortable

            admin_order_field = getattr(attr, "admin_order_field", None)
            if not admin_order_field:
                is_field_sortable = False

        if not is_field_sortable:
            # Not sortable
            yield {
                'title': text,
                'key': field_name,
                'dataIndex': field_name,
                'className': 'column-{}'.format(field_name),
                'sortable': False,
            }
            continue

        # OK, it is sortable if we got this far
        th_classes = ['sortable', 'column-{}'.format(field_name)]
        order_type = ''
        new_order_type = 'asc'
        sort_priority = 0
        # Is it currently being sorted on?
        is_sorted = i in ordering_field_columns
        if is_sorted:
            order_type = ordering_field_columns.get(i).lower()
            sort_priority = list(ordering_field_columns).index(i) + 1
            th_classes.append('sorted %sending' % order_type)
            new_order_type = {'asc': 'desc', 'desc': 'asc'}[order_type]

        # build new ordering param
        o_list_primary = []  # URL for making this field the primary sort
        o_list_remove = []  # URL for removing this field from sort
        o_list_toggle = []  # URL for toggling order type for this field

        def make_qs_param(t, n):
            return ('-' if t == 'desc' else '') + str(n)

        for j, ot in ordering_field_columns.items():
            if j == i:  # Same column
                param = make_qs_param(new_order_type, j)
                # We want clicking on this header to bring the ordering to the
                # front
                o_list_primary.insert(0, param)
                o_list_toggle.append(param)
                # o_list_remove - omit
            else:
                param = make_qs_param(ot, j)
                o_list_primary.append(param)
                o_list_toggle.append(param)
                o_list_remove.append(param)

        if i not in ordering_field_columns:
            o_list_primary.insert(0, make_qs_param(new_order_type, i))

        yield {
            "title": text,
            "key": field_name,
            "dataIndex": field_name,
            "className": ' '.join(th_classes),
            "sortable": True,
            "sorted": is_sorted,
            "ascending": order_type == "asc",
            "sort_priority": sort_priority,
            "url_primary": cl.get_query_string({ORDER_VAR: '.'.join(o_list_primary)}),
            "url_remove": cl.get_query_string({ORDER_VAR: '.'.join(o_list_remove)}),
            "url_toggle": cl.get_query_string({ORDER_VAR: '.'.join(o_list_toggle)}),
        }


def _coerce_field_name(field_name, field_index):
    """
    Coerce a field_name (which may be a callable) to a string.
    """
    if callable(field_name):
        if field_name.__name__ == '<lambda>':
            return 'lambda' + str(field_index)
        else:
            return field_name.__name__
    return field_name


def items_for_result(cl, result, form):
    """
    Generate the actual list of data.
    """

    def link_in_col(is_first, field_name, cl):
        if cl.list_display_links is None:
            return False
        if is_first and not cl.list_display_links:
            return True
        return field_name in cl.list_display_links

    first = True
    pk = cl.lookup_opts.pk.attname
    for field_index, field_name in enumerate(cl.list_display):
        column_key = _coerce_field_name(field_name, field_index)
        empty_value_display = cl.model_admin.get_empty_value_display()
        try:
            f, attr, value = lookup_field(field_name, result, cl.model_admin)
        except ObjectDoesNotExist:
            result_repr = text_cell(empty_value_display)
        else:
            empty_value_display = getattr(attr, 'empty_value_display', empty_value_display)
            if f is None or f.auto_created:
                boolean = getattr(attr, 'boolean', False)
                result_repr = display_cell_for_value(value, empty_value_display, boolean)
            else:
                if isinstance(f.remote_field, models.ManyToOneRel):
                    field_val = getattr(result, f.name)
                    if field_val is None:
                        result_repr = text_cell(empty_value_display)
                    else:
                        result_repr = text_cell(field_val)
                else:
                    result_repr = display_cell_for_field(value, f, empty_value_display)
        if isinstance(result_repr, dict):
            cell = result_repr
        elif str(result_repr) == '':
            cell = text_cell(empty_value_display)
        elif hasattr(result_repr, '__html__'):
            cell = html_cell(result_repr)
        else:
            cell = text_cell(result_repr)
        # If list_display_links not defined, add the link tag to the first field
        if link_in_col(first, field_name, cl):
            first = False

            # Display link to the result's change_view if the url exists, else
            # display just the result's representation.
            try:
                url = cl.url_for_result(result)
            except NoReverseMatch:
                link_or_text = cell
            else:
                url = add_preserved_filters({'preserved_filters': cl.preserved_filters, 'opts': cl.opts}, url)
                # Convert the pk to something that can be used in Javascript.
                # Problem cases are non-ASCII strings.
                if cl.to_field:
                    attr = str(cl.to_field)
                else:
                    attr = pk
                value = result.serializable_value(attr)
                link_or_text = link_cell(url, cell, value if cl.is_popup else None)

            yield column_key, link_or_text
        else:
            # By default the fields come from ModelAdmin.list_editable, but if we pull
            # the fields out of the form instead of list_editable custom admins
            # can provide fields on a per request basis
            if (form and field_name in form.fields and not (
                    field_name == cl.model._meta.pk.name and
                    form[cl.model._meta.pk.name].is_hidden)):
                bf = form[field_name]
                cell = field_cell(field_descriptor(bf), bf.errors)
            yield column_key, cell
    if form and not form[cl.model._meta.pk.name].is_hidden:
        bf = form[cl.model._meta.pk.name]
        yield cl.model._meta.pk.name, field_cell(field_descriptor(bf), bf.errors)


def result_rows(cl):
    rows = []
    forms = cl.formset.forms if cl.formset else [None] * len(cl.result_list)
    for result, form in zip(cl.result_list, forms):
        row = {'key': str(result.serializable_value(cl.to_field or cl.lookup_opts.pk.attname))}
        if form:
            errors = form.non_field_errors()
            if errors:
                row['__errors__'] = errors_cell(errors)
        for column_key, cell in items_for_result(cl, result, form):
            row[column_key] = cell
        rows.append(row)
    return rows


def result_hidden_fields(cl):
    fields = []
    if cl.formset:
        for res, form in zip(cl.result_list, cl.formset.forms):
            if form[cl.model._meta.pk.name].is_hidden:
                fields.append(field_descriptor(form[cl.model._meta.pk.name]))
    return fields


def _cell_is_numeric(cell):
    if not isinstance(cell, dict):
        return False
    if cell.get('numeric'):
        return True
    label = cell.get('label')
    return isinstance(label, dict) and bool(label.get('numeric'))


def _mark_numeric_columns(headers, rows):
    for header in headers:
        key = header.get('key') or header.get('dataIndex')
        if not key:
            continue
        if any(_cell_is_numeric(row.get(key)) for row in rows):
            class_name = header.get('className') or ''
            if 'vue-admin-col-numeric' not in class_name.split():
                header['className'] = (class_name + ' vue-admin-col-numeric').strip()


def result_list(cl):
    """
    Display the headers and data list together.
    """
    headers = list(result_headers(cl))
    rows = result_rows(cl)
    _mark_numeric_columns(headers, rows)
    pk_name = cl.model._meta.pk.name
    if cl.formset and rows and pk_name not in cl.list_display and any(pk_name in row for row in rows):
        headers.append({
            'title': pk_name,
            'key': pk_name,
            'dataIndex': pk_name,
            'sortable': False,
        })
    payload = {
        'columns': headers,
        'rows': rows,
        'management': management_fields(cl.formset) if cl.formset else [],
    }
    hidden_fields = result_hidden_fields(cl)
    return {
        'cl': cl,
        'result_hidden_fields': hidden_fields,
        'result_hidden_fields_json': table_json(hidden_fields),
        'list_hidden_fields_json': table_json(
            (management_fields(cl.formset) if cl.formset else [])
            + [{'name': item['name'], 'value': item.get('value', ''), 'id': item.get('id', '')} for item in hidden_fields]
        ),
        'table_payload_id': 'vue-admin-changelist-payload',
        'table_payload_json': table_json(payload),
        'results': rows,
        'selectable': bool(cl.model_admin.get_actions(cl.request)) and cl.show_admin_actions,
        'vue_style': cl.model_admin.get_vue_style(),
    }


@register.simple_tag
def history_table_payload(action_list):
    rows = []
    for index, action in enumerate(action_list):
        rows.append({
            'key': str(index),
            'action_time': text_cell(formats.localize(action.action_time)),
            'change_message': text_cell(action.get_change_message()),
        })
    return table_json({
        'columns': [
            {'title': _('Date/time'), 'key': 'action_time', 'dataIndex': 'action_time', 'sortable': False},
            {'title': _('Action'), 'key': 'change_message', 'dataIndex': 'change_message', 'sortable': False},
        ],
        'rows': rows,
    })


def _inline_field_hidden(field):
    widget = field.get('widget')
    if isinstance(widget, dict):
        return bool(widget.get('is_hidden'))
    return bool(getattr(widget, 'is_hidden', False))


@register.simple_tag
def inline_table_payload(inline_admin_formset):
    columns = [{
        'title': '',
        'key': '__original__',
        'dataIndex': '__original__',
        'sortable': False,
    }]
    for field in inline_admin_formset.fields():
        columns.append({
            'title': capfirst(field['label'] or field['name']),
            'key': field['name'],
            'dataIndex': field['name'],
            'className': 'hidden' if _inline_field_hidden(field) else 'field-{}'.format(field['name']),
            'sortable': False,
        })
    if inline_admin_formset.formset.can_delete and inline_admin_formset.has_delete_permission:
        columns.append({
            'title': _('Delete?'),
            'key': '__delete__',
            'dataIndex': '__delete__',
            'sortable': False,
        })

    rows = []
    empty_row = None
    forms = list(inline_admin_formset)
    for index, inline_admin_form in enumerate(forms):
        is_empty = (
            inline_admin_formset.has_add_permission
            and index == len(forms) - 1
        )
        row = {
            'key': '{}-{}'.format(
                inline_admin_formset.formset.prefix,
                '__prefix__' if is_empty else index,
            ),
            '__original__': original_cell(inline_admin_form, inline_admin_formset),
        }
        errors = inline_admin_form.form.non_field_errors()
        if errors:
            row['__errors__'] = errors_cell(errors)
        for fieldset in inline_admin_form:
            for line in fieldset:
                for field in line:
                    if field.is_readonly:
                        row[field.field['name']] = readonly_cell(field.contents())
                    else:
                        row[field.field.name] = field_cell(field_descriptor(field.field), field.field.errors)
        if inline_admin_formset.formset.can_delete and inline_admin_formset.has_delete_permission:
            if inline_admin_form.original:
                deletion = inline_admin_form.deletion_field().field
                row['__delete__'] = field_cell(field_descriptor(deletion), deletion.errors)
            else:
                row['__delete__'] = text_cell('')
        if is_empty:
            empty_row = row
        else:
            rows.append(row)

    return table_json({
        'columns': columns,
        'rows': rows,
        'emptyRow': empty_row,
        'management': management_fields(inline_admin_formset.formset),
    })


def _stacked_row(inline_admin_formset, inline_admin_form, index, is_empty):
    fieldsets = []
    for fieldset in inline_admin_form:
        lines = []
        for line in fieldset:
            items = []
            for field in line:
                if field.is_readonly:
                    items.append({
                        'name': field.field['name'],
                        'label': force_str(field.field['label'] or ''),
                        'helpText': force_str(field.field.get('help_text') or ''),
                        'readonly': True,
                        'wide': False,
                        'cell': readonly_cell(field.contents()),
                        'errors': [],
                    })
                else:
                    descriptor = field_descriptor(field.field)
                    items.append({
                        'name': field.field.name,
                        'label': force_str(field.field.label or ''),
                        'helpText': force_str(field.field.help_text or ''),
                        'readonly': False,
                        'wide': descriptor.get('type') in ('textarea', 'file', 'multi'),
                        'field': descriptor,
                        'errors': [force_str(item) for item in field.field.errors],
                    })
            lines.append(items)
        fieldsets.append({
            'name': force_str(fieldset.name or ''),
            'lines': lines,
        })
    hidden_fields = []
    if inline_admin_form.needs_explicit_pk_field():
        hidden_fields.append(field_descriptor(inline_admin_form.pk_field().field))
    fk_field = inline_admin_form.fk_field()
    if fk_field:
        hidden_fields.append(field_descriptor(fk_field.field))
    delete_field = None
    if (
        inline_admin_formset.formset.can_delete
        and inline_admin_formset.has_delete_permission
        and inline_admin_form.original
    ):
        delete_field = field_descriptor(inline_admin_form.deletion_field().field)
    return {
        'key': '{}-{}'.format(
            inline_admin_formset.formset.prefix,
            '__prefix__' if is_empty else index,
        ),
        'number': '__prefix__' if is_empty else index + 1,
        'original': force_str(inline_admin_form.original) if inline_admin_form.original else '',
        'viewUrl': inline_admin_form.absolute_url if inline_admin_form.show_url else '',
        'deleteField': delete_field,
        'errors': [force_str(item) for item in inline_admin_form.form.non_field_errors()],
        'fieldsets': fieldsets,
        'hiddenFields': hidden_fields,
    }


@register.simple_tag
def stacked_inline_payload(inline_admin_formset):
    rows = []
    empty_row = None
    forms = list(inline_admin_formset)
    for index, inline_admin_form in enumerate(forms):
        is_empty = (
            inline_admin_formset.has_add_permission
            and index == len(forms) - 1
        )
        row = _stacked_row(inline_admin_formset, inline_admin_form, index, is_empty)
        if is_empty:
            empty_row = row
        else:
            rows.append(row)
    title = inline_admin_formset.opts.verbose_name if inline_admin_formset.formset.max_num == 1 else inline_admin_formset.opts.verbose_name_plural
    return table_json({
        'prefix': inline_admin_formset.formset.prefix,
        'title': force_str(capfirst(title)),
        'verboseName': force_str(capfirst(inline_admin_formset.opts.verbose_name)),
        'canAdd': bool(inline_admin_formset.has_add_permission),
        'rows': rows,
        'emptyRow': empty_row,
        'management': management_fields(inline_admin_formset.formset),
        'nonFormErrors': [force_str(item) for item in inline_admin_formset.formset.non_form_errors()],
        'formsetData': inline_admin_formset.inline_formset_data(),
    })


@register.tag(name='result_list')
def result_list_tag(parser, token):
    return InclusionAdminNode(
        parser, token,
        func=result_list,
        template_name='change_list_results.html',
        takes_context=False,
    )


def _field_display(model, field_name):
    for f in model._meta.fields:
        if f.name == field_name:
            if hasattr(f, 'verbose_name'):
                return getattr(f, 'verbose_name')

    return field_name


def date_hierarchy(cl):
    """
    Display the date hierarchy for date drill-down functionality.
    """
    if cl.date_hierarchy:
        field_name = cl.date_hierarchy
        year_field = '%s__year' % field_name
        month_field = '%s__month' % field_name
        day_field = '%s__day' % field_name
        field_generic = '%s__' % field_name
        year_lookup = cl.params.get(year_field)
        month_lookup = cl.params.get(month_field)
        day_lookup = cl.params.get(day_field)

        def link(filters):
            return cl.get_query_string(filters, [field_generic])

        if not (year_lookup or month_lookup or day_lookup):
            # select appropriate start level
            date_range = cl.queryset.aggregate(first=models.Min(field_name),
                                               last=models.Max(field_name))
            if date_range['first'] and date_range['last']:
                if date_range['first'].year == date_range['last'].year:
                    year_lookup = date_range['first'].year
                    if date_range['first'].month == date_range['last'].month:
                        month_lookup = date_range['first'].month

        if year_lookup and month_lookup and day_lookup:
            day = datetime.date(int(year_lookup), int(month_lookup), int(day_lookup))
            return {
                'show': True,
                'name': _field_display(cl.model, field_name),
                'back': {
                    'link': link({year_field: year_lookup, month_field: month_lookup}),
                    'title': capfirst(formats.date_format(day, 'YEAR_MONTH_FORMAT'))
                },
                'choices': [{'title': capfirst(formats.date_format(day, 'DATE_FORMAT'))}]
            }
        elif year_lookup and month_lookup:
            days = getattr(cl.queryset, 'dates')(field_name, 'day')
            return {
                'show': True,
                'name': _field_display(cl.model, field_name),
                'back': {
                    'link': link({year_field: year_lookup}),
                    'title': str(year_lookup)
                },
                'choices': [{
                    'link': link({year_field: year_lookup, month_field: month_lookup, day_field: day.day}),
                    'title': capfirst(formats.date_format(day, 'DATE_FORMAT'))
                } for day in days]
            }
        elif year_lookup:
            months = getattr(cl.queryset, 'dates')(field_name, 'month')
            return {
                'show': True,
                'name': _field_display(cl.model, field_name),
                'back': {
                    'link': link({}),
                    'title': _('All dates')
                },
                'choices': [{
                    'link': link({year_field: year_lookup, month_field: month.month}),
                    'title': capfirst(formats.date_format(month, 'YEAR_MONTH_FORMAT'))
                } for month in months]
            }
        else:
            years = getattr(cl.queryset, 'dates')(field_name, 'year')
            return {
                'show': True,
                'name': _field_display(cl.model, field_name),
                'back': None,
                'choices': [{
                    'link': link({year_field: str(year.year)}),
                    'title': str(year.year),
                } for year in years]
            }


@register.tag(name='date_hierarchy')
def date_hierarchy_tag(parser, token):
    return InclusionAdminNode(
        parser, token,
        func=date_hierarchy,
        template_name='date_hierarchy.html',
        takes_context=False,
    )


def search_placeholder(cl):
    verboses = []

    # 取消递归，只获取2级
    if cl:
        for sf in cl.search_fields:
            verboses.append(_field_display(cl.model, sf))

    return mark_safe("，".join(verboses))


def search_form(cl):
    """
    Display a search form for searching the list.
    """
    return {
        'cl': cl,
        'show_result_count': cl.result_count != cl.full_result_count,
        'search_var': SEARCH_VAR,
        'search_placeholder': search_placeholder(cl),
        'search_value': cl.query,
        'search_params_json': table_json(dict(cl.params)),
        'vue_style': cl.model_admin.get_vue_style(),
    }


@register.tag(name='search_form')
def search_form_tag(parser, token):
    return InclusionAdminNode(parser, token, func=search_form, template_name='search_form.html', takes_context=False)


def _deleted_nodes(objects):
    nodes = []
    for item in objects or []:
        if isinstance(item, (list, tuple)):
            nodes.append({'nested': True, 'children': _deleted_nodes(item)})
        elif isinstance(item, dict):
            nodes.append({
                'nested': False,
                'prefix': item.get('prefix', ''),
                'text': item.get('text', ''),
                'href': item.get('href', ''),
            })
        else:
            nodes.append({'nested': False, 'prefix': '', 'text': item, 'href': ''})
    return nodes


@register.simple_tag
def deleted_object_nodes(objects):
    template = get_template('vueAdmin/includes/deleted_object_nodes.html')
    return template.render({'nodes': _deleted_nodes(objects)})


def admin_actions(context):
    """
    Track the number of times the action field has been rendered on the page,
    so we know which value to use.
    """
    context['action_index'] = context.get('action_index', -1) + 1
    return context


@register.tag(name='admin_actions')
def admin_actions_tag(parser, token):
    return InclusionAdminNode(parser, token, func=admin_actions, template_name='actions.html')


@register.tag(name='change_list_object_tools')
def change_list_object_tools_tag(parser, token):
    """Display the row of change list object tools."""
    return InclusionAdminNode(
        parser, token,
        func=lambda context: context,
        template_name='change_list_object_tools.html',
    )
