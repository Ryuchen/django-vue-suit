from django.urls import path
from vueSuit import vueAdmin

urlpatterns = [
    path("admin/", vueAdmin.site.urls),
]
