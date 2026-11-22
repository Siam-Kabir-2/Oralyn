const express = require('express');
const cors = require('cors');
const path = require('path');
const config = require('./config');
const { getSupabaseClient } = require('./supabase');

const app = express();

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Serve uploaded patient lesion photographs statically
app.use('/uploads', express.static(path.resolve(__dirname, '../public/uploads')));

// Root and Health check
app.get('/api/health', async (req, res) => {
  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from('profiles').select('count', { count: 'exact', head: true });
    if (error) {
      return res.status(503).json({
        status: 'degraded',
        database: 'unreachable',
        error: error.message,
      });
    }
    return res.json({
      status: 'healthy',
      service: 'Oralyn Admin Service',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
});

const doctorRoutes = require('./routes/doctors');
const patientRoutes = require('./routes/patients');
const statRoutes = require('./routes/stats');
const authRoutes = require('./routes/auth');
const financialRoutes = require('./routes/financial');
const paymentRoutes = require('./routes/payment');
const portalRoutes = require('./routes/portal');
const { authMiddleware } = require('./auth');

// Public auth endpoints for 2FA setup, login, session check, and logout
app.use('/api/auth', authRoutes);

// Public / Patient payment endpoints (SSLCommerz Developer Sandbox checkout & webhooks)
app.use('/api/payment', paymentRoutes);

// Public Portal endpoints for Doctor & Patient Panel websites
app.use('/api/portal', portalRoutes);

// Protected Super Admin management endpoints (requires 15-minute 2FA session token)
app.use('/api/doctors', authMiddleware, doctorRoutes);
app.use('/api/patients', authMiddleware, patientRoutes);
app.use('/api/stats', authMiddleware, statRoutes);
app.use('/api/financial', authMiddleware, financialRoutes);

// Central error handler
app.use((err, req, res, next) => {
  console.error('[Admin API Error]', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error',
  });
});

if (require.main === module) {
  app.listen(config.port, () => {
    console.log(`[Oralyn Admin API] Listening on http://localhost:${config.port}`);
  });
}

module.exports = app;

