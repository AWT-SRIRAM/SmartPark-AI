# Setup and deployment

Run PowerShell in the SmartPark workspace. The tested workstation has Node 24, npm 11, Git and Python 3.12. Local development is independent of other projects.

See [campus preview and release order](campus.md). For existing local installations add missing PROFILE_KEY and PASS_SECRET entries privately to backend/.dev.vars. Generate each independently with 32 random bytes encoded as base64. Never replace an existing PROFILE_KEY without a data migration. Set both using Wrangler secrets on an approved production rollout. Keep JWT_SECRET unchanged for existing deployments.

## Run locally

```powershell
Set-Location D:\SmartPark-AI
npm ci
Set-Location backend
npx wrangler d1 migrations apply smartpark-campus --local
npx wrangler d1 execute smartpark-campus --local --file seeds/demo.sql
if (!(Test-Path .dev.vars)) {
  node -e "require('fs').writeFileSync('.dev.vars','ALLOWED_ORIGINS=http://localhost:5173\nJWT_SECRET='+require('crypto').randomBytes(48).toString('hex')+'\nPROFILE_KEY='+require('crypto').randomBytes(32).toString('base64')+'\nPASS_SECRET='+require('crypto').randomBytes(32).toString('base64')+'\nHF_SPACE_URL=http://127.0.0.1:7864',{flag:'wx'})"
}
node provision.mjs --local
Set-Location ..
npm run dev:api
```

Run provisioning once per new local database. It refuses to overwrite its credential file. Local D1 needs no Cloudflare login. Start the frontend in a second terminal with `npm run dev:web`. Open http://localhost:5173. For a different Worker address copy frontend/.env.example to frontend/.env.local and set VITE_API_URL. Only public values belong in Vite variables.

The Worker uses the Space URL in backend/wrangler.jsonc unless overridden in backend/.dev.vars. To use local inference, set HF_SPACE_URL to http://127.0.0.1:7864 there and restart Wrangler. For private Spaces, provide a scoped HF_TOKEN to the Worker only. Simulation and the bundled forecast fallback work without an AI server.

## AI setup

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

The Space's `spaces` dependency is only used on hosted ZeroGPU. If a local platform lacks compatible wheels, install the remaining requirements without that line. The first detection downloads YOLOv8n weights. Keep MODEL_WEIGHTS pointed at a trusted checkpoint. Launch Gradio only on loopback locally. No Docker SDK is needed.

Training writes dataset/synthetic_demand.csv, ai_engine/demand.joblib and backend/src/services/forest.json. Only the last belongs in Git. The Space trains the same deterministic forest on first forecast if it has no local model. The model uses hour, Monday-based weekday, previous observed occupancy percentage, zone, working day and event. The 80/20 split is chronological. All three zones at a timestamp stay together.

## Cloudflare

This repository already targets a deployed Worker and D1 database. Do not recreate them or reseed a live campus. For a separate authorized installation create a fresh D1 database with `npx wrangler d1 create smartpark-campus`, update database_id under the DB binding and choose a unique Worker name. Run these commands from backend after verifying the account and target.

```powershell
npx wrangler login --device
npx wrangler whoami
npx wrangler d1 migrations apply smartpark-campus --remote
# Only on an empty demo database
npx wrangler d1 execute smartpark-campus --remote --file seeds/demo.sql
# Generate once for a new installation
node -e "require('fs').writeFileSync('.env.deploy','JWT_SECRET='+require('crypto').randomBytes(48).toString('hex')+'\nPROFILE_KEY='+require('crypto').randomBytes(32).toString('base64')+'\nPASS_SECRET='+require('crypto').randomBytes(32).toString('base64'),{flag:'wx'})"
npx wrangler deploy --secrets-file .env.deploy
```

Use an existing secret for subsequent releases. Routine `npx wrangler deploy` preserves established secrets. Rotate with `npx wrangler secret put JWT_SECRET` when necessary, invalidating old sessions. Move the generated signing secret to a secure vault. Keep ALLOWED_ORIGINS restricted to trusted origins without paths or trailing slashes. The existing production origin is https://awt-sriram.github.io. HF_SPACE_URL is the app host https://sriii77-smartpark.hf.space. Check GET /health for JSON with ok true. Never expose JWT_SECRET, a write token or D1 credentials to the browser.

## Administrator access

Only a signed-in D1 operator can provision an administrator. From backend run `node provision.mjs --remote` once for a unique demo login, or append an unused email as the final argument. A random password goes to backend/admin-remote.local.json and a salted PBKDF2-SHA256 hash goes to D1. Existing users cannot be promoted by this script. Keep the file private, transfer the password to a password manager and remove the plaintext copy when safe. A failed command can leave an unverified file. Check D1 before retrying. Public registration is limited to student and faculty.

## GitHub Pages and Hugging Face

- In the repository Pages settings select GitHub Actions. The Pages workflow tests and builds on Node 24, then publishes frontend/dist. The public VITE_API_URL is set in .github/workflows/pages.yml. Keep the Vite base /SmartPark-AI/ and hash routing for direct navigation.
- The Space workflow publishes Python files, requirements and SDK metadata to sriii77/Smartpark using the GitHub Actions secret HUGGING_FACE_SMART_PARK. Scope its write access to that Space. No token is included in the published files. Select the existing ZeroGPU hardware in the Space. A successful GitHub upload can precede a failed Space build, so check runtime status and the health_status queue.
- Workflows run on relevant pushes to main or via workflow_dispatch. Worker deployment remains explicit through Wrangler. Confirm before replacing a deployed application or creating a paid resource. Inspect account quotas before extended demonstrations. No purchased compute is required by the simulation.

## Verification

At repository root run `npm test`, `npm run build`, `py -3.12 tests/schema.py` and `ai_engine/.venv/Scripts/python.exe tests/vision.py`. With local servers running, use `node tests/api.mjs`, `node tests/admin.mjs` and `ai_engine/.venv/Scripts/python.exe tests/media.py`. Use a seeded disposable local database for API tests. They create local accounts, change settings and exercise test records. Admin tests require local provisioning, the Ultralytics sample image and a reachable Gradio instance. Local tests should use a local HF_SPACE_URL to avoid network calls.

For authorized production tests, `node tests/deployed.mjs --live` creates a test student on its first run, stores its login in ignored tests/smoke.local.json and requests a forecast. The media test accepts an optional Space host and will use inference quota when pointed at ZeroGPU.