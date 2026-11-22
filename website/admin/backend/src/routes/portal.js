const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { getSupabaseClient } = require('../supabase');
const doctorFeeStore = require('../doctorFeeStore');
const financialStore = require('../financialStore');
const withdrawalStore = require('../withdrawalStore');
const sslcommerz = require('../sslcommerz');
const { generatePrescriptionPdfBuffer } = require('../prescriptionPdf');
const screeningModel = require('../screeningModel');

const router = express.Router();

// File paths
const DATA_DIR = path.resolve(__dirname, '../../data');
const LAB_ORDERS_FILE = path.resolve(__dirname, '../../../../lab/backend/data/lab_orders.json');
const PRESCRIPTIONS_FILE = path.resolve(__dirname, '../../../../../backend/data/prescriptions.json');
const PATIENT_CASES_FILE = path.join(DATA_DIR, 'patient_consultation_cases.json');
const REGISTERED_PATIENTS_FILE = path.join(DATA_DIR, 'portal_registered_patients.json');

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

// -------------------------------------------------------------
// Doctor Identity, Aliases & Multi-Workspace Mapping
// -------------------------------------------------------------
const DOCTOR_ALIAS_MAP = {
  siam: {
    canonical_id: 'user_3M5Rxr9r4LZK6rIMnnZ8AelJ7EN',
    display_name: 'Md. Siam kabir',
    specialization: 'Neurosurgeon',
    qualification: 'MBBS',
    workplace: 'Dhaka Medical College, Dhaka',
    registration_reference: '2207106',
    aliases: [
      'user_3M5Rxr9r4LZK6rIMnnZ8AelJ7EN',
      'user_doc_siam_001',
      'doc_siam_kabir',
      'doc_siam_001',
      '2207106',
      'BMDC-A-99231',
      'bmdc-a-99231',
      'BMDC-2207106',
      'bmdc-2207106'
    ],
    name_keywords: ['siam', 'kabir']
  },
  rafiqul: {
    canonical_id: 'user_doc1795043645855amlzxggh',
    display_name: 'Dr. Rafiqul Islam, BDS',
    specialization: 'Oral & Maxillofacial Surgery',
    qualification: 'BDS, FCPS (Oral Surgery)',
    workplace: 'Dhaka Dental College Hospital',
    registration_reference: 'BMDC-REG-48291',
    aliases: [
      'user_doc1795043645855amlzxggh',
      'user_doc1795043672181p0xrmzzr',
      'user_doc1795045100411q5825uif',
      'user_3MMaQo2yR36B5v9K8sJ7t4L1Q0w',
      'BMDC-A-78491',
      'bmdc-a-78491',
      'BMDC-REG-48291',
      'bmdc-reg-48291'
    ],
    name_keywords: ['rafiqul', 'rafiq']
  },
  shawon: {
    canonical_id: 'user_doc1795043667134gkcysram',
    display_name: 'Shawon',
    specialization: 'Oral Clinician, BDS',
    qualification: 'BDS',
    workplace: 'KUET',
    registration_reference: '2207103',
    aliases: [
      'user_doc1795043667134gkcysram',
      'user_doc_shawon_001',
      '2207103',
      'BMDC-A-54321',
      'bmdc-a-54321',
      'BMDC-2207103',
      'bmdc-2207103'
    ],
    name_keywords: ['shawon']
  }
};

function matchesDoctor(docIdOrKeyword, caseDoctorId, caseDoctorName) {
  if (!caseDoctorId) return true;
  const target = (docIdOrKeyword || '').toLowerCase().trim();
  const cId = (caseDoctorId || '').toLowerCase().trim();
  const cName = (caseDoctorName || '').toLowerCase().trim();

  if (target === cId) return true;

  for (const key of Object.keys(DOCTOR_ALIAS_MAP)) {
    const meta = DOCTOR_ALIAS_MAP[key];
    const isTargetThisDoctor =
      meta.aliases.some(a => a.toLowerCase() === target) ||
      meta.name_keywords.some(k => target.includes(k));

    if (isTargetThisDoctor) {
      const isCaseMatch =
        meta.aliases.some(a => a.toLowerCase() === cId) ||
        meta.name_keywords.some(k => cName.includes(k));
      if (isCaseMatch) return true;
    }
  }

  return cId === target || (cName && cName.includes(target));
}

