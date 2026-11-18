# Oralyn Clinical Administration Portal

The Oralyn Admin Portal is a dedicated web application for clinical supervisors and administrators to manage doctors, patients, credentials, and access policies.

## Architecture

* **Frontend (`admin/frontend/`)**: React.js 18 with Vite, Lucide icons, responsive medical dashboard UI.
* **Backend (`admin/backend/`)**: Node.js & Express API connecting directly to Supabase via `@supabase/supabase-js` using service-role credentials.
* **Database**: PostgreSQL on Supabase (`profiles`, `doctor_profiles`, `screenings`, `case_assignments`, `review_requests`).

---

## Features

### 1. Doctor Management
* **Clinician Directory**: View registered doctors, license references, hospital affiliations, verification state, and active assigned cases.
* **Add Doctor**: Provision doctors directly with name, specialization, degree, license reference, and workplace.
* **Timed Suspension**:
  * Suspend doctor accounts for **1 Day**, **3 Days**, **7 Days**, **30 Days**, or **Indefinite**.
  * Automatically revokes active review assignments during suspension to protect patient privacy.
  * Tracks suspension expiration and reasons for audit records.
* **Reinstate Doctor**: One-click restore to active `verified` standing.
* **Verify & Reject**: Approve incoming doctor applications or reject invalid credentials.
* **Remove Doctor**: Revoke assignments and remove from the clinical roster.

### 2. Patient Management & Safety Oversight
* **Patient Directory**: View all registered patient accounts, registration dates, total AI screenings, and submitted review requests.
* **Ban Patient Profile**: Instantly restrict abusive or violating accounts from creating new screenings or requesting doctor reviews.
* **Unban Patient Profile**: Restore account standing with a single click.
* **Screening History Inspection**: View patient's historical AI screening predictions (e.g. Normal, OPMD, Oral Cancer) and review request statuses.

### 3. Dashboard Metrics
* Real-time metrics on total doctors, pending applications, suspended practitioners, active vs. banned patients, total screenings, and review requests.

---

## Quick Start

### Option 1: One-Click Launcher (PowerShell)

From the repository root:

```powershell
.\Start-Oralyn-Admin.ps1
```

This starts:
* Express Admin Backend on `http://localhost:5000`
* React Admin Frontend on `http://localhost:3000`

### Option 2: Manual Start

#### 1. Backend Service
```powershell
cd admin/backend
npm install
npm start
```
Test health: `GET http://localhost:5000/api/health`

#### 2. Frontend Application
```powershell
cd admin/frontend
npm install
npm run dev
```
Open your browser at `http://localhost:3000`.

---

## Environment Configuration

The backend automatically loads Supabase credentials from the repository root [`.env`](../.env) or `admin/backend/.env`:

```dotenv
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SECRET_KEY=sb_secret_...
PORT=5000
ADMIN_OPERATOR_ID=admin_web_operator
```

---

## Verification & Tests

```powershell
# Unit & Route Smoke Test
cd admin/backend
npm test

# Live Database Integration Test
node tests/integration.test.js

# Frontend Production Build Check
cd ../frontend
npm run build
```
