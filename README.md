# DermaSense AI

**Your skin, finally understood.** DermaSense AI is a full-stack skincare intelligence workspace built for Indian skin and climate — combining face-zone analysis, a routine conflict checker, budget product picks, a lifestyle/acne diary, a mole tracker, community Q&A, a 4-week progress outlook and a Gujarati voice assistant in one place.

> Educational guidance only — not a medical diagnosis. See a dermatologist for persistent, painful or rapidly changing skin concerns.

---

## Tech stack

| Layer | Stack |
| --- | --- |
| Frontend | Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, hand-built shadcn-style UI, Recharts, lucide-react, Sonner |
| On-device preview | `@mediapipe/tasks-vision` Face Landmarker (local WASM + model) for zone overlays and cheek-tone sampling |
| Backend | Node.js, Express 5, TypeScript (ESM), Mongoose 9, Zod 4, JWT, Multer + Sharp |
| AI | Google Gemini (`@google/genai`, strict JSON response schemas) with deterministic heuristic fallbacks |
| Storage | Cloudinary (when configured) with local `/server/uploads` fallback served at `/uploads` |
| Database | MongoDB |

## Project structure

```
GlowTrack 2.0/
├─ client/                         # Next.js App Router frontend (:3000)
│  ├─ public/
│  │  ├─ models/face_landmarker.task   # MediaPipe model (local, no CDN at runtime)
│  │  ├─ mediapipe/wasm/               # MediaPipe WASM runtime
│  │  ├─ demo-scan.svg, demo-mole.svg  # Illustrations for seeded demo data
│  │  └─ …
│  └─ src/
│     ├─ app/
│     │  ├─ page.tsx               # Marketing landing page
│     │  ├─ login/, register/      # Auth pages
│     │  └─ dashboard/
│     │     ├─ page.tsx            # Overview: latest scan, profile, stats, diary snapshot
│     │     ├─ scan/               # Upload / webcam + on-device zone preview
│     │     ├─ scan/[id]/          # Full skin report + 4-week outlook + shade finder
│     │     ├─ routine/            # Ingredient conflict checker
│     │     ├─ products/           # Budget product recommendations
│     │     ├─ diary/              # Lifestyle & acne diary + charts/insights
│     │     ├─ community/, community/[id]/  # Anonymous Q&A with AI answers
│     │     ├─ moles/              # Mole photo tracker (ABCDE + change alerts)
│     │     └─ admin/              # Admin-only analytics (role-gated)
│     ├─ components/               # UI primitives, shell, assistant, score ring…
│     └─ lib/                      # API client, types, MediaPipe helper, shade finder, utils
└─ server/                         # Express API (:5000)
   ├─ scripts/smoke.mjs            # End-to-end API smoke test
   └─ src/
      ├─ app.ts, index.ts, seed.ts
      ├─ config/env.ts
      ├─ middleware/               # auth, upload, error handling
      ├─ models/                   # User, Scan, DailyLog, Product, IngredientConflict, Question, MoleLog
      ├─ prompts/                  # Versioned AI prompts + strict JSON schemas + heuristic fallbacks
      ├─ routes/                   # auth, scans, routine, products, logs, questions, admin, moles, assistant
      └─ services/                 # gemini.ts, conflictEngine.ts, productMatcher.ts, moleImage.ts, storage.ts…
```

## Getting started

### Prerequisites

- Node.js 20+ (developed on Node 24)
- MongoDB running locally (`mongodb://127.0.0.1:27017/dermasense`) or a MongoDB Atlas URI
- Optional: a Gemini API key and a Cloudinary account. Without them the app still runs fully using heuristics and local uploads.

### 1. Install dependencies

```bash
cd server && npm install
cd ../client && npm install
```

### 2. Configure environment variables

**`server/.env`** (copy from `server/.env.example`):

```dotenv
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:3000

MONGO_URI=mongodb://127.0.0.1:27017/dermasense
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d

# Gemini — leave empty to force local heuristic mode
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite

# Cloudinary — optional; when empty, files go to server/uploads and are served at /uploads
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

**`client/.env.local`** (copy from `client/.env.example`):

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

> **Never commit `.env` / `.env.local`.** This working copy's `server/.env` already holds live Gemini and Cloudinary credentials and is ignored by git. The repository only ships `.env.example` templates.

### 3. Seed the database

```bash
cd server
npm run seed
```

The seed clears and recreates demo data: 39 Indian products, 25 ingredient-conflict rules, 28 users (demo, admin + 26 sample members across Indian cities), 53 scans, 21 daily logs for the demo user, 6 community questions with replies, and 2 mole-tracker photos.

### 4. Run both apps

```bash
# Terminal 1
cd server
npm run dev          # http://localhost:5000

