import axios from 'axios'
import type { TripPlanResponse } from './types'

const base = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

export async function planTrip(body: {
  current_location: string
  pickup_location: string
  dropoff_location: string
  cycle_used_hrs: number
  tz_offset_hours?: number
  trip_start?: string
}): Promise<TripPlanResponse> {
  const { data } = await axios.post<TripPlanResponse>(`${base}/api/trip/plan/`, body, {
    headers: { 'Content-Type': 'application/json' },
    timeout: 120_000,
  })
  return data
}
