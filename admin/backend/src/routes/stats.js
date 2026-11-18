const express = require('express');
const { getSupabaseClient } = require('../supabase');

const router = express.Router();

/**
 * GET /api/stats
 * Overview counts for the Admin Dashboard
 */
router.get('/', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();

    // Parallel fetch counts
    const [
      doctorsRes,
      pendingDocsRes,
      verifiedDocsRes,
      suspendedDocsRes,
      patientsRes,
      bannedPatientsRes,
      screeningsRes,
      reviewsRes,
    ] = await Promise.all([
      supabase.from('doctor_profiles').select('clerk_user_id', { count: 'exact', head: true }),
      supabase.from('doctor_profiles').select('clerk_user_id', { count: 'exact', head: true }).eq('verification_state', 'pending'),
      supabase.from('doctor_profiles').select('clerk_user_id', { count: 'exact', head: true }).eq('verification_state', 'verified'),
      supabase.from('doctor_profiles').select('clerk_user_id', { count: 'exact', head: true }).eq('verification_state', 'suspended'),
      supabase.from('profiles').select('clerk_user_id', { count: 'exact', head: true }).eq('application_role', 'patient'),
      supabase.from('profiles').select('clerk_user_id', { count: 'exact', head: true }).eq('application_role', 'patient').eq('is_banned', true),
      supabase.from('screenings').select('id', { count: 'exact', head: true }),
      supabase.from('review_requests').select('id', { count: 'exact', head: true }),
    ]);

    res.json({
      doctors: {
        total: doctorsRes.count || 0,
        pending: pendingDocsRes.count || 0,
        verified: verifiedDocsRes.count || 0,
        suspended: suspendedDocsRes.count || 0,
      },
      patients: {
        total: patientsRes.count || 0,
        banned: bannedPatientsRes.count || 0,
        active: Math.max(0, (patientsRes.count || 0) - (bannedPatientsRes.count || 0)),
      },
      clinical: {
        total_screenings: screeningsRes.count || 0,
        total_review_requests: reviewsRes.count || 0,
      },
      system_timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
