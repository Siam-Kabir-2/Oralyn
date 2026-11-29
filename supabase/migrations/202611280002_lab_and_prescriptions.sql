begin;

alter table public.profiles drop constraint profiles_application_role;
alter table public.profiles add constraint profiles_application_role
  check (application_role in ('patient', 'doctor', 'admin', 'lab_staff'));

create table oralyn_private.lab_facilities (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 160),
  active boolean not null default true
);

create table oralyn_private.lab_staff_memberships (
  facility_id uuid references oralyn_private.lab_facilities(id),
  clerk_user_id text references public.profiles(clerk_user_id),
  display_name text not null check (char_length(trim(display_name)) between 1 and 160),
  active boolean not null default true,
  primary key (facility_id, clerk_user_id)
);
create index lab_staff_active_facilities on oralyn_private.lab_staff_memberships(clerk_user_id) where active;

create table oralyn_private.lab_test_catalog (
  code text primary key,
  name text not null,
  active boolean not null default true
);

insert into oralyn_private.lab_test_catalog(code, name) values
  ('CYTO_EXFOL', 'Oral Exfoliative Cytology'),
  ('BIOPSY_HISTO', 'Incisional Biopsy & Histopathology'),
  ('VITAL_STAIN', 'Toluidine Blue Vital Tissue Staining'),
  ('SALIVARY_PANEL', 'Salivary Biomarker Assay'),
  ('MICRO_CULTURE', 'Microbial Swab & Antimicrobial Sensitivity');

create table oralyn_private.lab_orders (
  id uuid primary key,
  assignment_id uuid not null references public.case_assignments(id),
  screening_id uuid not null references public.screenings(id),
  facility_id uuid not null references oralyn_private.lab_facilities(id),
  facility_name text not null,
  tests jsonb not null,
  clinical_notes text,
  patient_name text,
  status text not null default 'ordered' check (status in ('ordered', 'in_progress', 'reported')),
  report_findings text,
  report_summary text,
  reporter_id text references public.profiles(clerk_user_id),
  reporter_name text,
  created_at timestamptz not null default now(),
  reported_at timestamptz,
  check ((status = 'reported') =
    (reported_at is not null and reporter_id is not null and reporter_name is not null
      and report_findings is not null and report_summary is not null))
);
create index lab_orders_by_screening on oralyn_private.lab_orders(screening_id, created_at desc);
create index lab_orders_queue on oralyn_private.lab_orders(facility_id, status, created_at desc, id);

create table oralyn_private.prescriptions (
  id uuid primary key,
  assignment_id uuid not null references public.case_assignments(id),
  screening_id uuid not null references public.screenings(id),
  doctor_name text not null,
  registration_reference text not null,
  patient_name text,
  diagnosis text not null,
  medications jsonb not null,
  advice text,
  follow_up text,
  issued_at timestamptz not null default now()
);
create index prescriptions_by_screening on oralyn_private.prescriptions(screening_id, issued_at desc);

revoke all on oralyn_private.lab_facilities, oralyn_private.lab_staff_memberships,
  oralyn_private.lab_test_catalog, oralyn_private.lab_orders, oralyn_private.prescriptions
  from public, anon, authenticated;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('care-documents', 'care-documents', false, 1048576, array['application/pdf']);

create function oralyn_private.can_read_care_documents(p_screening uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.screenings s
    where s.id = p_screening and s.lifecycle_state = 'saved'
      and (s.patient_id = (select auth.jwt()->>'sub') or public.can_review_screening(s.id))
  );
$$;

create function oralyn_private.require_care_assignment(p_assignment uuid)
returns uuid language plpgsql set search_path = '' as $$
declare v_screening uuid;
begin
  select rr.screening_id into v_screening from public.case_assignments ca
    join public.review_requests rr on rr.id = ca.review_request_id
    join public.screenings s on s.id = rr.screening_id
    join public.profiles p on p.clerk_user_id = ca.doctor_id
    join public.doctor_profiles d on d.clerk_user_id = ca.doctor_id
    where ca.id = p_assignment and ca.revoked_at is null and s.lifecycle_state = 'saved'
      and ca.doctor_id = (select auth.jwt()->>'sub')
      and p.application_role = 'doctor' and d.verification_state = 'verified'
    for share of ca, d, p;
  if not found then raise exception 'Assignment is unavailable' using errcode = 'PT404'; end if;
  return v_screening;
