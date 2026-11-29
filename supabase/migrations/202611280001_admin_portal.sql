begin;

alter table public.profiles
  add column admin_reference uuid not null default gen_random_uuid() unique,
  add column if not exists is_banned boolean not null default false;

alter table public.doctor_profiles
  add column consultation_fee_minor integer
    check (consultation_fee_minor >= 0);

create table public.admin_audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_reference uuid not null,
  target_reference uuid not null,
  event_kind text not null check (event_kind in (
    'doctor_approved', 'doctor_rejected', 'doctor_suspended', 'doctor_reinstated',
    'patient_banned', 'patient_unbanned', 'doctor_fee_updated'
  )),
  reason text check (reason is null or char_length(reason) between 1 and 240),
  consultation_fee_minor integer check (consultation_fee_minor >= 0),
  created_at timestamptz not null default now()
);

create index admin_audit_events_recent on public.admin_audit_events(created_at desc, id);
alter table public.admin_audit_events enable row level security;
revoke all on public.admin_audit_events from public, anon, authenticated, service_role;
grant select, insert on public.admin_audit_events to service_role;

create function oralyn_private.require_admin_reference(p_actor_id text)
returns uuid language plpgsql set search_path = '' as $$
declare
  v_reference uuid;
begin
  select p.admin_reference into v_reference from public.profiles p
    where p.clerk_user_id = p_actor_id and p.application_role = 'admin'
    for share;
  if not found then
    raise exception 'Admin account required' using errcode = 'PT403';
  end if;
  return v_reference;
end;
$$;
revoke all on function oralyn_private.require_admin_reference(text)
  from public, anon, authenticated;
grant execute on function oralyn_private.require_admin_reference(text) to service_role;

-- Cover both review RPCs and the service-role screening writer in one place.
-- A shared profile lock orders new writes against a concurrent ban.
create function oralyn_private.require_unrestricted_patient_write()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform 1 from public.profiles p
    where p.clerk_user_id = new.patient_id and not p.is_banned
    for share;
  if not found then
    raise exception 'Patient account is restricted' using errcode = 'PT403';
  end if;
  return new;
end;
$$;
revoke all on function oralyn_private.require_unrestricted_patient_write()
  from public, anon, authenticated;

create trigger screenings_check_patient_restriction
  before insert on public.screenings
  for each row execute function oralyn_private.require_unrestricted_patient_write();
create trigger review_requests_check_patient_restriction
  before insert on public.review_requests
  for each row execute function oralyn_private.require_unrestricted_patient_write();

create function public.admin_change_doctor_verification(
  p_actor_id text, p_directory_id uuid, p_expected_updated_at timestamptz,
  p_state text, p_reason text
) returns void language plpgsql set search_path = '' as $$
declare
  v_actor uuid := oralyn_private.require_admin_reference(p_actor_id);
  v_doctor public.doctor_profiles%rowtype;
  v_event text;
  v_reason text := nullif(trim(p_reason), '');
begin
  select d.* into v_doctor from public.doctor_profiles d
    join public.profiles p on p.clerk_user_id = d.clerk_user_id
    where d.directory_id = p_directory_id and p.application_role = 'doctor'
    for update of d;
  if not found then
    raise exception 'Doctor not found' using errcode = 'PT404';
  end if;
  if v_doctor.updated_at is distinct from p_expected_updated_at then
    raise exception 'Doctor profile changed' using errcode = 'PT409';
  end if;

  v_event := case
    when v_doctor.verification_state = 'pending' and p_state = 'verified' then 'doctor_approved'
    when v_doctor.verification_state = 'pending' and p_state = 'rejected' then 'doctor_rejected'
    when v_doctor.verification_state = 'verified' and p_state = 'suspended' then 'doctor_suspended'
    when v_doctor.verification_state = 'suspended' and p_state = 'verified' then 'doctor_reinstated'
  end;
  if v_event is null then
    raise exception 'Verification transition is unavailable' using errcode = 'PT409';
  end if;
  if p_state in ('suspended', 'rejected') and v_reason is null then
    raise exception 'An administrative reason is required' using errcode = 'PT422';
  end if;
  perform public.set_doctor_verification(v_doctor.clerk_user_id, p_state, p_actor_id);
  insert into public.admin_audit_events(actor_reference, target_reference, event_kind, reason)
    values (v_actor, p_directory_id, v_event, v_reason);
end;
$$;

create function public.admin_change_patient_restriction(
  p_actor_id text, p_reference uuid, p_expected_updated_at timestamptz,
  p_banned boolean, p_reason text
) returns void language plpgsql set search_path = '' as $$
declare
  v_actor uuid := oralyn_private.require_admin_reference(p_actor_id);
  v_patient public.profiles%rowtype;
  v_reason text := nullif(trim(p_reason), '');
begin
  select p.* into v_patient from public.profiles p
    where p.admin_reference = p_reference and p.application_role = 'patient'
    for update;
  if not found then
    raise exception 'Patient not found' using errcode = 'PT404';
  end if;
  if v_patient.updated_at is distinct from p_expected_updated_at then
    raise exception 'Patient profile changed' using errcode = 'PT409';
  end if;
  if v_patient.is_banned = p_banned then return; end if;
  if p_banned and v_reason is null then
    raise exception 'An administrative reason is required' using errcode = 'PT422';
  end if;
  update public.profiles set is_banned = p_banned
    where clerk_user_id = v_patient.clerk_user_id;
  insert into public.admin_audit_events(actor_reference, target_reference, event_kind, reason)
    values (v_actor, p_reference, case when p_banned then 'patient_banned' else 'patient_unbanned' end, v_reason);
end;
$$;

create function public.admin_change_doctor_fee(
  p_actor_id text, p_directory_id uuid, p_expected_updated_at timestamptz, p_fee_minor integer
) returns void language plpgsql set search_path = '' as $$
declare
  v_actor uuid := oralyn_private.require_admin_reference(p_actor_id);
  v_doctor public.doctor_profiles%rowtype;
begin
  select d.* into v_doctor from public.doctor_profiles d
    join public.profiles p on p.clerk_user_id = d.clerk_user_id
    where d.directory_id = p_directory_id and p.application_role = 'doctor'
    for update of d;
  if not found then
    raise exception 'Doctor not found' using errcode = 'PT404';
  end if;
  if v_doctor.updated_at is distinct from p_expected_updated_at then
    raise exception 'Doctor profile changed' using errcode = 'PT409';
  end if;
  if v_doctor.consultation_fee_minor is not distinct from p_fee_minor then return; end if;
  update public.doctor_profiles set consultation_fee_minor = p_fee_minor
    where clerk_user_id = v_doctor.clerk_user_id;
  insert into public.admin_audit_events(actor_reference, target_reference, event_kind, consultation_fee_minor)
    values (v_actor, p_directory_id, 'doctor_fee_updated', p_fee_minor);
end;
$$;

revoke all on function public.admin_change_doctor_verification(text,uuid,timestamptz,text,text),
  public.admin_change_patient_restriction(text,uuid,timestamptz,boolean,text),
  public.admin_change_doctor_fee(text,uuid,timestamptz,integer)
  from public, anon, authenticated;
grant execute on function public.admin_change_doctor_verification(text,uuid,timestamptz,text,text),
  public.admin_change_patient_restriction(text,uuid,timestamptz,boolean,text),
  public.admin_change_doctor_fee(text,uuid,timestamptz,integer)
  to service_role;

commit;
