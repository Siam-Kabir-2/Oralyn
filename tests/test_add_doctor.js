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
  console.log('1. Admin logged in, token:', Boolean(token));

  // Test Adding a Doctor
  const newDoctorPayload = {
    display_name: 'Dr. Rafiqul Islam, BDS',
    specialization: 'Oral & Maxillofacial Surgery',
    qualification: 'BDS, FCPS (Oral Surgery)',
    registration_reference: 'BMDC-REG-' + Math.floor(10000 + Math.random() * 90000),
    workplace: 'Dhaka Dental College Hospital',
    consultation_fee: 1000,
    verification_state: 'verified',
  };

  console.log('2. Submitting Add Doctor payload:', newDoctorPayload);
  const addRes = await request('/api/doctors', 'POST', newDoctorPayload, token);

  console.log('3. Add Doctor response status:', addRes.status);
  console.log('   Response body:', addRes.body);

  if (addRes.status === 201) {
    console.log('\n🎉 SUCCESS: Doctor was created without violating profiles_clerk_id constraint!');
    console.log('   Created Doctor ID:', addRes.body.doctor?.clerk_user_id);
    console.log('   Consultation Fee:', addRes.body.doctor?.consultation_fee);
  } else {
    console.error('❌ FAILED with status', addRes.status, addRes.body);
    process.exit(1);
  }
})();
