begin;

create table oralyn_private.checkout_settings (
  kind text primary key check (kind in ('consultation', 'lab')),
  enabled boolean not null default false
);
insert into oralyn_private.checkout_settings(kind) values ('consultation'), ('lab');

alter table oralyn_private.lab_test_catalog
  add column checkout_price_minor integer check (checkout_price_minor between 1000 and 50000000);
alter table oralyn_private.lab_orders
  add column checkout_amount_minor integer check (checkout_amount_minor between 1000 and 50000000),
  add column paid_at timestamptz;

create table oralyn_private.checkout_intents (
  id uuid primary key default gen_random_uuid(),
  transaction_id text not null unique default left(replace(gen_random_uuid()::text, '-', ''), 30),
  kind text not null references oralyn_private.checkout_settings(kind),
  screening_id uuid not null references public.screenings(id),
  lab_order_id uuid references oralyn_private.lab_orders(id),
  patient_id text not null references public.profiles(clerk_user_id),
  doctor_id text not null references public.doctor_profiles(clerk_user_id),
  amount_minor integer not null check (amount_minor between 1000 and 50000000),
  state text not null default 'creating' check (state in ('creating', 'open', 'paid', 'review_required')),
  checkout_url text,
  validation_id text unique,
  assignment_id uuid references public.case_assignments(id),
  created_at timestamptz not null default now(),
  settled_at timestamptz,
  check ((kind = 'lab') = (lab_order_id is not null)),
  check ((state in ('paid', 'review_required')) = (validation_id is not null and settled_at is not null))
);
create unique index checkout_one_consultation on oralyn_private.checkout_intents(screening_id)
  where kind = 'consultation';
create unique index checkout_one_lab on oralyn_private.checkout_intents(lab_order_id)
  where kind = 'lab';

create table oralyn_private.checkout_ledger (
  intent_id uuid primary key references oralyn_private.checkout_intents(id),
  gross_minor integer not null check (gross_minor > 0),
  doctor_minor integer not null check (doctor_minor >= 0),
  platform_minor integer not null check (platform_minor >= 0),
  held_minor integer not null check (held_minor >= 0),
  created_at timestamptz not null default now(),
  check (gross_minor = doctor_minor + platform_minor + held_minor)
);
revoke all on oralyn_private.checkout_settings, oralyn_private.checkout_intents,
  oralyn_private.checkout_ledger from public, anon, authenticated, service_role;

-- Serialize the retention check with checkout reservation and direct assignment.
create or replace function public.begin_screening_delete(p_screening_id uuid, p_owner_id text)
returns table(bucket_id text, object_path text)
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.screenings s where s.id = p_screening_id and s.patient_id = p_owner_id
    for no key update;
  if not found then return; end if;
  if exists (select 1 from public.review_requests rr
    where rr.screening_id = p_screening_id and rr.patient_id = p_owner_id) then
    raise exception 'screening has a review request' using errcode = '23503';
  end if;
  update public.screenings set lifecycle_state = 'deleting'
    where id = p_screening_id and patient_id = p_owner_id and lifecycle_state = 'saved';
  return query select a.bucket_id, a.object_path
    from public.image_assets a join public.screenings s on s.id = a.screening_id
    where a.screening_id = p_screening_id and a.owner_id = p_owner_id
      and s.patient_id = p_owner_id and s.lifecycle_state = 'deleting';
end;
$$;

create function oralyn_private.checkout_enabled(p_kind text)
returns boolean language sql set search_path = '' as $$
  select enabled from oralyn_private.checkout_settings where kind = p_kind for share;
$$;

create function oralyn_private.guard_paid_assignment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_screening uuid;
  v_fee integer;
begin
  select rr.screening_id into v_screening
    from public.review_requests rr where rr.id = new.review_request_id;
  select d.consultation_fee_minor into v_fee
    from public.doctor_profiles d where d.clerk_user_id = new.doctor_id for share;
  -- A paid entitlement survives a subsequent change to the doctor's fee.
  if (exists (select 1 from oralyn_private.checkout_intents i
        where i.kind = 'consultation' and i.screening_id = v_screening)
      or (oralyn_private.checkout_enabled('consultation') and coalesce(v_fee, 0) > 0))
      and not exists (select 1 from oralyn_private.checkout_intents i
        where i.kind = 'consultation' and i.screening_id = v_screening
          and i.doctor_id = new.doctor_id and i.state = 'paid') then
    raise exception 'Consultation payment required' using errcode = 'PT402';
  end if;
  return new;
