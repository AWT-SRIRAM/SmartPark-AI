---
title: SmartPark AI
emoji: 🅿️
colorFrom: blue
colorTo: green
sdk: gradio
sdk_version: 6.34.0
app_file: app.py
python_version: "3.12"
---

# SmartPark AI

Use the named Gradio endpoints with a single JSON string argument. Health accepts an empty object. Detection accepts base64 JPEG frames or a base64 MP4 (6 MiB maximum, up to 30 seconds), normalized slot polygons and a confidence threshold. Only send authorized, non-sensitive demonstration footage. Outputs include an annotated JPEG. No plate or face identification.

Forecasting uses a Random Forest trained exclusively on synthetic data. Its test scores do not indicate real campus performance.
