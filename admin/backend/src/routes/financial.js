const express = require('express');
const financialStore = require('../financialStore');
const { getSupabaseClient } = require('../supabase');

const router = express.Router();

/**
 * GET /api/financial/stats
 * Financial analytics summary (gross volume, platform earnings, doctor payouts, lab revenue)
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

module.exports = router;