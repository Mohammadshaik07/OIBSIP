# WebDev-L3-PizzaDeliveryApp — CrustCraft Full-Stack Pizza Platform

**Track:** Web Development & Designing (Level 3 — Task 1)  
**Creator:** Shaik Mohammad (`OIB/D2/IP6396`)

## Objective
Build a full-stack pizza ordering and inventory management platform featuring separate Customer and Admin roles, email verification, custom 4-step pizza builder, Razorpay Test Mode checkout, automated stock decrement, `node-cron` low-stock email alerts, and real-time order status tracking.

## Tech Stack
- **Frontend:** React 18 + Vite (`client/src/`)
- **Backend:** Node.js + Express.js (`server/index.js`)
- **Database:** MongoDB via Mongoose (`server/models.js`) with automatic local JSON persistence fallback (`data/db.json`) when `MONGODB_URI` is not configured
- **Payments:** Razorpay Test Mode checkout & HMAC-SHA256 verification
- **Real-Time & Jobs:** Server-Sent Events (`/api/orders/stream`), `node-cron` scheduled stock watchdog, `nodemailer` email notifications

## Feature Checklist Coverage

### User Side
- [x] Customer registration with authorized-email validation & email verification link
- [x] Customer login with JWT authorisation (`bcryptjs` password hashing)
- [x] Forgot password & reset token flow
- [x] Dashboard displaying signature pizza varieties
- [x] 4-step Custom Pizza Builder (5 bases, 5 sauces, 4 cheeses, multi-select vegetables) with live SVG preview
- [x] Order summary before payment
- [x] Razorpay Test Mode checkout modal (clicking **Success** confirms order)
- [x] Real-time order status tracker (`Order Received → In Kitchen → Sent to Delivery`) via SSE

### Admin Side
- [x] Separate Admin login (`/api/auth/admin/login`, blocked from customer registration flow)
- [x] Inventory dashboard for bases, sauces, cheeses, and vegetables
- [x] Automatic stock decrement after every confirmed order
- [x] Manual stock update & `+15` quick restock controls
- [x] Automated `node-cron` + `nodemailer` email notification when stock falls below configurable threshold (`< 20` units)
- [x] Order management panel updating order status in real time on the customer's dashboard

## How to Run Locally
```powershell
cd WebDev-L3-PizzaDeliveryApp
npm install
npm run build
npm start
```
Then open **http://127.0.0.1:4000** in your browser.

Default demo Admin credentials (configured in `.env.example`):
- **Email:** `admin@crustcraft.local`
- **Password:** `AdminPizza#2026`

To run the automated API & end-to-end integration tests:
```powershell
npm test
```
