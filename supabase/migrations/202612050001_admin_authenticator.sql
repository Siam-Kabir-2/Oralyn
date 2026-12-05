begin;

create table if not exists oralyn_private.admin_authenticators (
  admin_reference uuid primary key references public.profiles(admin_reference) on delete cascade,
  factor_id uuid,
  encrypted_secret text,
  last_step bigint not null default -1,
  failed_attempts integer not null default 0,
  window_started_at timestamptz not null default clock_timestamp(),
  check ((factor_id is null) = (encrypted_secret is null))
);
alter table oralyn_private.admin_authenticators enable row level security;
revoke all on oralyn_private.admin_authenticators from public, anon, authenticated, service_role;

create or replace function public.admin_authenticator_state(p_actor text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := oralyn_private.require_admin_reference(p_actor);
begin
  return (select jsonb_build_object('id', factor_id, 'secret', encrypted_secret)
    from oralyn_private.admin_authenticators where admin_reference = v_admin);
end;
$$;

create or replace function public.admin_authenticator_attempt(
  p_actor text, p_factor uuid, p_step bigint, p_new_secret text
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := oralyn_private.require_admin_reference(p_actor);
  v_row oralyn_private.admin_authenticators%rowtype;
  v_now timestamptz;
begin
  insert into oralyn_private.admin_authenticators (admin_reference) values (v_admin)
    on conflict (admin_reference) do nothing;
  select * into strict v_row from oralyn_private.admin_authenticators
    where admin_reference = v_admin for update;
  v_now := clock_timestamp();
  if v_row.window_started_at + interval '5 minutes' <= v_now then
    v_row.failed_attempts := 0;
    v_row.window_started_at := v_now;
  end if;
  if v_row.failed_attempts >= 5 then
    return 'locked';
  end if;
  if (p_new_secret is null and (v_row.factor_id is null or v_row.factor_id is distinct from p_factor))
      or (p_new_secret is not null and v_row.factor_id is not null) then
    return 'changed';
  end if;
  if p_step is null or p_step <= v_row.last_step then
    update oralyn_private.admin_authenticators set failed_attempts = v_row.failed_attempts + 1,
      window_started_at = v_row.window_started_at where admin_reference = v_admin;
    return 'invalid';
  end if;
  update oralyn_private.admin_authenticators set factor_id = p_factor,
    encrypted_secret = coalesce(p_new_secret, encrypted_secret), last_step = p_step,
    failed_attempts = 0, window_started_at = v_now where admin_reference = v_admin;
  return 'accepted';
end;
$$;

revoke all on function public.admin_authenticator_state(text),
  public.admin_authenticator_attempt(text, uuid, bigint, text) from public, anon, authenticated, service_role;
grant execute on function public.admin_authenticator_state(text),
  public.admin_authenticator_attempt(text, uuid, bigint, text) to service_role;

commit;
