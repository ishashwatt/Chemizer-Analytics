# Chemizer Analytics

**Chemical Equipment Telemetry, Statistical Auditing & Vector PDF Reporting Platform**

Chemizer Analytics is a full-stack web and desktop application for ingesting chemical plant equipment logs (CSV / Excel), computing parameter statistics and correlations, visualizing trends interactively, and exporting multi-chart vector PDF reports.

---

## Key Features

### Access & Security
- **Instant Guest Mode**: Enter the workspace immediately (`POST /api/auth/guest/`) to upload files, inspect charts, and download PDF reports without registering.
- **Email OTP Authentication**: Register and sign in with 6-digit OTP verification via Gmail SMTP (or automatic console/`dev_otp` fallback in local `DEBUG` mode).
- **48-Hour Session Persistence**: Token-authenticated sessions across web and desktop clients.
- **Account & Security Settings**: Profile editing, password updates (`POST /api/auth/change-password/`), CSV data export, and account deletion.

### Data Analysis & Visualization
- **Pure-Python Analytics Engine** (`backend/accounts/analytics.py`): Parses `.csv` and `.xlsx` files using `csv`, `openpyxl`, and `statistics`—handles comma-formatted numbers, percentages (`%`), missing/null markers, and wide multi-column datasets.
- **15-Unit Sample Equipment Dataset**: Built-in 1-click sample loader on the **Analyze** page (`Flowrate_L_min`, `Pressure_bar`, `Temperature_C`, `Power_kW`, `Efficiency_pct`).
- **Interactive Charts (Recharts)**: Parameter trend line, unit comparison bar chart, and dual-parameter scatter correlation plot.
- **Statistical & Quality Auditing**:
  - Schema & missing-value audit strip (`int64`, `float64`, `object`)
  - Quartile summary table (`Count`, `Mean`, `Std Dev`, `Min`, `Q1`, `Median`, `Q3`, `Max`)
  - Pearson *r* correlation matrix
  - Automatic `>2σ` outlier highlighting in the data preview table

### Multi-Chart Vector PDF Reports
- **ReportLab Vector Engine**: Generates crisp A4 PDF reports containing a summary table, Mean vs. Peak bar chart, **individual trend charts for every numeric parameter**, Pearson *r* correlation matrix, and sample data preview.

### Dashboard & Bulk Operations
- Search uploads by filename, view past analyses, download individual PDFs, or bulk-delete / export all uploads as CSV via the Dashboard 3-dots (`⋮`) menus.

---

## Technology Stack

| Layer | Technologies |
|-------|-------------|
| **Web Frontend (`web/`)** | React 18, TypeScript, Vite, Tailwind CSS, Radix UI, Recharts |
| **Backend API (`backend/`)** | Django 4.2, Django REST Framework, django-allauth, openpyxl, ReportLab, Gunicorn, WhiteNoise |
| **Desktop App (`desktop-app/`)** | PyQt5, requests, python-dotenv |
| **Database** | SQLite (`db.sqlite3` locally) / PostgreSQL (Supabase via `DATABASE_URL` in production) |

---

## Project Structure

```text
Chemizer-Analytics/
├── README.md
├── SETUP.md
├── backend/
│   ├── accounts/
│   │   ├── analytics.py          # Pure-Python parser, stats & ReportLab vector PDF engine
│   │   ├── models.py             # EmailOTP, Profile, Upload models
│   │   ├── serializers.py
│   │   ├── urls.py
│   │   └── views.py              # Auth, Guest, Upload, PDF, Profile & Health endpoints
│   ├── chemizer/
│   │   ├── settings.py           # Env-driven Django + CORS + DB + SMTP config
│   │   └── urls.py               # Includes /api/health/ for uptime monitoring
│   ├── .env.example
│   ├── manage.py
│   └── requirements.txt
├── web/
│   ├── src/
│   │   ├── components/           # Navigation, MolecularCanvas, OTPVerification, UI primitives
│   │   ├── contexts/             # AuthContext (48-hour session management)
│   │   ├── lib/api.ts            # Typed REST API client
│   │   └── pages/                # Home, Login, Signup, Main (Upload), Results, Dashboard, Profile
│   ├── .env.example
│   ├── package.json
│   ├── vercel.json
│   └── vite.config.ts
└── desktop-app/
    ├── api/django_client.py
    ├── ui/
    ├── config.py
    ├── main.py
    └── requirements.txt
```

---

## Local Quick Start

### 1. Backend (Django)
```bash
cd backend
python -m venv ../.venv
../.venv/Scripts/python.exe -m pip install -r requirements.txt   # Linux/macOS: ../.venv/bin/python -m pip install -r requirements.txt
cp .env.example .env                                            # Set DEBUG=True and SECRET_KEY for local dev
../.venv/Scripts/python.exe manage.py migrate
../.venv/Scripts/python.exe manage.py runserver 127.0.0.1:8001
```

### 2. Web Frontend (React + Vite)
```bash
cd web
npm install
cp .env.example .env                                            # Set VITE_API_BASE_URL=http://127.0.0.1:8001/api
npm run dev                                                     # Runs on http://localhost:5000
```

### 3. Desktop App (PyQt5)
```bash
cd desktop-app
pip install -r requirements.txt
# Create .env with API_BASE_URL=http://127.0.0.1:8001/api
python main.py
```

---

## Production Deployment (Vercel + Render + Supabase + UptimeRobot)

1. **Database (Supabase)**: Create a PostgreSQL project and copy the **Session pooler** URI (`?sslmode=require`).
2. **Backend (Render)**:
   - Root Directory: `backend`
   - Build Command: `pip install -r requirements.txt && python manage.py collectstatic --noinput && python manage.py migrate`
   - Start Command: `gunicorn chemizer.wsgi:application`
   - Env Vars: `DEBUG=False`, `SECRET_KEY`, `ALLOWED_HOSTS`, `DATABASE_URL`, `CORS_ALLOWED_ORIGINS`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` (see `backend/.env.example`).
3. **Frontend (Vercel)**:
   - Root Directory: `web`
   - Env Vars: `VITE_API_BASE_URL=https://<your-render-backend>.onrender.com/api` (see `web/.env.example`).
4. **Keep-Alive (UptimeRobot)**:
   - Monitor `https://<your-render-backend>.onrender.com/api/health/` every 5 minutes.

---

## Links & License

- **Repository**: [ishashwatt/Chemizer-Analytics](https://github.com/ishashwatt/Chemizer-Analytics)
- **Detailed Setup**: [SETUP.md](./SETUP.md)
- **License**: MIT
