# Operator and API guide

## Demonstrate parking detection

1. Sign in as a privately provisioned administrator. Open Administration and inspect Analytics. Use Export CSV for the latest 5,000 zone readings.
2. Use Zones to edit the campus map offsets in metres. Use Slots to add a vehicle class, restrictions and normalized polygons. The starting coordinates are for a demonstration layout only.
3. In Slots, choose a local reference image from the actual camera perspective. Clear the old polygon and click the corners in clockwise or counterclockwise order. Save each space separately. Avoid overlapping shapes. The reference image stays in the browser.
4. In Cameras, configure one enabled source per zone. In Settings choose the matching mode. Changing settings resets readings to unknown until a new detection arrives. Select a sampling interval between 5 and 120 seconds.
5. In Detection choose the zone. Webcam mode uses browser permission and sends compressed JPEG samples, or accepts one JPEG up to 1 MiB. Recorded video accepts MP4 up to 6 MiB and 30 seconds, at most 2160 pixels per side. Use footage without identifiable people or plate details. The Worker relays media to the public Space. D1 stores results without the images. Stop the camera before leaving the demonstration.
6. Check the returned annotated image. YOLO detects bicycles, motorcycles, cars, buses and trucks. For each detection the lower centre of the box is matched to the polygon with the deepest containing point. The highest-confidence vehicle wins within one polygon. Up to three webcam samples or the last five of eight video samples vote. Ties become unknown. Confidence is null without an occupied result.
7. Open Violations to resolve a restricted occupancy. Simulated examples are labelled. No plate or facial identification is performed. Return to simulation after the demo.

## Data semantics

The map polls every 15 seconds. Simulation advances on requests at roughly 30-second intervals or when triggered by an administrator. The target occupancy is a probability. Simulation reports zero active cameras. Camera readings expire after the greater of 90 seconds and three sampling intervals. Unknown or restricted spaces cannot be recommended. Occupancy utilization uses known unrestricted bays. Active camera count is campus-wide. Historical readings are zone totals, regardless of vehicle filter. Simulation may prune history beyond seven days.

The campus timezone used for demand features is India Standard Time. Unknown zones use the first synthetic zone profile. The estimate treats the current reading as prior occupancy even for multi-hour forecasts. Timestamps in D1 are UTC Unix seconds. Distances use assumed campus offsets, a 40 by 20 metre lot and the selected gate. They are estimates without walking-path or navigation data.

## HTTP API

All paths below use the Worker origin. JSON errors include error.code and error.message. Send an Authorization header with Bearer and the JWT for /api routes. Tokens expire after eight hours. Logging out clears the session token on that browser. An active-account check runs on every authenticated request.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | /health | Worker configuration and D1 connectivity |
| POST | /auth/register, /auth/login | Public accounts and sign-in |
| GET, PATCH | /api/me | Profile and vehicle preference |
| GET | /api/parking | Zones, slots, summary, recommendation, mode and camera count |
| GET | /api/zones, /api/slots, /api/summary, /api/recommendation | Individual parking resources |
| GET | /api/history, /api/notifications | Recent readings and campus messages |
| POST | /api/predict | Target Unix time, zone and event flag |
| GET | /api/admin/overview | Accounts, cameras, settings, violations and analytics |
| POST | /api/admin/users, /api/admin/violations | Enable or disable accounts and resolve violations |
| POST | /api/admin/zones, /api/admin/slots, /api/admin/cameras | Create or edit records |
| DELETE | /api/admin/{zones,slots,cameras}/{id} | Remove selected record and dependent rows |
| POST | /api/admin/settings, /api/admin/simulation | Configure source and advance simulation |
| POST | /api/admin/detect | Validate and process media for a zone |
| GET | /api/admin/reports | CSV export |

Parking filters use zone, vehicle (two or four) and entrance (north, east or west). Gradio calls POST /gradio_api/call/{name} with a data array containing one JSON string, then GET the same path with /{event_id} appended. The client waits for a complete event and rejects errors, incomplete streams, inconsistent slot IDs and old results. The Space exposes health_status, detect_vehicle, detect_parking, process_video and predict_occupancy.

A queue timeout or service outage leaves prior readings to expire. No occupancy is invented on AI failure. The Space attempts CPU fallback if GPU inference fails. The Worker evaluates the exported forest on forecast timeouts. Use simulation if camera inference is unavailable.

## Prototype limits

Student and faculty roles are self-declared. Email ownership and college affiliation are not verified. The Gradio endpoint is public. Use a private Space, scoped Worker access, campus identity verification and a retention review before any real campus rollout. The dashboard layout is schematic. Lighting, camera angle and occlusion require calibration. Synthetic evaluation does not establish real-world model performance.