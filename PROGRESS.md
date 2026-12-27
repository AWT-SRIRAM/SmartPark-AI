# SmartPark AI progress

The prototype is deployed on [GitHub Pages](https://awt-sriram.github.io/SmartPark-AI/), [Cloudflare Workers](https://smartpark-ai-api.smartpark-backend.workers.dev/health), D1 and [Hugging Face](https://huggingface.co/spaces/sriii77/Smartpark). The selected source is simulation.

| Phase | Delivered |
| --- | --- |
| 1 | Isolated workspace, npm workspaces, Python environment and repository. GitHub Pages superseded Vercel at the user's request. |
| 2 | D1 schema, nine application tables plus rate limits, constraints, indexes and idempotent demo seed. Local and remote migrations passed. |
| 3 | JWT, PBKDF2 password hashing, restricted roles, rate limits, CORS, profiles and parking APIs. |
| 4 | Responsive React dashboard, themes, map, filters, profile and navigation. |
| 5 | Labelled simulation, polling, restricted bays, history and configurable demand. |
| 6 | Gradio queue, YOLOv8n detection and ZeroGPU with CPU fallback. |
| 7 | Polygon configuration, temporal voting, stale states and annotations. |
| 8 | Worker validation, D1 updates, JPEG, MP4 and sampled webcam controls. |
| 9 | Gate-based recommendations, synthetic training, Space prediction and Worker forest fallback. |
| 10 | Administration, analytics, account controls, violations, settings and CSV. |
| 11 | Local, mocked, browser and deployed checks below. |
| 12 | GitHub Actions for the dashboard and Space. Worker deployed via Wrangler. Private demo administrator provisioned and verified. |

## Verification record

- Local Node 24.15.0, npm 11.12.1, Python 3.12.3, Git 2.53.0 and VS Code 1.151.1. Both TypeScript builds, the Vite production bundle and Wrangler dry run passed. npm audit --omit=dev reported zero vulnerabilities at test time.
- Seven Node tests passed, including structure, exclusions, recommendation, staleness and mocked Gradio failures. SQLite foreign keys and repeated seed passed. Three Python tests passed for geometry, voting, invalid video and forecasting.
- Local Worker and D1 tested public admin denial, duplicate email, invalid login, protected routes, seeded simulation, empty/full zones, invalid polygons and invalid video. Initial forecasts could miss stale simulation readings. Refreshing before prediction fixed the failure.
- Local CPU processed a sample bus and generated JPEG and MP4 media. Local Gradio 5.49.1 was used for initial protocol tests. The deployed Space uses the supplied Gradio 6.34.0 SDK. Mock tests cover HTTP 429, heartbeat and complete events, incorrect slot IDs, inconsistent counts and old timestamps.
- Local Worker to hosted Space detected the sample bus with a matching test polygon on ZeroGPU. A repeat returned CPU. The hosted Space processed the generated MP4 on ZeroGPU and a JPEG on CPU. Both returned annotated images. Preconfigured sample polygons did not match the unrelated sample bus photo, which demonstrated the need for alignment.
- Production Worker and D1 passed health, origin restriction, anonymous denial, student signup, login, admin denial, parking, hosted forecast, history and notification checks. Verified private administrator login, overview and CSV. Two non-delivery test identities were created for student API and faculty browser checks.
- Browser testing on the public Pages site verified faculty signup, 72 spaces, Library two-wheeler filtering, West gate, slot details, event forecast, history, notifications, dark mode, saved vehicle preference after logout and login, mobile menu and sign-out. No horizontal overflow at the tested 390 px viewport.
- [Space publication](https://github.com/AWT-SRIRAM/SmartPark-AI/actions/runs/50744270246) and [Pages publication](https://github.com/AWT-SRIRAM/SmartPark-AI/actions/runs/50745038843) succeeded.

## Synthetic evaluation

8,640 synthetic zone-hour rows, 6,912 training and 1,728 chronological holdout rows. MAE 4.0732 percentage points, RMSE 5.2706 percentage points, R² 0.9747. These values describe simulated data only.

## Mobile verification

- Mobile follow-up: the GitHub root and lowercase path returned 404. The exact project URL returned 200. A separate interrupted chart download blanked the dashboard. After isolating the chart, a 360 px local browser test with the chart request forced to HTTP 503 still displayed the map, totals and compact trend. The QR code was decoded and matched the canonical project URL.

## Remaining verification and limitations

- No physical webcam, campus feed or real parking ground truth was available. Disconnection was tested through stale readings, not by unplugging a device. Production settings were left in simulation. Admin operations were tested via API, not every admin browser interaction.
- Confirm account quota headroom in the dashboards before a sustained demonstration. GPU allocation, latency and CPU fallback speed vary. No sustained load or exhaustion test was performed.
- The public Space and self-declared campus roles are appropriate for demonstration media only. See the [operator guide](documentation/operations.md) for limits and the [walkthrough](documentation/walkthrough.md) for usage.

## PSGCAS upgrade
Phase 1 audited the baseline and six pinned sources. Local backup created. See FEATURE_GAP_ANALYSIS.md, REPOSITORY_ANALYSIS.md, THIRD_PARTY_NOTICES.md and IMPLEMENTATION_PLAN.md. Real document uploads disabled pending private storage and permission.
Phases 2–6 backend preview — corrected nullable role migration, preserved seed compatibility and tested five-role access, privacy, review, same-slot concurrency, signed passes, cancellation and occupancy-confirmed release via node tests/campus.mjs. Production untouched.
Phase 7 — role navigation, two-step registration, pass display and scanner, reviews, security operations, entrance display and survey controls type-check locally.

### Campus preview verification

- Phase 8 added normalized region counts and clip-scoped ByteTrack. Local CPU Gradio processed JPEG and short MP4 media. Region, tracking and polygon tests passed. The Worker accepted a scoped camera key, rejected a cross-zone request and a revoked key, and treated a failed unmarked camera as unknown.
- Phase 9 added survey, hours, entrances, access policies, reports and a pilot template. The evaluator passed a synthetic fixture. No campus ground truth exists. See documentation/pilot.md.
- Phase 10 passed seven Node tests, Python schema and vision tests, the production Vite build, Worker type check and Wrangler dry run. Local preview API, admin and campus suites passed, including faculty, student, guest and both staff roles, concurrent bookings, QR expiry, occupied-at-entry rejection, replay, assignment privacy and checkout. SQLite preserved legacy users and tested unmarked capacity, stale counts and expiry. npm audit --omit=dev reported zero vulnerabilities. The browser showed sign-in, registration and the entrance board at the Pages base path.
- Mocked tests cover queue and quota errors. No real GPU exhaustion, physical gate scan or campus camera test was performed. Existing live services were checked read-only. Pages returned 200 with the expected asset prefix, Worker health returned ok and the Space API reported RUNNING. No upgraded hosted preview, production migration, merge or deployment has been performed.
- Pending approval for publishing and any production changes. Private R2 access remains unconfirmed. Real identity collection is disabled. See documentation/campus.md for local usage and release sequencing.

### Preview restart

The preview servers were offline after the session ended. Added Start-Preview.ps1 and tested startup against the existing isolated database. Vite built successfully, seven Node tests passed and the local Pages path, simulated entrance board and Gradio endpoint catalogue returned 200. The existing production Worker still returns 404 for /entrance. Main remains at 4d061fc pending approval.

### Approved production release · 2026-12-27

- Fast-forwarded main to d3787f4 after approval. [Pages](https://github.com/AWT-SRIRAM/SmartPark-AI/actions/runs/52112101751) and [Space](https://github.com/AWT-SRIRAM/SmartPark-AI/actions/runs/52112101920) completed successfully. The previous main remains on backup/pre-psgcas-4d061fc.
- Deployed Worker e46f4998-1dc5-496f-8334-ee4d184d8cd6 with independent profile and pass secrets. Retained JWT secret and smartpark-campus D1. Applied 0002 through 0004 without seeding. No pending migrations or foreign key errors. Verified four users, three zones, 72 bays and simulation mode before and after. Existing admin login, health, entrance, parking, configuration, reviews, monitor and reports returned 200.
- Hugging Face reported RUNNING at 9283552544d98d33fb7182bb4262fae6e9a0eec0. Direct queue tests passed for health, synthetic forecast, unmarked empty region, JPEG and MP4. Vision requests used ZeroGPU. Production mode stayed in simulation.
- Live browser tests at 320, 360, 390, 430 and 844 pixels found no page-level horizontal overflow on login, registration or entrance. The entrance deep link reloaded and displayed all three simulated zones. Authenticated phone-width tests ran against isolated preview data at 360 pixels for student, faculty, guest, admin and security, including all eight admin tabs, the gate controls and sign-out. The temporary staff test account was disabled.
- Local tests passed for schema, vision, counting, API, admin, campus workflows and seven Node checks including mocked queue and quota errors. Booking writes and replay tests stayed in the preview database. Physical phones, live camera capture, optical QR scans and campus accuracy remain unverified.
