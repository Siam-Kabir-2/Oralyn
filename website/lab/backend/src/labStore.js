const fs = require('fs');
const path = require('path');
const { supabase } = require('./supabase');

const DATA_DIR = path.join(__dirname, '..', 'data');
const ORDERS_FILE = path.join(DATA_DIR, 'lab_orders.json');

const INITIAL_CATALOG = [
  {
    id: 'cat-cyto-01',
    test_code: 'CYTO_EXFOL',
    test_name: 'Oral Exfoliative Cytology',
    category: 'Cytopathology',
    standard_fee: 1200.00,
    turnaround_hours: 24,
    description: 'Microscopic cellular evaluation for dysplastic epithelial changes.'
  },
  {
    id: 'cat-biopsy-02',
    test_code: 'BIOPSY_HISTO',
    test_name: 'Incisional Biopsy & Histopathology',
    category: 'Histopathology',
    standard_fee: 2500.00,
    turnaround_hours: 48,
    description: 'Tissue section analysis for pre-malignant lesions and squamous cell carcinoma.'
  },
  {
    id: 'cat-stain-03',
    test_code: 'VITAL_STAIN',
    test_name: 'Toluidine Blue Vital Tissue Staining',
    category: 'Clinical Pathology',
    standard_fee: 800.00,
    turnaround_hours: 12,
    description: 'In vivo diagnostic staining of high-risk mucosal areas.'
  },
  {
    id: 'cat-saliva-04',
    test_code: 'SALIVARY_PANEL',
    test_name: 'Salivary Biomarker Assay',
    category: 'Molecular Pathology',
    standard_fee: 1800.00,
    turnaround_hours: 24,
    description: 'Evaluation of interleukin and protein biomarkers for oral lesion risk staging.'
  },
  {
    id: 'cat-micro-05',
    test_code: 'MICRO_CULTURE',
    test_name: 'Microbial Swab & Antimicrobial Sensitivity',
    category: 'Microbiology',
    standard_fee: 950.00,
    turnaround_hours: 36,
    description: 'Identification of candidiasis and secondary microbial pathogens with drug sensitivity.'
  }
];

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(ORDERS_FILE)) {
    fs.writeFileSync(ORDERS_FILE, JSON.stringify([], null, 2), 'utf-8');
  }
}

function readOrdersFromDisk() {
  ensureDataFile();
  try {
    const raw = fs.readFileSync(ORDERS_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Error reading lab orders JSON:', err);
    return [];
  }
}

function writeOrdersToDisk(orders) {
  ensureDataFile();
  fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2), 'utf-8');
}

class LabStore {
  constructor() {
    this.catalog = INITIAL_CATALOG;
    ensureDataFile();
  }

  getCatalog() {
    return this.catalog;
  }

