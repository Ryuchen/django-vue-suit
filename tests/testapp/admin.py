from vueSuit import vueAdmin

from .models import Note


@vueAdmin.register(Note)
class NoteAdmin(vueAdmin.ModelAdmin):
    list_display = ("title", "body")
    search_fields = ("title",)
