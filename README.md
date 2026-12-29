# PSGCAS SmartPark AI

Campus parking management with role-based reservations, signed QR gate passes, YOLOv8n occupancy detection, and 7-day demand forecasting. Starts in simulation mode across **96 bays** in Z1 (Near Main Gate), Z2 (Behind L-Block), Z3 (Q-Block Underground), and Z4 (Near Gym / N-Block) (4 restricted).

[Live dashboard](https://awt-sriram.github.io/SmartPark-AI/) · [Entrance display](https://awt-sriram.github.io/SmartPark-AI/#/entrance) · [Worker health](https://smartpark-ai-api.smartpark-backend.workers.dev/health) · [AI Space](https://huggingface.co/spaces/sriii77/Smartpark)

---

![SmartPark AI system overview](documentation/smartpark-flow.svg)

![SmartPark AI entry lifecycle](documentation/smartpark-roles.svg)

## Try the demo

<table>
<tr>
<td width="136" align="center">
  <img src="documentation/SmartPark-QR.png" width="112" alt="QR code for SmartPark AI"/>
  <br/><sub>Open on phone</sub>
</td>
<td>

1. Open the [live dashboard](https://awt-sriram.github.io/SmartPark-AI/) or view aggregate counts directly on the [entrance display](https://awt-sriram.github.io/SmartPark-AI/#/entrance).
2. Create an account with fictional details and a 10+ character password.
3. Expand any role below for the step-by-step flow.

</td>
</tr>
</table>

<details>
<summary><b>As Student / Faculty / Guest</b> — verify, recommend, reserve</summary>

1. Open **Verification** and submit fictional values (`DEMO-ID01`, `DEMO-CAR01`, `DEMO-DL01`, `0001234567`).
2. Select a gate, zone, and vehicle type for a nearest-bay recommendation (directions only).
3. Once approved, open **Reserve parking**, pick arrival/departure in IST, and book a bay (or unmarked two-wheeler area). Guest bookings need a second approval.
4. Show the signed QR pass under **My bookings**.

</details>

<details>
<summary><b>As Security</b> — scan pass, confirm parking, check out</summary>

1. Open **Gate & bookings** and scan or paste the driver's pass code.
2. Confirm entry only when the pass is inside its window and the bay is neither occupied nor stale.
3. Confirm parking, report any mismatch, and check out the driver on departure.

</details>

<details>
<summary><b>As Admin</b> — approvals, polygons, detection &amp; reports</summary>

1. Approve driver records under **Identity review** (audited; real uploads disabled).
2. Edit zones, gates, capacities, and normalized bay polygons under **Administration**.
3. Run camera detection with approved non-identifying JPEG/MP4 samples, resolve violations, and export CSV (latest 5,000 readings).

</details>

---

## Demand forecast

![Synthetic demand forecast holdout metrics](documentation/smartpark-forecast.svg)

> <sub>Synthetic data only (`1,728` chronological holdout rows). No real campus observations have been collected yet — see [`documentation/pilot.md`](documentation/pilot.md).</sub>

---

<details>
<summary><b>Interactive flow map (zoom &amp; pan)</b></summary>

```mermaid
flowchart LR
    P["Public board (#/entrance)"] --> FE["React 19 · GitHub Pages"]
    D["Student / Faculty / Guest"] --> FE
    S["Security & Admin"] --> FE
    FE -->|"REST + JWT"| API["Cloudflare Worker (Hono)"]
    CA["camera_agent (OpenCV)"] -->|"Per-zone key"| API
    API --> DB[("D1 SQLite · 0001–0004")]
    API -->|"Gradio queue"| AI["YOLOv8n + ByteTrack (ZeroGPU)"]
    AI --> RF["Random Forest (7d IST)"]
    API -.->|"timeout fallback"| FJ["forest.json"]
```

</details>

<details>
<summary><b>Run locally</b></summary>

Requires Node 24, npm 11, Git, and Python 3.12.

```powershell
# Isolated Windows preview (reuses .wrangler/psgcas-v2)
powershell.exe -NoProfile -File .\Start-Preview.ps1
```

```powershell
# Manual frontend + Worker (local D1)
npm ci
Set-Location backend
npx wrangler d1 migrations apply smartpark-campus --local
npx wrangler d1 execute smartpark-campus --local --file seeds/demo.sql
node provision.mjs --local
Set-Location ..
npm run dev:api   # terminal 1
npm run dev:web   # terminal 2 -> http://localhost:5173
```

Full setup and secret generation: [`documentation/setup.md`](documentation/setup.md).

</details>

<details>
<summary><b>Stack, layout &amp; tests</b></summary>

| Layer | Stack |
| :--- | :--- |
| Frontend | React 19, Vite, Tailwind v4, React Router 7, Recharts, `jsqr`, `qrcode.react` |
| Backend | Cloudflare Workers, Hono 5, Zod 4, JWT, PBKDF2, AES-GCM |
| Database | Cloudflare D1 (SQLite), migrations `0001`–`0004` |
| AI / Vision | Python 3.12, Gradio 6.34, YOLOv8n, OpenCV, ByteTrack, ZeroGPU, scikit-learn |
| Edge / CI | `camera_agent/camera_capture.py`, GitHub Actions (`pages.yml`, `space.yml`) |

```text
.github/workflows/   pages.yml, space.yml
ai_engine/           Gradio app, YOLOv8n detector, ByteTrack, model training
backend/             Hono Worker, D1 migrations, seed, forest.json fallback
camera_agent/        OpenCV capture agent
documentation/       Guides, minimal SVGs, QR code, pilot CSV templates
frontend/            React 19 + Vite SPA
tests/               Node, SQLite, API, admin, campus and vision checks
Start-Preview.ps1    Local preview launcher
```

```powershell
npm test; npm run build
py -3.12 tests/schema.py
ai_engine/.venv/Scripts/python.exe tests/vision.py
ai_engine/.venv/Scripts/python.exe tests/counting.py
```

</details>

<details>
<summary><b>Documentation &amp; prototype limits</b></summary>

[Campus guide](documentation/campus.md) · [Operations &amp; API](documentation/operations.md) · [Setup](documentation/setup.md) · [Walkthrough](documentation/walkthrough.md) · [Pilot protocol](documentation/pilot.md) · [Progress log](PROGRESS.md) · [Third-party notices](THIRD_PARTY_NOTICES.md)

- Prototype uses fictional demo data only. Do not upload footage containing identifiable faces or licence plates to the public Space.
- No physical campus cameras are connected by default. Map distances are straight-line estimates from illustrative coordinates.

</details>
