import inspect

from django.template.exceptions import TemplateSyntaxError
from django.template.library import InclusionNode
from django.template.library import parse_bits as django_parse_bits

try:
    from django.utils.inspect import getfullargspec
except ImportError:  # Django 5.2 and 6.0 keep this on the stdlib inspect module.
    from inspect import getfullargspec


_PARSE_BITS_TAKES_CONTEXT = 'takes_context' in inspect.signature(django_parse_bits).parameters


def parse_bits(parser, bits, params, varargs, varkw, defaults, kwonly,
               kwonly_defaults, takes_context, name):
    """Call Django's parse_bits on 5.2, 6.0, and 6.1."""
    if _PARSE_BITS_TAKES_CONTEXT:
        return django_parse_bits(
            parser, bits, params, varargs, varkw, defaults, kwonly,
            kwonly_defaults, takes_context, name,
        )
    return django_parse_bits(
        parser, bits, params, varargs, varkw, defaults, kwonly,
        kwonly_defaults, name,
    )


class InclusionAdminNode(InclusionNode):
    """
    Template tag that allows its template to be overridden per model, per app,
    or globally.
    """

    def __init__(self, parser, token, func, template_name, takes_context=True):
        self.template_name = template_name
        params, varargs, varkw, defaults, kwonly, kwonly_defaults, _ = getfullargspec(func)
        # Django 5.2 and 6.0 parse_bits still strips the leading context
        # argument. Django 6.1 does that in inclusion_tag instead.
        if takes_context and not _PARSE_BITS_TAKES_CONTEXT:
            if params and params[0] == 'context':
                del params[0]
            else:
                raise TemplateSyntaxError(
                    "%r sets takes_context=True so %r must have a first argument of 'context'"
                    % (token.split_contents()[0], func.__name__)
                )
        elif takes_context and not (params and params[0] == 'context'):
            raise TemplateSyntaxError(
                "%r sets takes_context=True so %r must have a first argument of 'context'"
                % (token.split_contents()[0], func.__name__)
            )
        bits = token.split_contents()
        args, kwargs = parse_bits(
            parser, bits[1:], params, varargs, varkw, defaults, kwonly,
            kwonly_defaults, takes_context, bits[0],
        )
        super().__init__(func, takes_context, args, kwargs, filename=None)

    def render(self, context):
        opts = context['opts']
        app_label = opts.app_label.lower()
        object_name = opts.object_name.lower()
        # Load template for this render call. (Setting self.filename isn't
        # thread-safe.)
        context.render_context[self] = context.template.engine.select_template([
            'vueAdmin/%s/%s/%s' % (app_label, object_name, self.template_name),
            'vueAdmin/%s/%s' % (app_label, self.template_name),
            'vueAdmin/%s' % (self.template_name,),
        ])
        return super().render(context)
