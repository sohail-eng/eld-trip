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
./deploy.sh https://dev-link.cloud/   # or: ./deploy.sh dev-link.cloud
./deploy.sh stop             # stop both processes
```

**Production URLs (domain + ports):**

| Service   | URL |
| --------- | --- |
| App (SPA) | [http://dev-link.cloud:3007](http://dev-link.cloud:3007) |
| API       | [http://dev-link.cloud:8007](http://dev-link.cloud:8007) |
| Health    | `curl -s http://dev-link.cloud:8007/api/health/` |

Use the **domain** as the deploy host so the built frontend calls `http://dev-link.cloud:8007` and CORS matches `http://dev-link.cloud:3007`.

Open **TCP 3007** and **8007** on the VPS firewall (e.g. `sudo ufw allow 3007/tcp` and `sudo ufw allow 8007/tcp`) and point **dev-link.cloud** DNS (A record) at your server IP.

If you still open the app by **raw IP** in the browser, add your IP to Django and CORS, then redeploy:

```bash
export DEPLOY_EXTRA_ALLOWED_HOSTS=72.62.175.219
export DEPLOY_CORS_EXTRA_ORIGINS=http://72.62.175.219:3007
./deploy.sh dev-link.cloud
```

You can also set `export DEPLOY_PUBLIC_HOST=dev-link.cloud` and run `./deploy.sh` with no arguments.

Logs and PID files: `logs/`, `.deploy/`.

## Assessment deliverables

- Host the API and SPA; point the SPA at the API.
- Record a 3–5 minute Loom walking through the product and key code paths.
- Push this repo to GitHub and share the link.

HOS output is a **planning aid**, not a certified ELD; validate with your compliance team.
