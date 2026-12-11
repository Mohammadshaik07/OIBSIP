# WebDev-L1-LandingPage — Kairo Acoustic Workspace Web App

**Track:** Web Development & Designing (Level 1 — Task 1)  
**Creator:** Shaik Mohammad (`OIB/D2/IP6396`)  
**Email:** `mohammadshaik5810@gmail.com` · **Phone:** `6302674184`  
**GitHub:** https://github.com/Mohammadshaik07

## Overview
An interactive, full-stack web application for **Kairo**, featuring a responsive architectural landing page, live acoustic room estimator, interactive pod configurator, persistent reservation studio, live reviews board, creator profile card, and a zero-dependency Node.js REST backend.

## Tech Stack
- **Frontend:** Semantic HTML5, modern CSS3 (Grid, Flexbox, custom properties, reveal animations), Vanilla JavaScript (`app.js`) with graceful `localStorage` fallback when viewed statically
- **Backend:** Node.js built-in HTTP server (`server.js`) with JSON file persistence (`data/store.json`) and zero external dependencies

## Key Features
- [x] Sticky navigation bar with live backend status indicator & mobile drawer menu
- [x] Interactive hero finish switcher (`Walnut & Pine`, `Ash & Slate`, `Oak & Clay`) synced with the configurator
- [x] Technical specification tabs + **Live Acoustic Estimator** slider (calculates seated dB reduction)
- [x] Interactive **Workspace Configurator & Reservation Form** (`POST /api/reservations`) with server-side pricing, Batch 04 slot tracking, and booking receipt modal
- [x] Dynamic **Reviews Board** (`GET /api/reviews`, `POST /api/reviews`) with interactive star rating picker
- [x] **Creator & Studio Contact** section featuring Shaik Mohammad's profile photo, email copy button, phone, GitHub, LinkedIn, and inquiry form (`POST /api/contact`)
- [x] Sizing Guide & Batch Alerts signup (`POST /api/newsletter`)

## How to Run Locally (Full Stack)
```powershell
cd WebDev-L1-LandingPage
npm start
```
Then open **http://localhost:3000** in your browser.

To run the automated backend & static serving tests:
```powershell
npm test
```

## Project Structure
```text
WebDev-L1-LandingPage/
├── index.html
├── styles.css
├── app.js
├── server.js
├── test-api.js
├── package.json
├── profile.jpg
└── README.md
```
