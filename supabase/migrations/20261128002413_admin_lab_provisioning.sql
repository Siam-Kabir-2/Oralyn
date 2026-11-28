begin;

alter table oralyn_private.lab_staff_memberships
  add column id uuid not null default gen_random_uuid() unique;
create index patient_profiles_verified_email_lookup
  on public.patient_profiles (lower(verified_email)) where verified_email is not null;

alter table public.admin_audit_events drop constraint admin_audit_events_event_kind_check;
alter table public.admin_audit_events add constraint admin_audit_events_event_kind_check
  check (event_kind in ('doctor_approved', 'doctor_rejected', 'doctor_suspended', 'doctor_reinstated',
    'patient_banned', 'patient_unbanned', 'doctor_fee_updated',
    'lab_facility_created', 'lab_staff_assigned', 'lab_staff_removed'));

-- Serialize first-time Lab assignment with patient writes using the same profile row lock.
create or replace function oralyn_private.require_unrestricted_patient_write()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform 1 from public.profiles p
    where p.clerk_user_id = new.patient_id and p.application_role = 'patient' and not p.is_banned
    for share;
  if not found then
    raise exception 'Patient account is restricted' using errcode = 'PT403';
  end if;
  return new;
end;
$$;

create function oralyn_private.check_lab_staff_candidate(p_clerk_id text, p_role text, p_banned boolean)
returns void language plpgsql stable set search_path = '' as $$
begin
  if p_banned or p_role not in ('patient', 'lab_staff')
    or (p_role = 'patient' and (
      exists (select 1 from public.screenings where patient_id = p_clerk_id)
      or exists (select 1 from public.doctor_profiles where clerk_user_id = p_clerk_id)
    )) then
    raise exception 'Use a dedicated Lab account' using errcode = 'PT409';
  end if;
end;
$$;

create function public.admin_list_labs(p_actor_id text, p_limit integer, p_offset integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform oralyn_private.require_admin_reference(p_actor_id);
  if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset < 0 then
    raise exception 'Invalid page' using errcode = 'PT422';
  end if;
  return coalesce((select jsonb_agg(to_jsonb(row) order by row.name, row.id)
    from (select f.id, f.name, f.active from oralyn_private.lab_facilities f
          order by f.name, f.id limit p_limit + 1 offset p_offset) row), '[]'::jsonb);
end;
$$;

create function public.admin_list_lab_staff(p_actor_id text, p_facility uuid, p_limit integer, p_offset integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform oralyn_private.require_admin_reference(p_actor_id);
  if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset < 0 then
    raise exception 'Invalid page' using errcode = 'PT422';
  end if;
  if not exists (select from oralyn_private.lab_facilities where id = p_facility) then
    raise exception 'Lab facility unavailable' using errcode = 'PT404';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(row) order by row.display_name, row.id)
    from (
      select m.id, m.display_name, pp.verified_email
      from oralyn_private.lab_staff_memberships m
      left join public.patient_profiles pp using (clerk_user_id)
      where m.facility_id = p_facility and m.active
      order by m.display_name, m.id limit p_limit + 1 offset p_offset
    ) row
  ), '[]'::jsonb);
end;
$$;

