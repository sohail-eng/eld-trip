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

## Ubuntu VPS (one command)

From the repo root on the server (requires Python 3, Node 20+):

```bash
chmod +x deploy.sh
./deploy.sh --install-deps   # optional: apt install python3-venv, etc.
./deploy.sh                  # defaults: dev-link.cloud for SPA/API URLs + CORS; VPS IP from hostname -I for ALLOWED_HOSTS
./deploy.sh stop             # stop both processes
```

**Production URLs (domain + ports):**

| Service   | URL |
| --------- | --- |
| App (SPA) | [http://dev-link.cloud:3007](http://dev-link.cloud:3007) |
| API       | [http://dev-link.cloud:8007](http://dev-link.cloud:8007) |
| Health    | `curl -s http://dev-link.cloud:8007/api/health/` |

The script sets **`DEPLOY_BROWSER_HOST=dev-link.cloud`** by default so:

- **`VITE_API_URL`** is `http://dev-link.cloud:8007` (not the raw IP — avoids CORS when you open the app on the domain).
- **`CORS_ALLOWED_ORIGINS`** includes `http://dev-link.cloud:3007` and your server IP `:3007` (for testing by IP).

Override the public hostname if needed: `export DEPLOY_BROWSER_HOST=other.example.com && ./deploy.sh`.

Pass **`./deploy.sh YOUR_IP`** or set **`DEPLOY_PUBLIC_HOST`** to ensure that IP is on **`ALLOWED_HOSTS`** if it differs from `hostname -I`.

If you still open the app by **raw IP** in the browser, also set:

```bash
export DEPLOY_CORS_EXTRA_ORIGINS=http://YOUR_IP:3007
./deploy.sh YOUR_IP
```

After any CORS/API-URL change, **re-run `./deploy.sh`** so the frontend is rebuilt and gunicorn picks up env vars.

Logs and PID files: `logs/`, `.deploy/`.

## Assessment deliverables

- Host the API and SPA; point the SPA at the API.
- Record a 3–5 minute Loom walking through the product and key code paths.
- Push this repo to GitHub and share the link.

HOS output is a **planning aid**, not a certified ELD; validate with your compliance team.
