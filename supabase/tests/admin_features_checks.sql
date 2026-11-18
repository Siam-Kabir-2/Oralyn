-- Rollback checks for Admin suspension and Patient ban features.
begin;
create extension if not exists pgtap;
select plan(8);

set local role service_role;
insert into public.profiles(clerk_user_id, application_role)
values ('user_adminpatient1', 'patient'),
       ('user_admindoctor1', 'doctor');

insert into public.doctor_profiles(
  clerk_user_id, display_name, specialization, qualification,
  registration_reference, workplace, verification_state
) values (
  'user_admindoctor1', 'Dr. Test Admin', 'Oncology', 'BDS, MS',
  'REG-ADMIN-1', 'Dental Hospital', 'verified'
);

-- Test 1 & 2: Doctor Suspension
select public.admin_suspend_doctor('user_admindoctor1', 7, 'Violation of conduct', 'admin_operator');
select is((select verification_state from public.doctor_profiles where clerk_user_id = 'user_admindoctor1'),
  'suspended'::text, 'doctor verification state changes to suspended');
select ok((select suspended_until from public.doctor_profiles where clerk_user_id = 'user_admindoctor1') > now(),
  'doctor suspended_until is set in future');

-- Test 3 & 4: Doctor Reinstatement
select public.admin_reinstate_doctor('user_admindoctor1', 'admin_operator');
select is((select verification_state from public.doctor_profiles where clerk_user_id = 'user_admindoctor1'),
  'verified'::text, 'doctor verification state restored to verified');
select ok((select suspended_until from public.doctor_profiles where clerk_user_id = 'user_admindoctor1') is null,
  'doctor suspended_until cleared');

-- Test 5 & 6: Patient Banning
select public.admin_ban_patient('user_adminpatient1', 'Terms of service violation', 'admin_operator');
select is((select is_banned from public.profiles where clerk_user_id = 'user_adminpatient1'),
  true, 'patient is_banned flag set to true');
select is((select banned_reason from public.profiles where clerk_user_id = 'user_adminpatient1'),
  'Terms of service violation'::text, 'patient banned_reason is stored');

-- Test 7 & 8: Patient Unbanning
select public.admin_unban_patient('user_adminpatient1', 'admin_operator');
select is((select is_banned from public.profiles where clerk_user_id = 'user_adminpatient1'),
  false, 'patient is_banned reset to false');
select ok((select banned_at from public.profiles where clerk_user_id = 'user_adminpatient1') is null,
  'patient banned_at is cleared');

rollback;
