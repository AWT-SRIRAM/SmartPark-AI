# 🅿️ PSGCAS SmartPark AI

SmartPark AI is an end-to-end **smart campus parking, reservation, and AI occupancy platform** built as a PSGCAS class project. It combines a responsive React web app, a serverless Cloudflare Workers + D1 backend, and a Hugging Face ZeroGPU computer-vision & forecasting engine — all starting cleanly in **simulation mode** with 72 seeded bays across **Library**, **Engineering**, and **Sports Centre** (3 restricted).

[**🚀 Live Campus Dashboard**](https://awt-sriram.github.io/SmartPark-AI/) · [**📺 Public Entrance Board**](https://awt-sriram.github.io/SmartPark-AI/#/entrance) · [**❤️ Worker Health**](https://smartpark-ai-api.smartpark-backend.workers.dev/health) · [**🤖 AI Space**](https://huggingface.co/spaces/sriii77/Smartpark) · [**📖 Walkthrough**](documentation/walkthrough.md)

---

## ⚡ Core Architecture

```mermaid
flowchart LR
    A["Drivers / Security / Admin<br/>(Mobile & Desktop)"] --> B["React 19 + Vite<br/>GitHub Pages"]
    C["Public Entrance Board<br/>#/entrance"] --> B
    B -->|REST + JWT| D["Cloudflare Worker<br/>Hono + Zod"]
    E["Local Camera Agent<br/>OpenCV (POST /agent)"] -->|Per-zone Bearer Key| D
    D --> F[("Cloudflare D1<br/>SQLite + Migrations")]
    D -->|"Gradio Queue API"| G["Hugging Face Space<br/>YOLOv8n + ByteTrack + ZeroGPU"]
    G --> H["Random Forest<br/>Demand Forecast"]
    D -.->|"Offline Fallback"| I["forest.json<br/>Bundled Model"]
```

| Layer | Component | Specification |
| :--- | :--- | :--- |
| **Frontend** | React 19, Vite, Tailwind CSS v4 | React Router 7 (hash routing), Axios, Recharts, Lucide, `jsqr`, `qrcode.react` on **GitHub Pages** |
| **Backend API** | Cloudflare Workers (`Hono` + `Zod`) | TypeScript, JWT auth (8h TTL), PBKDF2-SHA256 passwords, AES-GCM encrypted driver profiles, rate limiting, cron housekeeping |
| **Database** | Cloudflare D1 (SQLite) | Migrations `0001`–`0004`, foreign keys, conflict-checked reservations, audit logs, 7-day rolling history |
| **Vision Engine** | Gradio 6.34 + YOLOv8n + OpenCV | Normalized polygon slot matching, temporal voting, clip-scoped ByteTrack (`lap`), ZeroGPU with CPU fallback |
| **Forecasting** | `scikit-learn` Random Forest | 7-day occupancy forecast (IST features) with bundled `backend/src/services/forest.json` fallback |
| **Edge Capture** | `camera_agent/camera_capture.py` | OpenCV agent sending up to 3 compressed JPEG samples to `POST /agent` with revocable per-zone keys |
| **CI/CD** | GitHub Actions | Automated deploy workflows for GitHub Pages (`pages.yml`) and Hugging Face Space (`space.yml`) |

---

## 🌟 Key Features

- **Role-Based Campus Portal (5 Roles + Public Board):** Dedicated workflows for **Student**, **Faculty**, **Guest**, **Security**, and **Administrator**, plus a sign-in-free [public entrance display](https://awt-sriram.github.io/SmartPark-AI/#/entrance) showing aggregate zone counts.
- **Privacy-First Verification:** Driver profiles record fictional document references only (real uploads disabled). Sensitive fields are encrypted at rest with **AES-GCM** and automatically expire after 90 days.
- **Conflict-Checked Reservations & Signed QR Passes:** Book marked bays (or unmarked two-wheeler capacity) in IST. Guest bookings require dual approval. Drivers receive signed QR passes validated at **Gate & bookings**; occupied or stale bays block entry.
- **Live Simulation & AI Camera Detection:**
  - Starts in **simulation mode** (zero campus cameras connected by default, 15s polling).
  - Supports browser webcam capture, JPEG (≤1 MiB), and MP4 (≤6 MiB, ≤30s) relayed through the Worker to the Space — D1 stores results without persisting raw images.
  - Detects bicycles, motorcycles, cars, buses, and trucks inside custom normalized slot polygons.
- **Gate-Based Recommendations & Violations:** Straight-line distance estimates from selected gate (North, East, West) across demo campus offsets, excluding restricted, occupied, reserved, or stale bays.
- **7-Day Demand Forecasting:** Predicts future occupancy by zone, hour, weekday (IST), working day, and event flag — seamlessly falling back to the Worker-side Random Forest if the Space times out.
- **Mobile-Ready Resilience:** Tested down to 320–360 px viewports with isolated chart error handling so the parking map and totals remain usable even if chart assets fail to load.

---

## 📱 Open on a Phone

Scan this QR code or open the exact URL `https://awt-sriram.github.io/SmartPark-AI/` (keep the capital letters and project path):

![QR code for the SmartPark AI dashboard](documentation/SmartPark-QR.png)

---

## 🧪 Try the Live Demo

1. Select **Create account** (`Student`, `Faculty`, or `Guest`) with **fictional details** and a unique password (10+ characters).
2. Submit **Verification** (e.g., `DEMO-ID01`, `DEMO-CAR01`, `DEMO-DL01`, `0001234567`). Wait for admin approval before booking; guest bookings also need individual gate approval.
3. Choose a **gate**, **zone**, and **vehicle type** to get a recommendation (directions only — does not reserve a bay).
4. Click any bay on the schematic map to inspect status, or open **Demand forecast** to query the next 7 days.
5. Check **My bookings** for your signed QR pass, plus history, notifications, and dark/light theme settings. Sign out after using a shared device.

> [!NOTE]
> Use separate browser profiles when demonstrating driver and staff roles side by side. See the full [step-by-step walkthrough](documentation/walkthrough.md) and [campus guide](documentation/campus.md).

---

## 🚀 Quickstart (Local Development)

**Prerequisites:** Node 24, npm 11, Git, and Python 3.12.

### 1. Isolated Campus Preview (Windows One-Command Launcher)
On an already-configured development PC:
```powershell
powershell.exe -NoProfile -File .\Start-Preview.ps1
```
This starts the local services against the isolated `.wrangler/psgcas-v2` database and writes startup logs to ignored `preview-*.log` files.

### 2. Manual Setup (Frontend + Backend)
```powershell
npm ci
Set-Location backend
npx wrangler d1 migrations apply smartpark-campus --local
npx wrangler d1 execute smartpark-campus --local --file seeds/demo.sql

# Generate local secrets once (ignored by Git)
if (!(Test-Path .dev.vars)) {
  node -e "require('fs').writeFileSync('.dev.vars','ALLOWED_ORIGINS=http://localhost:5173\nJWT_SECRET='+require('crypto').randomBytes(48).toString('hex')+'\nPROFILE_KEY='+require('crypto').randomBytes(32).toString('base64')+'\nPASS_SECRET='+require('crypto').randomBytes(32).toString('base64')+'\nHF_SPACE_URL=http://127.0.0.1:7864',{flag:'wx'})"
}
node provision.mjs --local

Set-Location ..
npm run dev:api   # Terminal 1: Cloudflare Worker (local D1)
npm run dev:web   # Terminal 2: Vite frontend (http://localhost:5173)
```

### 3. Local AI Engine (Optional)
Simulation and the bundled `forest.json` forecast work without running Python locally. To run Gradio + YOLOv8n locally:
```powershell
py -3.12 -m venv ai_engine/.venv
ai_engine/.venv/Scripts/python.exe -m pip install --upgrade pip
ai_engine/.venv/Scripts/python.exe -m pip install --timeout 180 -r ai_engine/requirements.txt
ai_engine/.venv/Scripts/python.exe ai_engine/train_model.py
Set-Location ai_engine
$env:GRADIO_SERVER_PORT='7864'
$env:YOLO_CONFIG_DIR=(Get-Location).Path+'/.venv/yolo'
.venv/Scripts/python.exe app.py
```

---

## 📁 Project Layout

```text
SmartPark-AI/
├── .github/workflows/       # pages.yml (GitHub Pages) & space.yml (Hugging Face)
├── ai_engine/               # Gradio app, YOLOv8n detector, ByteTrack counter, RF training
├── backend/                 # Hono Worker API, D1 migrations (0001-0004), seeds, forest.json
├── camera_agent/            # OpenCV edge capture script + .env.example
├── dataset/                 # Generated local synthetic CSV (not tracked)
├── documentation/           # Campus, operations, setup, walkthrough, pilot guides & QR PNG
├── frontend/                # React 19 + Vite + Tailwind v4 SPA
├── tests/                   # Node, SQLite, API, admin, campus, vision & pilot evaluation tests
└── Start-Preview.ps1        # Windows launcher for the isolated local campus preview
```

---

## 📊 Synthetic Model Evaluation

| Dataset Split | Rows | MAE (pp) | RMSE (pp) | R² |
| :--- | :---: | :---: | :---: | :---: |
| Chronological Holdout (80/20) | 1,728 / 8,640 | `4.0732` | `5.2706` | `0.9747` |

> [!WARNING]
> These metrics reflect **synthetic data only**. No real campus ground-truth observations have been collected yet — see the [one-zone pilot protocol](documentation/pilot.md) for how real-world accuracy will be measured.

---

## ✅ Verification & Testing

```powershell
# Unit tests & production builds
npm test
npm run build

# Python schema, vision & tracking tests
py -3.12 tests/schema.py
ai_engine/.venv/Scripts/python.exe tests/vision.py
ai_engine/.venv/Scripts/python.exe tests/counting.py
py -3.12 tests/evaluate_pilot.py

# Against disposable local preview servers only
node tests/api.mjs --preview
node tests/admin.mjs --preview
node tests/campus.mjs
```

---

## 📚 Documentation & Guides

- [Campus Guide (5 Roles, QR Passes & Preview)](documentation/campus.md)
- [Operator & HTTP API Guide](documentation/operations.md)
- [Full Setup & Cloud Deployment Guide](documentation/setup.md)
- [Role-by-Role Walkthrough](documentation/walkthrough.md)
- [One-Zone Pilot & Accuracy Protocol](documentation/pilot.md)
- [Verification & Release Log](PROGRESS.md)
- [Third-Party Notices](THIRD_PARTY_NOTICES.md)

---

## 🔒 Prototype Limits

- **Demonstration data only:** Do **not** upload footage containing identifiable people, faces, or licence plates to the public Hugging Face Space. Use authorized, non-identifying demonstration footage only.
- **No physical hardware connected by default:** Live camera feeds, optical QR scans, and real campus parking accuracy are not yet verified.
- **Schematic layout:** Distances are straight-line estimates from illustrative campus offsets, not walking-path navigation.
