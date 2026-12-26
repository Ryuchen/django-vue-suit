from django.http import (
    HttpResponseBadRequest,
    HttpResponseForbidden,
    HttpResponseNotFound,
    HttpResponseServerError,
)
from django.template.response import TemplateResponse
from django.urls import NoReverseMatch, reverse
from django.utils.translation import gettext as _
from django.views.decorators.csrf import requires_csrf_token


def _home_url(request):
    try:
        return reverse('admin:index')
    except NoReverseMatch:
        return '/'


def render_error(request, template_name, status, title, description, exception_message='', alert_type='error'):
    context = {
        'title': title,
        'description': description,
        'exception_message': exception_message,
        'alert_type': alert_type,
        'home_url': _home_url(request),
    }
    response = TemplateResponse(request, template_name, context, status=status)
    response.render()
    return response


@requires_csrf_token
def permission_denied(request, exception=None, template_name='vueAdmin/pages/exception/403.html'):
    message = ''
    if exception is not None:
        message = str(exception)
    return render_error(
        request,
        template_name,
        403,
        _('Permission denied'),
        _('You do not have permission to open this page.'),
        message,
    )


@requires_csrf_token
def page_not_found(request, exception=None, template_name='vueAdmin/pages/exception/404.html'):
    message = ''
    if exception is not None:
        message = str(exception) or exception.__class__.__name__
    return render_error(
        request,
        template_name,
        404,
        _('Page not found'),
        _('The requested page could not be found.'),
        message,
        alert_type='warning',
    )


@requires_csrf_token
def server_error(request, template_name='vueAdmin/pages/exception/500.html'):
    return render_error(
        request,
        template_name,
        500,
        _('Server error'),
        _('The server could not complete this request.'),
    )


@requires_csrf_token
def bad_request(request, exception=None, template_name='vueAdmin/pages/exception/400.html'):
    return render_error(
        request,
        template_name,
        400,
        _('Bad request'),
        _('The request could not be processed.'),
    )


@requires_csrf_token
def csrf_failure(request, reason='', template_name='vueAdmin/pages/exception/csrf.html'):
    return render_error(
        request,
        template_name,
        403,
        _('CSRF verification failed'),
        _('The request was aborted because CSRF verification failed.'),
        reason,
    )


def admin_permission_denied(request, exception=None):
    return permission_denied(request, exception)


def admin_page_not_found(request, exception=None):
    return page_not_found(request, exception)
