# PSGCAS campus demo

Open [the live dashboard](https://awt-sriram.github.io/SmartPark-AI/) or [entrance board](https://awt-sriram.github.io/SmartPark-AI/#/entrance) on a phone. For write tests use [the isolated preview](http://localhost:4180/SmartPark-AI/) on the development PC while the servers run. Use separate browser profiles for drivers and staff. The dashboard is a simulation. All zone names, capacities, coordinates and vehicle references are illustrative.

## Demonstrate an entry

1. Create a student, faculty or guest login with fictional details and a unique password. Open Verification. Try DEMO-ID01, DEMO-CAR01, DEMO-DL01 and 0001234567 with a fictional department. Give each driver a different vehicle. Guests must specify visit times. Only fictional document categories are recorded. Real identity uploads are disabled.
2. An administrator opens Identity review, checks the submitted record and approves it or requests resubmission. Only the driver and administrators can read the contact field. Access is audited. Sensitive profile fields use AES-GCM. Profile contents expire after 90 days. Login names, account emails, booking history and audit metadata have separate storage and remain, so use fictional information throughout.
3. Select Reserve parking. Choose arrival and departure times in IST, a permitted zone and a suitable bay. An unmarked two-wheeler area offers a capacity reservation instead. Guest requests require a second approval under Gate & bookings. Recommendations give directions only. The database checks conflicts on insertion. Capacity checks are conservative when multiple shorter bookings overlap the requested interval.
4. Under My bookings, open the QR pass. Security opens Gate & bookings and scans it or pastes the copied pass code. Check the vehicle and confirm entry. A pass is valid from arrival until the earlier of the grace deadline or departure. An occupied or stale bay blocks entry, even with a valid pass. Simulation can change a reading independently. For a controlled demo set simulation demand to zero before booking, then restore it.
5. Security can confirm parking, report a mismatch and check out the driver. A subsequent free bay reading or decrease in zone count releases the hold. Use a manual correction only after observing departure. In unmarked areas a count change cannot identify a specific vehicle. Releases follow checkout order.
6. Administrators select a bay on the map, follow View assignments and inspect a booking. Identity comes from the approved profile version linked to the reservation. Cameras cannot identify drivers. Security can only inspect active assignments and valid passes. The public [entrance board](http://localhost:4180/SmartPark-AI/#/entrance) shows aggregate counts.
7. Use Campus controls for entrances, schedules, eligibility, emergency access, survey data, pilot observations and access logs. Use Administration for camera sources, polygons, simulation settings and CSV export. See [pilot protocol](pilot.md).

## Isolated preview

On the configured development PC, run `powershell.exe -NoProfile -File .\Start-Preview.ps1` from the project root after restarting Windows. It starts local services in the background and reuses the isolated database. Allow time for Python to load. Existing listeners are left alone. Startup logs are in the ignored preview-*.log files.

Follow [setup](setup.md) for prerequisites and keys. For a new preview database append `--persist-to .wrangler/psgcas-v2` to both local D1 commands in backend. Only on initial setup run `node provision.mjs --local --preview` and `node provision.mjs --local --preview --security`. Keep the two resulting preview credential files private.

Run the AI setup with GRADIO_SERVER_PORT set to 7866. In another terminal run the following from backend.

```powershell
npx wrangler dev --local --port 8790 --persist-to .wrangler/psgcas-v2 --var ALLOWED_ORIGINS:http://localhost:4180 --var HF_SPACE_URL:http://127.0.0.1:7866
```

In a third terminal from the repository root run

```powershell
$env:VITE_API_URL='http://127.0.0.1:8790'
npm run build -w frontend
npm run preview -w frontend -- --port 4180 --strictPort
```

Run `node tests/api.mjs --preview`, `node tests/admin.mjs --preview` and `node tests/campus.mjs` only against this disposable seeded preview. They create test users and change simulation settings. Run `ai_engine/.venv/Scripts/python.exe tests/counting.py` and `py -3.12 tests/evaluate_pilot.py` for tracking and evaluation fixtures.

## Camera agent

Configure a webcam source and webcam mode. Rotate the zone key in Campus controls. Set process variables from camera_agent/.env.example privately. Use APPROVED_DEMO=YES only for approved non-identifying demo footage. Run `ai_engine/.venv/Scripts/python.exe camera_agent/camera_capture.py` from the project root. The local OpenCV agent sends up to three compressed samples per request to POST /agent with a per-zone bearer key. Rotating the key revokes the previous one. Stop with Ctrl+C. A failed connection expires after the larger of 90 seconds or three sample intervals. Use Security desk to report failure immediately.

## Release checklist for future upgrades

Keep this branch separate until explicit approval. Verify a hosted preview separately if required before release. No shared cloud preview has been created. Before rollout review database backup and rollback, Worker cron quotas and camera permissions. Keep simulation enabled. Configure independent PROFILE_KEY and PASS_SECRET secrets and retain JWT_SECRET. Apply only outstanding D1 migrations to the existing database. Never rerun the seed there. Deploy the compatible Worker before publishing the new clients. Merging to main triggers the existing Pages and Space workflows. Check Worker health, Space queue, Pages assets and the complete gate flow with fictional data. For rollback restore prior service code with the additive schema retained. Keep signing and encryption keys in a private vault.
