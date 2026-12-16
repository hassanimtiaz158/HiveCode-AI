# Running Voice-to-Website AI Locally (Windows PowerShell)

Complete manual commands to start **Docker (PostgreSQL + pgvector)**, **Backend (FastAPI)**, and **Frontend (Vite + React)**.

---

## 1. Environment File (`.env`)

Make sure `d:\HiveCode-AI\.env` exists (already created for local dev):

```env
ENV=dev
DATABASE_URL=postgresql+asyncpg://postgres:postgres@127.0.0.1:5432/voicetoai_db
JWT_SECRET=dev-local-jwt-secret-key-at-least-32-chars-long
CORS_ORIGINS=["http://localhost:5173","http://127.0.0.1:5173"]
```

Optional API keys you can add to `.env` when needed (otherwise built-in local dev fallbacks are used):
- `LLM_API_KEY` / `GROQ_API_KEY` / `ANTHROPIC_API_KEY`
- `ELEVENLABS_API_KEY`
- `E2B_API_KEY`
- `BREVO_API_KEY` & `BREVO_SENDER_EMAIL`

---

## 2. Start Docker & Free Port `8000` (Terminal 1)

Ensure Docker Desktop is running, then run:

```powershell
# Stop unrelated container if it auto-started on port 8000
docker stop ml_api_container

# Start PostgreSQL + pgvector and Adminer containers
docker start voicetoai_postgres voicetoai_adminer
```

> **Fresh machine / container doesn't exist yet?** Run:
> ```powershell
> cd d:\HiveCode-AI
> docker compose up -d
> ```

Check containers are healthy:

```powershell
docker ps --filter "name=voicetoai"
```

---

## 3. Database Migrations & Seeding (Only Needed After Pulls / Fresh DB)

```powershell
cd d:\HiveCode-AI

# Apply latest Alembic schema migrations
C:\Users\toqee_41ka4vz\miniconda3\python.exe -m alembic upgrade head

# (Optional, first-time setup) Seed plans and demo users
C:\Users\toqee_41ka4vz\miniconda3\python.exe scripts/seed_db.py
```

If you ever re-install backend Python dependencies:

```powershell
C:\Users\toqee_41ka4vz\miniconda3\python.exe -m pip install -r d:\HiveCode-AI\backend\requirements.txt
```

---

## 4. Start the Backend Server (Terminal 1)

```powershell
cd d:\HiveCode-AI\backend
C:\Users\toqee_41ka4vz\miniconda3\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

---

## 5. Start the Frontend Server (Terminal 2)

Open a **second** PowerShell terminal:

```powershell
cd d:\HiveCode-AI\frontend
npm run dev
```

*(If running on a fresh checkout without `node_modules`, run `npm install` first.)*

To create a production build or run frontend tests:

```powershell
cd d:\HiveCode-AI\frontend
npm run build
npm test
```

---

## 6. Quick Health Verification

```powershell
(Invoke-WebRequest -Uri "http://127.0.0.1:8000/healthz" -UseBasicParsing).Content
(Invoke-WebRequest -Uri "http://localhost:5173/" -UseBasicParsing).StatusCode
```

---

## 7. URLs & Seeded Demo Accounts

| Service | URL |
|---|---|
| **Website (Frontend)** | http://localhost:5173 |
| **Backend API Docs (Swagger)** | http://localhost:8000/docs |
| **Backend Health Check** | http://localhost:8000/healthz |
| **Adminer (Database UI)** | http://localhost:8085 |

| Role | Email | Password |
|---|---|---|
| **User** | `tariq.khan@example.com` | `Password123!` |
| **Developer** | `zainab.ahmed@example.com` | `Password123!` |
| **Admin** | `admin@voicetoai.com` | `AdminSecurePassword123!` |
