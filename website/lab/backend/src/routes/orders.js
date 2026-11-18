const express = require('express');
const router = express.Router();
const labStore = require('../labStore');

// GET /api/orders - list orders with optional status or search filter
router.get('/', async (req, res) => {
  try {
    const { status, search } = req.query;
    let orders = await labStore.getAllOrders();

    if (status && status !== 'all') {
      orders = orders.filter(o => o.order_status === status);
    }

    if (search) {
      const q = search.toLowerCase();
      orders = orders.filter(o =>
        (o.id && o.id.toLowerCase().includes(q)) ||
        (o.patient_name && o.patient_name.toLowerCase().includes(q)) ||
        (o.patient_id && o.patient_id.toLowerCase().includes(q)) ||
        (o.doctor_name && o.doctor_name.toLowerCase().includes(q))
      );
    }

    res.json({
      success: true,
      count: orders.length,
      data: orders
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/orders/:id - get single order
router.get('/:id', async (req, res) => {
  try {
    const order = await labStore.getOrderById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Lab order not found' });
    }
    res.json({
      success: true,
      data: order
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/orders - create new lab order
router.post('/', async (req, res) => {
  try {
    const {
      screening_id,
      case_assignment_id,
      doctor_id,
      doctor_name,
      patient_id,
      patient_name,
      tests_requested,
      clinical_notes,
      total_lab_fee,
      doctor_commission_waived
    } = req.body;

    const totalFee = Number(total_lab_fee) || 0;
    const waived = Boolean(doctor_commission_waived);
    // Doctor earns 25% or 0% if waived. Platform earns 75%.
    const doctorShare = waived ? 0 : Math.round(totalFee * 0.25 * 100) / 100;
    const platformShare = Math.round(totalFee * 0.75 * 100) / 100;

    const newOrder = await labStore.createOrder({
      screening_id,
      case_assignment_id,
      doctor_id,
      doctor_name,
      patient_id,
      patient_name,
      tests_requested,
      clinical_notes,
      total_lab_fee: totalFee,
      doctor_commission_waived: waived,
      doctor_share: doctorShare,
      platform_share: platformShare,
      payment_status: 'pending_payment',
      order_status: 'awaiting_payment'
    });

    res.status(201).json({
      success: true,
      data: newOrder,
      message: 'Lab order created. Awaiting patient payment.'
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/orders/:id/pay - mark order as paid (simulated or SSLCommerz webhook)
router.post('/:id/pay', async (req, res) => {
  try {
    const { tran_id } = req.body;
    const order = await labStore.markOrderPaid(req.params.id, tran_id || `TRAN_LAB_${Date.now()}`);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }
    res.json({
      success: true,
      data: order,
      message: 'Payment received. Order forwarded to lab queue.'
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/orders/:id/start - technician starts analysis
router.put('/:id/start', async (req, res) => {
  try {
    const { technician_name } = req.body;
    const order = await labStore.startAnalysis(req.params.id, technician_name || 'Senior Pathologist');
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }
    res.json({
      success: true,
      data: order,
      message: 'Analysis initiated'
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/orders/:id/report - technician submits report findings
router.put('/:id/report', async (req, res) => {
  try {
    const {
      report_findings,
      report_summary,
      technician_name,
      specimen_notes,
      diagnosis_impression
    } = req.body;

    if (!report_findings && !report_summary && !diagnosis_impression) {
      return res.status(400).json({
        success: false,
        error: 'Pathology findings or diagnostic impression must be provided.'
      });
    }

    const order = await labStore.submitReport(req.params.id, {
      report_findings,
      report_summary: report_summary || diagnosis_impression,
      technician_name,
      specimen_notes,
      diagnosis_impression
    });

    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    res.json({
      success: true,
      data: order,
      message: 'Pathology report submitted successfully. Report available to clinician.'
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
