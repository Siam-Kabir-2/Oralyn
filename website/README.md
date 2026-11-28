# Oralyn Web Platform Suite

A master repository of clinical and administrative web portals powering the Oralyn Tele-Healthcare Ecosystem.

## Shared app and web portal

The current React portal is in [`website/portal/`](portal/README.md). It provides `/patient`, `/doctor`, `/lab`, and `/admin` on one origin. The Admin **Labs** tab manages facility and staff access. Use the FastAPI backend and database migrations from [the app and backend integration branch](https://github.com/Siam-Kabir-2/Oralyn/tree/codex/oralyn-integration).

Open PowerShell in this repository and start the portal from `website/`. Copy and fill the public configuration with the shared backend origin and the same Clerk publishable key as Flutter.

```powershell
Set-Location website
Copy-Item portal/.env.example portal/.env.local
npm run setup:portals
npm run dev
```

Open `http://localhost:5173/admin` for the Admin portal. See the [setup and manual verification guide](portal/README.md) for the role and database prerequisites.

## Standalone portal suite

```
website/
├── admin/                 # Superadmin Portal (Port 3000 / API: 5000)
│   ├── backend/           # Node.js/Express API & Supabase Service
│   └── frontend/          # React (Vite) Administration UI
├── doctor/                # Doctor Telemedicine Workspace (Port 3010)
│   └── src/               # React (Vite) Clinical Diagnostic & Prescription UI
├── patient/               # Patient Care & Screening Portal (Port 3020)
│   └── src/               # React (Vite) AI Screening & Booking UI
├── lab/                   # Pathology Diagnostic Lab Panel (Port 3050 / API: 5050)
│   ├── backend/           # Node.js/Express API for Lab Orders
│   └── frontend/          # React (Vite) Pathology Specimen Review UI
├── index.html             # Master Platform Landing Hub & Gateway
└── package.json           # Master Scripts
```

---

## 🌐 Port Allocations

| Portal | Role | Frontend Port | Backend API |
| :--- | :--- | :--- | :--- |
| **Superadmin Portal** | Clinician verification, fee management, financial ledger & payouts | `http://localhost:3000` | `http://localhost:5000` |
| **Doctor Workspace** | Case queue, lab referrals, commission waiver, digital prescription issuance | `http://localhost:3010` | `http://localhost:5000` |
| **Patient Care Portal** | AI lesion screening, doctor booking, SSLCommerz sandbox payment, Rx download | `http://localhost:3020` | `http://localhost:5000` |
| **Pathology Lab Panel** | Specimen analysis, diagnostic investigations, pathology report submission | `http://localhost:3050` | `http://localhost:5050` |

---

## 💰 Automated Financial Splits

1. **Doctor Consultations**:
   - **80%** earned by Doctor (credited to doctor's due balance).
   - **20%** earned by Platform (credited to platform revenue).
2. **Diagnostic Lab Investigations**:
   - **25%** earned by Doctor (referral commission).
   - **75%** earned by Platform.
   - **Commission Waiver**: Doctor can check the compassion care waiver to forfeit the 25% commission (0% Doctor / 100% Platform), reducing financial friction for needy patients.
3. **Doctor Payouts**:
   - Superadmin views real-time Due Balances with Preferred Payment Method (bKash, Nagad, Rocket, Bank).
   - Doctor can request withdrawals from the Doctor panel, or Superadmin can directly disburse payouts and log the transaction reference (`TrxID`).

---

## 🚀 Running the Web Portals

### Launch All Portals:
Run the root PowerShell launcher:
```powershell
.\Start-Oralyn-Websites.ps1
```

Or run each portal individually:
```powershell
# Superadmin Backend & Frontend
cd website/admin/backend && node src/server.js
cd website/admin/frontend && npm run dev

# Doctor Workspace
cd website/doctor && npm run dev

# Patient Portal
cd website/patient && npm run dev

# Pathology Lab Backend & Frontend
cd website/lab/backend && node src/server.js
cd website/lab/frontend && npm run dev
```