function resolveCanonicalDoctor(identifier) {
  const clean = (identifier || '').toLowerCase().trim();
  for (const key of Object.keys(DOCTOR_ALIAS_MAP)) {
    const meta = DOCTOR_ALIAS_MAP[key];
    const match =
      meta.aliases.some(a => a.toLowerCase() === clean) ||
      meta.name_keywords.some(k => clean.includes(k));
    if (match) {
      return {
        clerk_user_id: meta.canonical_id,
        display_name: meta.display_name,
        specialization: meta.specialization,
        qualification: meta.qualification,
        workplace: meta.workplace,
        registration_reference: meta.registration_reference,
        verification_state: 'verified'
      };
    }
  }
  return null;
}

// -------------------------------------------------------------
// Authentication Endpoints for Patient & Doctor Portals
// -------------------------------------------------------------

/**
 * POST /api/portal/auth/patient/login
 * Authenticate patient via email/phone and password
 */
router.post('/auth/patient/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanEmail) {
      return res.status(400).json({ error: 'Email or patient identifier is required.' });
    }

    // 1. Check local registered patients
    const localPatients = readJson(REGISTERED_PATIENTS_FILE);
    let matchedPatient = localPatients.find(p =>
      (p.verified_email || '').toLowerCase() === cleanEmail ||
      (p.clerk_user_id || '').toLowerCase() === cleanEmail
    );

    // 2. Check Supabase patients
    if (!matchedPatient) {
      try {
        const supabase = getSupabaseClient();
        const { data: supaPatients } = await supabase
          .from('patient_profiles')
          .select('clerk_user_id, display_name, verified_email');
        if (supaPatients && supaPatients.length > 0) {
          matchedPatient = supaPatients.find(p =>
            (p.verified_email || '').toLowerCase() === cleanEmail ||
            (p.clerk_user_id || '').toLowerCase() === cleanEmail ||
            (p.display_name || '').toLowerCase() === cleanEmail
          );
        }
      } catch (err) {
        console.warn('Supabase patient lookup warning:', err.message);
      }
    }

    // 3. Fallback demo patient if testing
    if (!matchedPatient) {
      if (cleanEmail === 'router8381@gmail.com' || cleanEmail.includes('masum')) {
        matchedPatient = {
          clerk_user_id: 'user_3MIYyaLfNSOS1zAXLmDDFkLOGgv',
          display_name: 'Masum Mollah',
          verified_email: 'router8381@gmail.com'
        };
      } else if (cleanEmail === 'shahidur8381@gmail.com' || cleanEmail.includes('shahidur')) {
        matchedPatient = {
          clerk_user_id: 'user_3MQZl3C0uJshs4dI7l8t5lT1Q2w',
          display_name: 'Md Shahidur Rahman',
          verified_email: 'shahidur8381@gmail.com'
        };
      } else {
        return res.status(401).json({ error: 'Patient account not found. Please register or verify credentials.' });
      }
    }

    const token = `pat_sess_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;

    res.json({
      success: true,
      token,
      patient: {
        clerk_user_id: matchedPatient.clerk_user_id,
        display_name: matchedPatient.display_name || 'Patient',
        verified_email: matchedPatient.verified_email || cleanEmail,
        phone: matchedPatient.phone || '+880 1700-000000'
      },
      message: 'Patient authenticated successfully.'
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Login failed.' });
  }
});

/**
 * POST /api/portal/auth/patient/register
 * Register a new patient account
 */
router.post('/auth/patient/register', async (req, res) => {
  try {
    const { display_name, email, phone, gender, age, password } = req.body || {};
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanName = (display_name || '').trim();

    if (!cleanEmail || !cleanName) {
      return res.status(400).json({ error: 'Full name and email are required for patient registration.' });
    }

    const newPatientId = `user_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const newPatient = {
      clerk_user_id: newPatientId,
      display_name: cleanName,
      verified_email: cleanEmail,
      phone: phone || '',
      gender: gender || 'Unspecified',
      age: age ? parseInt(age, 10) : null,
      created_at: new Date().toISOString()
    };

    // Store in local file
    const localPatients = readJson(REGISTERED_PATIENTS_FILE);
    const existingIndex = localPatients.findIndex(p => (p.verified_email || '').toLowerCase() === cleanEmail);
    if (existingIndex >= 0) {
      localPatients[existingIndex] = { ...localPatients[existingIndex], ...newPatient };
    } else {
      localPatients.push(newPatient);
    }
    writeJson(REGISTERED_PATIENTS_FILE, localPatients);

    // Also attempt Supabase upsert (graceful on error)
    try {
      const supabase = getSupabaseClient();
      await supabase.from('patient_profiles').upsert({
        clerk_user_id: newPatientId,
        display_name: cleanName,
        verified_email: cleanEmail,
        updated_at: new Date().toISOString()
      }, { onConflict: 'clerk_user_id' });
    } catch (e) {
      console.warn('Supabase patient register note:', e.message);
    }

    const token = `pat_sess_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;

    res.json({
      success: true,
      token,
      patient: newPatient,
      message: 'Patient registered successfully.'
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Registration failed.' });
  }
});

/**
 * POST /api/portal/auth/patient/logout
 */
router.post('/auth/patient/logout', (req, res) => {
  res.json({ success: true, message: 'Patient logged out.' });
});

/**
 * POST /api/portal/auth/doctor/login
 * Authenticate doctor via email / BMDC registration reference
 */
router.post('/auth/doctor/login', async (req, res) => {
  try {
    const { email, registration_reference, password } = req.body || {};
    const identifier = (email || registration_reference || '').trim().toLowerCase();

    if (!identifier) {
      return res.status(400).json({ error: 'Doctor email or BMDC registration reference is required.' });
    }

    // 1. Check known doctor aliases and canonical identities
    let matchedDoc = resolveCanonicalDoctor(identifier);

    // 2. Check Supabase doctor_profiles
    if (!matchedDoc) {
      try {
        const supabase = getSupabaseClient();
        const { data: docs } = await supabase
          .from('doctor_profiles')
          .select('clerk_user_id, display_name, specialization, qualification, workplace, registration_reference, verification_state');

        if (docs && docs.length > 0) {
          matchedDoc = docs.find(d =>
            (d.clerk_user_id || '').toLowerCase() === identifier ||
            (d.registration_reference || '').toLowerCase() === identifier ||
            (d.display_name || '').toLowerCase().includes(identifier)
          );
        }
      } catch (err) {
        console.warn('Supabase doctor lookup warning:', err.message);
      }
    }

    // 3. Fallback to known verified clinicians
    if (!matchedDoc) {
      if (identifier.includes('rafiqul') || identifier.includes('78491') || identifier.includes('48291') || identifier.includes('rafiq')) {
        matchedDoc = {
          clerk_user_id: 'user_doc1795043645855amlzxggh',
          display_name: 'Dr. Rafiqul Islam, BDS',
          specialization: 'Oral & Maxillofacial Surgery',
          qualification: 'BDS, FCPS (Oral Surgery)',
          workplace: 'Dhaka Dental College Hospital',
          registration_reference: 'BMDC-REG-48291',
          verification_state: 'verified'
        };
      } else if (identifier.includes('siam') || identifier.includes('neuro') || identifier.includes('99231') || identifier.includes('2207106')) {
        matchedDoc = {
          clerk_user_id: 'user_3M5Rxr9r4LZK6rIMnnZ8AelJ7EN',
          display_name: 'Md. Siam kabir',
          specialization: 'Neurosurgeon',
          qualification: 'MBBS',
          workplace: 'Dhaka Medical College, Dhaka',
          registration_reference: '2207106',
          verification_state: 'verified'
        };
      } else if (identifier.includes('shawon') || identifier.includes('oral') || identifier.includes('2207103')) {
        matchedDoc = {
          clerk_user_id: 'user_doc1795043667134gkcysram',
          display_name: 'Shawon',
          specialization: 'Oral Clinician, BDS',
          qualification: 'BDS',
          workplace: 'KUET',
          registration_reference: '2207103',
          verification_state: 'verified'
        };
      } else {
        return res.status(401).json({ error: 'Doctor account not found. Please verify BMDC reference or email.' });
      }
    }

    const token = `doc_sess_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;

    res.json({
      success: true,
      token,
      doctor: matchedDoc,
      message: 'Doctor authenticated successfully.'
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Doctor login failed.' });
  }
});

