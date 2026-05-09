export type DutyStatus = 'OFF' | 'SB' | 'D' | 'ON'

export interface Waypoint {
  key: string
  label: string
  query: string
  lat: number
  lon: number
}

export interface TripPiece {
  status: DutyStatus
  start_min: number
  end_min: number
  note: string
}

export interface DailyLog {
  date: string
  pieces: TripPiece[]
  hour_cells: { status: DutyStatus | null; label: string }[]
  totals: {
    driving_hrs: number
    on_duty_not_driving_hrs: number
  }
}

export interface HosPayload {
  segments: {
    status: DutyStatus
    start: string
    end: string
    hours: number
    note: string
  }[]
  stops: {
    kind: string
    at: string
    duration_min: number
    note: string
    lat: number | null
    lon: number | null
  }[]
  daily_logs: DailyLog[]
  final_time: string
  rolling_on_duty_hrs_end: number
}

export interface TripPlanResponse {
  meta: {
    assumptions: string[]
    distance_mi: number
    drive_time_h: number
    cycle_used_hrs: number
    trip_start: string
  }
  route: {
    type: string
    coordinates: [number, number][]
  }
  waypoints: Waypoint[]
  hos: HosPayload
}
