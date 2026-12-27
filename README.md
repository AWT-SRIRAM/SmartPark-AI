<div align="center">

<img src="documentation/smartpark-banner.svg" alt="PSGCAS SmartPark AI Banner" width="100%"/>

<br/>

[![Live Dashboard](https://img.shields.io/badge/Live_Dashboard-GitHub_Pages-0ea5e9?style=for-the-badge&logo=githubpages&logoColor=white)](https://awt-sriram.github.io/SmartPark-AI/)
[![Entrance Board](https://img.shields.io/badge/Entrance_Board-Public-10b981?style=for-the-badge&logo=statuspage&logoColor=white)](https://awt-sriram.github.io/SmartPark-AI/#/entrance)
[![Worker API](https://img.shields.io/badge/Worker_API-Health-f59e0b?style=for-the-badge&logo=cloudflareworkers&logoColor=white)](https://smartpark-ai-api.smartpark-backend.workers.dev/health)
[![AI Space](https://img.shields.io/badge/AI_Engine-ZeroGPU-8b5cf6?style=for-the-badge&logo=huggingface&logoColor=white)](https://huggingface.co/spaces/sriii77/Smartpark)

**Smart campus parking in 3 words:** *Detect · Reserve · Predict*

72 simulated bays across **Library**, **Engineering**, and **Sports Centre** (3 restricted) — built with 5 campus roles, encrypted verification, signed QR gate passes, YOLOv8n detection, and 7-day demand forecasts.

</div>

---

## ⚡ Architecture & Live Flow

<img src="documentation/smartpark-flow.svg" alt="SmartPark AI Data Flow" width="100%"/>

## 🎫 Signed QR Pass & Entry Lifecycle

<img src="documentation/smartpark-pass.svg" alt="SmartPark AI Signed QR Gate Pass and Entry Lifecycle" width="100%"/>

## 📊 Campus Zones & Demand Forecast

<img src="documentation/smartpark-metrics.svg" alt="SmartPark AI Zone Occupancy and Forecast Metrics" width="100%"/>

> <sub>Values above represent the **synthetic holdout evaluation** (`1,728 / 8,640` rows) and illustrative simulation layout — no real campus camera observations have been collected yet.</sub>

---

## 👥 Roles at a Glance

| Role | What they can do |
| :--- | :--- |
| **Public** | View live zone counts on the [entrance board](https://awt-sriram.github.io/SmartPark-AI/#/entrance) without signing in |
| **Student / Faculty / Guest** | Submit verification, get nearest-gate recommendations, reserve bays & show signed QR passes |
| **Security** | Scan/verify QR passes at the gate, confirm parking, log mismatches & check out drivers |
| **Admin** | Approve verifications, edit zones/polygons, run camera detection, resolve violations & export CSV |

---

## 📱 Try the Live Demo

<table>
<tr>
<td width="165" align="center">
  <img src="documentation/SmartPark-QR.png" width="135" alt="QR code for SmartPark AI"/>
  <br/><sub>Scan on phone</sub>
</td>
<td>

1. **Create an account** (`Student`, `Faculty`, or `Guest`) using **fictional details** & a 10+ char password.
2. **Submit verification** (e.g. `DEMO-ID01`, `DEMO-CAR01`) and wait for admin approval before booking.
3. **Explore** the schematic bay map, gate-based recommendations, **Demand forecast** (next 7 days), and **My bookings** QR pass.

> Full guide: [`documentation/walkthrough.md`](documentation/walkthrough.md) · Use separate browser profiles for driver vs staff roles.

</td>
</tr>
</table>

---

## 🧭 Explore More *(Click to Expand)*

<details>
<summary><b>🚀 Quickstart — Run Locally</b></summary>

**Prerequisites:** Node 24 · npm 11 · Git · Python 3.12

```powershell
# Option A: One-command isolated preview (Windows)
powershell.exe -NoProfile -File .\Start-Preview.ps1
```

```powershell
# Option B: Manual frontend + Worker (local D1)
npm ci
Set-Location backend
npx wrangler d1 migrations apply smartpark-campus --local
npx wrangler d1 execute smartpark-campus --local --file seeds/demo.sql
node provision.mjs --local
Set-Location ..
npm run dev:api   # Terminal 1
npm run dev:web   # Terminal 2 -> http://localhost:5173
```

```powershell
# Optional: Local AI engine (YOLOv8n + Gradio)
py -3.12 -m venv ai_engine/.venv
ai_engine/.venv/Scripts/python.exe -m pip install -r ai_engine/requirements.txt
ai_engine/.venv/Scripts/python.exe ai_engine/train_model.py
ai_engine/.venv/Scripts/python.exe ai_engine/app.py
```

*Full setup & secret generation: [`documentation/setup.md`](documentation/setup.md)*

</details>

<details>
<summary><b>🛠️ Full Tech Stack</b></summary>

| Layer | Stack | Notes |
| :--- | :--- | :--- |
| **Frontend** | React 19, Vite, Tailwind v4, Recharts, `jsqr`, `qrcode.react` | Hash routing on GitHub Pages, tested down to 320–360 px mobile |
| **Backend** | Cloudflare Workers, Hono 5, Zod 4, JWT, AES-GCM | PBKDF2 passwords, 90-day profile expiry, cron cleanup |
| **Database** | Cloudflare D1 (SQLite) | Migrations `0001`–`0004`, conflict-checked bookings |
| **Vision AI** | Gradio 6.34, YOLOv8n, OpenCV, ByteTrack (`lap`) | Polygon matching, temporal voting, ZeroGPU + CPU fallback |
| **Edge Agent** | `camera_agent/camera_capture.py` | OpenCV capture → `POST /agent` with revocable per-zone key |
| **CI/CD** | GitHub Actions | `pages.yml` (dashboard) & `space.yml` (Hugging Face Space) |

</details>

<details>
<summary><b>📁 Project Layout & Verification</b></summary>

```text
SmartPark-AI/
├── .github/workflows/   # pages.yml & space.yml
├── ai_engine/           # Gradio app, YOLOv8n detector, ByteTrack, RF training
├── backend/             # Hono Worker, D1 migrations (0001-0004), forest.json
├── camera_agent/        # OpenCV edge capture script
├── documentation/       # Guides, animated SVGs, QR code & pilot CSV templates
├── frontend/            # React 19 + Vite + Tailwind v4 SPA
├── tests/               # Node, SQLite, API, admin, campus & vision checks
└── Start-Preview.ps1    # Local preview launcher
```

```powershell
npm test; npm run build
py -3.12 tests/schema.py
ai_engine/.venv/Scripts/python.exe tests/vision.py
ai_engine/.venv/Scripts/python.exe tests/counting.py
```

</details>

<details>
<summary><b>📚 Docs & Prototype Limits</b></summary>

- [Campus Guide](documentation/campus.md) · [Operator & API Guide](documentation/operations.md) · [Setup & Deploy](documentation/setup.md) · [Walkthrough](documentation/walkthrough.md) · [Pilot Protocol](documentation/pilot.md) · [Progress Log](PROGRESS.md) · [Notices](THIRD_PARTY_NOTICES.md)
- **Demo data only** — never upload footage with identifiable faces or licence plates to the public Space.
- **Simulation default** — no physical cameras connected; distances are straight-line estimates from illustrative coordinates.

</details>

---

<div align="center">
<sub>Built by <a href="https://github.com/AWT-SRIRAM"><b>AWT-SRIRAM</b></a> · PSGCAS SmartPark AI</sub>
</div>