# Terminal 2
cd client
npm run dev          # http://localhost:3000
```

Check the API status at `GET http://localhost:5000/api/health`:

```json
{ "ok": true, "db": "connected", "aiMode": "gemini", "model": "gemini-3.5-flash-lite", "storage": "cloudinary" }
```

When keys are absent, `aiMode` reports `heuristic-fallback` and `storage` reports `local`.

## Deploy (Render + Vercel)

Production topology: **Vercel** hosts the Next.js frontend (`client/`), **Render** hosts the Express API (`server/`), **MongoDB Atlas** stores the data and **Cloudinary** stores uploaded photos. The repository includes a [`render.yaml`](./render.yaml) Blueprint for the backend.

```
Browser ──► Vercel (client/, Next.js)
              │  NEXT_PUBLIC_API_URL = https://<render-service>.onrender.com/api
              ▼
        Render Web Service (server/, Express)
              ├──► MongoDB Atlas (MONGO_URI) — required; Render cannot reach local MongoDB
              ├──► Google Gemini (optional; local AI fallback when GEMINI_API_KEY is empty)
              └──► Cloudinary (recommended; Render's filesystem is ephemeral)
```

### Prerequisites

- A GitHub account (Render and Vercel deploy from a Git repository)
- A free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register) account (M0 cluster)
- Free [Render](https://dashboard.render.com/register) and [Vercel](https://vercel.com/signup) accounts
- Your Gemini and Cloudinary keys (optional, but Cloudinary is strongly recommended on Render)

### 1. Push the code to GitHub

The project is already committed locally. Create an empty repository on GitHub and push:

```bash
git remote add origin https://github.com/<your-username>/<repo-name>.git
git branch -M main
git push -u origin main
```

Only `.env.example` templates are tracked; real `.env` files are ignored by git.

### 2. Create a free MongoDB Atlas cluster

1. Create an **M0 Free** cluster (Mumbai `ap-south-1` or Singapore is closest to Indian users).
2. **Database Access** → add a database user with a strong password (avoid `@ : / ? # [ ] %` in the password, or URL-encode them).
3. **Network Access** → add IP address `0.0.0.0/0` ("Allow access from anywhere"). Render's free service has dynamic outbound IPs, so Atlas must accept connections from anywhere (the database is still protected by the user password).
4. Copy the connection string and insert the database name `dermasense` before the `?`:

```text
mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/dermasense?retryWrites=true&w=majority
```

### 3. Deploy the backend on Render

**Option A - Blueprint (recommended):**

1. Render Dashboard → **New → Blueprint** → connect the GitHub repo.
2. Render reads `render.yaml` and proposes the `dermasense-api` web service (runtime Node, plan Free, region Singapore, root directory `server`, build `npm ci --include=dev && npm run build`, start `npm start`, health check `/api/health`).
3. Fill in the prompted environment variables:
   - `MONGO_URI` - the Atlas connection string from step 2
   - `GEMINI_API_KEY` - your Gemini key, or leave blank for the local AI fallback
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` - your Cloudinary keys
   - `JWT_SECRET` is generated automatically; `CLIENT_URL` defaults to `https://*.vercel.app` so the Vercel frontend can connect right away (lock it down in step 6)
4. Click **Deploy** and wait for the deploy to finish. Open `https://<your-service>.onrender.com/api/health` - it should return `"ok": true`, `"db": "connected"`, `"storage": "cloudinary"`, `"aiMode": "gemini"`.

**Option B - Manual Web Service:**

Render Dashboard → **New → Web Service** → connect the repo, then set:

| Setting | Value |
| --- | --- |
| Root Directory | `server` |
| Runtime | Node |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |
| Region | Singapore (or Frankfurt / Oregon) |

Environment variables:

```dotenv
NODE_ENV=production
JWT_SECRET=<a long random string, 32+ characters>
JWT_EXPIRES_IN=7d
CLIENT_URL=https://*.vercel.app
MONGO_URI=mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/dermasense?retryWrites=true&w=majority
GEMINI_API_KEY=<your key or empty>
GEMINI_MODEL=gemini-3.5-flash-lite
CLOUDINARY_CLOUD_NAME=<your cloud name>
CLOUDINARY_API_KEY=<your api key>
CLOUDINARY_API_SECRET=<your api secret>
```

> Do not set `PORT` on Render - it is injected automatically. `PUBLIC_SERVER_URL` can be left empty; Render exposes `RENDER_EXTERNAL_URL` automatically for `/uploads` image URLs.

### 4. Seed the production database

Render Free instances have no Shell access, so run the seed once from your machine against Atlas:

**PowerShell:**

```powershell
cd server
$env:MONGO_URI = "mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/dermasense?retryWrites=true&w=majority"
npm run seed
Remove-Item Env:MONGO_URI
```

**cmd.exe:**

```bat
cd server
set MONGO_URI=mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/dermasense?retryWrites=true&w=majority
npm run seed
```

**bash / zsh:**

```bash
cd server
MONGO_URI="mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/dermasense?retryWrites=true&w=majority" npm run seed
```

The shell variable overrides the local `MONGO_URI` in `server/.env`. Wait for `Seed complete!` - this creates the 39 products, 25 conflicts, demo/admin accounts, sample users, scans, logs, questions and mole logs.

> ⚠️ `npm run seed` **wipes all app collections** in the target database before inserting demo data. Never run it against a database with real user data unless you intend to reset it.

### 5. Deploy the frontend on Vercel

1. Vercel Dashboard → **Add New → Project** → import the same GitHub repo.
2. Set **Root Directory** to `client` (click *Edit* next to Framework Preset; Next.js is auto-detected).
3. Keep the default build command `npm run build` and install command `npm install`.
4. Under **Environment Variables**, add for **Production, Preview and Development**:

```dotenv
NEXT_PUBLIC_API_URL=https://<your-service>.onrender.com/api
```

   Use the exact Render URL from step 3 and keep the `/api` suffix.
5. Click **Deploy**. Your app is live at `https://<project>.vercel.app`.

> `NEXT_PUBLIC_API_URL` is inlined at build time. If you change it later in Vercel, trigger a **Redeploy** for it to take effect.

### 6. Lock CORS to your Vercel domain

In Render → `dermasense-api` → **Environment**, replace

```dotenv
CLIENT_URL=https://*.vercel.app
```

with your exact frontend origin(s), comma-separated if you have more than one:

```dotenv
CLIENT_URL=https://<project>.vercel.app
# or, to also allow Vercel preview deployments and a custom domain:
# CLIENT_URL=https://<project>.vercel.app,https://*.vercel.app,https://www.yourdomain.com
```

Save - Render redeploys automatically. Only production (`NODE_ENV=production`) enforces this allowlist; local development allows any origin. (If you later re-sync the Blueprint, update `CLIENT_URL` in `render.yaml` too so it is not reset.)

### Verify the deployment

- `GET https://<your-service>.onrender.com/api/health` returns `ok: true`, `db: "connected"`, `storage: "cloudinary"`.
- Open the Vercel URL, sign in with `demo@dermasense.in / Demo@1234`, and confirm the dashboard, scan report and admin analytics load.
- Run a scan and confirm the resulting photo URL starts with `https://res.cloudinary.com/`.
- Ask the assistant a question in both ગુજરાતી and English; replies should appear and be read aloud.
- If the browser shows CORS errors, the Render logs print `CORS blocked origin: <origin>` - add that origin to `CLIENT_URL`.

### Deployment notes

- **Ephemeral disk:** Render's filesystem is wiped on every deploy, restart and free-tier spin-down. Keep Cloudinary configured so uploaded photos survive. Local `/uploads` mode is only a development fallback.
- **Free tier cold starts:** Render Free web services spin down after 15 minutes without traffic and take roughly a minute to wake on the next request. This repo includes `.github/workflows/keep-alive.yml`, which pings `GET /api/health` every 5 minutes from GitHub Actions to keep one free instance awake (a free uptime monitor like UptimeRobot or cron-job.org works too). A server cannot wake itself once Render stops it, so the ping must come from outside. The 750 monthly free instance hours cover one always-awake service (~744 hours in a 31-day month); upgrade the Render instance for guaranteed always-on hosting without pings.
- **Secrets:** all secrets live in Render's environment variables. Vercel only needs `NEXT_PUBLIC_API_URL` (which is public). Never commit `.env` files.
- **Redeploys:** pushing to the connected branch auto-deploys both Render and Vercel. Changing environment variables requires a redeploy/restart to take effect (Vercel rebuild for `NEXT_PUBLIC_*` variables).
- **Data resets:** re-running the seed script wipes production data; the demo admin analytics come from the seeded sample users and scans.

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Demo user (Priya Sharma, Ahmedabad, combination skin) | `demo@dermasense.in` | `Demo@1234` |
| Admin (Aarav Mehta, Mumbai) | `admin@dermasense.in` | `Admin@1234` |

The login page has one-click buttons to fill either account.

## Features

- **Face-zone scan** — upload or take a webcam selfie. MediaPipe runs on-device to draw forehead, nose, cheek and chin zones and sample cheek tone; the server then returns 0–100 oiliness/dryness/acne scores per zone, an overall score, concerns, action plan and hair/beard guidance.
- **Skin report** — zone-by-zone bars, radar chart, skin-tone card, foundation/tinted-sunscreen/concealer shade families, 4-week progress timeline, and a before/after simulation slider clearly labelled as motivational, not predictive.
- **Routine conflict checker** — add products or ingredients (with catalogue autocomplete); 25 DB-backed rules flag clashes like Retinol × Vitamin C or Retinol × BHA with severity, explanation and a morning/evening/avoid schedule plus layering notes.
- **Budget product finder** — 39 curated Indian products filtered by skin type, budget ceiling (₹300 / ₹500 / ₹1000 / ₹5000) and category/concern, with a match score, key ingredients and reasons.
- **Lifestyle & acne diary** — log sleep, water, stress, junk food, period, breakouts and new products; see 14/30-day charts, averages, and AI/heuristic correlation insights.
- **Community Q&A** — ask anonymously under an auto-generated alias; every question gets an instant AI starting answer and community replies. Owners and admins can edit or delete their own questions.
- **Mole tracker** — photograph a spot with a body-location label, optional diameter and notes. Pixel analysis measures area, border irregularity, asymmetry and circularity, compares with the previous photo of the same spot and raises baseline/stable/watch/alert signals. **Screening aid only — not a melanoma diagnosis.**
- **Bilingual voice assistant ("દર્મા સાથી" / "Derma Mitra")** — floating assistant on every dashboard page with a **ગુજરાતી | English** toggle (preference saved in `localStorage`). Type or speak via the Web Speech API; replies are returned in the selected language and read aloud with browser speech synthesis. Gujarati mode replies in Gujarati script and prefers a `gu-IN` voice; if the device exposes no Gujarati voice, the reply is spoken through an Indian-English voice in romanised form instead of staying silent. English mode localises the entire assistant (title, greeting, suggestions, placeholder, toasts, replies, voice and recognition). Speech picks the softest, calmest available voice (known gentle voices preferred over deep or novelty ones), uses a slightly lowered pitch and volume, and reads at 1.5× the original pace (English 1.5, Gujarati 1.35, romanised fallback 1.425). Grounded in the user's skin type and city.
- **Admin analytics** — role-gated dashboard with totals, concerns by city and age band, skin-type mix (Recharts) and newest members.

## API overview

All endpoints are under `/api`. Authenticated routes expect `Authorization: Bearer <jwt>`. Request bodies are validated with Zod.

| Method & path | Auth | Purpose |
| --- | --- | --- |
| `GET /health` | – | DB, AI mode, model and storage status |
| `POST /auth/register`, `POST /auth/login` | – | Create account / sign in |
| `GET /auth/me`, `PATCH /auth/me` | user | Profile + skin type/city/age updates |
| `POST /scans/analyze` | user | Multipart `image` (+ optional `skinTone` JSON) → face analysis |
| `GET /scans`, `GET /scans/:id` | user | Scan history / one scan |
| `POST /scans/:id/progress` | user | 4-week outlook (cached on the scan after first generation) |
| `POST /routine/check` | user | Conflicts, schedule and advice for a routine list |
| `GET /products`, `GET /products/recommend` | – | Catalogue / personalised recommendations |
| `GET /logs`, `POST /logs`, `DELETE /logs/:id`, `GET /logs/insights` | user | Diary CRUD + correlation insights |
| `GET /questions`, `GET /questions/:id` | – (optional auth) | Community list/detail (owner flags with auth) |
| `POST /questions`, `PATCH/DELETE /questions/:id`, `POST /questions/:id/replies` | user | Ask, manage own question, reply |
| `POST /moles`, `GET /moles`, `DELETE /moles/:id` | user | Mole tracker upload/list/delete |
| `POST /assistant/chat` | user | Assistant reply for `{ transcript, language?: "gujarati" \| "english" }` (defaults to Gujarati) |
| `POST /assistant/gujarati` | user | Alias kept for backwards compatibility — same as `/assistant/chat` without `language` |
| `GET /admin/analytics` | admin | Platform analytics |

## AI behaviour and fallbacks

- **Gemini** calls use `responseMimeType: "application/json"` with a response schema, and every result is validated again with Zod. If Gemini is unconfigured, returns invalid JSON, times out (45 s) or fails, the matching deterministic heuristic in `server/src/prompts/` produces the same shape — the UI shows **DermaSense AI** vs **DermaSense local AI** badges from the returned `source` field.
- **Transient retries**: 503 `UNAVAILABLE` / "high demand" and 429 errors are retried up to 3 times with a short delay. The default configured model is `gemini-3.5-flash-lite`; heavier models were significantly slower and are not recommended for the default demo. Change `GEMINI_MODEL` to experiment.
- **Routine conflicts** are fully deterministic and database-backed (`services/conflictEngine.ts`); Gemini only adds the narrative summary/schedule notes, so conflicts are never hallucinated.
- **Mole analysis** combines local pixel measurement (`services/moleImage.ts`) with a structured note from Gemini or a heuristic; alert thresholds and the medical disclaimer are deterministic.
- **Assistant language guard** — replies are normalised before being returned: Gujarati replies must contain Gujarati script (`\u0A80–\u0AFF`), while English replies must be Latin-only. Markdown markers and stray non-matching-script characters are stripped; if a model reply is in the wrong language, the deterministic reply for the requested language is used instead so text and speech always match.
- **Images** are compressed with Sharp before storage. With Cloudinary configured, files are uploaded there; otherwise they are written to `server/uploads` and served at `http://localhost:5000/uploads/...`.

## Quality checks

```bash
# Type-check both apps
cd server && npx tsc --noEmit
cd client && npx tsc --noEmit

# Production build of the client
cd client && npm run build

# API smoke test (server must be running on :5000; writes test data)
cd server && node scripts/smoke.mjs
```

The smoke test covers health, auth, scan analyze + progress, routine conflicts, product recommendations, diary insights, community CRUD, admin analytics, mole uploads/comparisons and the bilingual assistant (`/assistant/chat` in Gujarati and English plus the legacy `/assistant/gujarati` alias). It adds test records, so run `npm run seed` afterwards if you want the pristine demo state back.

## Design system

Warm cream canvas (`#faf7f2`), deep pine primary (`#0f3f33`), apricot accent (`#e07a5f`), honey (`#e9b44c`) and sage (`#7fa99b`). Typography pairs **Fraunces** (display) with **Plus Jakarta Sans** (body) via `next/font/google`. Tokens and utilities (`.card-hover`, `.bg-hero-glow`, `.range-brand`, `.scroll-slim`, etc.) live in `client/src/app/globals.css`.

## Medical & safety notes

- DermaSense AI provides educational skincare guidance and cosmetic shade suggestions. It does **not** diagnose or treat any condition.
- The mole tracker is a photographic change-awareness aid only. Anyone with a new, changing, itching, bleeding or irregular spot should see a dermatologist promptly.
- Product recommendations are based on curated ingredient and price data (indicative Indian MRPs) and are not endorsements or prescriptions.
- Call 112 / seek urgent care for severe allergic reactions (e.g. facial swelling or trouble breathing).

## Security notes

- Passwords are hashed with bcrypt; JWTs expire per `JWT_EXPIRES_IN`.
- Admin routes require `role === "admin"` on the server; the client role gate is only a convenience.
- Never commit real keys. Rotate any credentials that have been shared outside your secret manager.
- Uploaded images are stored under per-user records; `/uploads` is publicly reachable only when local storage mode is used.
