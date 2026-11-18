const fs = require('fs');
const path = require('path');
const { getSupabaseClient } = require('./supabase');

const DATA_DIR = path.resolve(__dirname, '../data');
const FEES_FILE = path.join(DATA_DIR, 'doctor_fees.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadFees() {
  ensureDataDir();
  if (!fs.existsSync(FEES_FILE)) {
    // Default seed
    return {
      default_fee: 500,
    };
  }
  try {
    const raw = fs.readFileSync(FEES_FILE, 'utf8');
    return JSON.parse(raw) || {};
  } catch (err) {
    return {};
  }
}

function saveFees(data) {
  ensureDataDir();
  try {
    fs.writeFileSync(FEES_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('[DoctorFeeStore] Could not write file:', err.message);
  }
}

const doctorFeeStore = {
  getDoctorFee(doctorId) {
    const all = loadFees();
    return all[doctorId] !== undefined ? all[doctorId] : 500;
  },

  getAllFees() {
    return loadFees();
  },

  async setDoctorFee(doctorId, fee) {
    const all = loadFees();
    const cleanFee = parseInt(fee, 10) || 500;
    all[doctorId] = cleanFee;
    saveFees(all);

    // Attempt to sync to Supabase doctor_profiles if consultation_fee column is available
    try {
      const supabase = getSupabaseClient();
      await supabase
        .from('doctor_profiles')
        .update({ consultation_fee: cleanFee })
        .eq('clerk_user_id', doctorId);
    } catch (_) {}

    return cleanFee;
  },
};

module.exports = doctorFeeStore;