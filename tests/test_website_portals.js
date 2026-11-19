/**
 * Test Website Portals End-to-End Verification
 * 
 * Verifies:
 * 1. Admin backend (:5000) and Lab backend (:5050) health.
 * 2. Portal doctors directory with Superadmin fees.
 * 3. Patient AI screening -> Doctor booking via SSLCommerz sandbox.
 * 4. 80% Doctor / 20% Platform split recorded.
 * 5. Case appears in Doctor Workspace queue.
 * 6. Doctor refers to Lab Panel (waive commission tested).
 * 7. Patient pays lab fee via SSLCommerz sandbox (25/75 split).
 * 8. Lab completes pathology report.
 * 9. Doctor reviews findings & issues clinical prescription with prescription.pdf.
 * 10. Patient retrieves prescription and downloads official PDF.
 * 11. Doctor earnings and withdrawal balance verified.
 */

const http = require('http');

const PORTAL_API = 'http://localhost:5000';
const LAB_API = 'http://localhost:5050';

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
          resolve({ status: res.statusCode, headers: res.headers, data: json });
        } catch (_) {
          resolve({ status: res.statusCode, headers: res.headers, data });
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

function assert(cond, msg) {
  if (!cond) {
    console.error(`❌ FAILED: ${msg}`);
    process.exit(1);
  }
  console.log(`  ✓ ${msg}`);
}

async function run() {
  console.log('================================================================');
  console.log('🌐 VERIFYING ORALYN MASTER WEBSITES (ADMIN, DOCTOR, PATIENT, LAB)');
  console.log('================================================================\n');

  // 1. Health checks
  console.log('Step 1: Check backend API services');
  const adminHealth = await request(`${PORTAL_API}/api/health`);
  assert(adminHealth.status === 200, 'Admin Portal API (:5000) is healthy');

  const labHealth = await request(`${LAB_API}/api/health`);
  assert(labHealth.status === 200, 'Pathology Lab API (:5050) is healthy');

  // 2. Fetch doctors directory
  console.log('\nStep 2: Fetch Doctor Directory from Portal API');
  const docsRes = await request(`${PORTAL_API}/api/portal/doctors`);
  assert(docsRes.status === 200, 'Portal doctors endpoint returned 200');
  assert(docsRes.data.doctors && docsRes.data.doctors.length > 0, `Found ${docsRes.data.doctors?.length} verified doctors`);

  const doctor = docsRes.data.doctors[0];
  console.log(`  -> Selected Doctor: ${doctor.display_name} (${doctor.specialization}) - Consultation Fee: ৳${doctor.consultation_fee}`);

  // 3. Patient performs AI screening
  console.log('\nStep 3: Patient runs AI Oral Lesion Screening');
  const screenRes = await request(`${PORTAL_API}/api/portal/screening`, { method: 'POST' }, {
    patient_id: 'user_3MIYyaLfNSOS1zAXLmDDFkLOGgv',
    patient_name: 'Masum Mollah',
    sample_key: 'leukoplakia',
    symptoms: 'Non-removable white plaque on tongue lateral margin'
  });

  assert(screenRes.status === 200, 'AI screening returned 200');
  const screening = screenRes.data.screening;
  assert(screening.risk_level === 'Moderate', `Screening risk evaluated as Moderate`);
  assert(screening.predicted_class.includes('Leukoplakia'), 'Predicted class is Leukoplakia');

  // 4. Patient books doctor consultation & pays via SSLCommerz sandbox
  console.log('\nStep 4: Patient books doctor & pays consultation fee via SSLCommerz sandbox');
  const bookRes = await request(`${PORTAL_API}/api/portal/consultations/confirm`, { method: 'POST' }, {
    screening_id: screening.id,
    screening_data: screening,
    doctor_id: doctor.clerk_user_id,
    doctor_name: doctor.display_name,
    patient_id: 'user_3MIYyaLfNSOS1zAXLmDDFkLOGgv',
    patient_name: 'Masum Mollah',
    tran_id: `SSLCZ_CONS_TEST_${Date.now()}`
  });

  assert(bookRes.status === 200, 'Consultation payment confirmation returned 200');
  const caseItem = bookRes.data.case;
  assert(caseItem && caseItem.status === 'in_review', 'Case created with status in_review');
  assert(bookRes.data.transaction.doctor_share === doctor.consultation_fee * 0.8, 'Doctor 80% share recorded');
  assert(bookRes.data.transaction.platform_share === doctor.consultation_fee * 0.2, 'Platform 20% share recorded');

  // 5. Case appears in Doctor queue
  console.log('\nStep 5: Doctor checks assigned case queue');
  const docCasesRes = await request(`${PORTAL_API}/api/portal/doctor/${doctor.clerk_user_id}/cases`);
  assert(docCasesRes.status === 200, 'Doctor cases returned 200');
  const foundCase = docCasesRes.data.cases.find(c => c.id === caseItem.id);
  assert(foundCase !== undefined, 'Case is present in Doctor workspace queue');

  // 6. Doctor refers to Lab Panel
  console.log('\nStep 6: Doctor refers patient to Lab Panel (waive commission = false)');
  const labRefRes = await request(`${PORTAL_API}/api/portal/doctor/${doctor.clerk_user_id}/cases/${caseItem.id}/lab-order`, {
    method: 'POST'
  }, {
    tests: [
      { test_code: 'CYTO_EXFOL', test_name: 'Oral Exfoliative Cytology', standard_fee: 1200 },
      { test_code: 'VITAL_STAIN', test_name: 'Toluidine Blue Vital Tissue Staining', standard_fee: 800 }
    ],
    clinical_notes: 'Evaluate tongue lesion for dysplastic cellular changes',
    waive_commission: false
  });

  assert(labRefRes.status === 200, 'Lab referral returned 200');
  assert(labRefRes.data.case_status === 'waiting_for_lab_report', 'Case status set to waiting_for_lab_report');
  const labOrder = labRefRes.data.order;
  assert(labOrder.doctor_share === 500, 'Doctor 25% share of 2000 BDT is 500 BDT');
  assert(labOrder.platform_share === 1500, 'Platform 75% share of 2000 BDT is 1500 BDT');

  // 7. Patient pays lab fee via SSLCommerz sandbox
  console.log('\nStep 7: Patient pays lab fee via SSLCommerz sandbox');
  const labPayRes = await request(`${PORTAL_API}/api/portal/lab-payment/confirm`, { method: 'POST' }, {
    lab_order_id: labOrder.id,
    screening_id: screening.id,
    patient_id: 'user_3MIYyaLfNSOS1zAXLmDDFkLOGgv',
    patient_name: 'Masum Mollah',
    doctor_id: doctor.clerk_user_id,
    doctor_name: doctor.display_name,
    total_amount: 2000,
    doctor_commission_waived: false,
    test_names: ['Oral Exfoliative Cytology', 'Toluidine Blue Vital Tissue Staining']
  });

  assert(labPayRes.status === 200, 'Lab payment confirmation returned 200');
  assert(labPayRes.data.lab_order.order_status === 'received_by_lab', 'Order status is received_by_lab');

  // 8. Pathology Lab panel submits findings
  console.log('\nStep 8: Lab panel technician inputs specimen findings & marks report ready');
  const reportRes = await request(`${LAB_API}/api/orders/${labOrder.id}/report`, { method: 'PUT' }, {
    report_findings: 'Mild hyperkeratosis with minimal epithelial dysplasia. No overt malignancy.',
    report_summary: 'Benign Hyperkeratosis with Low Dysplasia Risk',
    technician_name: 'Dr. Lab Pathologist, FCPS'
  });
  assert(reportRes.status === 200, 'Lab report submitted with status 200');

  // 9. Doctor reviews findings and issues prescription
  console.log('\nStep 9: Doctor formulates prescription and issues prescription.pdf');
  const rxRes = await request(`${PORTAL_API}/api/portal/doctor/${doctor.clerk_user_id}/cases/${caseItem.id}/prescription`, {
    method: 'POST'
  }, {
    diagnosis: 'Mild Epithelial Dysplasia / Keratosis of Tongue',
    medications: [
      { name: 'Triamcinolone Acetonide 0.1% Paste', dosage: 'Apply TDS', frequency: '14 days', instructions: 'After meals' },
      { name: 'Chlorhexidine 0.2% Rinse', dosage: '10ml', frequency: 'BD 7 days', instructions: 'Swish and spit' }
    ],
    clinical_advice: 'Strict avoidance of tobacco and betel nut. Maintain oral hygiene.',
    next_follow_up: '3 weeks'
  });

  assert(rxRes.status === 200, 'Prescription issued with status 200');
  assert(rxRes.data.case_status === 'resolved', 'Case status marked as resolved');
  assert(rxRes.data.pdf_filename && rxRes.data.pdf_filename.endsWith('.pdf'), 'Prescription PDF generated');

  // 10. Patient retrieves & downloads prescription.pdf
  console.log('\nStep 10: Patient downloads prescription.pdf');
  const pdfRes = await request(`${PORTAL_API}/api/portal/screenings/${screening.id}/prescription.pdf`);
  assert(pdfRes.status === 200, 'Prescription PDF download returned 200');
  assert(pdfRes.headers['content-type'] === 'application/pdf', 'Content-Type header is application/pdf');
  assert(pdfRes.data.length > 500, `Received valid PDF bytes (${pdfRes.data.length} bytes)`);

  // 11. Doctor earnings & withdrawal balance
  console.log('\nStep 11: Doctor checks earnings & withdrawal balance');
  const earnRes = await request(`${PORTAL_API}/api/portal/doctor/${doctor.clerk_user_id}/earnings`);
  assert(earnRes.status === 200, 'Earnings endpoint returned 200');
  assert(earnRes.data.due_amount > 0, `Doctor due balance is ৳${earnRes.data.due_amount} BDT`);

  console.log('\n================================================================');
  console.log('🎉 ALL WEBSITES & CLINICAL / FINANCIAL FLOWS VERIFIED SUCCESSFULLY!');
  console.log('================================================================\n');
}

run().catch(err => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