end;
$$;

create function oralyn_private.lab_reporter(p_facility uuid)
returns text language sql stable set search_path = '' as $$
  select m.display_name from oralyn_private.lab_staff_memberships m
    join public.profiles p on p.clerk_user_id = m.clerk_user_id
    join oralyn_private.lab_facilities f on f.id = m.facility_id
    where m.facility_id = p_facility and m.active and f.active
      and p.application_role = 'lab_staff' and p.clerk_user_id = (select auth.jwt()->>'sub');
$$;

create function oralyn_private.lab_order_json(p_order oralyn_private.lab_orders)
returns jsonb language sql stable set search_path = '' as $$
  select to_jsonb(p_order) - array['assignment_id', 'screening_id', 'facility_id', 'reporter_id', 'clinical_notes'];
$$;

create function oralyn_private.prescription_json(p_prescription oralyn_private.prescriptions)
returns jsonb language sql stable set search_path = '' as $$
  select to_jsonb(p_prescription) - array['assignment_id', 'screening_id'];
$$;

revoke all on function oralyn_private.can_read_care_documents(uuid), oralyn_private.require_care_assignment(uuid),
  oralyn_private.lab_reporter(uuid), oralyn_private.lab_order_json(oralyn_private.lab_orders),
  oralyn_private.prescription_json(oralyn_private.prescriptions) from public, anon, authenticated;

create function public.care_case_documents(p_screening uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not oralyn_private.can_read_care_documents(p_screening) then
    raise exception 'Case is unavailable' using errcode = 'PT404';
  end if;
  return jsonb_build_object(
    'orders', coalesce((select jsonb_agg(oralyn_private.lab_order_json(o) order by o.created_at desc)
      from oralyn_private.lab_orders o where o.screening_id = p_screening), '[]'::jsonb),
    'prescriptions', coalesce((select jsonb_agg(oralyn_private.prescription_json(p) order by p.issued_at desc)
      from oralyn_private.prescriptions p where p.screening_id = p_screening), '[]'::jsonb)
  );
end;
$$;

create function public.care_lab_catalog()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.doctor_profiles d join public.profiles p using (clerk_user_id)
    where p.clerk_user_id = (select auth.jwt()->>'sub') and p.application_role = 'doctor'
      and d.verification_state = 'verified'
  ) then raise exception 'Verified doctor required' using errcode = 'PT403'; end if;
  return jsonb_build_object(
    'facilities', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name) order by f.name)
      from oralyn_private.lab_facilities f where f.active), '[]'::jsonb),
    'tests', coalesce((select jsonb_agg(jsonb_build_object('code', t.code, 'name', t.name) order by t.name)
      from oralyn_private.lab_test_catalog t where t.active), '[]'::jsonb)
  );
end;
$$;

