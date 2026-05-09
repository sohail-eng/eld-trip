import logging

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .plan import plan_trip
from .serializers import TripPlanSerializer

logger = logging.getLogger(__name__)


class HealthView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, request):
        return Response({"status": "ok"})


class TripPlanView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        ser = TripPlanSerializer(data=request.data)
        if not ser.is_valid():
            return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)
        data = ser.validated_data
        try:
            result = plan_trip(
                current_location=data["current_location"],
                pickup_location=data["pickup_location"],
                dropoff_location=data["dropoff_location"],
                cycle_used_hrs=data["cycle_used_hrs"],
                trip_start_iso=data.get("trip_start").isoformat() if data.get("trip_start") else None,
                tz_offset_hours=data.get("tz_offset_hours") or 0,
            )
        except ValueError as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception:
            logger.exception("trip plan failed")
            return Response(
                {"detail": "Planning failed. Try different addresses or retry later."},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        return Response(result)


class TripPlanOptionsView(APIView):
    """CORS preflight helper."""

    authentication_classes = []
    permission_classes = []

    def options(self, request):
        return Response(status=status.HTTP_204_NO_CONTENT)
