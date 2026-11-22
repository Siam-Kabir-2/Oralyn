const http = require('http');
const assert = require('assert');

function request(url, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const postData = body ? JSON.stringify(body) : '';
    const req = http.request({
      hostname: u.hostname,
      port: u.port,
      path: u.pathname,
      method,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, data: parsed });
        } catch (_) {
          resolve({ status: res.statusCode, data });
        }
      });
    });
    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
}

async function runTests() {
  console.log('================================================================');
  console.log('🩺 VERIFYING AUTHENTICATION & CLINICAL SCREENING VISION MODEL');
  console.log('================================================================\n');

  // 1. Patient Login
  console.log('Step 1: Patient Login Authentication');
  const patLogin = await request('http://localhost:5000/api/portal/auth/patient/login', 'POST', {
    email: 'router8381@gmail.com'
  });
  assert.strictEqual(patLogin.status, 200, 'Patient login should return 200');
  assert.strictEqual(patLogin.data.success, true, 'Patient login should succeed');
  assert.strictEqual(patLogin.data.patient.display_name, 'Masum Mollah');
  console.log(`  ✓ Patient login verified: ${patLogin.data.patient.display_name} (${patLogin.data.patient.verified_email})`);

  // 2. Patient Registration
  console.log('\nStep 2: Patient Registration');
  const testEmail = `newpatient_${Date.now()}@oralyn.health`;
  const patReg = await request('http://localhost:5000/api/portal/auth/patient/register', 'POST', {
    display_name: 'Tareq Hossain',
    email: testEmail,
    phone: '+880 1812-345678',
    gender: 'Male',
    age: 29
  });
  assert.strictEqual(patReg.status, 200, 'Patient registration should return 200');
  assert.strictEqual(patReg.data.success, true);
  assert.strictEqual(patReg.data.patient.display_name, 'Tareq Hossain');
  console.log(`  ✓ New patient registered: ${patReg.data.patient.display_name} - ID: ${patReg.data.patient.clerk_user_id}`);

  // 3. Doctor Login
  console.log('\nStep 3: Doctor Login Authentication');
  const docLogin = await request('http://localhost:5000/api/portal/auth/doctor/login', 'POST', {
    registration_reference: 'BMDC-A-78491'
  });
  assert.strictEqual(docLogin.status, 200, 'Doctor login should return 200');
  assert.strictEqual(docLogin.data.success, true);
  assert.strictEqual(docLogin.data.doctor.display_name, 'Dr. Rafiqul Islam, BDS');
  console.log(`  ✓ Doctor login verified: ${docLogin.data.doctor.display_name} (${docLogin.data.doctor.registration_reference})`);

  // 4. Clinical Disease Catalog
  console.log('\nStep 4: Clinical Disease Catalog for Manual Testing Mode');
  const catalogRes = await request('http://localhost:5000/api/portal/screening/diseases', 'GET');
  assert.strictEqual(catalogRes.status, 200);
  assert.strictEqual(catalogRes.data.success, true);
  const diseases = catalogRes.data.diseases;
  assert.strictEqual(diseases.length, 6, 'Catalog should contain 6 clinical pathologies');
  console.log(`  ✓ Disease catalog returned ${diseases.length} pathologies:`);
  diseases.forEach(d => {
    console.log(`    - [${d.risk_level} Risk] ${d.predicted_class} (Confidence: ${d.confidence}%)`);
  });

  // 5. Vision Model Screening with Base64 Captured Photo
  console.log('\nStep 5: Screening with Captured Base64 Photo');
  // 16x16 valid red lesion PNG
  const samplePhoto = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAKElEQVR42mP8z8BQDMRMDAwM/xkYGP4zMTAwMDAwMDAwMDCgGBhqAAB+bA/5F5K8rwAAAABJRU5ErkJggg==';
  const photoScreening = await request('http://localhost:5000/api/portal/screening/analyze', 'POST', {
    patient_id: patLogin.data.patient.clerk_user_id,
    patient_name: patLogin.data.patient.display_name,
    image_data: samplePhoto,
    symptoms: 'Patient noticed painless white hyperkeratotic plaque on lateral border of tongue with history of betel nut chewing.'
  });
  assert.strictEqual(photoScreening.status, 200);
  assert.strictEqual(photoScreening.data.success, true);
  assert.ok(photoScreening.data.screening.image_url.includes('http://localhost:5000/uploads/screenings/'));
  assert.ok(photoScreening.data.screening.primary_prediction);
  assert.ok(photoScreening.data.screening.screening_status);
  assert.strictEqual(photoScreening.data.screening.gradcam?.available, true);
  assert.ok(photoScreening.data.screening.biophotonic_metrics);
  console.log(`  ✓ Photo saved & vision model classified:`);
  console.log(`    - Primary Prediction: ${photoScreening.data.screening.primary_prediction}`);
  console.log(`    - Screening Status: ${photoScreening.data.screening.screening_status}`);
  console.log(`    - Specific Pathology: ${photoScreening.data.screening.predicted_class}`);
  console.log(`    - Risk Level: ${photoScreening.data.screening.risk_level} (Score: ${photoScreening.data.screening.risk_score})`);
  console.log(`    - Grad-CAM Heatmap: Available (${photoScreening.data.screening.gradcam.image_base64.slice(0, 30)}...)`);
  console.log(`    - Biophotonic Metrics:`, photoScreening.data.screening.biophotonic_metrics);
  console.log(`    - Image URL: ${photoScreening.data.screening.image_url}`);

  // 6. Manual Testing Option: Oral Squamous Cell Carcinoma
  console.log('\nStep 6: Testing Option - Manual Oral Squamous Cell Carcinoma Selection');
  const osccScreening = await request('http://localhost:5000/api/portal/screening/analyze', 'POST', {
    patient_id: patLogin.data.patient.clerk_user_id,
    patient_name: patLogin.data.patient.display_name,
    manual_disease: 'oral_squamous_cell_carcinoma'
  });
  assert.strictEqual(osccScreening.status, 200);
  assert.strictEqual(osccScreening.data.screening.testing_mode, true);
  assert.strictEqual(osccScreening.data.screening.risk_level, 'High');
  assert.strictEqual(osccScreening.data.screening.recommended_lab_code, 'BIOPSY_HISTO');
  console.log(`  ✓ Manual OSCC testing calibrated correctly:`);
  console.log(`    - Pathology: ${osccScreening.data.screening.predicted_class}`);
  console.log(`    - Risk: ${osccScreening.data.screening.risk_level} (${osccScreening.data.screening.risk_score})`);
  console.log(`    - Recommended Lab: ${osccScreening.data.screening.recommended_lab_name}`);

  // 7. Manual Testing Option: Healthy Mucosa
  console.log('\nStep 7: Testing Option - Manual Healthy Mucosa Selection');
  const healthyScreening = await request('http://localhost:5000/api/portal/screening/analyze', 'POST', {
    patient_id: patLogin.data.patient.clerk_user_id,
    patient_name: patLogin.data.patient.display_name,
    manual_disease: 'healthy_mucosa'
  });
  assert.strictEqual(healthyScreening.status, 200);
  assert.strictEqual(healthyScreening.data.screening.risk_level, 'Low');
  assert.strictEqual(healthyScreening.data.screening.recommended_lab_code, null);
  console.log(`  ✓ Manual Healthy Mucosa calibrated correctly:`);
  console.log(`    - Pathology: ${healthyScreening.data.screening.predicted_class}`);
  console.log(`    - Risk: ${healthyScreening.data.screening.risk_level} (${healthyScreening.data.screening.risk_score})`);
  console.log(`    - Recommended Lab: ${healthyScreening.data.screening.recommended_lab_name || 'None (Normal)'}`);

  console.log('\n================================================================');
  console.log('🎉 ALL AUTH & SCREENING MODEL TESTS PASSED WITH 100% SUCCESS!');
  console.log('================================================================\n');
}

runTests().catch(err => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
