-- Keep existing unpriced Lab orders available when sandbox checkout is enabled.
create or replace function oralyn_private.price_lab_order()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
  v_total bigint;
begin
  if not oralyn_private.checkout_enabled('lab') then return new; end if;

  select count(t.checkout_price_minor), sum(t.checkout_price_minor)::bigint into v_count, v_total
    from jsonb_array_elements(new.tests) entry
    join oralyn_private.lab_test_catalog t on t.code = entry->>'code';

  -- Unpriced orders still follow the existing Lab workflow.
  if v_count = 0 then return new; end if;
  if v_count <> jsonb_array_length(new.tests) or v_total not between 1000 and 50000000 then
    raise exception 'Lab checkout pricing is unavailable' using errcode = 'PT422';
  end if;

  new.checkout_amount_minor := v_total;
  return new;
end;
$$;
