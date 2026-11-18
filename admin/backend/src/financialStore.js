const fs = require('fs');
const path = require('path');
const { getSupabaseClient } = require('./supabase');

const DATA_DIR = path.resolve(__dirname, '../data');
const FINANCIAL_FILE = path.join(DATA_DIR, 'financial_ledger.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadTransactions() {
  ensureDataDir();
  if (!fs.existsSync(FINANCIAL_FILE)) {
    // Seed initial realistic demonstration transactions
    const initial = [
      {
        id: 'tx-1001-init',
        transaction_type: 'consultation_fee',
        screening_id: 'scr-demo-01',
        review_request_id: 'rev-demo-01',
        patient_id: 'user_3MICQ0hgsgO6H5voYngC9KYpuT9',
        patient_name: 'John Patient Doe',
        doctor_id: 'doc_siam_kabir',
        doctor_name: 'Dr. Md. Siam Kabir',
        total_amount: 800.00,
        doctor_share: 640.00, // 80%
        platform_share: 160.00, // 20%
        is_doctor_commission_waived: false,
        payment_gateway: 'sslcommerz_sandbox',
        gateway_tran_id: 'ORALYN_TX_982341234',
        payment_status: 'completed',
        currency: 'BDT',
        description: 'Doctor Consultation Fee (80% Doctor / 20% Platform)',
        created_at: new Date(Date.now() - 3600 * 1000 * 24).toISOString(),
        paid_at: new Date(Date.now() - 3600 * 1000 * 24).toISOString(),
      },
      {
        id: 'tx-1002-init',
        transaction_type: 'lab_fee',
        screening_id: 'scr-demo-01',
        review_request_id: 'rev-demo-01',
        patient_id: 'user_3MICQ0hgsgO6H5voYngC9KYpuT9',
        patient_name: 'John Patient Doe',
        doctor_id: 'doc_siam_kabir',
        doctor_name: 'Dr. Md. Siam Kabir',
        total_amount: 1200.00,
        doctor_share: 300.00, // 25%
        platform_share: 900.00, // 75%
        is_doctor_commission_waived: false,
        payment_gateway: 'sslcommerz_sandbox',
        gateway_tran_id: 'ORALYN_TX_982341235',
        payment_status: 'completed',
        currency: 'BDT',
        description: 'Lab Order: Oral Exfoliative Cytology (25% Doctor / 75% Platform)',
        created_at: new Date(Date.now() - 3600 * 1000 * 12).toISOString(),
        paid_at: new Date(Date.now() - 3600 * 1000 * 12).toISOString(),
      },
      {
        id: 'tx-1003-init',
        transaction_type: 'lab_fee',
        screening_id: 'scr-demo-02',
        review_request_id: 'rev-demo-02',
        patient_id: 'user_3M0AUzbT1ibsCUZ7M8296u0y759',
        patient_name: 'Sarah Rahman',
        doctor_id: 'doc_siam_kabir',
        doctor_name: 'Dr. Md. Siam Kabir',
        total_amount: 800.00,
        doctor_share: 0.00, // Doctor waived 25%
        platform_share: 600.00, // 75% platform
        is_doctor_commission_waived: true,
        payment_gateway: 'sslcommerz_sandbox',
        gateway_tran_id: 'ORALYN_TX_982341236',
        payment_status: 'completed',
        currency: 'BDT',
        description: 'Lab Order: Toluidine Blue Vital Tissue Staining (Doctor waived 25% commission)',
        created_at: new Date(Date.now() - 3600 * 1000 * 4).toISOString(),
        paid_at: new Date(Date.now() - 3600 * 1000 * 4).toISOString(),
      }
    ];
    saveTransactions(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(FINANCIAL_FILE, 'utf8');
    return JSON.parse(raw) || [];
  } catch (err) {
    console.warn('[FinancialStore] Could not read file:', err.message);
    return [];
  }
}

function saveTransactions(data) {
  ensureDataDir();
  try {
    fs.writeFileSync(FINANCIAL_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('[FinancialStore] Could not write file:', err.message);
  }
}

const financialStore = {
  getAllTransactions() {
    return loadTransactions();
  },

  /**
   * Record a consultation payment (80% doctor, 20% platform)
   */
  async recordConsultationPayment({
    screening_id,
    review_request_id,
    patient_id,
    patient_name,
    doctor_id,
    doctor_name,
    total_amount,
    gateway_tran_id,
    gateway_val_id,
    payment_status = 'completed',
  }) {
    const all = loadTransactions();
    const gross = parseFloat(total_amount) || 500.00;
    const doctorShare = parseFloat((gross * 0.80).toFixed(2));
    const platformShare = parseFloat((gross * 0.20).toFixed(2));

    const record = {
      id: `tx-cons-${Date.now()}`,
      transaction_type: 'consultation_fee',
      screening_id,
      review_request_id,
      patient_id,
      patient_name: patient_name || 'Oralyn Patient',
      doctor_id,
      doctor_name: doctor_name || 'Dr. Assigned Clinician',
      total_amount: gross,
      doctor_share: doctorShare,
      platform_share: platformShare,
      is_doctor_commission_waived: false,
      payment_gateway: 'sslcommerz_sandbox',
      gateway_tran_id: gateway_tran_id || `ORALYN_TX_${Date.now()}`,
      gateway_val_id: gateway_val_id || `VAL_${Date.now()}`,
      payment_status,
      currency: 'BDT',
      description: `Doctor Consultation Fee (${doctor_name || 'Doctor'}) - 80% Doctor / 20% Platform`,
      created_at: new Date().toISOString(),
      paid_at: new Date().toISOString(),
    };

    all.unshift(record);
    saveTransactions(all);

    // Sync to Supabase if table exists
    try {
      const supabase = getSupabaseClient();
      await supabase.from('financial_transactions').insert({
        transaction_type: record.transaction_type,
        screening_id: record.screening_id,
        review_request_id: record.review_request_id,
        patient_id: record.patient_id,
        doctor_id: record.doctor_id,
        doctor_name: record.doctor_name,
        total_amount: record.total_amount,
        doctor_share: record.doctor_share,
        platform_share: record.platform_share,
        is_doctor_commission_waived: false,
        payment_gateway: record.payment_gateway,
        gateway_tran_id: record.gateway_tran_id,
        gateway_val_id: record.gateway_val_id,
        payment_status: record.payment_status,
        currency: record.currency,
        description: record.description,
      });
    } catch (_) {}

    return record;
  },

  /**
   * Record a lab test payment (100% Platform / Lab Facility Revenue)
   */
  async recordLabPayment({
    screening_id,
    review_request_id,
    patient_id,
    patient_name,
    doctor_id,
    doctor_name,
    total_amount,
    doctor_commission_waived = false,
    test_names = [],
    gateway_tran_id,
    gateway_val_id,
    payment_status = 'completed',
  }) {
    const all = loadTransactions();
    const gross = parseFloat(total_amount) || 0.00;

    // Split rule: Lab revenue belongs 100% to platform (Lab Earn = Platform Earn)
    const doctorShare = 0.00;
    const platformShare = gross;

    const testSummary = test_names.length > 0 ? test_names.join(', ') : 'Oral Pathology Tests';

    const record = {
      id: `tx-lab-${Date.now()}`,
      transaction_type: 'lab_fee',
      screening_id,
      review_request_id,
      patient_id,
      patient_name: patient_name || 'Oralyn Patient',
      doctor_id,
      doctor_name: doctor_name || 'Dr. Referring Doctor',
      total_amount: gross,
      doctor_share: doctorShare,
      platform_share: platformShare,
      is_doctor_commission_waived: true,
      payment_gateway: 'sslcommerz_sandbox',
      gateway_tran_id: gateway_tran_id || `ORALYN_TX_LAB_${Date.now()}`,
      gateway_val_id: gateway_val_id || `VAL_LAB_${Date.now()}`,
      payment_status,
      currency: 'BDT',
      description: `Lab Tests: ${testSummary} (100% Platform Revenue)`,
      created_at: new Date().toISOString(),
      paid_at: new Date().toISOString(),
    };

    all.unshift(record);
    saveTransactions(all);

    // Sync to Supabase if table exists
    try {
      const supabase = getSupabaseClient();
      await supabase.from('financial_transactions').insert({
        transaction_type: record.transaction_type,
        screening_id: record.screening_id,
        review_request_id: record.review_request_id,
        patient_id: record.patient_id,
        doctor_id: record.doctor_id,
        doctor_name: record.doctor_name,
        total_amount: record.total_amount,
        doctor_share: record.doctor_share,
        platform_share: record.platform_share,
        is_doctor_commission_waived: record.is_doctor_commission_waived,
        payment_gateway: record.payment_gateway,
        gateway_tran_id: record.gateway_tran_id,
        gateway_val_id: record.gateway_val_id,
        payment_status: record.payment_status,
        currency: record.currency,
        description: record.description,
      });
    } catch (_) {}

    return record;
  },

  /**
   * Compute aggregated financial metrics
   */
  getFinancialSummary() {
    const list = loadTransactions();
    let totalGrossRevenue = 0;
    let totalPlatformEarnings = 0;
    let totalDoctorPayouts = 0;
    let consultationCount = 0;
    let labTestCount = 0;
    let waivedCommissionCount = 0;
    let totalWaivedAmount = 0;

    for (const tx of list) {
      if (tx.payment_status === 'completed') {
        totalGrossRevenue += tx.total_amount || 0;
        totalPlatformEarnings += tx.platform_share || 0;
        totalDoctorPayouts += tx.doctor_share || 0;

        if (tx.transaction_type === 'consultation_fee') {
          consultationCount++;
        } else if (tx.transaction_type === 'lab_fee') {
          labTestCount++;
          if (tx.is_doctor_commission_waived) {
            waivedCommissionCount++;
            totalWaivedAmount += (tx.total_amount * 0.25);
          }
        }
      }
    }

    let doctorBalances = { total_platform_due_to_doctors: 0, total_platform_paid_out: 0 };
    try {
      const withdrawalStore = require('./withdrawalStore');
      doctorBalances = withdrawalStore.getAllDoctorsDueBalances();
    } catch (_) {}

    return {
      total_gross_revenue: parseFloat(totalGrossRevenue.toFixed(2)),
      total_platform_earnings: parseFloat(totalPlatformEarnings.toFixed(2)),
      total_doctor_payouts: parseFloat(totalDoctorPayouts.toFixed(2)),
      total_doctor_earned: parseFloat(totalDoctorPayouts.toFixed(2)),
      total_doctor_due: doctorBalances.total_platform_due_to_doctors,
      total_doctor_paid_out: doctorBalances.total_platform_paid_out,
      consultation_transactions_count: consultationCount,
      lab_transactions_count: labTestCount,
      waived_commission_orders_count: waivedCommissionCount,
      total_waived_commission_amount: parseFloat(totalWaivedAmount.toFixed(2)),
      total_transactions_count: list.length,
      currency: 'BDT',
    };
  },
};

module.exports = financialStore;