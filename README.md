# PSGCAS SmartPark AI

Campus parking management with role-based reservations, signed QR gate passes, YOLOv8n occupancy detection, and 7-day demand forecasting. Runs in simulation mode by default across **72 bays** in Library, Engineering, and Sports Centre (3 restricted).

[Live dashboard](https://awt-sriram.github.io/SmartPark-AI/) · [Entrance display](https://awt-sriram.github.io/SmartPark-AI/#/entrance) · [Worker health](https://smartpark-ai-api.smartpark-backend.workers.dev/health) · [AI Space](https://huggingface.co/spaces/sriii77/Smartpark)

---

![SmartPark AI system overview](documentation/smartpark-flow.svg)

## Roles

| Role | Access |
| :--- | :--- |
| Public | Aggregate zone counts on the entrance display, no sign-in |
| Student / Faculty / Guest | Verification, gate-based recommendations, bookings, QR passes |
| Security | Scan or verify QR passes, confirm parking, log mismatches, check out |
| Admin | Approvals, zones and polygons, camera detection, violations, CSV export |

## Try the demo

<table>
<tr>
<td width="136" align="center">
  <img src="documentation/SmartPark-QR.png" width="112" alt="QR code for SmartPark AI"/>
</td>
<td>

1. Create a **Student**, **Faculty**, or **Guest** account with fictional details and a 10+ character password.
2. Submit **Verification** (`DEMO-ID01`, `DEMO-CAR01`) and approve it from Admin before booking.
3. Check the schematic bay map, gate recommendation, **Demand forecast**, and **My bookings** QR pass.

Use separate browser profiles for driver and staff views. See [`documentation/walkthrough.md`](documentation/walkthrough.md).

</td>
</tr>
</table>

---

<details>
<summary><b>Run locally</b></summary>

Requires Node 24, npm 11, Git, and Python 3.12.

```powershell
# Isolated Windows preview (uses existing .wrangler/psgcas-v2 database)
powershell.exe -NoProfile -File .\Start-Preview.ps1
```

```powershell
# Manual setup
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
<summary><b>Stack &amp; synthetic evaluation</b></summary>

| Layer | Stack |
| :--- | :--- |
| Frontend | React 19, Vite, Tailwind v4, React Router 7, Recharts, `jsqr`, `qrcode.react` |
| Backend | Cloudflare Workers, Hono 5, Zod 4, JWT, PBKDF2, AES-GCM |
| Database | Cloudflare D1 (SQLite), migrations `0001`–`0004` |
| AI / Vision | Python 3.12, Gradio 6.34, YOLOv8n, OpenCV, ByteTrack, ZeroGPU, scikit-learn |
| Edge / CI | `camera_agent/camera_capture.py`, GitHub Actions (`pages.yml`, `space.yml`) |

Synthetic holdout (`1,728 / 8,640` rows, chronological 80/20 split): **MAE `4.0732` pp · RMSE `5.2706` pp · R² `0.9747`**. Simulated data only — see [`documentation/pilot.md`](documentation/pilot.md).

</details>

<details>
<summary><b>Layout &amp; tests</b></summary>

```text
.github/workflows/   pages.yml, space.yml
ai_engine/           Gradio app, YOLOv8n detector, ByteTrack, model training
backend/             Hono Worker, D1 migrations, seed, forest.json fallback
camera_agent/        OpenCV capture agent
documentation/       Guides, architecture SVG, QR code, pilot CSV templates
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
<summary><b>Documentation &amp; notes</b></summary>

[Campus guide](documentation/campus.md) · [Operations &amp; API](documentation/operations.md) · [Setup](documentation/setup.md) · [Walkthrough](documentation/walkthrough.md) · [Pilot protocol](documentation/pilot.md) · [Progress log](PROGRESS.md) · [Third-party notices](THIRD_PARTY_NOTICES.md)

- Prototype uses fictional demo data only. Do not upload footage containing identifiable faces or licence plates to the public Space.
- No physical campus cameras are connected by default. Map distances are straight-line estimates from illustrative coordinates.

</details>
