# Pakistan Property AI — Full-Stack Real Estate Marketplace

Pakistan Property AI is a full-stack, dynamic, AI-powered real estate marketplace for Pakistan supporting Buy, Rent, Sell, Budget-Based Search, Interactive Maps, Market/DC/FBR Property Price Estimation, Natural Language AI Search ("Pakistan Property AI Assistant"), Modular Multi-Source Integration, Duplicate Property Detection, and an Autonomous Background Collection Agent.

---

## Architecture Overview

- **Frontend (`frontend/`)**: React 18, TypeScript, Tailwind CSS, React Router, Leaflet Maps (supports OpenStreetMap, Mapbox, and Google Maps), Supabase JS Client.
- **Backend (`backend/`)**: Python FastAPI, SQLAlchemy ORM, JWT + Supabase Auth compatibility, APScheduler (6h incremental / 24h full sync), Celery + Redis worker (`backend/celery_app.py`), LLM Tool-Calling AI Assistant + Built-in Pakistani NLP Fallback.
- **Database (`supabase/migrations/`)**: Complete PostgreSQL + PostGIS schema with all 17 core tables, spatial indexes, Row Level Security (RLS) policies, and Supabase Storage bucket setup. Runs locally with zero-config SQLite (`pakistan_property.db`) or seamlessly connects to Supabase PostgreSQL via `DATABASE_URL`.

---

## Directory Structure

```text
pakistan-property-ai/
├── .env.example
├── .gitignore
├── README.md
├── supabase/
│   ├── migrations/
│   │   ├── 001_initial_schema.sql      # All 17 tables + PostGIS + indexes + triggers
│   │   └── 002_rls_and_storage.sql     # Row Level Security & property-images bucket
│   └── seed.sql                        # Categories & source adapters seed
├── backend/
│   ├── requirements.txt
│   ├── celery_app.py                   # Celery + Redis distributed task worker & beat schedule
│   ├── tests/
│   │   └── test_api_flows.py           # End-to-end API & workflow tests
│   └── app/
│       ├── main.py                     # FastAPI entrypoint & lifespan scheduler
│       ├── config.py                   # Environment configuration
│       ├── database.py                 # SQLite local / PostgreSQL Supabase engine
│       ├── models.py                   # 17 SQLAlchemy ORM models
│       ├── schemas.py                  # Pydantic v2 schemas
│       ├── auth.py                     # JWT, password hashing & RBAC
│       ├── seed.py                     # Initial demo listings (clearly marked is_demo=True)
│       ├── routers/                    # auth, properties, inquiries, chat, sources, admin, uploads
│       ├── services/                   # chatbot.py, valuation.py, deduplication.py, storage.py
│       ├── adapters/                   # Modular adapters for Partner Feed, Zameen, Graana, OLX, Ilaan, JagahOnline
│       └── agent/                      # collector.py (retries, price history, dedup) & scheduler.py
└── frontend/
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.js
    └── src/
        ├── App.tsx
        ├── context/AuthContext.tsx
        ├── lib/api.ts
        ├── types/index.ts
        ├── components/                 # Navbar, Footer, PropertyCard, PropertyMap
        └── pages/                      # Home, Search, Detail, Assistant, ListProperty, Auth, UserDashboard, AdminDashboard, About/Contact
```

---

## 1. Configuring Environment Variables

Copy `.env.example` into `backend/.env` and `frontend/.env`:

```bash
cp .env.example backend/.env
cp .env.example frontend/.env
```

Never commit `.env` files or real credentials. Key variables:
- `APP_SECRET_KEY`: Random 32+ char JWT signing key.
- `DATABASE_URL`: Leave empty for local SQLite (`pakistan_property.db`), or paste your Supabase PostgreSQL URI.
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`: Supabase project credentials.
- `GEMINI_API_KEY` or `OPENAI_API_KEY`: Enables LLM tool-calling for the AI Assistant (if omitted, the built-in Pakistani real estate NLP engine runs automatically).
- `VITE_MAPBOX_ACCESS_TOKEN` / `VITE_GOOGLE_MAPS_API_KEY`: Optional map tile upgrade (defaults to OpenStreetMap via Leaflet).
- `ZAMEEN_API_KEY`, `ZAMEEN_FEED_URL`, `GRAANA_API_KEY`, `GRAANA_FEED_URL`, `OLX_PK_PARTNER_TOKEN`, `ILAAN_FEED_URL`, `JAGAHONLINE_FEED_URL`: Activate external portal adapters once authorized.

---

## 2. Connecting Supabase (PostgreSQL + PostGIS + Auth + Storage)

1. Create a new project on [Supabase](https://supabase.com).
2. Open **SQL Editor** in Supabase and run:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_and_storage.sql`
   - `supabase/seed.sql`
3. Copy your Project URL, `anon` key, `service_role` key, and PostgreSQL connection string (`Settings -> Database -> Connection string`) into `backend/.env` and `frontend/.env`.
4. Ensure `property-images` bucket exists under **Storage** (created automatically by migration `002`).

---

## 3. Running Locally

### Backend (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

API docs available at: `http://localhost:8000/docs`

### Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### Optional: Running Celery + Redis Background Worker

```bash
cd backend
celery -A celery_app worker --loglevel=info
celery -A celery_app beat --loglevel=info
```

*(Note: FastAPI also runs an in-process APScheduler background loop automatically when `ENABLE_BACKGROUND_SCHEDULER=true`.)*

---

## 4. Demo Accounts (Local Development)

- **Admin Account**: `admin@pakistanpropertyai.pk` / `Admin@12345`
- **Seller/Buyer Demo Account**: `user@pakistanpropertyai.pk` / `User@12345`

*(Initial seeded properties are explicitly flagged `is_demo=True` and display a **Demo Data** badge.)*

---

## 5. Deployment Instructions

- **Database**: Supabase Managed PostgreSQL + PostGIS + Storage.
- **Frontend**: Deploy `frontend/` (`npm run build` -> `dist/`) to Lovable, Vercel, or Netlify with `VITE_API_BASE_URL` pointing to your FastAPI URL.
- **Backend & Workers**: Deploy `backend/` to Render, Railway, Fly.io, or AWS ECS running `uvicorn app.main:app --host 0.0.0.0 --port 8000` alongside Redis + Celery worker/beat services.

---

## 6. Pushing to GitHub

```bash
git init
git add .
git commit -m "Initial commit: Pakistan Property AI full-stack marketplace"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/pakistan-property-ai.git
git push -u origin main
```
