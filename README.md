# Danfe flight radar

[Live radar](https://dikshamishra.com.np/) · [Source and setup](./f24-src/README.md)

Regional flight tracking with aircraft cards, airport search, terrain, weather and session playback. The radar runs on GitHub Pages with a Cloudflare Worker for public aviation feeds.

## Shuvam Singh — Live Interactive Lab & 33-Project Demo Hub

Live URL: **https://dikshamishra.com.np/lab/**

A 100% static, browser-executable interactive project hub showcasing all 33 AI research, aerospace, enterprise analytics, and full-stack engineering projects from \ALL_projects\:

- **10 Real Python Engines in Pyodide WebAssembly**: Maxtok / DTG-Seg, SENTRIX Bio-Memory (IEEE ICAII 2026), UROP TrustRank & Hallucination Auditor, EduRAG PBAC, Elser PSIFI Symbolic Engine, 4D eVTOL UAM ATC Simulator, Aerospace Intelligence Suite (ICAAsT 2024 scikit-learn Random Forests), Federated Learning (FedAvg + DP + SecureAgg), CareConnect+ SQLite ERP, and HS-8708 Python Classifier.
- **12 Embedded Compiled React & Web Apps**: CareConnect+ Hospital ERP, Aura Implicit Feed, Wellness Path Diagnostics, HS-8708 Customs BI (anonymized), ApexLube Corporate CMS (anonymized), SpecVerse 55-Phone Comparator, Smart Bus Tracker, OmniCast LAN Broadcaster, OmniBeacon BLE Signal Radar, Smart QR AES-256 Platform, Enterprise E-Commerce, and 3D Aviation Portfolio link.
- **11 Interactive Browser Labs**: Gesture & Emotion Attendance (WebRTC), Autonomous Rover HUD & Memora-Core, Titan Voice Assistant, Speech Transcription Studio, Client-Side PDF Page Manager (\pdf-lib\), Programmatic \.pptx\ Generator (\pptxgenjs\), 3D Brain MRI U-Net & FuzzyHybridDenoise Lab, StreamBase Parquet ETL, and anonymized enterprise analytics tools.
- **Inline Research Library**: 10 conference manuscripts/reports & 12 architecture/benchmark figures.
- **Optional Local Live Bridge**: Run \.\demo-bridge.ps1\ locally to proxy directly to full local FastAPI / Streamlit / Ollama backends during in-person presentations.

## Danfe Club

Build the separate Cloudflare app with `npm run club` in f24-src and deploy using `npx wrangler deploy --config club.toml`. The members database uses a SQLite Durable Object. Keep the existing Worker secrets outside source control. Do not rotate KEY without migrating account identifiers. The public radar uses the separate wrangler.toml configuration. Run all tests on Node 24 with `npm test`.

FIR outlines come from the VATSpy Data Project, licensed under CC BY-SA 4.0 for simulation. See FIR-LICENSE.txt.
