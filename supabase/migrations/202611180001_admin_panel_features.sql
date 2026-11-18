-- Oralyn Admin Panel Extensions
-- Supports Doctor time-based suspension (1/3/7/30 days or custom) and Patient profile banning.
-- Apply after 202611170001_case_messages.sql

begin;

-- 1. Patient profile ban extensions
alter table public.profiles
  add column if not exists is_banned boolean not null default false,
  add column if not exists banned_at timestamptz,
  add column if not exists banned_reason text;

-- 2. Doctor profile suspension extensions
alter table public.doctor_profiles
  add column if not exists suspended_until timestamptz,
  add column if not exists suspension_reason text;

-- 3. Function to suspend a doctor for a given number of days (or null for indefinite)
create or replace function public.admin_suspend_doctor(
  p_doctor_id text,
  p_days int default null,
  p_reason text default null,
  p_operator text default 'admin'
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.doctor_profiles where clerk_user_id = p_doctor_id) then
    raise exception 'Doctor profile not found' using errcode = 'P0002';
  end if;

  update public.doctor_profiles
  set verification_state = 'suspended',
      suspended_until = case
        when p_days is not null and p_days > 0 then now() + (p_days || ' days')::interval
        else null
      end,
      suspension_reason = trim(p_reason),
      updated_at = now()
  where clerk_user_id = p_doctor_id;

  -- Revoke active case assignments if doctor is suspended
  update public.case_assignments
  set revoked_at = now(),
      revoked_by = p_operator
  where doctor_id = p_doctor_id and revoked_at is null;
end;
$$;
revoke all on function public.admin_suspend_doctor(text, int, text, text) from public, anon, authenticated;
grant execute on function public.admin_suspend_doctor(text, int, text, text) to service_role;

-- 4. Function to reinstate a doctor
create or replace function public.admin_reinstate_doctor(
  p_doctor_id text,
  p_operator text default 'admin'
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.doctor_profiles where clerk_user_id = p_doctor_id) then
    raise exception 'Doctor profile not found' using errcode = 'P0002';
  end if;

  update public.doctor_profiles
  set verification_state = 'verified',
      suspended_until = null,
      suspension_reason = null,
      verified_at = now(),
      verified_by = p_operator,
      updated_at = now()
  where clerk_user_id = p_doctor_id;
end;
$$;
revoke all on function public.admin_reinstate_doctor(text, text) from public, anon, authenticated;
grant execute on function public.admin_reinstate_doctor(text, text) to service_role;

-- 5. Function to ban a patient profile
create or replace function public.admin_ban_patient(
  p_patient_id text,
  p_reason text default null,
  p_operator text default 'admin'
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where clerk_user_id = p_patient_id) then
    raise exception 'Patient profile not found' using errcode = 'P0002';
  end if;

  update public.profiles
  set is_banned = true,
      banned_at = now(),
      banned_reason = trim(p_reason),
      updated_at = now()
  where clerk_user_id = p_patient_id;
end;
$$;
revoke all on function public.admin_ban_patient(text, text, text) from public, anon, authenticated;
grant execute on function public.admin_ban_patient(text, text, text) to service_role;

-- 6. Function to unban a patient profile
create or replace function public.admin_unban_patient(
  p_patient_id text,
  p_operator text default 'admin'
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where clerk_user_id = p_patient_id) then
    raise exception 'Patient profile not found' using errcode = 'P0002';
  end if;

  update public.profiles
  set is_banned = false,
      banned_at = null,
      banned_reason = null,
      updated_at = now()
  where clerk_user_id = p_patient_id;
end;
$$;
revoke all on function public.admin_unban_patient(text, text) from public, anon, authenticated;
grant execute on function public.admin_unban_patient(text, text) to service_role;

commit;