create function public.care_order_lab(
  p_assignment uuid, p_request uuid, p_facility uuid, p_test_codes text[], p_notes text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_screening uuid := oralyn_private.require_care_assignment(p_assignment);
  v_codes text[] := array(select distinct unnest(p_test_codes) order by 1);
  v_notes text := nullif(trim(p_notes), '');
  v_tests jsonb;
  v_lab text;
  v_order oralyn_private.lab_orders%rowtype;
begin
  if p_request is null or cardinality(v_codes) not between 1 and 20
     or array_position(v_codes, null) is not null or char_length(v_notes) > 2000 then
    raise exception 'Invalid lab order' using errcode = 'PT422';
  end if;
  select * into v_order from oralyn_private.lab_orders where id = p_request;
  if not found then
    select name into v_lab from oralyn_private.lab_facilities where id = p_facility and active;
    select jsonb_agg(jsonb_build_object('code', t.code, 'name', t.name) order by t.code) into v_tests
      from oralyn_private.lab_test_catalog t where t.active and t.code = any(v_codes);
    if v_lab is null or coalesce(jsonb_array_length(v_tests), 0) <> cardinality(v_codes) then
      raise exception 'Lab or test is unavailable' using errcode = 'PT422';
    end if;
    insert into oralyn_private.lab_orders(
      id, assignment_id, screening_id, facility_id, facility_name, tests, clinical_notes, patient_name
    ) values (
      p_request, p_assignment, v_screening, p_facility, v_lab, v_tests, v_notes,
      (select pp.display_name from public.screenings s join public.patient_profiles pp
        on pp.clerk_user_id = s.patient_id where s.id = v_screening)
    ) on conflict (id) do nothing;
    select * into strict v_order from oralyn_private.lab_orders where id = p_request;
  end if;
  if v_order.assignment_id <> p_assignment or v_order.facility_id is distinct from p_facility
     or v_order.clinical_notes is distinct from v_notes
     or array(select t->>'code' from jsonb_array_elements(v_order.tests) t order by 1) <> v_codes then
    raise exception 'Order was already submitted with different details' using errcode = 'PT409';
  end if;
  return p_request;
end;
$$;

create function public.care_lab_queue(p_status text, p_limit integer, p_offset integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_items jsonb;
  v_staff text := (select auth.jwt()->>'sub');
begin
  if not exists (select 1 from oralyn_private.lab_staff_memberships m
    where m.clerk_user_id = v_staff
      and oralyn_private.lab_reporter(m.facility_id) is not null) then
    raise exception 'Active lab membership required' using errcode = 'PT403';
  end if;
  if p_limit is null or p_limit not between 1 and 50 or p_offset is null or p_offset < 0
     or (p_status is not null and p_status not in ('ordered', 'in_progress', 'reported')) then
    raise exception 'Invalid queue filters' using errcode = 'PT422';
  end if;
  select coalesce(jsonb_agg(item order by created_at desc, id), '[]'::jsonb) into v_items
  from (select oralyn_private.lab_order_json(o) || jsonb_build_object('clinical_notes', o.clinical_notes) as item,
               o.created_at, o.id
        from oralyn_private.lab_orders o
        join oralyn_private.lab_staff_memberships m on m.facility_id = o.facility_id
        join oralyn_private.lab_facilities f on f.id = o.facility_id
        where m.clerk_user_id = v_staff and m.active and f.active
          and (p_status is null or o.status = p_status)
        order by o.created_at desc, o.id limit p_limit + 1 offset p_offset) q;
  return jsonb_build_object('items', v_items - p_limit, 'has_more', jsonb_array_length(v_items) > p_limit);
end;
$$;

create function public.care_update_lab_order(p_order uuid, p_findings text, p_summary text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_order oralyn_private.lab_orders%rowtype;
  v_reporter text;
  v_findings text := nullif(trim(p_findings), '');
  v_summary text := nullif(trim(p_summary), '');
begin
  select o.* into v_order from oralyn_private.lab_orders o where o.id = p_order
    and oralyn_private.lab_reporter(o.facility_id) is not null for update;
  if not found then raise exception 'Lab order is unavailable' using errcode = 'PT404'; end if;
  select m.display_name into v_reporter from oralyn_private.lab_staff_memberships m
    join oralyn_private.lab_facilities f on f.id = m.facility_id
    join public.profiles p on p.clerk_user_id = m.clerk_user_id
    where m.facility_id = v_order.facility_id and m.clerk_user_id = (select auth.jwt()->>'sub')
      and m.active and f.active and p.application_role = 'lab_staff'
    for share of m, f, p;
  if not found then raise exception 'Lab order is unavailable' using errcode = 'PT404'; end if;
  if p_findings is null and p_summary is null and v_order.status <> 'reported' then
    if v_order.status = 'ordered' then
      update oralyn_private.lab_orders set status = 'in_progress' where id = p_order;
    end if;
    return;
  end if;
  if v_order.status = 'reported' and v_order.report_findings = v_findings
     and v_order.report_summary = v_summary and v_order.reporter_id = (select auth.jwt()->>'sub') then
    return;
  end if;
  if v_order.status <> 'in_progress' then
    raise exception 'Start the order before submitting its report' using errcode = 'PT409';
  end if;
  if v_findings is null or v_summary is null or char_length(v_findings) > 4000 or char_length(v_summary) > 2000 then
    raise exception 'Invalid lab report' using errcode = 'PT422';
  end if;
  update oralyn_private.lab_orders set status = 'reported', report_findings = v_findings,
    report_summary = v_summary, reported_at = now(), reporter_id = (select auth.jwt()->>'sub'),
    reporter_name = v_reporter where id = p_order;
end;
$$;

create function public.care_issue_prescription(
  p_assignment uuid, p_request uuid, p_diagnosis text, p_medications jsonb, p_advice text, p_follow_up text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_screening uuid := oralyn_private.require_care_assignment(p_assignment);
  v_diagnosis text := nullif(trim(p_diagnosis), '');
  v_advice text := nullif(trim(p_advice), '');
  v_follow_up text := nullif(trim(p_follow_up), '');
  v_saved oralyn_private.prescriptions%rowtype;
begin
  if p_request is null or v_diagnosis is null or char_length(v_diagnosis) > 1000
     or char_length(v_advice) > 2000 or char_length(v_follow_up) > 1000
     or jsonb_typeof(p_medications) is distinct from 'array' then
    raise exception 'Invalid prescription' using errcode = 'PT422';
  end if;
  if jsonb_array_length(p_medications) > 20 or exists (
    select 1 from jsonb_array_elements(p_medications) m
    where case when jsonb_typeof(m) <> 'object' then true else
      not coalesce(jsonb_typeof(m->'name') = 'string' and char_length(trim(m->>'name')) between 1 and 160, false)
      or not coalesce(jsonb_typeof(m->'directions') = 'string' and char_length(trim(m->>'directions')) between 1 and 500, false)
      or (m - array['name', 'directions']) <> '{}'::jsonb end
  ) then raise exception 'Invalid medication details' using errcode = 'PT422'; end if;
  insert into oralyn_private.prescriptions (
    id, assignment_id, screening_id, doctor_name, registration_reference,
    patient_name, diagnosis, medications, advice, follow_up
  ) select p_request, p_assignment, v_screening, d.display_name, d.registration_reference,
    pp.display_name, v_diagnosis, p_medications, v_advice, v_follow_up
    from public.doctor_profiles d join public.screenings s on s.id = v_screening
    left join public.patient_profiles pp on pp.clerk_user_id = s.patient_id
    where d.clerk_user_id = (select auth.jwt()->>'sub')
  on conflict (id) do nothing;
  select * into strict v_saved from oralyn_private.prescriptions where id = p_request;
  if v_saved.assignment_id <> p_assignment or v_saved.diagnosis <> v_diagnosis
     or v_saved.medications <> p_medications or v_saved.advice is distinct from v_advice
     or v_saved.follow_up is distinct from v_follow_up then
    raise exception 'Prescription was already issued with different details' using errcode = 'PT409';
  end if;
  return p_request;
end;
$$;

create function public.care_document_source(p_kind text, p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_source jsonb;
begin
  if p_kind = 'prescription' then
    select oralyn_private.prescription_json(p) into v_source
      from oralyn_private.prescriptions p where p.id = p_id
        and oralyn_private.can_read_care_documents(p.screening_id);
  elsif p_kind = 'lab-report' then
    select oralyn_private.lab_order_json(o) into v_source
      from oralyn_private.lab_orders o where o.id = p_id and o.status = 'reported'
        and (oralyn_private.can_read_care_documents(o.screening_id)
             or oralyn_private.lab_reporter(o.facility_id) is not null);
  end if;
  if v_source is null then raise exception 'Document is unavailable' using errcode = 'PT404'; end if;
  return v_source;
end;
$$;

revoke all on function public.care_case_documents(uuid), public.care_lab_catalog(),
  public.care_order_lab(uuid,uuid,uuid,text[],text), public.care_lab_queue(text,integer,integer),
  public.care_update_lab_order(uuid,text,text), public.care_issue_prescription(uuid,uuid,text,jsonb,text,text),
  public.care_document_source(text,uuid) from public, anon;
grant execute on function public.care_case_documents(uuid), public.care_lab_catalog(),
  public.care_order_lab(uuid,uuid,uuid,text[],text), public.care_lab_queue(text,integer,integer),
  public.care_update_lab_order(uuid,text,text), public.care_issue_prescription(uuid,uuid,text,jsonb,text,text),
  public.care_document_source(text,uuid) to authenticated;

commit;
