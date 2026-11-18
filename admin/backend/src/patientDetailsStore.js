const fs = require('fs');
const path = require('path');
const { getSupabaseClient } = require('./supabase');

const DATA_DIR = path.resolve(__dirname, '../data');
const PATIENTS_FILE = path.join(DATA_DIR, 'patient_details.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadDetails() {
  ensureDataDir();
  if (!fs.existsSync(PATIENTS_FILE)) {
    return {};
  }
  try {
    const raw = fs.readFileSync(PATIENTS_FILE, 'utf8');
    return JSON.parse(raw) || {};
  } catch (err) {
    console.warn('[PatientDetailsStore] Could not read file:', err.message);
    return {};
  }
}

function saveDetails(data) {
  ensureDataDir();
  try {
    fs.writeFileSync(PATIENTS_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('[PatientDetailsStore] Could not write file:', err.message);
  }
}

const patientDetailsStore = {
  getDetails(userId) {
    const all = loadDetails();
    return all[userId] || null;
  },

  getAllDetails() {
    return loadDetails();
  },

  async setDetails(userId, fields = {}) {
    const all = loadDetails();
    const existing = all[userId] || {};

    const updated = {
      ...existing,
      clerk_user_id: userId,
      display_name: fields.display_name !== undefined ? fields.display_name?.trim() || null : existing.display_name || null,
      email: fields.email !== undefined ? fields.email?.trim() || null : existing.email || null,
      phone: fields.phone !== undefined ? fields.phone?.trim() || null : existing.phone || null,
      gender: fields.gender !== undefined ? fields.gender || null : existing.gender || null,
      notes: fields.notes !== undefined ? fields.notes?.trim() || null : existing.notes || null,
      updated_at: new Date().toISOString(),
    };

    all[userId] = updated;
    saveDetails(all);

    // Attempt to also sync to Supabase if columns are available
    try {
      const supabase = getSupabaseClient();
      await supabase
        .from('profiles')
        .update({
          display_name: updated.display_name,
          email: updated.email,
          phone: updated.phone,
        })
        .eq('clerk_user_id', userId);
    } catch (_) {
      // Column may not exist on remote schema yet
    }

    return updated;
  },

  removeDetails(userId) {
    const all = loadDetails();
    delete all[userId];
    saveDetails(all);
  },
};

module.exports = patientDetailsStore;
