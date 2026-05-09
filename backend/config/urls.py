from django.contrib import admin
from django.urls import path

from trips.views import HealthView, TripPlanView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", HealthView.as_view()),
    path("api/trip/plan/", TripPlanView.as_view()),
]
