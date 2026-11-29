-- Apply through 202611280005 on a disposable database. Fixtures roll back.
begin;

insert into public.profiles(clerk_user_id, application_role) values
  ('user_catalogdoctor', 'doctor'), ('user_catalogstaff', 'lab_staff'),
  ('user_cataloginactive', 'lab_staff'), ('user_catalogpatient', 'patient');
insert into public.doctor_profiles(clerk_user_id, display_name, specialization, qualification,
  registration_reference, verification_state, verified_at, verified_by)
values ('user_catalogdoctor', 'Synthetic Referrer', 'QA', 'QA', 'QA-CATALOG', 'verified', now(), 'qa');
insert into oralyn_private.lab_facilities(id, name, active) values
  ('c0250000-0000-4000-8000-000000000001', 'Fixtures Lab A', true),
  ('c0250000-0000-4000-8000-000000000002', 'Fixtures Lab B', true),
  ('c0250000-0000-4000-8000-000000000003', 'Fixtures Lab C', false);
insert into oralyn_private.lab_staff_memberships(facility_id, clerk_user_id, display_name, active) values
  ('c0250000-0000-4000-8000-000000000001', 'user_catalogstaff', 'Synthetic Member', true),
  ('c0250000-0000-4000-8000-000000000002', 'user_cataloginactive', 'Inactive Member', false),
  ('c0250000-0000-4000-8000-000000000003', 'user_catalogstaff', 'Stopped Facility Member', true);
insert into oralyn_private.lab_test_catalog(code, name, active, checkout_price_minor) values
  ('QA_CATALOG_ACTIVE', 'Synthetic Listed Test', true, 123456),
  ('QA_CATALOG_INACTIVE', 'Synthetic Retired Test', false, 101000);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"user_catalogstaff","role":"authenticated"}', true);
do $$
declare v_catalog jsonb := public.care_lab_catalog();
begin
  if jsonb_array_length(v_catalog->'facilities') <> 1
    or v_catalog#>>'{facilities,0,id}' is distinct from 'c0250000-0000-4000-8000-000000000001' then
    raise exception 'Lab staff facility list exceeded active membership';
  end if;
  if not exists (
    select 1 from jsonb_array_elements(v_catalog->'tests') t
    where t->>'code' = 'QA_CATALOG_ACTIVE' and t->>'checkout_price_minor' = '123456'
  ) or exists (
    select 1 from jsonb_array_elements(v_catalog->'tests') t where t->>'code' = 'QA_CATALOG_INACTIVE'
  ) then
    raise exception 'Staff catalog used a retired test or returned the wrong price snapshot';
  end if;
end;
$$;

select set_config('request.jwt.claims', '{"sub":"user_catalogdoctor","role":"authenticated"}', true);
do $$ begin
  if (select count(*) from jsonb_array_elements(public.care_lab_catalog()->'facilities') f
      where f->>'id' in ('c0250000-0000-4000-8000-000000000001', 'c0250000-0000-4000-8000-000000000002')) <> 2 then
    raise exception 'The referrer lost access to active facilities';
  end if;
end; $$;

select set_config('request.jwt.claims', '{"sub":"user_cataloginactive","role":"authenticated"}', true);
do $$ begin
  begin
    perform public.care_lab_catalog();
    raise exception 'Staff with inactive memberships could read the catalog';
  exception when sqlstate 'PT403' then null;
  end;
end; $$;

select set_config('request.jwt.claims', '{"sub":"user_catalogpatient","role":"authenticated"}', true);
do $$ begin
  begin
    perform public.care_lab_catalog();
    raise exception 'Patient read the staff catalog';
  exception when sqlstate 'PT403' then null;
  end;
end; $$;
reset role;

rollback;
