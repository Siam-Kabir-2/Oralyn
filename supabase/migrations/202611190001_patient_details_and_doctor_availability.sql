-- Migration: Patient Profile Details and Doctor Availability Safeguards
-- 1. Adds display_name, email, phone, gender, and notes to public.profiles.
-- 2. Updates request_and_assign_doctor to strictly block assignment to suspended doctors.
-- 3. Provides admin_delete_patient for comprehensive administrative cleanup.

begin;

-- 1. Extend profiles table with personal contact info
alter table public.profiles
  add column if not exists display_name text,
  add column if not exists email text,
  add column if not exists phone text,
  add column if not exists gender text,
  add column if not exists notes text;

-- 2. Guard request_and_assign_doctor so suspended doctors can never receive new cases
create or replace function public.request_and_assign_doctor(
  p_screening_id uuid, p_doctor_directory_id uuid
) returns table (
  id uuid, status text, preferred_doctor_directory_id uuid, assignment_id uuid
) language plpgsql security definer set search_path = '' as $$
declare
  v_patient_id text := (select auth.jwt()->>'sub');
  v_doctor_id text;
  v_request_id uuid;
  v_request_status text;
  v_preferred_id uuid;
  v_assignment_id uuid;
begin
  if v_patient_id is null or p_doctor_directory_id is null then
    raise exception 'case is not eligible' using errcode = '42501';
  end if;

  perform 1 from public.screenings s
    join public.profiles p on p.clerk_user_id = s.patient_id
    where s.id = p_screening_id and s.patient_id = v_patient_id
      and s.lifecycle_state = 'saved' and p.application_role = 'patient'
      and (p.is_banned is null or p.is_banned = false)
    for share of s;
  if not found then
    raise exception 'case is not eligible' using errcode = '42501';
  end if;

  -- Strictly require verified and NOT suspended doctor
  select dp.clerk_user_id into v_doctor_id
    from public.doctor_profiles dp
    join public.profiles p on p.clerk_user_id = dp.clerk_user_id
    where dp.directory_id = p_doctor_directory_id
      and dp.verification_state = 'verified'
      and (dp.suspended_until is null or dp.suspended_until <= now())
      and p.application_role = 'doctor'
    for share of dp;
  if v_doctor_id is null then
    raise exception 'Doctor is not available or is suspended' using errcode = '42501';
  end if;

  insert into public.review_requests(
    screening_id, patient_id, preferred_doctor_directory_id
  ) values (p_screening_id, v_patient_id, p_doctor_directory_id)
  on conflict (screening_id) do nothing;

  select rr.id, rr.status, rr.preferred_doctor_directory_id
    into v_request_id, v_request_status, v_preferred_id
    from public.review_requests rr where rr.screening_id = p_screening_id
    for update;
  if v_request_id is null then
    raise exception 'case is not eligible' using errcode = '42501';
  end if;

  if exists (select 1 from public.case_assignments ca
      where ca.review_request_id = v_request_id and ca.revoked_at is not null) then
    raise exception 'revoked case requires operator review'
      using errcode = '42501';
  end if;

  if v_preferred_id is distinct from p_doctor_directory_id then
    if v_preferred_id is null and v_request_status = 'pending_assignment' then
      update public.review_requests rr
        set preferred_doctor_directory_id = p_doctor_directory_id
        where rr.id = v_request_id;
    else
      raise exception 'case already selected for another Doctor'
        using errcode = '23505';
    end if;
  end if;

  if v_request_status = 'pending_assignment' then
    insert into public.case_assignments(
      review_request_id, doctor_id, assigned_by
    ) values (v_request_id, v_doctor_id, 'patient_consented_preference')
    returning case_assignments.id into v_assignment_id;

    update public.review_requests
      set status = 'assigned', updated_at = now()
      where review_requests.id = v_request_id;

    insert into public.case_audit_events(
      assignment_id, operator_id, event_kind
    ) values (v_assignment_id, v_patient_id, 'patient_assigned');
  else
    select ca.id into v_assignment_id from public.case_assignments ca
      where ca.review_request_id = v_request_id and ca.revoked_at is null;
  end if;

  return query
    select v_request_id, 'assigned'::text, p_doctor_directory_id, v_assignment_id;
end;
$$;

-- 3. Procedure to safely cascade-delete a patient account
create or replace function public.admin_delete_patient(p_patient_id text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_screening_ids uuid[];
  v_request_ids uuid[];
  v_assignment_ids uuid[];
begin
  select array_agg(id) into v_screening_ids from public.screenings where patient_id = p_patient_id;
  select array_agg(id) into v_request_ids from public.review_requests where patient_id = p_patient_id;
  select array_agg(id) into v_assignment_ids from public.case_assignments where review_request_id = any(v_request_ids);

  -- Delete case messages
  if v_assignment_ids is not null then
    delete from oralyn_private.case_messages where assignment_id = any(v_assignment_ids);
    delete from public.case_audit_events where assignment_id = any(v_assignment_ids);
    delete from public.doctor_reviews where assignment_id = any(v_assignment_ids);
    delete from public.case_assignments where id = any(v_assignment_ids);
  end if;

  -- Delete review requests
  if v_request_ids is not null then
    delete from public.review_requests where id = any(v_request_ids);
  end if;

  -- Delete screenings
  if v_screening_ids is not null then
    delete from public.image_assets where screening_id = any(v_screening_ids);
    delete from public.screening_results where screening_id = any(v_screening_ids);
    delete from public.screenings where id = any(v_screening_ids);
  end if;

  -- Delete profile
  delete from public.profiles where clerk_user_id = p_patient_id;
end;
$$;
revoke all on function public.admin_delete_patient(text) from public, anon, authenticated;
grant execute on function public.admin_delete_patient(text) to service_role;

commit;
