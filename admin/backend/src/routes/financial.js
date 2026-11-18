const express = require('express');
const financialStore = require('../financialStore');
const withdrawalStore = require('../withdrawalStore');
const { getSupabaseClient } = require('../supabase');

const router = express.Router();

/**
 * GET /api/financial/stats
 * Financial analytics summary (gross volume, platform earnings, doctor payouts, due amounts)
 */
router.get('/stats', async (req, res, next) => {
  try {
    const summary = financialStore.getFinancialSummary();
    res.json(summary);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/financial/transactions
 * List all financial transactions with optional filter by type or status
 */
router.get('/transactions', async (req, res, next) => {
  try {
    const { type, search, status } = req.query;
    let items = financialStore.getAllTransactions();

    if (type && type !== 'all') {
      items = items.filter((tx) => tx.transaction_type === type);
    }

    if (status && status !== 'all') {
      items = items.filter((tx) => tx.payment_status === status);
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter(
        (tx) =>
          (tx.gateway_tran_id && tx.gateway_tran_id.toLowerCase().includes(q)) ||
          (tx.patient_name && tx.patient_name.toLowerCase().includes(q)) ||
          (tx.doctor_name && tx.doctor_name.toLowerCase().includes(q)) ||
          (tx.description && tx.description.toLowerCase().includes(q))
      );
    }

    res.json({
      items,
      total: items.length,
      currency: 'BDT',
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/financial/doctors-due
 * Admin views due amounts to pay to each doctor
 */
router.get('/doctors-due', (req, res, next) => {
  try {
    const balances = withdrawalStore.getAllDoctorsDueBalances();
    res.json(balances);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/financial/withdrawals
 * Admin views all doctor withdrawal requests with status filter
 */
router.get('/withdrawals', (req, res, next) => {
  try {
    const { status, doctor_id } = req.query;
    let items = withdrawalStore.getAllWithdrawals();

    if (status && status !== 'all') {
      items = items.filter((w) => w.status === status);
    }

    if (doctor_id) {
      items = items.filter((w) => w.doctor_id === doctor_id);
    }

    res.json({
      items,
      total: items.length,
      currency: 'BDT',
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/financial/direct-payout
 * Admin directly pays doctor due amount via doctor's preferred payout method
 */
router.post('/direct-payout', async (req, res) => {
  try {
    const {
      doctor_id,
      doctor_name,
      amount,
      payment_method,
      account_details,
      transaction_reference,
      admin_notes,
    } = req.body;

    const payout = await withdrawalStore.directPayout({
      doctor_id,
      doctor_name,
      amount,
      payment_method,
      account_details,
      transaction_reference,
      admin_notes,
      resolved_by: 'Super Admin',
    });

    res.json({
      success: true,
      data: payout,
      message: `Successfully disbursed ৳${payout.amount} to ${payout.doctor_name} via ${payout.payment_method.toUpperCase()}. Due amount settled.`,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * PUT /api/financial/doctor/:doctorId/preferred-payout-method
 * Admin or Doctor updates preferred payout method
 */
router.put('/doctor/:doctorId/preferred-payout-method', (req, res) => {
  try {
    const { doctorId } = req.params;
    const updated = withdrawalStore.setDoctorPreferredPayoutMethod(doctorId, req.body);
    res.json({
      success: true,
      data: updated,
      message: 'Preferred payout method updated successfully',
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/financial/withdrawals/:id/resolve
 * Admin resolves a doctor withdrawal payment
 */
router.post('/withdrawals/:id/resolve', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { transaction_reference, admin_notes } = req.body;

    const resolved = await withdrawalStore.resolveWithdrawal(id, {
      transaction_reference,
      admin_notes,
      resolved_by: 'Super Admin',
    });

    res.json({
      success: true,
      data: resolved,
      message: `Withdrawal request #${id} resolved successfully. Due balance updated.`,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/financial/withdrawals/:id/reject
 * Admin rejects a doctor withdrawal payment
 */
router.post('/withdrawals/:id/reject', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { rejection_reason, admin_notes } = req.body;

    const rejected = await withdrawalStore.rejectWithdrawal(id, {
      rejection_reason,
      admin_notes,
      resolved_by: 'Super Admin',
    });

    res.json({
      success: true,
      data: rejected,
      message: `Withdrawal request #${id} rejected.`,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * GET /api/financial/doctor/:doctorId/balance
 * Doctor views their own earned, withdrawn, and current due amount
 */
router.get('/doctor/:doctorId/balance', (req, res, next) => {
  try {
    const { doctorId } = req.params;
    const balance = withdrawalStore.getDoctorBalance(doctorId);
    res.json(balance);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/financial/doctor/:doctorId/withdraw
 * Doctor requests withdrawal (methods: bkash, nagad, rocket, bank)
 */
router.post('/doctor/:doctorId/withdraw', async (req, res, next) => {
  try {
    const { doctorId } = req.params;
    const {
      amount,
      payment_method,
      account_details,
      doctor_name,
      notes,
    } = req.body;

    const request = await withdrawalStore.createWithdrawalRequest({
      doctor_id: doctorId,
      doctor_name,
      amount,
      payment_method,
      account_details,
      notes,
    });

    res.status(201).json({
      success: true,
      data: request,
      message: 'Withdrawal request submitted successfully. Pending Admin payout.',
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * GET /api/financial/doctor/:doctorId/withdrawals
 * Doctor views their own withdrawal history
 */
router.get('/doctor/:doctorId/withdrawals', (req, res, next) => {
  try {
    const { doctorId } = req.params;
    const items = withdrawalStore.getDoctorWithdrawals(doctorId);
    res.json({
      items,
      total: items.length,
      currency: 'BDT',
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
