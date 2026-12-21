# PSGCAS baseline audit at 4d061fc

The public GitHub Pages deployment uses /SmartPark-AI/ and hash routing. Production Worker a9ac7df0-1fdd-4072-bac7-ee1a38d8efe4, D1 read-only aggregate (three zones, 72 bays, simulation) and running Space checked. No verified PSGCAS layout or authorized campus feed supplied. R2 list request failed. Keep real documents disabled.

| Area | Present | Missing at baseline |
|---|---|---|
| Auth | Student, faculty, admin, JWT, live active flag, PBKDF2 | Guest, security, protected profile fields, consent and review |
| Database | 0001 schema and seed. users.role has a three-value constraint. Foreign keys include cascading deletion. | Additive effective roles and protected history, audit records, reservations, atomic conflict guards |
| Dashboard | Map, recommendations, filters, history, notifications, theme, admin CRUD and CSV | Verified reservations, security workflow, guest approval, pass scanner, entrance counts |
| Detection | Sampled webcam, MP4, YOLO, polygons, smoothing, expiry and fallback | Unmarked zone counting, isolated tracking, camera agent, manual review and emergency routes |
| Prediction | Synthetic Random Forest and Worker fallback | Survey, operating times and pilot measurements |
| Operations | Pages and Space workflows trigger on main | Isolated preview and approval before any release |

Separate detected presence, reservation ownership and security-confirmed assignment. Do not send identity fields to the public Space. Legacy accounts must still log in. Admin-only SQL must never return credential hashes.
