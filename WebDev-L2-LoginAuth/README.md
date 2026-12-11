# WebDev-L2-LoginAuth — VaultAuth Pro Authentication System

**Track:** Web Development & Designing (Level 2 — Task 4)  
**Creator:** Shaik Mohammad (`OIB/D2/IP6396`)

## Objective
Build an advanced authentication system enforcing **authorized original email IDs only** (blocking fake, dummy, typo, and disposable email domains), 2-step OTP email verification, salted key-stretched SHA-256 hashing, brute-force lockout protection, and a route-guarded Security Dashboard.

## Tech Stack
- **HTML5** (`index.html` Login + Recovery modal, `register.html` Registration + OTP verification, `dashboard.html` Protected Security Center)
- **CSS3** (glassmorphic UI, live email verification feedback, password strength meter, responsive dashboard grid)
- **Vanilla JavaScript** (`auth.js`: strict email authenticity validator, DNS-over-HTTPS MX check + trusted provider fallback, 50-round salted SHA-256 hashing, `localStorage` session & audit logging)

## Key Security & Feature Checklist
- [x] **Authorized Original Email Enforcement:** Rejects arbitrary non-email strings, dummy prefixes (`test@`, `fake@`, `123456@`), provider typos (`gmal.com`), and 40+ disposable domains (`mailinator.com`, `yopmail.com`, `tempmail.com`, `example.com`, etc.), while verifying live MX mail records or trusted providers (`@gmail.com`, `@outlook.com`, `@yahoo.com`, `.edu`, `.ac.in`, etc.)
- [x] **2-Step Email OTP Verification:** Requires entering a generated 6-digit verification code before activating the account
- [x] **Password Policy & Strength Meter:** Minimum 8 characters + at least 1 number, confirm-password match, and live strength bar
- [x] **Duplicate Account Prevention:** Rejects re-registration of an existing verified email ID
- [x] **Salted SHA-256 Hashing:** Passwords are stretched over 50 SHA-256 rounds with per-user cryptographic salts (never stored in plain text)
- [x] **Generic Login Failure & Lockout:** Displays `"Invalid email or password."` without revealing which field failed, plus a 30-second lockout after 5 failed attempts
- [x] **Protected Dashboard & Security Center (`dashboard.html`):** Redirects direct unauthenticated visits to `index.html`, displays verified identity & digest preview, supports **Password Rotation**, **Audit Log**, **Workspace Notes**, and session-clearing **Logout**

## How to Run Locally
Open `index.html` (or `register.html`) in any modern web browser.
