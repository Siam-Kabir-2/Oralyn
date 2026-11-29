-- Run against a disposable test database. All fixtures roll back.
begin;

insert into public.profiles(clerk_user_id, application_role) values
  ('user_carepatient', 'patient'), ('user_careotherpatient', 'patient'),
  ('user_caredoctor', 'doctor'), ('user_careotherdoctor', 'doctor'),
  ('user_carelab', 'lab_staff'), ('user_careotherlab', 'lab_staff');
insert into public.doctor_profiles(
  clerk_user_id, display_name, specialization, qualification, registration_reference,
  verification_state, verified_at, verified_by
) values
  ('user_caredoctor', 'Synthetic Doctor', 'QA', 'QA', 'QA-101', 'verified', now(), 'qa'),
  ('user_careotherdoctor', 'Other Doctor', 'QA', 'QA', 'QA-102', 'verified', now(), 'qa');
insert into public.screenings(id, patient_id, idempotency_key)
values ('a1200000-0000-4000-8000-000000000001', 'user_carepatient', 'lab-check-screening-01');
insert into public.review_requests(id, screening_id, patient_id, status)
values ('a1200000-0000-4000-8000-000000000002', 'a1200000-0000-4000-8000-000000000001', 'user_carepatient', 'assigned');
insert into public.case_assignments(id, review_request_id, doctor_id, assigned_by)
values ('a1200000-0000-4000-8000-000000000003', 'a1200000-0000-4000-8000-000000000002', 'user_caredoctor', 'qa');
insert into oralyn_private.lab_facilities(id, name) values
  ('a1200000-0000-4000-8000-000000000004', 'Synthetic Lab'),
  ('a1200000-0000-4000-8000-000000000005', 'Other Lab');
insert into oralyn_private.lab_staff_memberships(facility_id, clerk_user_id, display_name) values
  ('a1200000-0000-4000-8000-000000000004', 'user_carelab', 'Synthetic Reporter'),
  ('a1200000-0000-4000-8000-000000000005', 'user_careotherlab', 'Other Reporter');

do $$
begin
  if has_function_privilege('anon', 'public.care_document_source(text,uuid)', 'execute')
     or has_table_privilege('authenticated', 'oralyn_private.prescriptions', 'select')
     or (select public from storage.buckets where id = 'care-documents') is distinct from false then
    raise exception 'Care documents became available through an untrusted path';
  end if;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"user_caredoctor","role":"authenticated"}', true);
do $$
declare
  v_assignment constant uuid := 'a1200000-0000-4000-8000-000000000003';
  v_lab constant uuid := 'a1200000-0000-4000-8000-000000000004';
  v_order constant uuid := 'a1200000-0000-4000-8000-000000000006';
  v_rx constant uuid := 'a1200000-0000-4000-8000-000000000007';
begin
  if public.care_order_lab(v_assignment, v_order, v_lab, array['CYTO_EXFOL', 'MICRO_CULTURE'], 'Synthetic notes') <> v_order
     or public.care_order_lab(v_assignment, v_order, v_lab, array['MICRO_CULTURE', 'CYTO_EXFOL'], 'Synthetic notes') <> v_order then
    raise exception 'A retried order did not return its existing identifier';
  end if;
  begin
    perform public.care_order_lab(v_assignment, v_order, v_lab, array['CYTO_EXFOL'], 'Changed notes');
    raise exception 'An existing order changed on retry';
  exception when sqlstate 'PT409' then null;
  end;
  if public.care_issue_prescription(v_assignment, v_rx, 'Synthetic diagnosis',
       '[{"name":"Synthetic fixture","directions":"Synthetic text"}]'::jsonb, null, null) <> v_rx then
    raise exception 'The prescription was not issued for the assignment';
  end if;
  begin
    perform public.care_issue_prescription(v_assignment, v_rx, 'Synthetic diagnosis', '[5]'::jsonb, null, null);
    raise exception 'Invalid medication data was accepted';
  exception when sqlstate 'PT422' then null;
  end;
end;
$$;

select set_config('request.jwt.claims', '{"sub":"user_careotherdoctor","role":"authenticated"}', true);
do $$ begin
  begin
    perform public.care_issue_prescription('a1200000-0000-4000-8000-000000000003',
      'a1200000-0000-4000-8000-000000000007', 'Synthetic', '[]', null, null);
    raise exception 'Unassigned doctor issued a prescription';
  exception when sqlstate 'PT404' then null;
  end;
end; $$;

select set_config('request.jwt.claims', '{"sub":"user_careotherlab","role":"authenticated"}', true);
do $$ begin
  if jsonb_array_length(public.care_lab_queue(null, 1, 0)->'items') <> 0 then
    raise exception 'Another facility could see the order in its queue';
  end if;
  begin
    perform public.care_update_lab_order('a1200000-0000-4000-8000-000000000006', null, null);
    raise exception 'Another facility modified the order';
  exception when sqlstate 'PT404' then null;
  end;
end; $$;

select set_config('request.jwt.claims', '{"sub":"user_carelab","role":"authenticated"}', true);
do $$
declare v_order constant uuid := 'a1200000-0000-4000-8000-000000000006';
begin
  if public.care_lab_queue('ordered', 1, 0)#>>'{items,0,id}' <> v_order::text then
    raise exception 'The assigned lab did not receive its order';
  end if;
  begin
    perform public.care_update_lab_order(v_order, 'Synthetic findings', 'Synthetic summary');
    raise exception 'A report was published before starting the order';
  exception when sqlstate 'PT409' then null;
  end;
  perform public.care_update_lab_order(v_order, null, null);
  perform public.care_update_lab_order(v_order, 'Synthetic findings', 'Synthetic summary');
  perform public.care_update_lab_order(v_order, 'Synthetic findings', 'Synthetic summary');
  if public.care_document_source('lab-report', v_order)->>'reporter_name' <> 'Synthetic Reporter' then
    raise exception 'Report author was not derived from lab membership';
  end if;
  begin
    perform public.care_document_source('prescription', 'a1200000-0000-4000-8000-000000000007');
    raise exception 'Lab staff could read a prescription';
  exception when sqlstate 'PT404' then null;
  end;
end;
$$;

select set_config('request.jwt.claims', '{"sub":"user_careotherpatient","role":"authenticated"}', true);
do $$ begin
  begin
    perform public.care_document_source('lab-report', 'a1200000-0000-4000-8000-000000000006');
    raise exception 'Another patient could read the report';
  exception when sqlstate 'PT404' then null;
  end;
end; $$;

select set_config('request.jwt.claims', '{"sub":"user_carepatient","role":"authenticated"}', true);
do $$
declare v_case jsonb := public.care_case_documents('a1200000-0000-4000-8000-000000000001');
begin
  if jsonb_array_length(v_case->'orders') <> 1 or jsonb_array_length(v_case->'prescriptions') <> 1
     or v_case#>>'{orders,0,status}' <> 'reported'
     or v_case#>>'{prescriptions,0,registration_reference}' <> 'QA-101'
     or (v_case#>'{orders,0}') ? 'clinical_notes' then
    raise exception 'The owning patient did not receive the intended care document fields';
  end if;
end;
$$;

reset role;
update public.case_assignments set revoked_at = now(), revoked_by = 'qa'
  where id = 'a1200000-0000-4000-8000-000000000003';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"user_caredoctor","role":"authenticated"}', true);
do $$ begin
  begin
    perform public.care_document_source('prescription', 'a1200000-0000-4000-8000-000000000007');
    raise exception 'A revoked doctor retained document access';
  exception when sqlstate 'PT404' then null;
  end;
end; $$;
reset role;

rollback;
