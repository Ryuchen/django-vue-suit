from django.contrib import messages
from django.core.exceptions import PermissionDenied
from django.template.response import TemplateResponse
from django.utils.translation import gettext as _
from django.utils.translation import gettext_lazy

from . import helpers
from .utils import model_ngettext


def delete_selected(modeladmin, request, queryset):
    """
    Delete selected objects after a confirmation page.
    """
    opts = modeladmin.model._meta
    app_label = opts.app_label

    (
        deletable_objects,
        model_count,
        perms_needed,
        protected,
    ) = modeladmin.get_deleted_objects(queryset, request)

    if request.POST.get('post') and not protected:
        if perms_needed:
            raise PermissionDenied
        count = len(queryset)
        if count:
            modeladmin.log_deletions(request, queryset)
            modeladmin.delete_queryset(request, queryset)
            modeladmin.message_user(
                request,
                _('Successfully deleted %(count)d %(items)s.') % {
                    'count': count,
                    'items': model_ngettext(modeladmin.opts, count),
                },
                messages.SUCCESS,
            )
        return None

    objects_name = model_ngettext(queryset)
    if perms_needed or protected:
        title = _('Cannot delete %(name)s') % {'name': objects_name}
    else:
        title = _('Delete multiple objects')

    context = {
        **modeladmin.admin_site.each_context(request),
        'title': title,
        'objects_name': str(objects_name),
        'deletable_objects': [deletable_objects],
        'model_count': dict(model_count).items(),
        'queryset': queryset,
        'perms_lacking': perms_needed,
        'protected': protected,
        'opts': opts,
        'action_checkbox_name': helpers.ACTION_CHECKBOX_NAME,
        'media': modeladmin.media,
    }
    request.current_app = modeladmin.admin_site.name
    return TemplateResponse(
        request,
        modeladmin.delete_selected_confirmation_template or [
            'vueAdmin/%s/%s/delete_selected_confirmation.html' % (app_label, opts.model_name),
            'vueAdmin/%s/delete_selected_confirmation.html' % app_label,
            'vueAdmin/delete_selected_confirmation.html',
        ],
        context,
    )


delete_selected.allowed_permissions = ('delete',)
delete_selected.short_description = gettext_lazy('Delete selected %(verbose_name_plural)s')
