-- Synthetic, rollback-only tests for sandbox checkout and withdrawals.
begin;

insert into public.profiles(clerk_user_id, application_role) values
  ('user_paymentpatient', 'patient'), ('user_paymentother', 'patient'),
  ('user_paymentdoctor', 'doctor'), ('user_paymentlab', 'lab_staff');
insert into public.profiles(clerk_user_id, application_role, admin_reference)
values ('user_paymentadmin', 'admin', '94000000-0000-4000-8000-000000000006');
insert into public.doctor_profiles(clerk_user_id, directory_id, display_name, specialization,
    qualification, registration_reference, verification_state, verified_at, verified_by, consultation_fee_minor)
values ('user_paymentdoctor', '94000000-0000-4000-8000-000000000001', 'Synthetic Doctor',
    'QA', 'QA', 'QA-425', 'verified', now(), 'qa', 52751);
insert into public.screenings(id, patient_id, idempotency_key)
values ('94000000-0000-4000-8000-000000000002', 'user_paymentpatient', 'sandbox-payment-test-one');
insert into oralyn_private.lab_facilities(id, name)
values ('94000000-0000-4000-8000-000000000003', 'Synthetic Lab');
insert into oralyn_private.lab_staff_memberships(facility_id, clerk_user_id, display_name)
values ('94000000-0000-4000-8000-000000000003', 'user_paymentlab', 'Synthetic Reporter');
update oralyn_private.checkout_settings set enabled = true;
update oralyn_private.lab_test_catalog set checkout_price_minor = 120050 where code = 'CYTO_EXFOL';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"user_paymentpatient","role":"authenticated"}', true);
do $$ begin
  if has_function_privilege('authenticated', 'public.sandbox_settle_checkout(text,text,integer,text,boolean)', 'execute') then
    raise exception 'The patient can directly settle payments';
  end if;
  begin
    perform public.request_and_assign_doctor('94000000-0000-4000-8000-000000000002',
      '94000000-0000-4000-8000-000000000001');
    raise exception 'Paid consultation assigned before payment';
  exception when sqlstate 'PT402' then null;
  end;
end; $$;
reset role;

set local role service_role;
do $$
declare
  v_case constant uuid := '94000000-0000-4000-8000-000000000002';
  v_doc constant uuid := '94000000-0000-4000-8000-000000000001';
  v_quote jsonb;
  v_intent jsonb;
  v_replay jsonb;
  v_tran text;
begin
  begin
    perform public.sandbox_reserve_checkout('user_paymentother', 'consultation', v_case, v_doc, true, false, 52751);
    raise exception 'Another patient could initialize the checkout';
  exception when sqlstate 'PT404' then null;
  end;
  v_quote := public.sandbox_reserve_checkout('user_paymentpatient', 'consultation', v_case, v_doc, false, true, null);
  if v_quote->>'amount_minor' <> '52751' then raise exception 'Quote did not use doctor fee'; end if;
  begin
    perform public.sandbox_reserve_checkout('user_paymentpatient', 'consultation', v_case, v_doc, true, false, 52000);
    raise exception 'Changed price was accepted';
  exception when sqlstate 'PT409' then null;
  end;
  v_intent := public.sandbox_reserve_checkout('user_paymentpatient', 'consultation', v_case, v_doc, true, false, 52751);
  v_replay := public.sandbox_reserve_checkout('user_paymentpatient', 'consultation', v_case, v_doc, true, false, 52751);
  if v_intent->>'id' <> v_replay->>'id' or v_replay->>'created' <> 'false' then
    raise exception 'Checkout retry reserved another transaction';
  end if;
  begin
    perform public.begin_screening_delete(v_case, 'user_paymentpatient');
    raise exception 'A screening with a pending checkout entered deletion';
  exception when foreign_key_violation then null;
  end;
  v_tran := v_intent->>'transaction_id';
  if public.sandbox_callback_status(v_tran, 'fixture-val-one') is not null then
    raise exception 'An unsettled payment had a receipt';
  end if;
  perform public.sandbox_publish_checkout((v_intent->>'id')::uuid, 'https://sandbox.sslcommerz.com/checkout');
  begin
    perform public.sandbox_settle_checkout(v_tran, 'fixture-val-one', 52750, 'BDT', false);
    raise exception 'Invalid amount credited the ledger';
  exception when sqlstate 'PT422' then null;
  end;
  if public.sandbox_settle_checkout(v_tran, 'fixture-val-one', 52751, 'BDT', false)->>'state' <> 'paid'
     or public.sandbox_settle_checkout(v_tran, 'fixture-val-one', 52751, 'BDT', false)->>'state' <> 'paid'
     or public.sandbox_callback_status(v_tran, 'fixture-val-one')->>'state' <> 'paid' then
    raise exception 'Valid settlement or its retry failed';
  end if;
