begin;

create table oralyn_private.sandbox_withdrawals (
  id uuid primary key,
  doctor_id text not null references public.doctor_profiles(clerk_user_id),
  amount_minor integer not null check (amount_minor between 1000 and 50000000),
  state text not null default 'pending' check (state in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  operator_reference uuid,
  decided_at timestamptz,
  reason text check (char_length(reason) between 1 and 240),
  check ((state = 'pending') = (operator_reference is null and decided_at is null)),
  check (state <> 'rejected' or reason is not null)
);
create index sandbox_withdrawals_by_doctor on oralyn_private.sandbox_withdrawals(doctor_id, created_at desc, id);
create index sandbox_withdrawals_by_state on oralyn_private.sandbox_withdrawals(state, created_at desc, id);
revoke all on oralyn_private.sandbox_withdrawals from public, anon, authenticated, service_role;

create function oralyn_private.require_earnings_doctor(p_actor text)
returns void language plpgsql set search_path = '' as $$
begin
  if not exists (select from public.doctor_profiles d join public.profiles p using (clerk_user_id)
    where d.clerk_user_id = p_actor and d.verification_state = 'verified' and p.application_role = 'doctor'
    for share of p, d) then
    raise exception 'Verified doctor account required' using errcode = 'PT403';
  end if;
end;
$$;

create function oralyn_private.sandbox_doctor_balances(p_doctor text)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'earned_minor', e.total, 'available_minor', e.total - w.pending - w.approved,
    'pending_minor', w.pending, 'approved_minor', w.approved
  )
  from (select coalesce(sum(l.doctor_minor), 0) as total
        from oralyn_private.checkout_ledger l join oralyn_private.checkout_intents i on i.id = l.intent_id
        where i.doctor_id = p_doctor) e
  cross join (
    select coalesce(sum(amount_minor) filter (where state = 'pending'), 0) as pending,
           coalesce(sum(amount_minor) filter (where state = 'approved'), 0) as approved
    from oralyn_private.sandbox_withdrawals where doctor_id = p_doctor
  ) w;
$$;

create function public.sandbox_doctor_earnings(p_actor text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform oralyn_private.require_earnings_doctor(p_actor);
  return oralyn_private.sandbox_doctor_balances(p_actor) || jsonb_build_object('requests', coalesce((
    select jsonb_agg(item order by created_at desc, id)
    from (
      select to_jsonb(w) - array['doctor_id', 'operator_reference'] as item, w.created_at, w.id
      from oralyn_private.sandbox_withdrawals w where w.doctor_id = p_actor
      order by w.created_at desc, w.id limit 25
    ) latest
  ), '[]'::jsonb));
end;
$$;

create function public.sandbox_request_withdrawal(p_actor text, p_request uuid, p_amount integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_request oralyn_private.sandbox_withdrawals;
begin
  perform oralyn_private.require_earnings_doctor(p_actor);
  if p_request is null or p_amount is null or p_amount not between 1000 and 50000000 then
    raise exception 'Invalid sandbox withdrawal' using errcode = 'PT422';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_actor, 3936));
  select * into v_request from oralyn_private.sandbox_withdrawals where id = p_request;
  if not found then
    if (oralyn_private.sandbox_doctor_balances(p_actor)->>'available_minor')::bigint < p_amount then
      raise exception 'Insufficient sandbox earnings' using errcode = 'PT409';
    end if;
    insert into oralyn_private.sandbox_withdrawals(id, doctor_id, amount_minor)
    values (p_request, p_actor, p_amount) on conflict (id) do nothing;
    select * into strict v_request from oralyn_private.sandbox_withdrawals where id = p_request;
  end if;
  if v_request.doctor_id <> p_actor or v_request.amount_minor <> p_amount then
    raise exception 'Sandbox withdrawal request changed' using errcode = 'PT409';
  end if;
  return jsonb_build_object('id', v_request.id, 'state', v_request.state);
end;
$$;

create function public.sandbox_admin_finance(p_actor text, p_offset integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_entries jsonb;
  v_totals jsonb;
begin
  perform oralyn_private.require_admin_reference(p_actor);
  if p_offset is null or p_offset < 0 then raise exception 'Invalid offset' using errcode = 'PT422'; end if;
  select jsonb_build_object('gross_minor', coalesce(sum(gross_minor), 0),
    'doctor_minor', coalesce(sum(doctor_minor), 0), 'platform_minor', coalesce(sum(platform_minor), 0),
    'held_minor', coalesce(sum(held_minor), 0)) into v_totals from oralyn_private.checkout_ledger;
  select coalesce(jsonb_agg(item order by (state <> 'pending'), created_at desc, id), '[]'::jsonb)
    into v_entries from (
      select to_jsonb(w) - 'doctor_id' || jsonb_build_object('doctor_name', d.display_name) as item,
        w.state, w.created_at, w.id from oralyn_private.sandbox_withdrawals w
        join public.doctor_profiles d on d.clerk_user_id = w.doctor_id
        order by (w.state <> 'pending'), w.created_at desc, w.id limit 26 offset p_offset
    ) latest;
  return v_totals || jsonb_build_object('requests', v_entries - 25, 'has_more', jsonb_array_length(v_entries) > 25);
end;
$$;

create function public.sandbox_resolve_withdrawal(p_actor text, p_request uuid, p_state text, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_operator uuid := oralyn_private.require_admin_reference(p_actor);
  v_reason text := nullif(trim(p_reason), '');
  v_request oralyn_private.sandbox_withdrawals;
begin
  if p_state is null or p_state not in ('approved', 'rejected') or char_length(v_reason) > 240
    or (p_state = 'rejected' and v_reason is null) then
    raise exception 'Invalid sandbox withdrawal decision' using errcode = 'PT422';
  end if;
  select * into v_request from oralyn_private.sandbox_withdrawals where id = p_request for update;
  if not found then raise exception 'Sandbox withdrawal unavailable' using errcode = 'PT404'; end if;
  if v_request.state = 'pending' then
    update oralyn_private.sandbox_withdrawals set state = p_state, operator_reference = v_operator,
      decided_at = now(), reason = v_reason where id = p_request returning * into v_request;
  elsif v_request.state <> p_state or v_request.reason is distinct from v_reason then
    raise exception 'Sandbox withdrawal already decided' using errcode = 'PT409';
  end if;
  return jsonb_build_object('id', v_request.id, 'state', v_request.state);
end;
$$;

revoke all on function oralyn_private.require_earnings_doctor(text), oralyn_private.sandbox_doctor_balances(text),
  public.sandbox_doctor_earnings(text), public.sandbox_request_withdrawal(text,uuid,integer),
  public.sandbox_admin_finance(text,integer), public.sandbox_resolve_withdrawal(text,uuid,text,text)
  from public, anon, authenticated;
grant execute on function public.sandbox_doctor_earnings(text), public.sandbox_request_withdrawal(text,uuid,integer),
  public.sandbox_admin_finance(text,integer), public.sandbox_resolve_withdrawal(text,uuid,text,text)
  to service_role;

commit;
