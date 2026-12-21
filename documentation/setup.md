# Local setup

Run commands in PowerShell from D:\SmartPark-AI. Use the same directory for both terminals.

1. Check Node, npm, Git and Python with `node --version`, `npm --version`, `git --version` and `py -3.12 --version`.
2. On a fresh checkout run `npm ci` at the root. The two JavaScript workspaces share package-lock.json.
3. Create the isolated Python environment once with `py -3.12 -m venv ai_engine/.venv`. No model packages are required in Phase 1.
4. Run `npm test` and `npm run build`. The Worker build is a local Wrangler dry run.
5. Run `npm run dev:web` and open http://localhost:5173. In another terminal run `npm run dev:api`. The local Worker at http://localhost:8787 returns a JSON 404 until routes are implemented. Stop each with Ctrl+C.

## Configuration

No credentials are needed for the scaffold. When connecting services, copy frontend/.env.example to frontend/.env.local and backend/.dev.vars.example to backend/.dev.vars. Set VITE_API_URL to the Worker origin and ALLOWED_ORIGINS to trusted frontend origins. Keep JWT_SECRET and any HF_TOKEN private to the Worker. DB will be a Wrangler D1 binding. The AI example lists proposed model settings.

## Deployment boundaries

The target roots are frontend for Vercel, backend for Cloudflare Workers and D1, and ai_engine for the existing Hugging Face Gradio Space. No deployment is configured against a live account. Phase 12 will cover account checks, secrets, release commands and verification. Obtain approval before modifying existing deployments.
