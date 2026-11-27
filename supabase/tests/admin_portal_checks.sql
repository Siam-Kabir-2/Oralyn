-- Run on a disposable development database. All test changes roll back.
begin;

insert into public.profiles(clerk_user_id, application_role, admin_reference, updated_at) values
  ('user_adminfixture', 'admin', '98765432-0000-4000-8000-000000000001', '2026-11-20T00:00:00Z'),
  ('user_patientfixture', 'patient', '98765432-0000-4000-8000-000000000002', '2026-11-20T00:00:00Z'),
  ('user_doctorfixture', 'doctor', '98765432-0000-4000-8000-000000000003', '2026-11-20T00:00:00Z');
insert into public.doctor_profiles(
  clerk_user_id, directory_id, display_name, specialization, qualification,
  registration_reference, updated_at
) values
  ('user_doctorfixture', '98765432-0000-4000-8000-000000000004',
   'Synthetic Doctor', 'Dentistry', 'Synthetic Degree', 'QA-123', '2026-11-20T00:00:00Z');
insert into public.screenings(id, patient_id, idempotency_key) values
  ('98765432-0000-4000-8000-000000000005', 'user_patientfixture', 'admin-fixture-existing-1'),
  ('98765432-0000-4000-8000-000000000006', 'user_patientfixture', 'admin-fixture-existing-2');

do $$
begin
  if has_table_privilege('authenticated', 'public.admin_audit_events', 'select')
     or has_function_privilege('anon', 'public.admin_change_doctor_fee(text,uuid,timestamptz,integer)', 'execute')
     or has_function_privilege('authenticated', 'public.admin_change_doctor_verification(text,uuid,timestamptz,text,text)', 'execute')
     or has_function_privilege('authenticated', 'public.admin_change_patient_restriction(text,uuid,timestamptz,boolean,text)', 'execute') then
    raise exception 'Admin grants expose a privileged resource to an untrusted role';
  end if;
end;
$$;

set local role service_role;
do $$
declare
  v_doctor constant uuid := '98765432-0000-4000-8000-000000000004';
  v_revision timestamptz;
begin
  begin
    perform public.admin_change_doctor_verification(
      'user_patientfixture', v_doctor, '2026-11-20T00:00:00Z', 'verified', null);
    raise exception 'A non-admin actor changed a doctor';
  exception when sqlstate 'PT403' then null;
  end;

  perform public.admin_change_doctor_verification(
    'user_adminfixture', v_doctor, '2026-11-20T00:00:00Z', 'verified', null);
  begin
    perform public.admin_change_doctor_fee('user_adminfixture', v_doctor, '2026-11-20T00:00:00Z', 52050);
    raise exception 'An outdated doctor profile update succeeded';
  exception when sqlstate 'PT409' then null;
  end;
  select updated_at into v_revision from public.doctor_profiles where directory_id = v_doctor;
  perform public.admin_change_doctor_fee('user_adminfixture', v_doctor, v_revision, 52050);
  if (select consultation_fee_minor from public.doctor_profiles where directory_id = v_doctor) <> 52050 then
    raise exception 'Consultation fee was not stored in minor units';
  end if;
end;
$$;
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"user_patientfixture","role":"authenticated"}', true);
select * from public.request_and_assign_doctor(
  '98765432-0000-4000-8000-000000000005', '98765432-0000-4000-8000-000000000004');
reset role;

set local role service_role;
select public.admin_change_patient_restriction(
  'user_adminfixture', '98765432-0000-4000-8000-000000000002', '2026-11-20T00:00:00Z',
  true, 'Synthetic restriction');

do $$
begin
  begin
    perform public.save_screening(
      '98765432-0000-4000-8000-000000000007', 'user_patientfixture', 'admin-fixture-banned-write',
      '{}'::jsonb, '[]'::jsonb);
    raise exception 'A restricted patient saved a new screening';
  exception when sqlstate 'PT403' then null;
  end;
end;
$$;
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"user_patientfixture","role":"authenticated"}', true);
do $$
begin
  begin
    perform public.request_screening_review('98765432-0000-4000-8000-000000000006');
    raise exception 'A restricted patient requested review';
  exception when sqlstate 'PT403' then null;
  end;
  begin
    perform public.request_and_assign_doctor(
      '98765432-0000-4000-8000-000000000006', '98765432-0000-4000-8000-000000000004');
    raise exception 'A restricted patient requested direct assignment';
  exception when sqlstate 'PT403' then null;
  end;
  if not exists (select 1 from public.screenings where id = '98765432-0000-4000-8000-000000000005') then
    raise exception 'A restricted patient lost access to their existing screening';
  end if;
end;
$$;
reset role;

set local role service_role;
select public.admin_change_doctor_verification(
  'user_adminfixture', '98765432-0000-4000-8000-000000000004',
  (select updated_at from public.doctor_profiles where clerk_user_id = 'user_doctorfixture'),
  'suspended', 'Synthetic suspension');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"user_doctorfixture","role":"authenticated"}', true);
do $$
begin
  if public.can_review_screening('98765432-0000-4000-8000-000000000005')
     or exists (select 1 from public.screenings where id = '98765432-0000-4000-8000-000000000005') then
    raise exception 'A suspended doctor retained access to an assigned screening';
  end if;
end;
$$;
reset role;

set local role service_role;
select public.admin_change_doctor_verification(
  'user_adminfixture', '98765432-0000-4000-8000-000000000004',
  (select updated_at from public.doctor_profiles where clerk_user_id = 'user_doctorfixture'),
  'verified', null);
select public.admin_change_patient_restriction(
  'user_adminfixture', '98765432-0000-4000-8000-000000000002',
  (select updated_at from public.profiles where clerk_user_id = 'user_patientfixture'),
  false, null);
do $$
begin
  if (select count(*) from public.admin_audit_events
      where actor_reference = '98765432-0000-4000-8000-000000000001') <> 6 then
    raise exception 'Expected one audit event for each successful Admin change';
  end if;
end;
$$;
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"user_doctorfixture","role":"authenticated"}', true);
do $$
begin
  if not public.can_review_screening('98765432-0000-4000-8000-000000000005') then
    raise exception 'A reinstated doctor did not regain access to their existing assignment';
  end if;
end;
$$;
select set_config('request.jwt.claims', '{"sub":"user_patientfixture","role":"authenticated"}', true);
select * from public.request_screening_review('98765432-0000-4000-8000-000000000006');
reset role;

rollback;