end;
$$;
create trigger review_assignment_requires_payment before insert on public.case_assignments
  for each row execute function oralyn_private.guard_paid_assignment();

create function oralyn_private.price_lab_order()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_count integer; v_total bigint;
begin
  if not oralyn_private.checkout_enabled('lab') then return new; end if;
  select count(t.checkout_price_minor), sum(t.checkout_price_minor)::bigint into v_count, v_total
    from jsonb_array_elements(new.tests) entry
    join oralyn_private.lab_test_catalog t on t.code = entry->>'code';
  if v_count <> jsonb_array_length(new.tests) or v_total is null or v_total not between 1000 and 50000000 then
    raise exception 'Lab checkout pricing is unavailable' using errcode = 'PT422';
  end if;
  new.checkout_amount_minor := v_total;
  return new;
end;
$$;
create trigger snapshot_lab_order_price before insert on oralyn_private.lab_orders
  for each row execute function oralyn_private.price_lab_order();

create function oralyn_private.guard_unpaid_lab_order()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status <> old.status and old.checkout_amount_minor is not null and new.paid_at is null then
    raise exception 'Lab payment required' using errcode = 'PT402';
  end if;
  return new;
end;
$$;
create trigger lab_order_requires_payment before update of status on oralyn_private.lab_orders
  for each row execute function oralyn_private.guard_unpaid_lab_order();

create or replace function public.care_lab_queue(p_status text, p_limit integer, p_offset integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_items jsonb;
  v_staff text := (select auth.jwt()->>'sub');
begin
  if not exists (select 1 from oralyn_private.lab_staff_memberships m
    where m.clerk_user_id = v_staff and oralyn_private.lab_reporter(m.facility_id) is not null) then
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
          and (o.checkout_amount_minor is null or o.paid_at is not null)
          and (p_status is null or o.status = p_status)
        order by o.created_at desc, o.id limit p_limit + 1 offset p_offset) q;
  return jsonb_build_object('items', v_items - p_limit, 'has_more', jsonb_array_length(v_items) > p_limit);
end;
$$;

create function oralyn_private.checkout_summary(p_intent oralyn_private.checkout_intents)
returns jsonb language sql set search_path = '' as $$
  select jsonb_build_object('id', p_intent.id, 'kind', p_intent.kind, 'state', p_intent.state,
    'amount_minor', p_intent.amount_minor, 'currency', 'BDT',
    'checkout_url', case when p_intent.state = 'open' then p_intent.checkout_url end);
$$;

