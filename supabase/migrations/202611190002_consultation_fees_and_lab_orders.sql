-- Migration: Doctor Consultation Fees, Financial Ledger, SSLCommerz Payments, Lab Orders & Prescriptions
-- 1. Adds consultation_fee to doctor_profiles (managed by superadmin).
-- 2. Creates financial_transactions for tracking consultation (80/20) and lab test (25/75) splits.
-- 3. Creates lab_test_catalog with standard test catalog and fees.
-- 4. Creates lab_orders for doctor test orders, commission waivers, and lab reports.
-- 5. Creates prescriptions for clinical prescriptions with PDF support.

begin;

-- 1. Add consultation_fee to doctor_profiles (default 500 BDT)
alter table public.doctor_profiles
  add column if not exists consultation_fee integer not null default 500;

-- 2. Create financial_transactions table
create table if not exists public.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  transaction_type text not null check (transaction_type in ('consultation_fee', 'lab_fee')),
  screening_id uuid references public.screenings(id) on delete set null,
  review_request_id uuid references public.review_requests(id) on delete set null,
  patient_id text not null,
  doctor_id text,
  doctor_name text,
  total_amount numeric(10, 2) not null,
  doctor_share numeric(10, 2) not null,
  platform_share numeric(10, 2) not null,
  is_doctor_commission_waived boolean not null default false,
  payment_gateway text not null default 'sslcommerz',
  gateway_tran_id text unique not null,
  gateway_val_id text,
  payment_status text not null default 'completed' check (payment_status in ('pending', 'completed', 'failed', 'refunded')),
  currency text not null default 'BDT',
  description text,
  created_at timestamptz not null default now(),
  paid_at timestamptz not null default now()
);

-- 3. Create lab_test_catalog table
create table if not exists public.lab_test_catalog (
  id uuid primary key default gen_random_uuid(),
  test_code text unique not null,
  test_name text not null,
  category text not null,
  standard_fee numeric(10, 2) not null,
  turnaround_hours integer not null default 24,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Pre-seed lab tests catalog with standard clinical tests
insert into public.lab_test_catalog (test_code, test_name, category, standard_fee, turnaround_hours, description)
values
  ('CYTO_EXFOL', 'Oral Exfoliative Cytology', 'Cytopathology', 1200.00, 24, 'Microscopic cellular evaluation for dysplastic epithelial changes.'),
  ('BIOPSY_HISTO', 'Incisional Biopsy & Histopathology', 'Histopathology', 2500.00, 48, 'Tissue section analysis for pre-malignant lesions and squamous cell carcinoma.'),
  ('VITAL_STAIN', 'Toluidine Blue Vital Tissue Staining', 'Clinical Pathology', 800.00, 12, 'In vivo diagnostic staining of high-risk mucosal areas.'),
  ('SALIVARY_PANEL', 'Salivary Biomarker Assay', 'Molecular Pathology', 1800.00, 24, 'Evaluation of interleukin and protein biomarkers for oral lesion risk staging.'),
  ('MICRO_CULTURE', 'Microbial Swab & Antimicrobial Sensitivity', 'Microbiology', 950.00, 36, 'Identification of candidiasis and secondary microbial pathogens with drug sensitivity.')
on conflict (test_code) do update
  set standard_fee = excluded.standard_fee, description = excluded.description;

-- 4. Create lab_orders table
create table if not exists public.lab_orders (
  id uuid primary key default gen_random_uuid(),
  screening_id uuid not null references public.screenings(id) on delete restrict,
  case_assignment_id uuid references public.case_assignments(id) on delete set null,
  doctor_id text not null,
  doctor_name text not null,
  patient_id text not null,
  patient_name text,
  tests_requested jsonb not null default '[]'::jsonb,
  clinical_notes text,
  total_lab_fee numeric(10, 2) not null default 0.00,
  doctor_commission_waived boolean not null default false,
  doctor_share numeric(10, 2) not null default 0.00,
  platform_share numeric(10, 2) not null default 0.00,
  payment_status text not null default 'pending_payment' check (payment_status in ('pending_payment', 'paid')),
  order_status text not null default 'awaiting_payment' check (
    order_status in ('awaiting_payment', 'received_by_lab', 'in_analysis', 'report_ready', 'completed')
  ),
  report_findings text,
  report_summary text,
  report_file_url text,
  technician_name text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  completed_at timestamptz
);

-- 5. Create prescriptions table
create table if not exists public.prescriptions (
  id uuid primary key default gen_random_uuid(),
  case_assignment_id uuid not null references public.case_assignments(id) on delete cascade,
  screening_id uuid not null references public.screenings(id) on delete cascade,
  doctor_id text not null,
  doctor_name text not null,
  patient_id text not null,
  patient_name text,
  diagnosis text not null,
  medications jsonb not null default '[]'::jsonb,
  clinical_advice text,
  next_follow_up text,
  pdf_filename text,
  pdf_data_base64 text,
  created_at timestamptz not null default now()
);

-- Extend review_requests for payment and multi-stage status
alter table public.review_requests
  add column if not exists consultation_fee numeric(10, 2) default 500.00,
  add column if not exists is_paid boolean not null default false,
  add column if not exists payment_tran_id text,
  add column if not exists paid_at timestamptz;

commit;