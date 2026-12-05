-- Run after migrations on a disposable development database.
begin;

insert into public.profiles (clerk_user_id, application_role)
values ('user_totpcheckadmin', 'admin'), ('user_totpcheckpatient', 'patient');

do $$
begin
  if has_table_privilege('authenticated', 'oralyn_private.admin_authenticators', 'select')
     or has_table_privilege('service_role', 'oralyn_private.admin_authenticators', 'select')
     or has_function_privilege('anon', 'public.admin_authenticator_state(text)', 'execute')
     or has_function_privilege('authenticated', 'public.admin_authenticator_attempt(text,uuid,bigint,text)', 'execute') then
    raise exception 'Authenticator records or RPC are reachable outside the expected boundary';
  end if;
end;
$$;

set local role service_role;
do $$
declare
  actor constant text := 'user_totpcheckadmin';
  factor constant uuid := 'ab010000-0000-4000-8000-000000000001';
  other_factor constant uuid := 'ab010000-0000-4000-8000-000000000002';
begin
  if public.admin_authenticator_state(actor) is not null then
    raise exception 'A new Admin unexpectedly has an Authenticator';
  end if;
  begin
    perform public.admin_authenticator_state('user_totpcheckpatient');
    raise exception 'A patient could use the Admin Authenticator RPC';
  exception when sqlstate 'PT403' then null;
  end;

  if public.admin_authenticator_attempt(actor, factor, 100, 'synthetic-ciphertext') <> 'accepted'
    or public.admin_authenticator_state(actor)->>'id' <> factor::text then
    raise exception 'Fresh Authenticator enrollment did not persist';
  end if;
  if public.admin_authenticator_attempt(actor, other_factor, 101, 'other-ciphertext') <> 'changed'
     or public.admin_authenticator_attempt(actor, factor, 100, null) <> 'invalid'
     or public.admin_authenticator_attempt(actor, other_factor, 101, null) <> 'changed' then
    raise exception 'A replacement, wrong factor, or replay was accepted';
  end if;
  for i in 1..4 loop
    if public.admin_authenticator_attempt(actor, factor, null, null) <> 'invalid' then
      raise exception 'An incorrect verification was accepted';
    end if;
  end loop;
  if public.admin_authenticator_attempt(actor, factor, 101, null) <> 'locked' then
    raise exception 'Attempt rate limit did not take effect';
  end if;
end;
$$;
reset role;

update oralyn_private.admin_authenticators set window_started_at = now() - interval '5 minutes'
where admin_reference = (select admin_reference from public.profiles where clerk_user_id = 'user_totpcheckadmin');
set local role service_role;
do $$
begin
  if public.admin_authenticator_attempt('user_totpcheckadmin', 'ab010000-0000-4000-8000-000000000001', 101, null)
       <> 'accepted' then
    raise exception 'A fresh code could not be used after the lock expired';
  end if;
end;
$$;
reset role;

rollback;