end;
$$;
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"user_paymentdoctor","role":"authenticated"}', true);
do $$ begin
  perform public.care_order_lab(
    (select id from public.case_assignments where doctor_id = 'user_paymentdoctor'),
    '94000000-0000-4000-8000-000000000004', '94000000-0000-4000-8000-000000000003',
    array['CYTO_EXFOL'], 'Synthetic notes');
  perform public.care_order_lab(
    (select id from public.case_assignments where doctor_id = 'user_paymentdoctor'),
    '94000000-0000-4000-8000-000000000005', '94000000-0000-4000-8000-000000000003',
    array['CYTO_EXFOL'], 'Synthetic notes');
end; $$;
select set_config('request.jwt.claims', '{"sub":"user_paymentlab","role":"authenticated"}', true);
do $$ begin
  if jsonb_array_length(public.care_lab_queue(null, 25, 0)->'items') <> 0 then
    raise exception 'Unpaid lab order reached the queue';
  end if;
  begin
    perform public.care_update_lab_order('94000000-0000-4000-8000-000000000004', null, null);
    raise exception 'An unpaid lab order started';
  exception when sqlstate 'PT402' then null;
  end;
end; $$;
reset role;
update oralyn_private.lab_test_catalog set checkout_price_minor = 190000 where code = 'CYTO_EXFOL';

set local role service_role;
do $$ declare v_intent jsonb; begin
  v_intent := public.sandbox_reserve_checkout('user_paymentpatient', 'lab',
    '94000000-0000-4000-8000-000000000004', null, false, false, 120050);
  if v_intent->>'amount_minor' <> '120050' then raise exception 'Lab order price was not snapshotted'; end if;
  if public.sandbox_settle_checkout(v_intent->>'transaction_id', 'fixture-val-two', 120050, 'BDT', true)->>'state'
     <> 'review_required' then raise exception 'High risk payment was not held'; end if;
  v_intent := public.sandbox_reserve_checkout('user_paymentpatient', 'lab',
    '94000000-0000-4000-8000-000000000005', null, false, false, 120050);
  if public.sandbox_settle_checkout(v_intent->>'transaction_id', 'fixture-val-three', 120050, 'BDT', false)->>'state'
     <> 'paid' then raise exception 'Verified lab payment did not settle'; end if;
