const express = require('express');
const fs = require('fs');
const path = require('path');
const { getSupabaseClient } = require('../supabase');
const doctorFeeStore = require('../doctorFeeStore');
const financialStore = require('../financialStore');
const withdrawalStore = require('../withdrawalStore');
const sslcommerz = require('../sslcommerz');
const { generatePrescriptionPdfBuffer } = require('../prescriptionPdf');

const router = express.Router();

// File paths
const DATA_DIR = path.resolve(__dirname, '../../data');
const LAB_ORDERS_FILE = path.resolve(__dirname, '../../../../lab/backend/data/lab_orders.json');
const PRESCRIPTIONS_FILE = path.resolve(__dirname, '../../../../../backend/data/prescriptions.json');
const PATIENT_CASES_FILE = path.join(DATA_DIR, 'patient_consultation_cases.json');

function ensureFile(filePath, defaultContent = '[]') {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, defaultContent, 'utf8');
}

function readJson(filePath) {
  try {
    ensureFile(filePath);
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) || [];
  } catch (_) {
    return [];
  }
}

function writeJson(filePath, data) {
  try {
    ensureFile(filePath);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error(`Failed to write JSON to ${filePath}:`, err.message);
  }
}

// Diagnostic test catalog
const LAB_CATALOG = [
  {
    test_code: 'CYTO_EXFOL',
    test_name: 'Oral Exfoliative Cytology',
    standard_fee: 1200.00,
    turnaround_hours: 24,
    description: 'Non-invasive scrape cytology for dysplastic cellular changes and nuclear atypia.'
  },
  {
    test_code: 'VITAL_STAIN',
    test_name: 'Toluidine Blue Vital Tissue Staining',
    standard_fee: 800.00,
    turnaround_hours: 12,
    description: 'Vital staining technique to demarcate malignant margins and high-risk erythroplakic areas.'
  },
  {
    test_code: 'BIOPSY_HISTO',
    test_name: 'Incisional Punch Biopsy & Histopathology',
    standard_fee: 3000.00,
    turnaround_hours: 48,
    description: 'Gold standard tissue biopsy with H&E staining, epithelial dysplasia grading, and carcinoma staging.'
  },
  {
    test_code: 'FLUOR_SPEC',
    test_name: 'Direct Autofluorescence Spectroscopy',
    standard_fee: 1500.00,
    turnaround_hours: 12,
    description: 'Optical fluorescence visualization (VELscope protocol) of loss of stromal collagen autofluorescence.'
  }
];

/**
 * GET /api/portal/lab-catalog
 */
router.get('/lab-catalog', (req, res) => {
  res.json({ success: true, catalog: LAB_CATALOG });
});

/**
 * GET /api/portal/doctors
 * Public list of verified clinicians with Superadmin-managed consultation fees
 */
router.get('/doctors', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data: docs, error } = await supabase
      .from('doctor_profiles')
      .select('clerk_user_id, display_name, specialization, qualification, workplace, registration_reference, verification_state')
      .order('display_name', { ascending: true });

    if (error) throw error;

    const list = (docs || []).map(doc => {
      const fee = doctorFeeStore.getDoctorFee(doc.clerk_user_id);
      return {
        id: doc.clerk_user_id,
        clerk_user_id: doc.clerk_user_id,
        display_name: doc.display_name || 'Dr. Specialist',
        specialization: doc.specialization || 'Oral Medicine & Surgery',
        qualification: doc.qualification || 'BDS',
        workplace: doc.workplace || 'Oralyn Specialist Clinic',
        registration_reference: doc.registration_reference || 'BMDC-REG-48291',
        verification_state: doc.verification_state,
        consultation_fee: fee,
        available: doc.verification_state === 'verified'
      };
    });

    res.json({ success: true, doctors: list });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/portal/patients
 * List verified patient accounts
 */