create function public.sandbox_reserve_checkout(
  p_patient text, p_kind text, p_target uuid, p_doctor_directory uuid, p_consent boolean,
  p_quote_only boolean, p_expected_minor integer
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_screening uuid;
  v_order uuid;
  v_doctor text;
  v_request public.review_requests;
  v_fee integer;
  v_intent oralyn_private.checkout_intents;
  v_created boolean := false;
begin
  if p_kind is null or not coalesce(oralyn_private.checkout_enabled(p_kind), false) then
    raise exception 'Checkout unavailable' using errcode = 'PT404';
  end if;
  if not exists (select 1 from public.profiles p where p.clerk_user_id = p_patient
      and p.application_role = 'patient' and not p.is_banned for share) then
    raise exception 'Patient cannot check out' using errcode = 'PT403';
  end if;

  if p_kind = 'consultation' then
    select s.id into v_screening from public.screenings s
      where s.id = p_target and s.patient_id = p_patient and s.lifecycle_state = 'saved'
      for share;
    if not found then raise exception 'Screening unavailable' using errcode = 'PT404'; end if;
    select d.clerk_user_id, d.consultation_fee_minor into v_doctor, v_fee
      from public.doctor_profiles d join public.profiles p using (clerk_user_id)
      where d.directory_id = p_doctor_directory and p.application_role = 'doctor'
        and d.verification_state = 'verified' for share of d, p;
    if not found then raise exception 'Doctor unavailable' using errcode = 'PT404'; end if;
    if not p_quote_only and p_consent is distinct from true then
      raise exception 'Case sharing consent required' using errcode = 'PT422';
    end if;
    if not p_quote_only then
      insert into public.review_requests(screening_id, patient_id, preferred_doctor_directory_id)
        values (v_screening, p_patient, p_doctor_directory) on conflict (screening_id) do nothing;
      select * into strict v_request from public.review_requests rr where rr.screening_id = v_screening for update;
    end if;
    select * into v_intent from oralyn_private.checkout_intents i
      where i.kind = 'consultation' and i.screening_id = v_screening;
    if found and v_intent.doctor_id <> v_doctor then
      raise exception 'A checkout exists for a different doctor' using errcode = 'PT409';
    end if;
    if v_intent.id is null and not p_quote_only then
      if v_request.status <> 'pending_assignment'
        or exists (select from public.case_assignments ca where ca.review_request_id = v_request.id)
        or (v_request.preferred_doctor_directory_id is not null
          and v_request.preferred_doctor_directory_id <> p_doctor_directory) then
        raise exception 'Case already assigned or unavailable' using errcode = 'PT409';
      end if;
      update public.review_requests set preferred_doctor_directory_id = p_doctor_directory
        where id = v_request.id and preferred_doctor_directory_id is null;
    end if;
  else
    select o.screening_id, o.id, ca.doctor_id, o.checkout_amount_minor
      into v_screening, v_order, v_doctor, v_fee
      from oralyn_private.lab_orders o join public.case_assignments ca on ca.id = o.assignment_id
      join public.screenings s on s.id = o.screening_id
      join oralyn_private.lab_facilities f on f.id = o.facility_id
      where o.id = p_target and s.patient_id = p_patient and s.lifecycle_state = 'saved' and f.active
      for share of o, f;
    if not found then raise exception 'Lab order unavailable' using errcode = 'PT404'; end if;
    -- One initializer per lab order without blocking reads or report updates.
    if not p_quote_only then perform pg_advisory_xact_lock(hashtextextended(v_order::text, 3935)); end if;
    select * into v_intent from oralyn_private.checkout_intents i where i.lab_order_id = v_order;
  end if;

  if v_intent.id is null then
    if p_quote_only then return jsonb_build_object('amount_minor', coalesce(v_fee, 0), 'currency', 'BDT'); end if;
    if v_fee is null or v_fee not between 1000 and 50000000 then
      raise exception 'Checkout price unavailable' using errcode = 'PT422';
    end if;
    if v_fee is distinct from p_expected_minor then
      raise exception 'Checkout price changed' using errcode = 'PT409';
    end if;
    insert into oralyn_private.checkout_intents(kind, screening_id, lab_order_id, patient_id, doctor_id, amount_minor)
      values (p_kind, v_screening, v_order, p_patient, v_doctor, v_fee)
      returning * into v_intent;
    v_created := true;
  elsif not p_quote_only and v_intent.amount_minor is distinct from p_expected_minor then
    raise exception 'Checkout price changed' using errcode = 'PT409';
  end if;
  return oralyn_private.checkout_summary(v_intent)
    || jsonb_build_object('transaction_id', v_intent.transaction_id, 'created', v_created);
end;
$$;

create function public.sandbox_publish_checkout(p_intent uuid, p_url text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_intent oralyn_private.checkout_intents;
begin
  update oralyn_private.checkout_intents set checkout_url = p_url, state = 'open'
    where id = p_intent and state = 'creating';
  select * into strict v_intent from oralyn_private.checkout_intents where id = p_intent;
  return oralyn_private.checkout_summary(v_intent);
end;
$$;

create function public.sandbox_checkout_status(p_patient text, p_intent uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_intent oralyn_private.checkout_intents;
begin
  select * into v_intent from oralyn_private.checkout_intents
    where id = p_intent and patient_id = p_patient;
  if not found then raise exception 'Checkout unavailable' using errcode = 'PT404'; end if;
  return oralyn_private.checkout_summary(v_intent);
end;
$$;

create function public.sandbox_callback_status(p_transaction text, p_validation text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_intent oralyn_private.checkout_intents;
begin
  select * into v_intent from oralyn_private.checkout_intents where transaction_id = p_transaction;
  if not found then raise exception 'Checkout unavailable' using errcode = 'PT404'; end if;
  if v_intent.validation_id is null then return null; end if;
  if v_intent.validation_id <> p_validation then
    raise exception 'Checkout already settled' using errcode = 'PT409';
  end if;
  return oralyn_private.checkout_summary(v_intent);
end;
$$;

create function public.sandbox_settle_checkout(
  p_transaction text, p_validation text, p_minor integer, p_currency text, p_high_risk boolean
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_intent oralyn_private.checkout_intents;
  v_request uuid;
  v_assignment uuid;
  v_fulfilled boolean := false;
  v_doctor_credit integer := 0;
  v_platform_credit integer := 0;
begin
  select * into v_intent from oralyn_private.checkout_intents
    where transaction_id = p_transaction for update;
  if not found then raise exception 'Checkout unavailable' using errcode = 'PT404'; end if;
  if p_currency is distinct from 'BDT' or p_minor is distinct from v_intent.amount_minor
     or nullif(p_validation, '') is null or p_high_risk is null then
    raise exception 'Gateway payment does not match checkout' using errcode = 'PT422';
  end if;
  if v_intent.validation_id is not null then
    if v_intent.validation_id <> p_validation then
      raise exception 'Checkout already settled' using errcode = 'PT409';
    end if;
    return oralyn_private.checkout_summary(v_intent);
  end if;

  if not p_high_risk then
    if v_intent.kind = 'consultation' then
      select r.id into v_request from public.review_requests r
        where r.screening_id = v_intent.screening_id and r.status = 'pending_assignment'
        and not exists (select from public.case_assignments a where a.review_request_id = r.id)
        for update;
      if found and exists (select from public.doctor_profiles d
          join public.profiles p using (clerk_user_id)
          where d.clerk_user_id = v_intent.doctor_id
            and d.verification_state = 'verified' and p.application_role = 'doctor' for share of d, p)
        and exists (select from public.profiles p where p.clerk_user_id = v_intent.patient_id
          and p.application_role = 'patient' and not p.is_banned for share) then
        update oralyn_private.checkout_intents
          set state = 'paid', validation_id = p_validation, settled_at = now() where id = v_intent.id;
        select public.assign_review_case(v_request, v_intent.doctor_id, 'sandbox-checkout')
          into v_assignment;
        v_fulfilled := true;
        v_doctor_credit := (p_minor::bigint * 80 / 100)::integer;
        v_platform_credit := p_minor - v_doctor_credit;
      end if;
    else
      update oralyn_private.lab_orders o set paid_at = now()
        where o.id = v_intent.lab_order_id and o.status = 'ordered' and o.paid_at is null
          and exists (select from oralyn_private.lab_facilities f where f.id = o.facility_id and f.active)
          and exists (select from public.profiles p where p.clerk_user_id = v_intent.patient_id
            and p.application_role = 'patient' and not p.is_banned);
      v_fulfilled := found;
      if v_fulfilled then v_platform_credit := p_minor; end if;
    end if;
  end if;
  update oralyn_private.checkout_intents set state = case when v_fulfilled then 'paid' else 'review_required' end,
    validation_id = p_validation, settled_at = now(), assignment_id = v_assignment
    where id = v_intent.id returning * into v_intent;
  insert into oralyn_private.checkout_ledger(intent_id, gross_minor, doctor_minor, platform_minor, held_minor)
    values (v_intent.id, p_minor, v_doctor_credit, v_platform_credit,
            p_minor - v_doctor_credit - v_platform_credit);
  return oralyn_private.checkout_summary(v_intent);
end;
$$;

revoke all on function oralyn_private.checkout_enabled(text), oralyn_private.guard_paid_assignment(),
  oralyn_private.price_lab_order(), oralyn_private.guard_unpaid_lab_order(),
  oralyn_private.checkout_summary(oralyn_private.checkout_intents) from public, anon, authenticated;
revoke all on function public.sandbox_reserve_checkout(text,text,uuid,uuid,boolean,boolean,integer),
  public.sandbox_publish_checkout(uuid,text), public.sandbox_checkout_status(text,uuid),
  public.sandbox_callback_status(text,text),
  public.sandbox_settle_checkout(text,text,integer,text,boolean) from public, anon, authenticated;
grant execute on function public.sandbox_reserve_checkout(text,text,uuid,uuid,boolean,boolean,integer),
  public.sandbox_publish_checkout(uuid,text), public.sandbox_checkout_status(text,uuid),
  public.sandbox_callback_status(text,text),
  public.sandbox_settle_checkout(text,text,integer,text,boolean) to service_role;

commit;
