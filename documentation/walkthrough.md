# SmartPark AI · Quick demo

[Open SmartPark AI](https://awt-sriram.github.io/SmartPark-AI/)

## Find a space

1. Click **Create account**. Enter a fictional name, demo email and a unique password with at least ten characters. Select Student, Faculty or Guest and your vehicle. Registration opens Verification. See the [campus guide](campus.md) for approval, QR entry and checkout. Returning users click **Sign in**.
2. On **Overview**, check the data source at the top. **Simulated data** means this is a demonstration. The demo has 96 spaces, including four restricted bays. Available, occupied and unknown counts exclude restricted bays.
3. Open **Parking map**. On a phone, tap the menu in the top left first. Select **Z1 · Near Main Gate**, **Two-wheelers** and **West gate**. This shows Z117 through Z124. Select a bay to see its current status. The nearest-space card updates as the filters or readings change.
4. Green means available, red occupied, yellow restricted and grey unknown. A brighter green outline marks the suggested space. If none are free, choose All zones. Suggestions never reserve a bay.
5. Open **Demand forecast**. Select a zone and a future time within seven days. Check College event when applicable. Click **Predict occupancy**. Read the expected occupancy percentage and approximate number of free spaces. This is a synthetic demo, not a guarantee.
6. In **History**, compare recent readings by time, zone and source. In **Notifications**, read campus messages. Open **Profile** to change your name and default vehicle. Use the moon or sun in the header to switch themes.
7. Choose **Sign out** at the bottom of the sidebar. On mobile, open the menu first.

## Present the admin dashboard

Sign in using the private administrator credentials supplied separately on the project PC. Public accounts do not have administrator access.

| Administration tab | What to show |
| --- | --- |
| Analytics | Average and peak occupancy by zone. Download the history with **Export CSV**. |
| Users | View role and access. Disabling an account blocks future API calls. |
| Zones | Edit the campus zone name and approximate coordinates. |
| Slots | Set vehicle type and restrictions. Draw a polygon on a local reference image. |
| Cameras | Select the zone, source and enabled state. One source per zone. |
| Detection | Send a JPEG or a short video, or allow webcam sampling. Review the annotated image. |
| Violations | Review and resolve occupied restricted spaces. |
| Settings | Set simulation demand, camera interval, confidence and mode. |

For the quickest demonstration, leave the source set to Simulation. Use **Generate new simulation** and return to Overview to see the counts change. The simulator refreshes on demand at roughly 30-second intervals. The browser polls every 15 seconds.

## Try AI detection

This changes the shared dashboard. Coordinate with anyone using the demo. Use only authorized sample material. The public Space processes submitted frames.

1. Choose a zone and configure its slot polygons against a reference image from the camera angle. Demo rectangles will not automatically fit a different parking lot.
2. Under **Cameras**, enable the zone source. Select **Webcam** for live samples or a single JPEG, or **Recorded video** for MP4.
3. In **Settings**, select the matching source and click **Apply settings**. This resets readings. Unseen spaces stay unknown.
4. In **Detection**, select the same zone. Click **Start camera** and allow browser camera permission, or choose an appropriate file. Use a JPEG up to 1 MiB or an MP4 up to 30 seconds and 6 MiB.
5. Wait for the annotated result. Check the map and Violations. If the camera stops, readings eventually turn grey. For inference errors, check the source, file limits, Space status and quota.
6. Stop the camera and restore **Simulation** under Settings after the presentation.