  async getAllOrders() {
    const local = readOrdersFromDisk();
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('lab_orders')
          .select('*')
          .order('created_at', { ascending: false });
        if (!error && Array.isArray(data) && data.length > 0) {
          // Merge local orders that might not be in supabase
          const idSet = new Set(data.map(d => d.id));
          const uniqueLocal = local.filter(l => !idSet.has(l.id));
          return [...data, ...uniqueLocal];
        }
      } catch (err) {
        // Fall back to local
      }
    }
    return local;
  }

  async getOrderById(id) {
    const orders = await this.getAllOrders();
    return orders.find(o => o.id === id) || null;
  }

  async createOrder({
    id,
    screening_id,
    case_assignment_id,
    doctor_id,
    doctor_name,
    patient_id,
    patient_name,
    tests_requested = [],
    clinical_notes = '',
    total_lab_fee = 0,
    doctor_commission_waived = false,
    doctor_share = 0,
    platform_share = 0,
    payment_status = 'pending_payment',
    order_status = 'awaiting_payment',
    payment_tran_id = null
  }) {
    const newOrder = {
      id: id || `lab_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      screening_id: screening_id || null,
      case_assignment_id: case_assignment_id || null,
      doctor_id: doctor_id || 'doc_unknown',
      doctor_name: doctor_name || 'Dr. Assigned Clinician',
      patient_id: patient_id || 'pat_unknown',
      patient_name: patient_name || 'Anonymous Patient',
      tests_requested,
      clinical_notes,
      total_lab_fee: Number(total_lab_fee) || 0,
      doctor_commission_waived: Boolean(doctor_commission_waived),
      doctor_share: Number(doctor_share) || 0,
      platform_share: Number(platform_share) || 0,
      payment_status,
      order_status,
      payment_tran_id,
      report_findings: null,
      report_summary: null,
      technician_name: null,
      created_at: new Date().toISOString(),
      paid_at: payment_status === 'paid' ? new Date().toISOString() : null,
      completed_at: null
    };

    const orders = readOrdersFromDisk();
    orders.unshift(newOrder);
    writeOrdersToDisk(orders);

    if (supabase) {
      try {
        await supabase.from('lab_orders').insert([newOrder]);
      } catch (err) {
        console.warn('Supabase lab_orders insert warning:', err.message);
      }
    }

    return newOrder;
  }

  async markOrderPaid(id, tranId) {
    const orders = readOrdersFromDisk();
    const idx = orders.findIndex(o => o.id === id);
    if (idx !== -1) {
      orders[idx].payment_status = 'paid';
      orders[idx].order_status = 'received_by_lab';
      orders[idx].payment_tran_id = tranId;
      orders[idx].paid_at = new Date().toISOString();
      writeOrdersToDisk(orders);

      if (supabase) {
        try {
          await supabase.from('lab_orders').update({
            payment_status: 'paid',
            order_status: 'received_by_lab',
            paid_at: orders[idx].paid_at
          }).eq('id', id);
        } catch (e) {}
      }

      return orders[idx];
    }
    return null;
  }

  async startAnalysis(id, technicianName = 'Lab Pathologist') {
    const orders = readOrdersFromDisk();
    const idx = orders.findIndex(o => o.id === id);
    if (idx !== -1) {
      orders[idx].order_status = 'in_analysis';
      orders[idx].technician_name = technicianName;
      writeOrdersToDisk(orders);

      if (supabase) {
        try {
          await supabase.from('lab_orders').update({
            order_status: 'in_analysis',
            technician_name: technicianName
          }).eq('id', id);
        } catch (e) {}
      }

      return orders[idx];
    }
    return null;
  }

  async submitReport(id, {
    report_findings,
    report_summary,
    technician_name,
    specimen_notes,
    diagnosis_impression
  }) {
    const orders = readOrdersFromDisk();
    const idx = orders.findIndex(o => o.id === id);
    if (idx === -1) return null;

    const completedAt = new Date().toISOString();
    orders[idx].order_status = 'completed';
    orders[idx].report_findings = report_findings || '';
    orders[idx].report_summary = report_summary || diagnosis_impression || '';
    orders[idx].specimen_notes = specimen_notes || '';
    orders[idx].technician_name = technician_name || orders[idx].technician_name || 'Senior Pathologist';
    orders[idx].completed_at = completedAt;

    writeOrdersToDisk(orders);

    if (supabase) {
      try {
        await supabase.from('lab_orders').update({
          order_status: 'completed',
          report_findings: orders[idx].report_findings,
          report_summary: orders[idx].report_summary,
          technician_name: orders[idx].technician_name,
          completed_at: completedAt
        }).eq('id', id);
      } catch (e) {}
    }

    return orders[idx];
  }

  async getStats() {
    const orders = await this.getAllOrders();
    const total = orders.length;
    const awaiting_payment = orders.filter(o => o.order_status === 'awaiting_payment').length;
    const received = orders.filter(o => o.order_status === 'received_by_lab').length;
    const in_analysis = orders.filter(o => o.order_status === 'in_analysis').length;
    const completed = orders.filter(o => o.order_status === 'completed' || o.order_status === 'report_ready').length;

    const totalRevenue = orders
      .filter(o => o.payment_status === 'paid')
      .reduce((sum, o) => sum + (o.total_lab_fee || 0), 0);

    return {
      total,
      awaiting_payment,
      received,
      in_analysis,
      completed,
      totalRevenue
    };
  }
}

module.exports = new LabStore();