end; $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"user_paymentlab","role":"authenticated"}', true);
do $$ begin
  if (public.care_lab_queue('ordered', 25, 0)#>>'{items,0,id}') is distinct from '94000000-0000-4000-8000-000000000005' then
    raise exception 'Paid order did not reach the lab queue';
  end if;
  perform public.care_update_lab_order('94000000-0000-4000-8000-000000000005', null, null);
end; $$;
reset role;

do $$ begin
  if (select count(*) from oralyn_private.checkout_ledger
      join oralyn_private.checkout_intents i on id = intent_id where i.patient_id = 'user_paymentpatient') <> 3
     or (select count(*) from public.case_assignments where doctor_id = 'user_paymentdoctor') <> 1
     or not exists (select from oralyn_private.checkout_ledger l join oralyn_private.checkout_intents i on i.id = l.intent_id
                    where i.validation_id = 'fixture-val-one' and l.doctor_minor = 42200 and l.platform_minor = 10551)
     or not exists (select from oralyn_private.checkout_ledger l join oralyn_private.checkout_intents i on i.id = l.intent_id
                    where i.validation_id = 'fixture-val-two' and l.held_minor = 120050)
     or not exists (select from oralyn_private.checkout_ledger l join oralyn_private.checkout_intents i on i.id = l.intent_id
                    where i.validation_id = 'fixture-val-three' and l.platform_minor = 120050)
     or (select paid_at from oralyn_private.lab_orders where id = '94000000-0000-4000-8000-000000000004') is not null then
    raise exception 'Payment ledger did not balance, fulfillment duplicated, or a held payment unlocked a lab order';
  end if;
end; $$;

set local role service_role;
do $$
declare
  v_request uuid := '94000000-0000-4000-8000-000000000007';
  v_second uuid := '94000000-0000-4000-8000-000000000008';
  v_account jsonb;
  v_admin jsonb;
  v_page jsonb;
begin
  if has_function_privilege('authenticated', 'public.sandbox_admin_finance(text,integer)', 'execute')
    or has_function_privilege('authenticated', 'public.sandbox_request_withdrawal(text,uuid,integer)', 'execute') then
    raise exception 'A browser session received direct finance RPC access';
  end if;
  begin
    perform public.sandbox_doctor_earnings('user_paymentpatient');
    raise exception 'Patient read doctor earnings';
  exception when sqlstate 'PT403' then null;
  end;
  begin
    perform public.sandbox_admin_finance('user_paymentdoctor', 0);
    raise exception 'Doctor read admin finance';
  exception when sqlstate 'PT403' then null;
  end;
  if public.sandbox_doctor_earnings('user_paymentdoctor')->>'available_minor' is distinct from '42200' then
    raise exception 'Only settled consultation earnings should be available';
  end if;
  if public.sandbox_request_withdrawal('user_paymentdoctor', v_request, 30000)
      is distinct from public.sandbox_request_withdrawal('user_paymentdoctor', v_request, 30000) then
    raise exception 'Withdrawal request retries diverged';
  end if;
  begin
    perform public.sandbox_request_withdrawal('user_paymentdoctor', v_request, 29000);
    raise exception 'A retry could change the amount';
  exception when sqlstate 'PT409' then null;
  end;
  begin
    perform public.sandbox_request_withdrawal('user_paymentdoctor', v_second, 12201);
    raise exception 'Pending credits failed to reserve the balance';
  exception when sqlstate 'PT409' then null;
  end;
  begin
    perform public.sandbox_resolve_withdrawal('user_paymentdoctor', v_request, 'approved', null);
    raise exception 'Doctor approved a request';
  exception when sqlstate 'PT403' then null;
  end;
  begin
    perform public.sandbox_resolve_withdrawal('user_paymentadmin', v_request, 'rejected', '  ');
    raise exception 'Rejection without a reason was accepted';
  exception when sqlstate 'PT422' then null;
  end;
  perform public.sandbox_resolve_withdrawal('user_paymentadmin', v_request, 'rejected', 'Synthetic decision');
  if public.sandbox_doctor_earnings('user_paymentdoctor')->>'available_minor' is distinct from '42200' then
    raise exception 'Rejection did not release reserved credits';
  end if;
  perform public.sandbox_request_withdrawal('user_paymentdoctor', v_second, 42200);
  perform public.sandbox_resolve_withdrawal('user_paymentadmin', v_second, 'approved', null);
  if public.sandbox_resolve_withdrawal('user_paymentadmin', v_second, 'approved', null)->>'state'
      is distinct from 'approved' then
    raise exception 'Approval retry did not return the same result';
  end if;
  begin
    perform public.sandbox_resolve_withdrawal('user_paymentadmin', v_second, 'rejected', 'Changed decision');
    raise exception 'Approved decision changed';
  exception when sqlstate 'PT409' then null;
  end;
  v_account := public.sandbox_doctor_earnings('user_paymentdoctor');
  v_admin := public.sandbox_admin_finance('user_paymentadmin', 0);
  if v_account->>'available_minor' is distinct from '0'
     or v_account->>'approved_minor' is distinct from '42200'
     or v_account->>'pending_minor' is distinct from '0'
     or v_account#>'{requests,0,operator_reference}' is not null
     or v_admin->>'held_minor' is distinct from '120050'
     or not exists (
       select 1 from jsonb_array_elements(v_admin->'requests') entry
       where entry->>'id' = v_second::text and entry->>'doctor_name' = 'Synthetic Doctor'
         and entry->>'operator_reference' = '94000000-0000-4000-8000-000000000006'
     ) then
    raise exception 'Displayed balances or admin decision record are incorrect';
  end if;
  begin
    perform public.sandbox_admin_finance_page('user_paymentdoctor', 'ledger', 'all', 0);
    raise exception 'Doctor read an Admin finance page';
  exception when sqlstate 'PT403' then null;
  end;
  v_page := public.sandbox_admin_finance_page('user_paymentadmin', 'balances', 'all', 0);
  if v_page#>>'{items,0,earned_minor}' is distinct from '42200'
     or v_page#>>'{items,0,available_minor}' is distinct from '0'
     or v_page#>>'{items,0,approved_minor}' is distinct from '42200'
     or v_page#>>'{items,0,doctor_name}' is distinct from 'Synthetic Doctor' then
    raise exception 'Admin doctor balances do not match earnings and withdrawals';
  end if;
  v_page := public.sandbox_admin_finance_page('user_paymentadmin', 'withdrawals', 'rejected', 0);
  if jsonb_array_length(v_page->'items') <> 1 or v_page#>>'{items,0,id}' is distinct from v_request::text then
    raise exception 'Withdrawal status filter did not isolate rejected requests';
  end if;
  v_page := public.sandbox_admin_finance_page('user_paymentadmin', 'ledger', 'held', 0);
  if jsonb_array_length(v_page->'items') <> 1 or v_page#>>'{items,0,held_minor}' is distinct from '120050'
     or v_page#>'{items,0,validation_id}' is not null then
    raise exception 'Ledger filter exposed incorrect transactions or fields';
  end if;
end;
$$;
reset role;

rollback;
