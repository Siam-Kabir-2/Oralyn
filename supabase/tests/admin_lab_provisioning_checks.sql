-- Run on a disposable database after applying Admin Lab provisioning. All fixtures roll back.
begin;

insert into public.profiles(clerk_user_id, application_role, admin_reference) values
  ('user_labadmin', 'admin', 'ab000000-0000-4000-8000-000000000001'),
  ('user_labnew', 'patient', 'ab000000-0000-4000-8000-000000000002'),
  ('user_labpatient', 'patient', 'ab000000-0000-4000-8000-000000000003');
insert into public.patient_profiles(clerk_user_id, display_name, verified_email) values
  ('user_labnew', 'Synthetic Reporter', 'Lab.Staff@example.test'),
  ('user_labpatient', 'Synthetic Patient', 'patient@example.test');
insert into public.screenings(patient_id, idempotency_key) values ('user_labpatient', 'staff-protection-case');

set local role service_role;
do $$
declare
  v_facility uuid := 'ab000000-0000-4000-8000-000000000004';
  v_other_facility uuid := 'ab000000-0000-4000-8000-000000000005';
  v_staff uuid := 'ab000000-0000-4000-8000-000000000002';
  v_member uuid;
begin
  if has_function_privilege('authenticated', 'public.admin_find_lab_staff(text,text)', 'EXECUTE')
    or has_function_privilege('anon', 'public.admin_create_lab(text,uuid,text)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.admin_assign_lab_staff(text,uuid,uuid,text,text)', 'EXECUTE') then
    raise exception 'An Admin Lab RPC is directly executable by a client';
  end if;
  begin
    perform public.admin_create_lab('user_labnew', v_facility, 'Synthetic Lab');
    raise exception 'A patient created a facility';
  exception when sqlstate 'PT403' then null;
  end;
  begin
    perform public.admin_find_lab_staff('user_labadmin', 'patient@example.test');
    raise exception 'A patient with a saved screening was eligible for conversion';
  exception when sqlstate 'PT409' then null;
  end;
  if public.admin_create_lab('user_labadmin', v_facility, 'Synthetic Lab') <> v_facility
    or public.admin_create_lab('user_labadmin', v_facility, 'Synthetic Lab') <> v_facility then
    raise exception 'The facility did not retain its ID on retry';
  end if;
  perform public.admin_create_lab('user_labadmin', v_other_facility, 'Other Synthetic Lab');
  if jsonb_array_length(public.admin_list_labs('user_labadmin', 10, 0)) <> 2 then
    raise exception 'Expected both facilities in the Admin directory';
  end if;
  if public.admin_find_lab_staff('user_labadmin', 'lab.staff@EXAMPLE.test')->>'reference' is distinct from v_staff::text then
    raise exception 'Verified email did not identify the expected Lab candidate';
  end if;
  begin
    perform public.admin_assign_lab_staff('user_labadmin', v_facility, v_staff,
      'different@example.test', 'Synthetic Reporter');
    raise exception 'A mismatched email granted access';
  exception when sqlstate 'PT409' then null;
  end;
  perform public.admin_assign_lab_staff('user_labadmin', v_facility, v_staff,
    'Lab.Staff@example.test', 'Synthetic Reporter');
  perform public.admin_assign_lab_staff('user_labadmin', v_facility, v_staff,
    'Lab.Staff@example.test', 'Synthetic Reporter');
  v_member := (public.admin_list_lab_staff('user_labadmin', v_facility, 5, 0)#>>'{0,id}')::uuid;
  if v_member is null or jsonb_array_length(public.admin_list_lab_staff('user_labadmin', v_facility, 5, 0)) <> 1
    or jsonb_array_length(public.admin_list_lab_staff('user_labadmin', v_other_facility, 5, 0)) <> 0 then
    raise exception 'Membership scope or retry behavior is wrong';
  end if;
  begin
    perform public.admin_remove_lab_staff('user_labadmin', v_other_facility, v_member, 'End of test');
    raise exception 'A membership could be removed from the wrong facility';
  exception when sqlstate 'PT404' then null;
  end;
end;
$$;
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"user_labnew","role":"authenticated"}', true);
do $$ begin
  if jsonb_typeof(public.care_lab_queue(null, 10, 0)->'items') is distinct from 'array' then
    raise exception 'The assigned Lab member could not use their queue';
  end if;
end; $$;
reset role;

do $$ begin
  if (select application_role from public.profiles where clerk_user_id = 'user_labnew') <> 'lab_staff' then
    raise exception 'Expected the chosen account to have the Lab staff role';
  end if;
  begin
    insert into public.screenings(patient_id, idempotency_key) values ('user_labnew', 'role-lock-test');
    raise exception 'A designated Lab account could still write Patient screenings';
  exception when sqlstate 'PT403' then null;
  end;
end; $$;

set local role service_role;
do $$
declare
  v_facility uuid := 'ab000000-0000-4000-8000-000000000004';
  v_member uuid := (public.admin_list_lab_staff('user_labadmin', v_facility, 5, 0)#>>'{0,id}')::uuid;
begin
  perform public.admin_remove_lab_staff('user_labadmin', v_facility, v_member, 'End of test');
  perform public.admin_remove_lab_staff('user_labadmin', v_facility, v_member, 'End of test');
  if (select count(*) from public.admin_audit_events
      where actor_reference = 'ab000000-0000-4000-8000-000000000001'
        and (target_reference = v_member or target_reference = v_facility)) <> 3 then
    raise exception 'Expected one audit event per facility or membership change';
  end if;
end; $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"user_labnew","role":"authenticated"}', true);
do $$ begin
  begin
    perform public.care_lab_queue(null, 10, 0);
    raise exception 'Removed staff could still open the Lab queue';
  exception when sqlstate 'PT403' then null;
  end;
end; $$;
reset role;

rollback;
