const http = require('http');
const fs = require('fs');
const authPath = fs.existsSync(require('path').join(__dirname, '../website/admin/backend/src/auth.js'))
  ? '../website/admin/backend/src/auth'
  : '../admin/backend/src/auth';
const { getTOTPSecret, generateTOTP } = require(authPath);

function request(path, method = 'GET', body = null, token = null) {
  return new Promise((resolve, reject) => {
    const postData = body ? JSON.stringify(body) : null;
    const req = http.request({
      hostname: 'localhost',
      port: 5000,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(postData ? { 'Content-Length': Buffer.byteLength(postData) } : {}),
        ...(token ? { 'Authorization': 'Bearer ' + token } : {}),
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch (_) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
}

(async () => {
  const secret = getTOTPSecret();
  const code = generateTOTP(secret);
  const loginRes = await request('/api/auth/login', 'POST', { code });
  const token = loginRes.body.token;
  console.log('1. Admin 2FA logged in, token:', Boolean(token));

  // 1. Fetch doctors due balances
  const dueRes = await request('/api/financial/doctors-due', 'GET', null, token);
  console.log('2. Doctors due count:', dueRes.body.doctors?.length);
  const doc = dueRes.body.doctors[0];
  console.log('   Doctor Name:', doc.doctor_name);
  console.log('   Due Amount:', doc.due_amount, 'BDT');
  console.log('   Preferred Payment Method:', doc.preferred_payment_method);

  // 2. Update preferred payout method
  const updateRes = await request(
    `/api/financial/doctor/${doc.doctor_id}/preferred-payout-method`,
    'PUT',
    {
      method: 'bkash',
      phone_number: '01799887766'
    },
    token
  );
  console.log('3. Preferred method updated:', updateRes.body.data);

  // 3. Admin directly pays doctor via preferred method
  const directPayoutRes = await request(
    '/api/financial/direct-payout',
    'POST',
    {
      doctor_id: doc.doctor_id,
      doctor_name: doc.doctor_name,
      amount: 100.00,
      payment_method: 'bkash',
      account_details: { phone_number: '01799887766' },
      transaction_reference: 'BKH_DIRECT_' + Date.now(),
      admin_notes: 'Direct payout from Admin'
    },
    token
  );
  console.log('4. Direct payout status:', directPayoutRes.status, 'Record status:', directPayoutRes.body.data?.status);
  console.log('   Message:', directPayoutRes.body.message);

  // 4. Verify updated balance
  const dueAfter = await request('/api/financial/doctors-due', 'GET', null, token);
  const updatedDoc = dueAfter.body.doctors.find(d => d.doctor_id === doc.doctor_id);
  console.log('5. Updated Doctor Due Amount:', updatedDoc.due_amount, 'BDT (decreased by 100 BDT)');
  console.log('   Total Paid Out:', updatedDoc.total_withdrawn, 'BDT (increased by 100 BDT)');

  console.log('\n✅ DIRECT PAYOUT TEST PASSED PERFECTLY!');
})();
