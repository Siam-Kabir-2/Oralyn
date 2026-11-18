const express = require('express');
const cors = require('cors');
const config = require('./config');
const { getSupabaseClient } = require('./supabase');

const app = express();

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json());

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

app.use('/api/doctors', doctorRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/stats', statRoutes);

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