/**
 * POST /api/portal/auth/doctor/logout
 */
router.post('/auth/doctor/logout', (req, res) => {
  res.json({ success: true, message: 'Doctor logged out.' });
});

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
 * GET /api/portal/screening/diseases
 * List clinical oral disease conditions available for manual testing mode
 */
router.get('/screening/diseases', (req, res) => {
  res.json({
    success: true,
    diseases: Object.values(screeningModel.CLINICAL_DISEASE_CATALOG)
  });
});

/**
 * POST /api/portal/screening
 * POST /api/portal/screening/analyze
 * Patient AI Oral Lesion Screening model: handles photo uploads/captures and manual testing mode
 */
const handleScreeningAnalysis = async (req, res) => {
  try {
    const report = await screeningModel.analyzeScreening(req.body);
    res.json({
      success: true,
      screening: report,
      message: 'Oral lesion clinical AI screening complete.'
    });
  } catch (err) {
    console.error('Screening analysis error:', err);
    res.status(500).json({ error: err.message || 'Screening analysis failed.' });
  }
};

router.post('/screening', handleScreeningAnalysis);
router.post('/screening/analyze', handleScreeningAnalysis);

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

  // Filter cases for this doctor with flexible multi-alias matching
  const doctorCases = cases.filter(c => matchesDoctor(doctorId, c.doctor_id, c.doctor_name));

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

    // Get all transactions where doctor matches
    const allTxs = await financialStore.getAllTransactions();
    const docTxs = allTxs.filter(t => matchesDoctor(doctorId, t.doctor_id, t.doctor_name) && t.payment_status === 'completed');

    const totalEarned = docTxs.reduce((sum, t) => sum + (parseFloat(t.doctor_share) || 0), 0);

    // Get withdrawals for this doctor
    const allWithdrawals = await withdrawalStore.getAllWithdrawals();
    const withdrawals = allWithdrawals.filter(w => matchesDoctor(doctorId, w.doctor_id, w.doctor_name));
    const totalPaid = withdrawals
      .filter(w => w.status === 'resolved' || w.status === 'paid')
      .reduce((sum, w) => sum + (parseFloat(w.amount) || 0), 0);

    const pendingWithdrawal = withdrawals
      .filter(w => w.status === 'pending')
      .reduce((sum, w) => sum + (parseFloat(w.amount) || 0), 0);

    const dueAmount = Math.max(0, parseFloat((totalEarned - totalPaid).toFixed(2)));
    const availableBalance = Math.max(0, parseFloat((dueAmount - pendingWithdrawal).toFixed(2)));

    // Preferred payout method
    let preferredMethod = await withdrawalStore.getDoctorPreferredPayoutMethod(doctorId);
    if (!preferredMethod) {
      for (const key of Object.keys(DOCTOR_ALIAS_MAP)) {
        const meta = DOCTOR_ALIAS_MAP[key];
        if (matchesDoctor(doctorId, meta.canonical_id, meta.display_name)) {
          for (const alias of meta.aliases) {
            preferredMethod = await withdrawalStore.getDoctorPreferredPayoutMethod(alias);
            if (preferredMethod) break;
          }
        }
        if (preferredMethod) break;
      }
    }
    if (!preferredMethod) {
      preferredMethod = { method: 'bkash', account_number: '01712345678' };
    }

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