create function public.admin_create_lab(p_actor_id text, p_facility uuid, p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := oralyn_private.require_admin_reference(p_actor_id);
  v_name text := nullif(trim(p_name), '');
begin
  if p_facility is null or v_name is null or char_length(v_name) > 160 then
    raise exception 'Invalid Lab facility' using errcode = 'PT422';
  end if;
  insert into oralyn_private.lab_facilities(id, name) values (p_facility, v_name)
    on conflict (id) do nothing;
  if found then
    insert into public.admin_audit_events(actor_reference, target_reference, event_kind)
      values (v_actor, p_facility, 'lab_facility_created');
  elsif not exists (select from oralyn_private.lab_facilities where id = p_facility and name = v_name) then
    raise exception 'Lab facility request conflicts' using errcode = 'PT409';
  end if;
  return p_facility;
end;
$$;

create function public.admin_find_lab_staff(p_actor_id text, p_email text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(trim(p_email));
  v_account record;
begin
  perform oralyn_private.require_admin_reference(p_actor_id);
  select p.clerk_user_id, p.admin_reference as reference, p.application_role, p.is_banned,
         pp.display_name, pp.verified_email
    into v_account
    from public.patient_profiles pp join public.profiles p using (clerk_user_id)
    where lower(pp.verified_email) = v_email
    limit 1;
  if not found then raise exception 'Account unavailable' using errcode = 'PT404'; end if;
  if exists (select from public.patient_profiles pp
    where lower(pp.verified_email) = v_email and pp.clerk_user_id <> v_account.clerk_user_id) then
    raise exception 'Email does not identify one account' using errcode = 'PT409';
  end if;
  perform oralyn_private.check_lab_staff_candidate(v_account.clerk_user_id, v_account.application_role, v_account.is_banned);
  return to_jsonb(v_account) - array['application_role', 'is_banned'];
end;
$$;

create function public.admin_assign_lab_staff(
  p_actor_id text, p_facility uuid, p_reference uuid, p_email text, p_display_name text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := oralyn_private.require_admin_reference(p_actor_id);
  v_name text := nullif(trim(p_display_name), '');
  v_profile public.profiles%rowtype;
  v_membership uuid;
begin
  if v_name is null or char_length(v_name) > 160 then
    raise exception 'Reporter name required' using errcode = 'PT422';
  end if;
  perform 1 from oralyn_private.lab_facilities where id = p_facility and active for share;
  if not found then raise exception 'Lab facility unavailable' using errcode = 'PT404'; end if;
  select p.* into v_profile from public.profiles p
    join public.patient_profiles pp using (clerk_user_id)
    where p.admin_reference = p_reference and lower(pp.verified_email) = lower(trim(p_email))
    for no key update of p for share of pp;
  if not found then raise exception 'Account changed' using errcode = 'PT409'; end if;
  perform oralyn_private.check_lab_staff_candidate(v_profile.clerk_user_id, v_profile.application_role, v_profile.is_banned);
  if v_profile.application_role = 'patient' then
    update public.profiles set application_role = 'lab_staff' where clerk_user_id = v_profile.clerk_user_id;
  end if;
  insert into oralyn_private.lab_staff_memberships as m(facility_id, clerk_user_id, display_name)
    values (p_facility, v_profile.clerk_user_id, v_name)
    on conflict (facility_id, clerk_user_id)
    do update set display_name = excluded.display_name, active = true where not m.active
    returning id into v_membership;
  if found then
    insert into public.admin_audit_events(actor_reference, target_reference, event_kind)
      values (v_actor, v_membership, 'lab_staff_assigned');
  end if;
end;
$$;

create function public.admin_remove_lab_staff(p_actor_id text, p_facility uuid, p_membership uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := oralyn_private.require_admin_reference(p_actor_id);
  v_reason text := nullif(trim(p_reason), '');
begin
  if v_reason is null or char_length(v_reason) > 240 then
    raise exception 'Removal reason required' using errcode = 'PT422';
  end if;
  update oralyn_private.lab_staff_memberships set active = false
    where facility_id = p_facility and id = p_membership and active;
  if found then
    insert into public.admin_audit_events(actor_reference, target_reference, event_kind, reason)
      values (v_actor, p_membership, 'lab_staff_removed', v_reason);
  elsif not exists (select from oralyn_private.lab_staff_memberships where facility_id = p_facility and id = p_membership) then
    raise exception 'Lab membership unavailable' using errcode = 'PT404';
  end if;
end;
$$;

revoke all on function oralyn_private.check_lab_staff_candidate(text, text, boolean)
  from public, anon, authenticated, service_role;
revoke all on function public.admin_list_labs(text, integer, integer),
  public.admin_list_lab_staff(text, uuid, integer, integer), public.admin_create_lab(text, uuid, text),
  public.admin_find_lab_staff(text, text), public.admin_assign_lab_staff(text, uuid, uuid, text, text),
  public.admin_remove_lab_staff(text, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.admin_list_labs(text, integer, integer),
  public.admin_list_lab_staff(text, uuid, integer, integer), public.admin_create_lab(text, uuid, text),
  public.admin_find_lab_staff(text, text), public.admin_assign_lab_staff(text, uuid, uuid, text, text),
  public.admin_remove_lab_staff(text, uuid, uuid, text) to service_role;

commit;
