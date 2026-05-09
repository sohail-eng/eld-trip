# ELD Trip Planner (Django + React)

Full-stack planner that geocodes stops, routes with **OSRM** (public demo), draws the path on **OpenStreetMap** tiles, and simulates simplified **US property-carrying HOS** (11/14, 30-minute break, 10-hour reset, fuel every 1,000 miles, 1-hour pickup/dropoff) to produce **daily log timelines**.

## Local development

### Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py runserver 8000
```

Health: `GET http://127.0.0.1:8000/api/health/`  
Plan: `POST http://127.0.0.1:8000/api/trip/plan/` with JSON:

```json
{
  "current_location": "Columbus, OH",
  "pickup_location": "Indianapolis, IN",
  "dropoff_location": "Denver, CO",
  "cycle_used_hrs": 12,
  "tz_offset_hours": -5
}
```

### Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Set `VITE_API_URL` in `.env` to the Django origin (e.g. `http://127.0.0.1:8000`).

## Deployment (typical)

- **Frontend (Vercel):** Project root = `frontend`. Set env `VITE_API_URL` to your API URL. `vercel.json` is included.
- **Backend (Render / Railway / Fly):** Root = `backend`. Start command: `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT` (see `Procfile`). Set:
  - `DJANGO_SECRET_KEY`
  - `DJANGO_DEBUG=false`
  - `DJANGO_ALLOWED_HOSTS=your-host.onrender.com`
  - `CORS_ALLOWED_ORIGINS=https://your-app.vercel.app`

Geocoding uses **Photon** first (Komoot), with **Nominatim** as fallback. Public OSRM may rate-limit; for production, swap in a hosted routing API with a key.

## Assessment deliverables

- Host the API and SPA; point the SPA at the API.
- Record a 3–5 minute Loom walking through the product and key code paths.
- Push this repo to GitHub and share the link.

HOS output is a **planning aid**, not a certified ELD; validate with your compliance team.
