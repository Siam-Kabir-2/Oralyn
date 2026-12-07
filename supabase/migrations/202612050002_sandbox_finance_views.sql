begin;

create or replace function public.sandbox_admin_finance_page(
  p_actor text, p_section text, p_filter text, p_offset integer
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_rows jsonb;
begin
  perform oralyn_private.require_admin_reference(p_actor);
  if p_offset is null or p_offset < 0 or p_section is null or p_filter is null then
    raise exception 'Invalid finance page' using errcode = 'PT422';
  end if;

  if p_section = 'balances' and p_filter = 'all' then
    with earnings as (
      select i.doctor_id, sum(l.doctor_minor) as earned_minor
      from oralyn_private.checkout_ledger l
      join oralyn_private.checkout_intents i on i.id = l.intent_id
      group by i.doctor_id
      having sum(l.doctor_minor) > 0
    ), withdrawals as (
      select doctor_id, sum(amount_minor) filter (where state = 'pending') as pending_minor,
        sum(amount_minor) filter (where state = 'approved') as approved_minor
      from oralyn_private.sandbox_withdrawals group by doctor_id
    )
    select coalesce(jsonb_agg(to_jsonb(row_data) order by available_minor desc, doctor_name, id), '[]'::jsonb)
      into v_rows from (
        select d.directory_id as id, d.display_name as doctor_name, e.earned_minor,
          coalesce(w.pending_minor, 0) as pending_minor, coalesce(w.approved_minor, 0) as approved_minor,
          e.earned_minor - coalesce(w.pending_minor, 0) - coalesce(w.approved_minor, 0) as available_minor
        from earnings e join public.doctor_profiles d on d.clerk_user_id = e.doctor_id
        left join withdrawals w on w.doctor_id = e.doctor_id
        order by available_minor desc, doctor_name, id limit 26 offset p_offset
      ) row_data;
  elsif p_section = 'withdrawals' and p_filter in ('all', 'pending', 'approved', 'rejected') then
    select coalesce(jsonb_agg(to_jsonb(row_data) order by (state <> 'pending'), created_at desc, id), '[]'::jsonb)
      into v_rows from (
        select w.id, d.display_name as doctor_name, w.amount_minor, w.state, w.created_at,
          w.operator_reference, w.decided_at, w.reason
        from oralyn_private.sandbox_withdrawals w
        join public.doctor_profiles d on d.clerk_user_id = w.doctor_id
        where p_filter = 'all' or w.state = p_filter
        order by (w.state <> 'pending'), w.created_at desc, w.id limit 26 offset p_offset
      ) row_data;
  elsif p_section = 'ledger' and p_filter in ('all', 'consultation', 'lab', 'held') then
    select coalesce(jsonb_agg(to_jsonb(row_data) order by created_at desc, id), '[]'::jsonb)
      into v_rows from (
        select i.id, i.kind, i.state, l.created_at, d.display_name as doctor_name,
          l.gross_minor, l.doctor_minor, l.platform_minor, l.held_minor
        from oralyn_private.checkout_ledger l
        join oralyn_private.checkout_intents i on i.id = l.intent_id
        join public.doctor_profiles d on d.clerk_user_id = i.doctor_id
        where p_filter = 'all' or i.kind = p_filter or (p_filter = 'held' and l.held_minor > 0)
        order by l.created_at desc, i.id limit 26 offset p_offset
      ) row_data;
  else
    raise exception 'Invalid finance filter' using errcode = 'PT422';
  end if;

  return jsonb_build_object('items', v_rows - 25, 'has_more', jsonb_array_length(v_rows) > 25);
end;
$$;

revoke all on function public.sandbox_admin_finance_page(text,text,text,integer) from public, anon, authenticated;
grant execute on function public.sandbox_admin_finance_page(text,text,text,integer) to service_role;

commit;
