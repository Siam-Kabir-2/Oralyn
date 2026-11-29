begin;

-- The same catalog drives referrals and the Lab workspace. Staff see only
-- facilities where their existing reporter membership is active.
create or replace function public.care_lab_catalog()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_verified_doctor boolean;
  v_facilities jsonb;
begin
  select exists (
    select 1 from public.doctor_profiles d join public.profiles p using (clerk_user_id)
    where p.clerk_user_id = (select auth.jwt()->>'sub') and p.application_role = 'doctor'
      and d.verification_state = 'verified'
  ) into v_verified_doctor;

  select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name) order by f.name, f.id), '[]'::jsonb)
    into v_facilities
    from oralyn_private.lab_facilities f
    where f.active and (v_verified_doctor or oralyn_private.lab_reporter(f.id) is not null);
  if not v_verified_doctor and jsonb_array_length(v_facilities) = 0 then
    raise exception 'Verified doctor or active lab membership required' using errcode = 'PT403';
  end if;

  return jsonb_build_object(
    'facilities', v_facilities,
    'tests', coalesce((
      select jsonb_agg(jsonb_build_object('code', t.code, 'name', t.name,
        'checkout_price_minor', t.checkout_price_minor) order by t.name, t.code)
      from oralyn_private.lab_test_catalog t where t.active
    ), '[]'::jsonb)
  );
end;
$$;

commit;
