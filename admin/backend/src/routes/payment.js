const express = require('express');
const sslcommerz = require('../sslcommerz');
const financialStore = require('../financialStore');
const { getSupabaseClient } = require('../supabase');

const router = express.Router();

// Local store for active lab orders created across the platform
const DATA_DIR = require('path').resolve(__dirname, '../../data');
const fs = require('fs');
const LAB_ORDERS_FILE = require('path').join(DATA_DIR, 'lab_orders.json');
const STANDALONE_LAB_DIR = require('path').resolve(__dirname, '../../../../lab/backend/data');
const STANDALONE_LAB_FILE = require('path').join(STANDALONE_LAB_DIR, 'lab_orders.json');

function getLabOrders() {
  const targetFile = fs.existsSync(STANDALONE_LAB_FILE) ? STANDALONE_LAB_FILE : LAB_ORDERS_FILE;
  if (!fs.existsSync(targetFile)) return [];
  try {
    return JSON.parse(fs.readFileSync(targetFile, 'utf8')) || [];
  } catch (_) {
    return [];
  }
}

function saveLabOrders(data) {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(LAB_ORDERS_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to save admin lab orders:', err);
  }
  try {
    if (!fs.existsSync(STANDALONE_LAB_DIR)) fs.mkdirSync(STANDALONE_LAB_DIR, { recursive: true });
    fs.writeFileSync(STANDALONE_LAB_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to sync standalone lab orders:', err);
  }
}

/**
 * GET /api/payment/config
 */
router.get('/config', (req, res) => {
  res.json(sslcommerz.getConfig());
});

/**
 * POST /api/payment/initiate-consultation
 * Patient initiates consultation fee payment via SSLCommerz Sandbox
 */
router.post('/initiate-consultation', async (req, res, next) => {
  try {
    const {
      screening_id,
      doctor_id,
      doctor_name,
      patient_id,
      patient_name,
      consultation_fee = 500.00,
    } = req.body;

    const tran_id = `CONS_TX_${Date.now()}`;
    const amount = parseFloat(consultation_fee) || 500.00;

    const session = await sslcommerz.initPayment({
      total_amount: amount,
      tran_id,
      customer_name: patient_name || 'Oralyn Patient',
      product_name: `Oralyn Consultation - ${doctor_name || 'Specialist Doctor'}`,
      product_category: 'Medical Consultation',
      success_url: `http://localhost:5000/api/payment/sslcommerz/success?type=consultation&tran_id=${tran_id}&scr_id=${screening_id}&doc_id=${doctor_id}&amount=${amount}`,
    });

    res.json({
      ...session,
      split: {
        doctor_share_80_percent: parseFloat((amount * 0.80).toFixed(2)),
        platform_share_20_percent: parseFloat((amount * 0.20).toFixed(2)),
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/payment/confirm-consultation
 * Complete consultation payment and forward case to the corresponding doctor panel
 */
router.post('/confirm-consultation', async (req, res, next) => {
  try {
    const {
      screening_id,
      review_request_id,
      doctor_id,
      doctor_name,
      patient_id,
      patient_name,
      consultation_fee = 500.00,
      tran_id,
      val_id,
    } = req.body;

    const gross = parseFloat(consultation_fee) || 500.00;

    // 1. Record in financial ledger with 80% Doctor / 20% Platform split
    const tx = await financialStore.recordConsultationPayment({
      screening_id,
      review_request_id,
      patient_id: patient_id || 'patient_anon',
      patient_name: patient_name || 'Patient',
      doctor_id: doctor_id || 'doc_assigned',
      doctor_name: doctor_name || 'Dr. Assigned',
      total_amount: gross,
      gateway_tran_id: tran_id || `CONS_TX_${Date.now()}`,
      gateway_val_id: val_id || `VAL_${Date.now()}`,
    });

    // 2. Forward case to doctor panel in Supabase (if available)
    try {
      const supabase = getSupabaseClient();
      if (screening_id && doctor_id) {
        // Update review_request to paid
        await supabase
          .from('review_requests')
          .update({
            is_paid: true,
            status: 'assigned',
            consultation_fee: gross,
            paid_at: new Date().toISOString(),
          })
          .eq('screening_id', screening_id);
      }
    } catch (_) {}

    res.json({
      success: true,
      transaction: tx,
      case_forwarded: true,
      case_status: 'assigned',
      message: 'Consultation fee successfully paid via SSLCommerz Sandbox. 80% credited to Doctor, 20% to Platform. Case forwarded to Doctor panel.',
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/payment/initiate-lab
 * Patient initiates lab fee payment via SSLCommerz Sandbox
 */
router.post('/initiate-lab', async (req, res, next) => {
  try {
    const {
      lab_order_id,
      patient_id,
      patient_name,
      doctor_id,
      doctor_name,
      total_amount = 1200.00,
      doctor_commission_waived = false,
      test_names = ['Oral Cytology'],
    } = req.body;

    const tran_id = `LAB_TX_${Date.now()}`;
    const amount = parseFloat(total_amount) || 1200.00;

    const session = await sslcommerz.initPayment({
      total_amount: amount,
      tran_id,
      customer_name: patient_name || 'Oralyn Patient',
      product_name: `Oralyn Lab Tests: ${test_names.join(', ')}`,
      product_category: 'Pathology Diagnostics',
    });

    const doctorShare = doctor_commission_waived ? 0.00 : parseFloat((amount * 0.25).toFixed(2));
    const platformShare = parseFloat((amount * 0.75).toFixed(2));

    res.json({
      ...session,
      split: {
        doctor_share_25_percent: doctorShare,
        platform_share_75_percent: platformShare,
        is_commission_waived: Boolean(doctor_commission_waived),
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/payment/confirm-lab
 * Complete lab payment, split 25% Doctor (unless waived) and 75% Platform, and forward order to Lab Panel
 */
router.post('/confirm-lab', async (req, res, next) => {
  try {
    const {
      lab_order_id,
      screening_id,
      patient_id,
      patient_name,
      doctor_id,
      doctor_name,
      total_amount = 1200.00,
      doctor_commission_waived = false,
      test_names = ['Oral Pathology Diagnostic Panel'],
      tran_id,
      val_id,
    } = req.body;

    const gross = parseFloat(total_amount) || 1200.00;

    // 1. Record financial ledger with 25/75 split (0/75 if waived)
    const tx = await financialStore.recordLabPayment({
      screening_id,
      patient_id: patient_id || 'patient_anon',
      patient_name: patient_name || 'Patient',
      doctor_id: doctor_id || 'doctor_ref',
      doctor_name: doctor_name || 'Referring Doctor',
      total_amount: gross,
      doctor_commission_waived: Boolean(doctor_commission_waived),
      test_names,
      gateway_tran_id: tran_id || `LAB_TX_${Date.now()}`,
      gateway_val_id: val_id || `VAL_LAB_${Date.now()}`,
    });

    // 2. Update lab order status to 'received_by_lab'
    const orders = getLabOrders();
    let updatedOrder = null;
    if (lab_order_id) {
      const idx = orders.findIndex((o) => o.id === lab_order_id);
      if (idx !== -1) {
        orders[idx].payment_status = 'paid';
        orders[idx].order_status = 'received_by_lab';
        orders[idx].paid_at = new Date().toISOString();
        updatedOrder = orders[idx];
        saveLabOrders(orders);
      }
    }

    res.json({
      success: true,
      transaction: tx,
      lab_order: updatedOrder,
      order_status: 'received_by_lab',
      message: 'Lab fee successfully paid. Order forwarded to the Lab Panel for specimen analysis.',
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/payment/sandbox-checkout
 * Developer Sandbox checkout simulation page
 */
router.get('/sandbox-checkout', (req, res) => {
  const { tran_id, amount, item } = req.query;
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>SSLCommerz Developer Sandbox Checkout</title>
      <style>
        body { font-family: -apple-system, system-ui, sans-serif; background: #f8fafc; color: #0f172a; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; }
        .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px; max-width: 440px; width: 100%; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
        .badge { background: #e0f2fe; color: #0369a1; padding: 4px 10px; border-radius: 6px; font-size: 11px; font-weight: 700; text-transform: uppercase; }
        .btn { display: block; width: 100%; padding: 12px; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; text-align: center; text-decoration: none; box-sizing: border-box; margin-top: 12px; border: none; }
        .btn-success { background: #10b981; color: #ffffff; }
        .btn-secondary { background: #f1f5f9; color: #475569; }
      </style>
    </head>
    <body>
      <div class="card">
        <span class="badge">SSLCommerz Developer Sandbox</span>
        <h2 style="margin: 16px 0 8px; font-size: 20px;">Payment Gateway Simulation</h2>
        <p style="font-size: 13px; color: #64748b; margin: 0 0 20px;">Safe test environment for developer testing of clinical payments.</p>
        
        <div style="background: #f8fafc; padding: 16px; border-radius: 8px; border: 1px solid #e2e8f0; font-size: 13px; margin-bottom: 20px;">
          <div style="margin-bottom: 6px;"><strong>Item:</strong> ${item || 'Oralyn Consultation'}</div>
          <div style="margin-bottom: 6px;"><strong>Transaction ID:</strong> <code style="color: #0284c7;">${tran_id || 'TX_DEMO'}</code></div>
          <div style="font-size: 18px; font-weight: 800; color: #0f172a; margin-top: 10px;">Total: ৳${amount || '500.00'} BDT</div>
        </div>

        <button class="btn btn-success" onclick="alert('Sandbox Payment Completed Successfully!'); window.close();">
          ✓ Complete Test Payment (Success)
        </button>
        <button class="btn btn-secondary" onclick="window.close();">
          Cancel Test Payment
        </button>
      </div>
    </body>
    </html>
  `);
});

module.exports = router;