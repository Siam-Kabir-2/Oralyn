/**
 * Test: Doctor Consultation Splits (80/20), 100% Lab Platform Revenue,
 * Doctor Withdrawal Requests (bKash/Nagad/Rocket/Bank), and Admin Payment Resolution.
 */

const http = require('http');
const fs = require('fs');
const authPath = fs.existsSync(require('path').join(__dirname, '../website/admin/backend/src/auth.js'))
  ? '../website/admin/backend/src/auth'
  : '../admin/backend/src/auth';
const { getTOTPSecret, generateTOTP } = require(authPath);

const ADMIN_BACKEND = 'http://localhost:5000';

function request(url, options = {}, body = null) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const reqOptions = {
      hostname: parsed.hostname,
      port: parsed.port,
      path: parsed.pathname + parsed.search,
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    };

    const req = http.request(reqOptions, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ status: res.statusCode, data: json });
        } catch (_) {
          resolve({ status: res.statusCode, data });
        }
      });
    });

    req.on('error', reject);
    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`  ✓ ${message}`);
}

async function run() {
  console.log('================================================================');
  console.log('💸 TESTING DOCTOR PAYOUTS, WITHDRAWALS & ADMIN DUE RESOLUTION');
  console.log('================================================================\n');

  // 1. Authenticate Admin
  console.log('1. Superadmin 2FA Login');
  const secret = getTOTPSecret();
  const code = generateTOTP(secret);
  const loginRes = await request(`${ADMIN_BACKEND}/api/auth/login`, { method: 'POST' }, { code });
  assert(loginRes.status === 200, 'Superadmin 2FA login successful');
  const authHeaders = { Authorization: `Bearer ${loginRes.data.token}` };

  // 2. Complete a consultation payment (80% Doctor / 20% Platform)
  console.log('\n2. Record Consultation Payment (80% Doctor / 20% Platform)');
  const doctorId = `doc_withdraw_test_${Date.now()}`;
  const doctorName = 'Dr. Nafis Iqbal (Oral Surgeon)';
  const consultationAmount = 1000.00;

  const consultRes = await request(`${ADMIN_BACKEND}/api/payment/confirm-consultation`, {
    method: 'POST'
  }, {
    screening_id: `scr_test_${Date.now()}`,
    doctor_id: doctorId,
    doctor_name: doctorName,
    patient_id: 'pat_user_1',
    patient_name: 'Tanvir Hossain',
    consultation_fee: consultationAmount,
    tran_id: `CONS_TX_${Date.now()}`
  });

  assert(consultRes.status === 200, 'Consultation payment confirmed (200)');
  assert(consultRes.data.transaction.doctor_share === 800, 'Doctor share is 800 BDT (80%)');
  assert(consultRes.data.transaction.platform_share === 200, 'Platform share is 200 BDT (20%)');

  // 3. Complete a Lab payment (Lab Earn = Platform Earn: 100% Platform, 0% Doctor)
  console.log('\n3. Record Lab Payment (Lab Earn = Platform Earn: 100% Platform)');
  const labAmount = 1500.00;
  const labRes = await request(`${ADMIN_BACKEND}/api/payment/confirm-lab`, {
    method: 'POST'
  }, {
    screening_id: `scr_test_${Date.now()}`,
    doctor_id: doctorId,
    doctor_name: doctorName,
    patient_id: 'pat_user_1',
    patient_name: 'Tanvir Hossain',
    total_amount: labAmount,
    test_names: ['Oral Exfoliative Cytology'],
    tran_id: `LAB_TX_${Date.now()}`
  });

  assert(labRes.status === 200, 'Lab payment confirmed (200)');
  assert(labRes.data.transaction.doctor_share === 0, 'Doctor share from lab fee is 0 BDT (Lab Earn = Platform Earn)');
  assert(labRes.data.transaction.platform_share === 1500, 'Platform earns 100% of lab fee (1500 BDT)');

  // 4. Check Doctor Balance & Due Amount
  console.log('\n4. Check Doctor Earned & Due Amount');
  const balanceRes = await request(`${ADMIN_BACKEND}/api/financial/doctor/${doctorId}/balance`, {
    headers: authHeaders
  });
  assert(balanceRes.status === 200, 'Doctor balance endpoint returned 200');
  assert(balanceRes.data.total_earned === 800, 'Total earned is 800 BDT (from 80% consultation)');
  assert(balanceRes.data.due_amount === 800, 'Due amount is 800 BDT');
  assert(balanceRes.data.available_balance === 800, 'Available balance is 800 BDT');

  // 5. Doctor requests withdrawal via bKash
  console.log('\n5. Doctor requests 500 BDT withdrawal via bKash');
  const bkashReqRes = await request(`${ADMIN_BACKEND}/api/financial/doctor/${doctorId}/withdraw`, {
    method: 'POST',
    headers: authHeaders
  }, {
    doctor_name: doctorName,
    amount: 500.00,
    payment_method: 'bkash',
    account_details: { phone_number: '01899123456' },
    notes: 'Personal bKash wallet withdrawal'
  });

  assert(bkashReqRes.status === 201, 'bKash withdrawal request created (201)');
  const bkashReq = bkashReqRes.data.data;
  assert(bkashReq.status === 'pending', 'Withdrawal request status is pending');
  assert(bkashReq.amount === 500, 'Requested amount is 500 BDT');

  // Check balance after pending request: available should decrease to 300, due is still 800 until resolved
  const balanceAfterReq = await request(`${ADMIN_BACKEND}/api/financial/doctor/${doctorId}/balance`, {
    headers: authHeaders
  });
  assert(balanceAfterReq.data.available_balance === 300, 'Available balance decreased to 300 BDT');
  assert(balanceAfterReq.data.due_amount === 800, 'Due amount remains 800 BDT until admin resolves payment');

  // 6. Doctor requests remaining 300 BDT withdrawal via Bank Transfer
  console.log('\n6. Doctor requests 300 BDT withdrawal via Bank Transfer');
  const bankReqRes = await request(`${ADMIN_BACKEND}/api/financial/doctor/${doctorId}/withdraw`, {
    method: 'POST',
    headers: authHeaders
  }, {
    doctor_name: doctorName,
    amount: 300.00,
    payment_method: 'bank',
    account_details: {
      bank_name: 'Dutch Bangla Bank Ltd',
      branch_name: 'Dhanmondi Branch',
      account_number: '152.120.98471',
      account_name: 'Dr. Nafis Iqbal'
    },
    notes: 'Direct bank payout'
  });

  assert(bankReqRes.status === 201, 'Bank withdrawal request created (201)');
  const bankReq = bankReqRes.data.data;
  assert(bankReq.payment_method === 'bank', 'Payment method is bank');

  // 7. Admin views all pending withdrawals
  console.log('\n7. Admin views pending withdrawals queue');
  const pendingWdRes = await request(`${ADMIN_BACKEND}/api/financial/withdrawals?status=pending`, {
    headers: authHeaders
  });
  assert(pendingWdRes.status === 200, 'Withdrawals queue returned 200');
  const pendingIds = pendingWdRes.data.items.map(w => w.id);
  assert(pendingIds.includes(bkashReq.id), 'bKash request in pending queue');
  assert(pendingIds.includes(bankReq.id), 'Bank request in pending queue');

  // 8. Admin resolves bKash withdrawal
  console.log('\n8. Admin resolves bKash withdrawal with transaction reference');
  const resolveBkashRes = await request(`${ADMIN_BACKEND}/api/financial/withdrawals/${bkashReq.id}/resolve`, {
    method: 'POST',
    headers: authHeaders
  }, {
    transaction_reference: 'BKH98234710',
    admin_notes: 'Sent via bKash personal wallet'
  });

  assert(resolveBkashRes.status === 200, 'Resolve bKash request returned 200');
  assert(resolveBkashRes.data.data.status === 'paid' || resolveBkashRes.data.data.status === 'resolved', 'bKash request status updated to paid/resolved');
  assert(resolveBkashRes.data.data.transaction_reference === 'BKH98234710', 'Transaction reference recorded');

  // Verify due balance decreased by 500 BDT
  const balanceAfterBkash = await request(`${ADMIN_BACKEND}/api/financial/doctor/${doctorId}/balance`, {
    headers: authHeaders
  });
  assert(balanceAfterBkash.data.total_withdrawn === 500, 'Doctor total_withdrawn is 500 BDT');
  assert(balanceAfterBkash.data.due_amount === 300, 'Doctor due_amount decreased to 300 BDT');

  // 9. Admin resolves Bank withdrawal
  console.log('\n9. Admin resolves Bank withdrawal with transaction reference');
  const resolveBankRes = await request(`${ADMIN_BACKEND}/api/financial/withdrawals/${bankReq.id}/resolve`, {
    method: 'POST',
    headers: authHeaders
  }, {
    transaction_reference: 'EFT_DBBL_772183',
    admin_notes: 'BEFTN settlement dispatched'
  });

  assert(resolveBankRes.status === 200, 'Resolve bank request returned 200');
  assert(resolveBankRes.data.data.status === 'paid' || resolveBankRes.data.data.status === 'resolved', 'Bank request status updated to paid/resolved');

  // Verify due balance is now 0 BDT (fully paid out)
  const finalBalance = await request(`${ADMIN_BACKEND}/api/financial/doctor/${doctorId}/balance`, {
    headers: authHeaders
  });
  assert(finalBalance.data.total_withdrawn === 800, 'Doctor total_withdrawn is 800 BDT (fully paid)');
  assert(finalBalance.data.due_amount === 0, 'Doctor due_amount is 0 BDT (all debts settled)');
  assert(finalBalance.data.available_balance === 0, 'Available balance is 0 BDT');

  // 10. Admin verifies Doctors Due Table endpoint
  console.log('\n10. Admin verifies all doctors due table endpoint');
  const doctorsDueRes = await request(`${ADMIN_BACKEND}/api/financial/doctors-due`, {
    headers: authHeaders
  });
  assert(doctorsDueRes.status === 200, 'Doctors due endpoint returned 200');
  const targetDoc = doctorsDueRes.data.doctors.find(d => d.doctor_id === doctorId);
  assert(targetDoc !== undefined, 'Doctor appears in due table');
  assert(targetDoc.total_earned === 800, 'Doctor recorded total_earned is 800 BDT');
  assert(targetDoc.total_withdrawn === 800, 'Doctor recorded total_withdrawn is 800 BDT');
  assert(targetDoc.due_amount === 0, 'Doctor recorded due_amount is 0 BDT');

  console.log('\n================================================================');
  console.log('🎉 ALL DOCTOR WITHDRAWALS & ADMIN DUE TESTS PASSED PERFECTLY!');
  console.log('================================================================\n');
}

run().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});

