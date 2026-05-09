from rest_framework import serializers


class TripPlanSerializer(serializers.Serializer):
    current_location = serializers.CharField(max_length=500)
    pickup_location = serializers.CharField(max_length=500)
    dropoff_location = serializers.CharField(max_length=500)
    cycle_used_hrs = serializers.FloatField(min_value=0, max_value=70)
    trip_start = serializers.DateTimeField(required=False, allow_null=True)
    tz_offset_hours = serializers.IntegerField(required=False, default=0, min_value=-12, max_value=14)
