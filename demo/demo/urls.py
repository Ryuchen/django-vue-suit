"""demo URL Configuration

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/2.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from vueSuit import vueAdmin
from django.urls import path

urlpatterns = [
    path('', vueAdmin.site.urls),
]

handler400 = 'vueSuit.vueAdmin.views.errors.bad_request'
handler403 = 'vueSuit.vueAdmin.views.errors.permission_denied'
handler404 = 'vueSuit.vueAdmin.views.errors.page_not_found'
handler500 = 'vueSuit.vueAdmin.views.errors.server_error'