router.get('/patients', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data: patients, error } = await supabase
      .from('patient_profiles')
      .select('clerk_user_id, display_name, verified_email')
      .order('display_name', { ascending: true });

    if (error) throw error;

    res.json({
      success: true,
      patients: (patients || []).map(p => ({
        id: p.clerk_user_id,
        clerk_user_id: p.clerk_user_id,
        display_name: p.display_name || 'Patient',
        verified_email: p.verified_email || 'patient@oralyn.health'
      }))
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/portal/screening
 * Patient AI Oral Lesion Screening simulation & analysis
 */
router.post('/screening', async (req, res) => {
  const {
    patient_id = 'user_3MIYyaLfNSOS1zAXLmDDFkLOGgv',
    patient_name = 'Masum Mollah',
    image_url,
    sample_key,
    symptoms = ''
  } = req.body;

  // Clinical presets for realistic demonstration
  const PRESETS = {
    leukoplakia: {
      predicted_class: 'Homogeneous Leukoplakia (Precancerous)',
      risk_level: 'Moderate',
      risk_score: 0.68,
      confidence: 94.2,
      recommendation: 'Non-removable hyperkeratotic white plaque on tongue. Clinical consultation recommended. Vital tissue staining or exfoliative cytology advised.',
      urgency: 'Medium Priority - Consult within 7 days',
    },
    erythroplakia: {
      predicted_class: 'Erythroplakia / High-Risk Dysplasia',
      risk_level: 'High',
      risk_score: 0.89,
      confidence: 96.8,
      recommendation: 'Velvety red plaque with severe dysplasia risk. Immediate specialist consultation and urgent incisional biopsy required.',
      urgency: 'URGENT - Consult within 48 hours',
    },
    lichen_planus: {
      predicted_class: 'Oral Lichen Planus (Reticular)',
      risk_level: 'Low-Moderate',
      risk_score: 0.42,
      confidence: 91.5,
      recommendation: 'Wickham striae on bilateral buccal mucosa. Chronic inflammatory mucosal condition. Clinical specialist review advised for symptom management.',
      urgency: 'Routine Clinical Evaluation',
    },
    normal: {
      predicted_class: 'Healthy Oral Mucosa (Benign)',
      risk_level: 'Low',
      risk_score: 0.08,
      confidence: 98.4,
      recommendation: 'Normal pink, moist mucosa with intact anatomical papillae. No signs of epithelial dysplasia or malignant transformation.',
      urgency: 'Normal - Regular 6-month checkup',
    }
  };

  const key = sample_key || (symptoms.toLowerCase().includes('red') ? 'erythroplakia' :
    symptoms.toLowerCase().includes('white') ? 'leukoplakia' :
    symptoms.toLowerCase().includes('lichen') ? 'lichen_planus' : 'leukoplakia');

  const preset = PRESETS[key] || PRESETS.leukoplakia;
  const screeningId = `scr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  const screening = {
    id: screeningId,
    patient_id,
    patient_name,
    image_url: image_url || '/samples/oral_lesion_tongue.png',
    sample_key: key,
    symptoms,
    predicted_class: preset.predicted_class,
    risk_level: preset.risk_level,
    risk_score: preset.risk_score,
    confidence: preset.confidence,
    recommendation: preset.recommendation,
    urgency: preset.urgency,
    created_at: new Date().toISOString()
  };

  res.json({
    success: true,
    screening,
    message: 'Oral lesion AI screening complete.'
  });
});

/**
 * POST /api/portal/consultations/book
 * Patient initiates consultation booking with SSLCommerz payment
 */
router.post('/consultations/book', async (req, res, next) => {
  try {
    const {
      screening_id,
      screening_data,
      doctor_id,
      doctor_name,
      patient_id,
      patient_name
    } = req.body;

    const fee = doctorFeeStore.getDoctorFee(doctor_id);
    const tran_id = `CONS_TX_${Date.now()}`;

    const session = await sslcommerz.initPayment({
      total_amount: fee,
      tran_id,
      customer_name: patient_name || 'Oralyn Patient',
      product_name: `Doctor Consultation: ${doctor_name || 'Specialist Clinician'}`,
      product_category: 'Telemedicine Consultation'
    });

    res.json({
      success: true,
      session,
      consultation_fee: fee,
      split: {
        doctor_share_80_percent: parseFloat((fee * 0.80).toFixed(2)),
        platform_share_20_percent: parseFloat((fee * 0.20).toFixed(2)),
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/portal/consultations/confirm
 * Patient completes SSLCommerz payment: splits 80/20 and forwards case to doctor queue
 */
router.post('/consultations/confirm', async (req, res, next) => {
  try {
    const {
      screening_id,
      screening_data,
      doctor_id,
      doctor_name,
      patient_id,
      patient_name,
      tran_id,
      val_id
    } = req.body;

    const fee = doctorFeeStore.getDoctorFee(doctor_id);
    const gatewayTranId = tran_id || `SSLCZ_CONS_${Date.now()}`;

    // 1. Financial ledger record (80% Doctor / 20% Platform)
    const tx = await financialStore.recordConsultationPayment({
      screening_id,
      patient_id: patient_id || 'patient_anon',
      patient_name: patient_name || 'Patient',
      doctor_id: doctor_id || 'doc_assigned',
      doctor_name: doctor_name || 'Dr. Assigned',
      total_amount: fee,
      gateway_tran_id: gatewayTranId,
      gateway_val_id: val_id || `VAL_${Date.now()}`
    });

    // 2. Persist consultation case
    const caseId = `case_${Date.now()}`;
    const newCase = {
      id: caseId,
      case_assignment_id: caseId,
      screening_id: screening_id || `scr_${Date.now()}`,
      screening_data: screening_data || {},
      doctor_id,
      doctor_name: doctor_name || 'Dr. Specialist',
      patient_id,
      patient_name: patient_name || 'Patient',
      consultation_fee: fee,
      payment_status: 'paid',
      gateway_tran_id: gatewayTranId,
      status: 'in_review', // in_review -> waiting_for_lab_report -> lab_ready -> resolved
      created_at: new Date().toISOString(),
      doctor_review: null,
      lab_order: null,
      prescription: null
    };

    const cases = readJson(PATIENT_CASES_FILE);
    cases.unshift(newCase);
    writeJson(PATIENT_CASES_FILE, cases);

    // Also update Supabase review_requests if accessible
    try {
      const supabase = getSupabaseClient();
      await supabase.from('review_requests').upsert({
        id: require('crypto').randomUUID ? require('crypto').randomUUID() : undefined,
        screening_id: screening_id,
        patient_id: patient_id,
        status: 'assigned',
        preferred_doctor_directory_id: doctor_id,
        consent_at: new Date().toISOString(),
      }, { onConflict: 'screening_id' });
    } catch (_) {}

    res.json({
      success: true,
      case: newCase,
      transaction: tx,
      message: 'Consultation fee paid via SSLCommerz Sandbox. Case forwarded to Doctor panel.'
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/portal/doctor/:doctorId/cases
 * List all cases forwarded to a specific doctor
 */
router.get('/doctor/:doctorId/cases', (req, res) => {
  const { doctorId } = req.params;
  const cases = readJson(PATIENT_CASES_FILE);
  const labOrders = readJson(LAB_ORDERS_FILE);
  const prescriptions = readJson(PRESCRIPTIONS_FILE);

  // Filter cases for this doctor or all test cases if generic
  const doctorCases = cases.filter(c => c.doctor_id === doctorId || !c.doctor_id);

  // Sync with lab order and prescription statuses
  const enriched = doctorCases.map(c => {
    const relatedOrder = labOrders.find(o => o.screening_id === c.screening_id || o.case_assignment_id === c.id);
    const relatedRx = prescriptions.find(p => p.screening_id === c.screening_id || p.case_assignment_id === c.id);

    let currentStatus = c.status;
    if (relatedRx) {
      currentStatus = 'resolved';
    } else if (relatedOrder) {
      if (relatedOrder.order_status === 'completed' || relatedOrder.order_status === 'report_ready') {
        currentStatus = 'lab_ready';
      } else {
        currentStatus = 'waiting_for_lab_report';
      }
    }

    return {
      ...c,
      status: currentStatus,
      lab_order: relatedOrder || c.lab_order,
      prescription: relatedRx || c.prescription
    };
  });

  res.json({ success: true, cases: enriched });
});

/**
 * POST /api/portal/doctor/:doctorId/cases/:caseId/review
 * Doctor saves clinical observations / review notes
 */
router.post('/doctor/:doctorId/cases/:caseId/review', (req, res) => {
  const { caseId } = req.params;
  const { observations, recommendations, follow_up } = req.body;

  const cases = readJson(PATIENT_CASES_FILE);
  const idx = cases.findIndex(c => c.id === caseId);

  if (idx === -1) {
    return res.status(404).json({ error: 'Case not found' });
  }

  cases[idx].doctor_review = {
    observations,
    recommendations,
    follow_up,
    updated_at: new Date().toISOString()
  };

  writeJson(PATIENT_CASES_FILE, cases);
  res.json({ success: true, case: cases[idx] });
});

/**
 * POST /api/portal/doctor/:doctorId/cases/:caseId/lab-order
 * Doctor refers patient to Lab Panel for diagnostic investigations.
 * Splits fee: 25% Doctor (or 0% if waived) / 75% Platform.
 * Sets case status to 'waiting_for_lab_report'.
 */
router.post('/doctor/:doctorId/cases/:caseId/lab-order', (req, res) => {
  const { doctorId, caseId } = req.params;
  const {
    tests = [],
    clinical_notes = '',
    waive_commission = false
  } = req.body;

  if (!tests.length) {
    return res.status(400).json({ error: 'At least one diagnostic test must be selected.' });
  }

  const cases = readJson(PATIENT_CASES_FILE);
  const caseItem = cases.find(c => c.id === caseId);
  if (!caseItem) {
    return res.status(404).json({ error: 'Case not found' });
  }

  // Calculate fees
  const totalFee = tests.reduce((sum, t) => sum + (parseFloat(t.fee || t.standard_fee) || 1200), 0);
  const doctorShare = waive_commission ? 0.00 : parseFloat((totalFee * 0.25).toFixed(2));
  const platformShare = parseFloat((totalFee - doctorShare).toFixed(2));

  const orderId = `lab_${Date.now()}`;
  const newOrder = {
    id: orderId,
    screening_id: caseItem.screening_id,
    case_assignment_id: caseId,
    doctor_id: doctorId,
    doctor_name: caseItem.doctor_name || 'Dr. Specialist',
    patient_id: caseItem.patient_id,
    patient_name: caseItem.patient_name || 'Patient',
    tests_requested: tests,
    clinical_notes,
    total_lab_fee: totalFee,
    doctor_commission_waived: Boolean(waive_commission),
    doctor_share: doctorShare,
    platform_share: platformShare,
    order_status: 'awaiting_payment',
    payment_status: 'pending',
    created_at: new Date().toISOString(),
    report_findings: null,
    report_summary: null
  };

  // 1. Add to lab orders file (consumed by Lab Panel)
  const orders = readJson(LAB_ORDERS_FILE);
  orders.unshift(newOrder);
  writeJson(LAB_ORDERS_FILE, orders);

  // 2. Update case status to 'waiting_for_lab_report'
  caseItem.status = 'waiting_for_lab_report';
  caseItem.lab_order = newOrder;
  writeJson(PATIENT_CASES_FILE, cases);

  res.json({
    success: true,
    order: newOrder,
    case_status: 'waiting_for_lab_report',
    message: 'Lab referral submitted. Case set to waiting for lab report. Patient will be notified to pay lab fees via SSLCommerz.'
  });
});

/**
 * GET /api/portal/doctor/:doctorId/cases/:caseId/lab-report
 * Doctor views completed pathology report findings
 */
router.get('/doctor/:doctorId/cases/:caseId/lab-report', (req, res) => {
  const { caseId } = req.params;
  const cases = readJson(PATIENT_CASES_FILE);
  const caseItem = cases.find(c => c.id === caseId);
  const labOrders = readJson(LAB_ORDERS_FILE);

  const order = labOrders.find(o =>
    (caseItem && o.screening_id === caseItem.screening_id) || o.case_assignment_id === caseId
  );

  if (!order) {
    return res.json({ has_lab_order: false, message: 'No lab order found for this case.' });
  }

  const isReady = order.order_status === 'completed' || order.order_status === 'report_ready';
  res.json({
    has_lab_order: true,
    order_id: order.id,
    order_status: order.order_status,
    payment_status: order.payment_status,
    report_findings: order.report_findings,
    report_summary: order.report_summary,
    technician_name: order.technician_name,
    completed_at: order.completed_at,
    is_ready: isReady
  });
});

/**
 * POST /api/portal/doctor/:doctorId/cases/:caseId/prescription
 * Doctor creates prescription, generates PDF, and marks case resolved
 */
router.post('/doctor/:doctorId/cases/:caseId/prescription', async (req, res, next) => {
  try {
    const { doctorId, caseId } = req.params;
    const {
      diagnosis,
      medications = [],
      clinical_advice = '',
      next_follow_up = '2 weeks'
    } = req.body;

    if (!diagnosis || !diagnosis.trim()) {
      return res.status(400).json({ error: 'Clinical diagnosis is required.' });
    }

    const cases = readJson(PATIENT_CASES_FILE);
    const caseIdx = cases.findIndex(c => c.id === caseId);
    if (caseIdx === -1) {
      return res.status(404).json({ error: 'Case not found' });
    }
    const caseItem = cases[caseIdx];

    // Check lab report findings
    const labOrders = readJson(LAB_ORDERS_FILE);
    const order = labOrders.find(o => o.screening_id === caseItem.screening_id || o.case_assignment_id === caseId);
    const labFindings = order && order.report_findings ? `${order.report_summary || 'Findings'}: ${order.report_findings}` : null;

    // Doctor profile details
    const supabase = getSupabaseClient();
    const { data: docProfile } = await supabase
      .from('doctor_profiles')
      .select('display_name, specialization, qualification, registration_reference')
      .eq('clerk_user_id', doctorId)
      .maybeSingle();

    const doctorName = docProfile?.display_name || caseItem.doctor_name || 'Dr. Specialist';
    const doctorTitle = `${docProfile?.qualification || 'BDS'}, ${docProfile?.specialization || 'Oral Surgery'}`;
    const doctorRegNo = docProfile?.registration_reference || 'BMDC-REG-48291';

    // Generate PDF Buffer
    const pdfBuffer = await generatePrescriptionPdfBuffer({
      doctorName,
      doctorTitle,
      doctorRegNo,
      patientName: caseItem.patient_name,
      patientId: caseItem.patient_id,
      screeningId: caseItem.screening_id,
      diagnosis,
      medications,
      clinicalAdvice: clinical_advice,
      followUp: next_follow_up,
      labFindings,
      createdAt: new Date().toISOString()
    });

    const pdfBase64 = pdfBuffer.toString('base64');
    const rxId = `rx_${Date.now()}`;

    const prescriptionRecord = {
      id: rxId,
      case_assignment_id: caseId,
      screening_id: caseItem.screening_id,
      doctor_id: doctorId,
      doctor_name: doctorName,
      doctor_title: doctorTitle,
      doctor_reg_no: doctorRegNo,
      patient_id: caseItem.patient_id,
      patient_name: caseItem.patient_name,
      diagnosis,
      medications,
      clinical_advice,
      next_follow_up,
      lab_findings: labFindings,
      pdf_filename: `prescription_${caseItem.screening_id.slice(0, 8)}.pdf`,
      pdf_data_base64: pdfBase64,
      created_at: new Date().toISOString(),
      status: 'resolved'
    };

    // 1. Save in prescriptions.json
    const prescriptions = readJson(PRESCRIPTIONS_FILE);
    prescriptions.unshift(prescriptionRecord);
    writeJson(PRESCRIPTIONS_FILE, prescriptions);

    // 2. Update case to resolved
    caseItem.status = 'resolved';
    caseItem.prescription = prescriptionRecord;
    cases[caseIdx] = caseItem;
    writeJson(PATIENT_CASES_FILE, cases);

    res.json({
      success: true,
      prescription_id: rxId,
      case_status: 'resolved',
      pdf_filename: prescriptionRecord.pdf_filename,
      message: 'Prescription successfully issued and signed. Case status marked as resolved.'
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/portal/doctor/:doctorId/earnings
 * Doctor earnings breakdown (80% consultations + 25% lab), due balance, and withdrawal status
 */
router.get('/doctor/:doctorId/earnings', async (req, res, next) => {
  try {
    const { doctorId } = req.params;

    // Get all transactions where doctor_id matches
    const allTxs = await financialStore.getAllTransactions();
    const docTxs = allTxs.filter(t => t.doctor_id === doctorId && t.payment_status === 'completed');

    const totalEarned = docTxs.reduce((sum, t) => sum + (parseFloat(t.doctor_share) || 0), 0);

    // Get withdrawals
    const withdrawals = await withdrawalStore.getDoctorWithdrawals(doctorId);
    const totalPaid = withdrawals
      .filter(w => w.status === 'resolved' || w.status === 'paid')
      .reduce((sum, w) => sum + (parseFloat(w.amount) || 0), 0);

    const pendingWithdrawal = withdrawals
      .filter(w => w.status === 'pending')
      .reduce((sum, w) => sum + (parseFloat(w.amount) || 0), 0);

    const dueAmount = Math.max(0, parseFloat((totalEarned - totalPaid).toFixed(2)));
    const availableBalance = Math.max(0, parseFloat((dueAmount - pendingWithdrawal).toFixed(2)));

    // Preferred payout method
    const preferredMethod = await withdrawalStore.getDoctorPreferredPayoutMethod(doctorId) || { method: 'bkash', account_number: '01700000000' };

    res.json({
      success: true,
      doctor_id: doctorId,
      currency: 'BDT',
      total_earned: parseFloat(totalEarned.toFixed(2)),
      total_withdrawn: parseFloat(totalPaid.toFixed(2)),
      pending_withdrawn: parseFloat(pendingWithdrawal.toFixed(2)),
      due_amount: dueAmount,
      available_balance: availableBalance,
      preferred_payment_method: preferredMethod,
      withdrawals,
      transactions: docTxs
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/portal/doctor/:doctorId/payout-method
 * Doctor updates their preferred withdrawal method
 */
router.put('/doctor/:doctorId/payout-method', async (req, res, next) => {
  try {
    const { doctorId } = req.params;
    const { method, account_number, account_holder } = req.body;

    const updated = await withdrawalStore.setDoctorPreferredPayoutMethod(doctorId, {
      method: method || 'bkash',
      account_number: account_number || '',
      account_holder: account_holder || '',
      updated_at: new Date().toISOString()
    });

    res.json({ success: true, payout_method: updated });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/portal/doctor/:doctorId/withdraw
 * Doctor requests a payout withdrawal
 */
router.post('/doctor/:doctorId/withdraw', async (req, res, next) => {
  try {
    const { doctorId } = req.params;
    const { amount, payment_method, account_details, notes } = req.body;

    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) {
      return res.status(400).json({ error: 'Valid withdrawal amount is required.' });
    }

    const docName = req.body.doctor_name || 'Dr. Specialist';

    const createFn = (withdrawalStore.createWithdrawalRequest || withdrawalStore.createWithdrawal).bind(withdrawalStore);
    const reqRecord = await createFn({
      doctor_id: doctorId,
      doctor_name: docName,
      amount: amt,
      payment_method: payment_method || 'bkash',
      account_details: account_details || {},
      notes: notes || ''
    });

    res.json({
      success: true,
      withdrawal: reqRecord,
      message: 'Withdrawal request submitted. Superadmin will review and disburse payout.'
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/portal/patient/:patientId/cases
 * Patient's consultation history and prescriptions
 */
router.get('/patient/:patientId/cases', (req, res) => {
  const { patientId } = req.params;
  const cases = readJson(PATIENT_CASES_FILE);
  const labOrders = readJson(LAB_ORDERS_FILE);
  const prescriptions = readJson(PRESCRIPTIONS_FILE);

  const patientCases = cases.filter(c => c.patient_id === patientId || !c.patient_id);

  const enriched = patientCases.map(c => {
    const relatedOrder = labOrders.find(o => o.screening_id === c.screening_id || o.case_assignment_id === c.id);
    const relatedRx = prescriptions.find(p => p.screening_id === c.screening_id || p.case_assignment_id === c.id);

    let currentStatus = c.status;
    if (relatedRx) {
      currentStatus = 'resolved';
    } else if (relatedOrder) {
      if (relatedOrder.order_status === 'completed' || relatedOrder.order_status === 'report_ready') {
        currentStatus = 'lab_ready';
      } else {
        currentStatus = 'waiting_for_lab_report';
      }
    }

    return {
      ...c,
      status: currentStatus,
      lab_order: relatedOrder || c.lab_order,
      prescription: relatedRx || c.prescription
    };
  });

  res.json({ success: true, cases: enriched });
});

/**
 * POST /api/portal/lab-payment/confirm
 * Patient pays lab investigation fee via SSLCommerz Sandbox
 */
router.post('/lab-payment/confirm', async (req, res, next) => {
  try {
    const {
      lab_order_id,
      screening_id,
      patient_id,
      patient_name,
      doctor_id,
      doctor_name,
      total_amount,
      doctor_commission_waived,
      test_names = ['Oral Cytology'],
      tran_id,
      val_id
    } = req.body;

    const gross = parseFloat(total_amount) || 1200.00;
    const gatewayTranId = tran_id || `SSLCZ_LAB_${Date.now()}`;

    // 1. Financial ledger record with 25/75 split (0/75 if waived)
    const tx = await financialStore.recordLabPayment({
      screening_id,
      patient_id: patient_id || 'patient_anon',
      patient_name: patient_name || 'Patient',
      doctor_id: doctor_id || 'doctor_ref',
      doctor_name: doctor_name || 'Referring Doctor',
      total_amount: gross,
      doctor_commission_waived: Boolean(doctor_commission_waived),
      test_names,
      gateway_tran_id: gatewayTranId,
      gateway_val_id: val_id || `VAL_LAB_${Date.now()}`
    });

    // 2. Update lab order in lab_orders.json to 'received_by_lab'
    const orders = readJson(LAB_ORDERS_FILE);
    const idx = orders.findIndex(o => o.id === lab_order_id || o.screening_id === screening_id);
    let updatedOrder = null;
    if (idx !== -1) {
      orders[idx].payment_status = 'paid';
      orders[idx].order_status = 'received_by_lab';
      orders[idx].paid_at = new Date().toISOString();
      updatedOrder = orders[idx];
      writeJson(LAB_ORDERS_FILE, orders);
    }

    res.json({
      success: true,
      transaction: tx,
      lab_order: updatedOrder,
      message: 'Lab fee paid via SSLCommerz Sandbox. Order received by Pathology Lab Panel.'
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/portal/screenings/:screeningId/prescription.pdf
 * Download or view prescription PDF
 */
router.get('/screenings/:screeningId/prescription.pdf', (req, res) => {
  const { screeningId } = req.params;
  const prescriptions = readJson(PRESCRIPTIONS_FILE);
  const rx = prescriptions.find(p => p.screening_id === screeningId || p.case_assignment_id === screeningId);

  if (!rx || !rx.pdf_data_base64) {
    return res.status(404).json({ error: 'Prescription PDF not found for this screening.' });
  }

  const pdfBytes = Buffer.from(rx.pdf_data_base64, 'base64');
  const filename = rx.pdf_filename || `prescription_${screeningId.slice(0, 8)}.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  res.send(pdfBytes);
});

module.exports = router;
