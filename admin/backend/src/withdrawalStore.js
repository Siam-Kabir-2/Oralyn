const fs = require('fs');
const path = require('path');
const { getSupabaseClient } = require('./supabase');
const financialStore = require('./financialStore');

const DATA_DIR = path.resolve(__dirname, '../data');
const WITHDRAWALS_FILE = path.join(DATA_DIR, 'withdrawal_requests.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadWithdrawals() {
  ensureDataDir();
  if (!fs.existsSync(WITHDRAWALS_FILE)) {
    // Seed initial demonstration withdrawal
    const initial = [
      {
        id: 'wd-init-101',
        doctor_id: 'doc_siam_kabir',
        doctor_name: 'Dr. Md. Siam Kabir',
        amount: 500.00,
        payment_method: 'bkash',
        account_details: {
          phone_number: '01712345678',
          account_type: 'personal'
        },
        status: 'resolved',
        transaction_reference: 'BKH98234710',
        admin_notes: 'Paid via bKash Personal',
        rejection_reason: null,
        requested_at: new Date(Date.now() - 3600 * 1000 * 48).toISOString(),
        resolved_at: new Date(Date.now() - 3600 * 1000 * 42).toISOString(),
      }
    ];
    saveWithdrawals(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(WITHDRAWALS_FILE, 'utf8');
    return JSON.parse(raw) || [];
  } catch (err) {
    console.warn('[WithdrawalStore] Error reading file:', err.message);
    return [];
  }
}

function saveWithdrawals(data) {
  ensureDataDir();
  try {
    fs.writeFileSync(WITHDRAWALS_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('[WithdrawalStore] Error writing file:', err.message);
  }
}

class WithdrawalStore {
  getAllWithdrawals() {
    const list = loadWithdrawals();
    return list.sort((a, b) => new Date(b.requested_at) - new Date(a.requested_at));
  }

  getDoctorWithdrawals(doctorId) {
    const list = this.getAllWithdrawals();
    return list.filter(w => w.doctor_id === doctorId);
  }

  getDoctorBalance(doctorId) {
    const txList = financialStore.getAllTransactions();
    // Total earned: 80% share from consultations
    let totalEarned = 0;
    let consultationCount = 0;

    for (const tx of txList) {
      if (tx.doctor_id === doctorId && tx.payment_status === 'completed') {
        totalEarned += Number(tx.doctor_share) || 0;
        if (tx.transaction_type === 'consultation_fee') {
          consultationCount++;
        }
      }
    }

    const withdrawals = this.getDoctorWithdrawals(doctorId);
    let totalWithdrawn = 0;
    let pendingWithdrawn = 0;

    for (const w of withdrawals) {
      if (w.status === 'resolved') {
        totalWithdrawn += Number(w.amount) || 0;
      } else if (w.status === 'pending') {
        pendingWithdrawn += Number(w.amount) || 0;
      }
    }

    const dueAmount = Math.max(0, parseFloat((totalEarned - totalWithdrawn).toFixed(2)));
    const availableBalance = Math.max(0, parseFloat((dueAmount - pendingWithdrawn).toFixed(2)));

    return {
      doctor_id: doctorId,
      total_consultations: consultationCount,
      total_earned: parseFloat(totalEarned.toFixed(2)),
      total_withdrawn: parseFloat(totalWithdrawn.toFixed(2)),
      pending_withdrawn: parseFloat(pendingWithdrawn.toFixed(2)),
      due_amount: dueAmount,
      available_balance: availableBalance,
      currency: 'BDT'
    };
  }

  getAllDoctorsDueBalances() {
    const txList = financialStore.getAllTransactions();
    const doctorMap = new Map();

    for (const tx of txList) {
      if (!tx.doctor_id) continue;
      if (!doctorMap.has(tx.doctor_id)) {
        doctorMap.set(tx.doctor_id, {
          doctor_id: tx.doctor_id,
          doctor_name: tx.doctor_name || 'Dr. Specialist',
          total_earned: 0,
          consultation_count: 0
        });
      }
      const doc = doctorMap.get(tx.doctor_id);
      if (tx.payment_status === 'completed') {
        doc.total_earned += Number(tx.doctor_share) || 0;
        if (tx.transaction_type === 'consultation_fee') {
          doc.consultation_count++;
        }
      }
    }

    const allWithdrawals = loadWithdrawals();
    const results = [];
    let platformTotalDue = 0;
    let platformTotalPaidOut = 0;

    for (const [docId, doc] of doctorMap.entries()) {
      const docWithdrawals = allWithdrawals.filter(w => w.doctor_id === docId);
      let totalWithdrawn = 0;
      let pendingWithdrawn = 0;

      for (const w of docWithdrawals) {
        if (w.status === 'resolved') {
          totalWithdrawn += Number(w.amount) || 0;
        } else if (w.status === 'pending') {
          pendingWithdrawn += Number(w.amount) || 0;
        }
      }

      const due = Math.max(0, parseFloat((doc.total_earned - totalWithdrawn).toFixed(2)));
      const available = Math.max(0, parseFloat((due - pendingWithdrawn).toFixed(2)));

      platformTotalDue += due;
      platformTotalPaidOut += totalWithdrawn;

      results.push({
        doctor_id: docId,
        doctor_name: doc.doctor_name,
        consultation_count: doc.consultation_count,
        total_earned: parseFloat(doc.total_earned.toFixed(2)),
        total_withdrawn: parseFloat(totalWithdrawn.toFixed(2)),
        pending_withdrawn: parseFloat(pendingWithdrawn.toFixed(2)),
        due_amount: due,
        available_balance: available
      });
    }

    return {
      doctors: results,
      total_platform_due_to_doctors: parseFloat(platformTotalDue.toFixed(2)),
      total_platform_paid_out: parseFloat(platformTotalPaidOut.toFixed(2)),
      currency: 'BDT'
    };
  }

  async createWithdrawalRequest({
    doctor_id,
    doctor_name,
    amount,
    payment_method,
    account_details = {},
    notes = ''
  }) {
    const cleanAmount = parseFloat(amount);
    if (isNaN(cleanAmount) || cleanAmount <= 0) {
      throw new Error('Withdrawal amount must be a positive number');
    }

    const validMethods = ['bkash', 'nagad', 'rocket', 'bank'];
    if (!validMethods.includes(payment_method)) {
      throw new Error(`Invalid payment method. Must be one of: ${validMethods.join(', ')}`);
    }

    const balance = this.getDoctorBalance(doctor_id);
    if (cleanAmount > balance.available_balance) {
      throw new Error(`Insufficient due balance. Available: BDT ${balance.available_balance}, Requested: BDT ${cleanAmount}`);
    }

    const newRequest = {
      id: `wd-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      doctor_id,
      doctor_name: doctor_name || 'Dr. Specialist',
      amount: cleanAmount,
      payment_method,
      account_details,
      notes: notes || '',
      status: 'pending',
      transaction_reference: null,
      admin_notes: null,
      rejection_reason: null,
      requested_at: new Date().toISOString(),
      resolved_at: null,
    };

    const list = loadWithdrawals();
    list.unshift(newRequest);
    saveWithdrawals(list);

    try {
      const supabase = getSupabaseClient();
      await supabase.from('doctor_withdrawals').insert([newRequest]);
    } catch (_) {}

    return newRequest;
  }

  async resolveWithdrawal(id, { transaction_reference, admin_notes, resolved_by = 'Super Admin' }) {
    const list = loadWithdrawals();
    const idx = list.findIndex(w => w.id === id);
    if (idx === -1) {
      throw new Error('Withdrawal request not found');
    }

    const req = list[idx];
    if (req.status !== 'pending') {
      throw new Error(`Cannot resolve request that is already ${req.status}`);
    }

    req.status = 'resolved';
    req.transaction_reference = transaction_reference || `TX_PAYOUT_${Date.now()}`;
    req.admin_notes = admin_notes || 'Resolved by Super Admin';
    req.resolved_by = resolved_by;
    req.resolved_at = new Date().toISOString();

    saveWithdrawals(list);

    try {
      const supabase = getSupabaseClient();
      await supabase.from('doctor_withdrawals').update({
        status: 'resolved',
        transaction_reference: req.transaction_reference,
        admin_notes: req.admin_notes,
        resolved_at: req.resolved_at
      }).eq('id', id);
    } catch (_) {}

    return req;
  }

  async rejectWithdrawal(id, { rejection_reason, admin_notes, resolved_by = 'Super Admin' }) {
    const list = loadWithdrawals();
    const idx = list.findIndex(w => w.id === id);
    if (idx === -1) {
      throw new Error('Withdrawal request not found');
    }

    const req = list[idx];
    if (req.status !== 'pending') {
      throw new Error(`Cannot reject request that is already ${req.status}`);
    }

    req.status = 'rejected';
    req.rejection_reason = rejection_reason || 'Rejected by Admin';
    req.admin_notes = admin_notes || '';
    req.resolved_by = resolved_by;
    req.resolved_at = new Date().toISOString();

    saveWithdrawals(list);

    try {
      const supabase = getSupabaseClient();
      await supabase.from('doctor_withdrawals').update({
        status: 'rejected',
        rejection_reason: req.rejection_reason,
        admin_notes: req.admin_notes,
        resolved_at: req.resolved_at
      }).eq('id', id);
    } catch (_) {}

    return req;
  }
}

module.exports = new WithdrawalStore();
