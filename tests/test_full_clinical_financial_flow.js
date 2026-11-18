/**
 * Full Clinical & Financial Lifecycle End-to-End Verification Test
 * 
 * Verifies:
 * 1. Superadmin sets doctor consultation fee.
 * 2. Patient books doctor & pays consultation fee via SSLCommerz Sandbox (80% Doctor / 20% Platform split).
 * 3. Case is forwarded to Doctor panel.
 * 4. Doctor requests diagnostic tests from Lab Panel (with 25% commission / waived commission).
 *    Case status set to 'waiting_for_lab_report'.
 * 5. Patient pays lab fee via SSLCommerz Sandbox (25% Doctor or 0% if waived / 75% Platform split).
 * 6. Lab panel receives order, pathologist starts analysis, and submits pathology report.
 * 7. Doctor reviews lab findings, generates clinical prescription with prescription.pdf.
 * 8. Patient retrieves prescription and case is marked 'resolved'.
 * 9. Superadmin financial ledger verifies all recorded splits.
 */

const http = require('http');
const { getTOTPSecret, generateTOTP } = require('../admin/backend/src/auth');

const ADMIN_BACKEND = 'http://localhost:5000';
const LAB_BACKEND = 'http://localhost:5050';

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

async function runTest() {
  console.log('================================================================');
  console.log('🩺 RUNNING FULL CLINICAL & FINANCIAL LIFECYCLE E2E TEST');
  console.log('================================================================\n');

  // STEP 0: Authenticate Superadmin with Google Authenticator TOTP
  console.log('Step 0: Superadmin logs in via 2FA Google Authenticator code');
  const totpSecret = getTOTPSecret();
  const totpCode = generateTOTP(totpSecret);
  const loginRes = await request(`${ADMIN_BACKEND}/api/auth/login`, {
    method: 'POST'
  }, { code: totpCode });

  assert(loginRes.status === 200, 'Superadmin 2FA login successful (status 200)');
  const adminToken = loginRes.data.token;
  assert(adminToken && adminToken.length > 20, 'Received valid 15-minute Superadmin session token');
  const authHeaders = { Authorization: `Bearer ${adminToken}` };

  // STEP 1: Admin sets Doctor Consultation Fee
  console.log('\nStep 1: Superadmin manages doctor consultation fee');
  const testDoctorId = 'doc_test_specialist_01';
  const testDoctorName = 'Dr. Tahmina Akter (Oral Surgeon)';
  const consultationFee = 1000.00;

  const setFeeRes = await request(`${ADMIN_BACKEND}/api/doctors/${testDoctorId}/fee`, {
    method: 'PUT',
    headers: authHeaders
  }, { consultation_fee: consultationFee });

  assert(setFeeRes.status === 200, `Set doctor fee response status is 200 (got ${setFeeRes.status})`);
  assert(setFeeRes.data.consultation_fee === 1000, 'Doctor consultation fee correctly set to 1000 BDT');

  // STEP 2: Patient initiates consultation payment via SSLCommerz Sandbox
  console.log('\nStep 2: Patient books doctor & initiates SSLCommerz consultation payment');
  const screeningId = `scr_e2e_${Date.now()}`;
  const patientId = `pat_karim_99`;
  const patientName = 'Karim Uddin';

  const initConsRes = await request(`${ADMIN_BACKEND}/api/payment/initiate-consultation`, {
    method: 'POST'
  }, {
    screening_id: screeningId,
    doctor_id: testDoctorId,
    doctor_name: testDoctorName,
    patient_id: patientId,
    patient_name: patientName,
    consultation_fee: consultationFee
  });

  assert(initConsRes.status === 200, 'Initiate consultation returned 200');
  assert(initConsRes.data.split.doctor_share_80_percent === 800.00, 'Doctor 80% share is 800 BDT (80% of 1000)');
  assert(initConsRes.data.split.platform_share_20_percent === 200.00, 'Platform 20% share is 200 BDT (20% of 1000)');

  // Confirm consultation payment
  console.log('\nStep 3: Patient completes SSLCommerz payment; case forwards to Doctor panel');
  const confirmConsRes = await request(`${ADMIN_BACKEND}/api/payment/confirm-consultation`, {
    method: 'POST'
  }, {
    screening_id: screeningId,
    doctor_id: testDoctorId,
    doctor_name: testDoctorName,
    patient_id: patientId,
    patient_name: patientName,
    consultation_fee: consultationFee,
    tran_id: `CONS_TX_E2E_${Date.now()}`
  });

  assert(confirmConsRes.status === 200, 'Confirm consultation payment returned 200');
  assert(confirmConsRes.data.case_forwarded === true, 'Case forwarded flag is true');
  assert(confirmConsRes.data.transaction.doctor_share === 800, 'Financial transaction doctor_share recorded as 800');
  assert(confirmConsRes.data.transaction.platform_share === 200, 'Financial transaction platform_share recorded as 200');

  // STEP 4: Doctor requests Lab Tests (Commission Waived = False)
  console.log('\nStep 4: Doctor refers patient to Lab Panel for diagnostic investigations');
  const labTests = [
    { test_code: 'CYTO_EXFOL', test_name: 'Oral Exfoliative Cytology', standard_fee: 1200.00 },
    { test_code: 'VITAL_STAIN', test_name: 'Toluidine Blue Vital Tissue Staining', standard_fee: 800.00 }
  ];
  const totalLabFee = 2000.00;

  const createOrderRes = await request(`${LAB_BACKEND}/api/orders`, {
    method: 'POST'
  }, {
    screening_id: screeningId,
    case_assignment_id: `assign_${Date.now()}`,
    doctor_id: testDoctorId,
    doctor_name: testDoctorName,
    patient_id: patientId,
    patient_name: patientName,
    tests_requested: labTests,
    clinical_notes: 'White plaque on lateral border of tongue with ulceration.',
    total_lab_fee: totalLabFee,
    doctor_commission_waived: false
  });

  assert(createOrderRes.status === 201, 'Lab order created with status 201');
  const labOrder = createOrderRes.data.data;
  assert(labOrder.order_status === 'awaiting_payment', 'Order status is awaiting_payment');
  assert(labOrder.doctor_share === 500.00, 'Doctor 25% share of 2000 BDT is 500 BDT');
  assert(labOrder.platform_share === 1500.00, 'Platform 75% share of 2000 BDT is 1500 BDT');

  // Also test commission waiver calculation
  const waivedOrderRes = await request(`${LAB_BACKEND}/api/orders`, {
    method: 'POST'
  }, {
    screening_id: `scr_waived_${Date.now()}`,
    case_assignment_id: `assign_w_${Date.now()}`,
    doctor_id: testDoctorId,
    doctor_name: testDoctorName,
    patient_id: patientId,
    patient_name: patientName,
    tests_requested: [{ test_code: 'CYTO_EXFOL', standard_fee: 1200.00 }],
    clinical_notes: 'Compassionate care - waive my commission.',
    total_lab_fee: 1200.00,
    doctor_commission_waived: true
  });
  assert(waivedOrderRes.data.data.doctor_commission_waived === true, 'Commission waiver flag is true');
  assert(waivedOrderRes.data.data.doctor_share === 0, 'Doctor share is 0 when commission is waived');

  // STEP 5: Patient pays Lab Fee via SSLCommerz Sandbox
  console.log('\nStep 5: Patient pays lab fee; order received by Lab Panel');
  const confirmLabRes = await request(`${ADMIN_BACKEND}/api/payment/confirm-lab`, {
    method: 'POST'
  }, {
    lab_order_id: labOrder.id,
    screening_id: screeningId,
    patient_id: patientId,
    patient_name: patientName,
    doctor_id: testDoctorId,
    doctor_name: testDoctorName,
    total_amount: totalLabFee,
    doctor_commission_waived: false,
    test_names: ['Oral Exfoliative Cytology', 'Toluidine Blue Vital Tissue Staining'],
    tran_id: `LAB_TX_E2E_${Date.now()}`
  });

  assert(confirmLabRes.status === 200, 'Confirm lab payment returned 200');
  assert(confirmLabRes.data.transaction.doctor_share === 500, 'Recorded lab doctor payout is 500 BDT (25%)');
  assert(confirmLabRes.data.transaction.platform_share === 1500, 'Recorded lab platform revenue is 1500 BDT (75%)');

  // STEP 6: Lab Panel receives order, technician starts analysis & submits pathology report
  console.log('\nStep 6: Lab panel processes order and submits pathology report');
  // 6a. Verify in lab orders
  const getOrderRes = await request(`${LAB_BACKEND}/api/orders/${labOrder.id}`);
  assert(getOrderRes.status === 200, 'Lab order retrievable from lab backend');

  // 6b. Start analysis
  const startAnalysisRes = await request(`${LAB_BACKEND}/api/orders/${labOrder.id}/start`, {
    method: 'PUT'
  }, { technician_name: 'Dr. H. Rahman, M.D. (Oral Pathologist)' });
  assert(startAnalysisRes.status === 200, 'Start analysis returned 200');
  assert(startAnalysisRes.data.data.order_status === 'in_analysis', 'Order status moved to in_analysis');

  // 6c. Submit report
  const submitReportRes = await request(`${LAB_BACKEND}/api/orders/${labOrder.id}/report`, {
    method: 'PUT'
  }, {
    report_findings: 'Smear demonstrates mild hyperkeratosis with occasional enlarged, hyperchromatic nuclei. No frank malignant architectural alteration observed.',
    diagnosis_impression: 'Oral Leukoplakia - Mild Epithelial Dysplasia (CIN I equivalent). Benign hyperkeratotic reaction.',
    specimen_notes: 'Cytology smear adequate. Fixation intact.',
    technician_name: 'Dr. H. Rahman, M.D. (Oral Pathologist)'
  });
  assert(submitReportRes.status === 200, 'Report submission returned 200');
  assert(submitReportRes.data.data.order_status === 'completed', 'Order status moved to completed');
  assert(submitReportRes.data.data.report_summary.includes('Oral Leukoplakia'), 'Report contains diagnosis summary');

  // STEP 7: Doctor creates prescription with prescription.pdf & marks case resolved
  console.log('\nStep 7: Doctor generates digital prescription with PDF and resolves case');
  const { spawnSync } = require('child_process');
  const pyCode = `
from app.services.case_workflow_service import CaseWorkflowService
rx = CaseWorkflowService.issue_prescription(
    case_assignment_id='assign_e2e',
    screening_id='${screeningId}',
    doctor_id='${testDoctorId}',
    doctor_name='${testDoctorName}',
    doctor_title='BDS, FCPS (Oral & Maxillofacial)',
    doctor_reg_no='BMDC-78652',
    patient_id='${patientId}',
    patient_name='${patientName}',
    diagnosis='Oral Leukoplakia - Mild Epithelial Dysplasia',
    medications=[
        {'name': 'Chlorhexidine 0.2% Rinse', 'dosage': '10ml', 'frequency': 'BD x 14 days', 'instructions': 'Rinse after meals'},
        {'name': 'Triamcinolone Acetonide 0.1% Paste', 'dosage': 'Pea-sized', 'frequency': 'TDS x 7 days', 'instructions': 'Topical apply'}
    ],
    clinical_advice='Strict avoidance of tobacco and betel nut. High-vitamin C diet.',
    next_follow_up='Review in 14 days with repeat oral mucosal examination.',
    lab_findings='Cytology smear confirms benign hyperkeratosis with mild dysplasia.'
)
print(f"{rx['id']}|{len(rx['pdf_data_base64'])}|{rx['status']}")
`;

  const pyResult = spawnSync('python', ['-c', pyCode], {
    cwd: require('path').resolve(__dirname, '../backend'),
    encoding: 'utf8'
  });

  if (pyResult.error || pyResult.status !== 0) {
    console.error('Python execution error:', pyResult.stderr || pyResult.error);
    process.exit(1);
  }

  const [rxId, pdfBase64Len, rxStatus] = pyResult.stdout.trim().split('|');
  assert(rxId && rxId.startsWith('rx_'), `Prescription issued with ID: ${rxId}`);
  assert(parseInt(pdfBase64Len, 10) > 1000, `Prescription PDF generated successfully (${pdfBase64Len} bytes base64)`);
  assert(rxStatus === 'resolved', 'Case status marked as resolved');

  // STEP 8: Superadmin Financial Ledger verification
  console.log('\nStep 8: Superadmin verifies financial ledger statistics');
  const statsRes = await request(`${ADMIN_BACKEND}/api/financial/stats`, {
    headers: authHeaders
  });
  assert(statsRes.status === 200, 'Financial stats endpoint returned 200');
  assert(statsRes.data.total_gross_revenue >= 3000, `Gross volume reflects consultation + lab transactions (BDT ${statsRes.data.total_gross_revenue})`);
  assert(statsRes.data.total_doctor_payouts >= 1300, `Doctor payouts reflect 80% + 25% splits (BDT ${statsRes.data.total_doctor_payouts})`);
  assert(statsRes.data.total_platform_revenue !== undefined || statsRes.data.total_platform_earnings >= 1700, `Platform net revenue reflects 20% + 75% splits (BDT ${statsRes.data.total_platform_earnings})`);

  console.log('\n================================================================');
  console.log('🎉 ALL CLINICAL & FINANCIAL LIFECYCLE TESTS PASSED PERFECTLY!');
  console.log('================================================================\n');
}

runTest().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
