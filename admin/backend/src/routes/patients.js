const express = require('express');
const { getSupabaseClient } = require('../supabase');

const router = express.Router();

/**
 * GET /api/patients
 * List all patient profiles with screening statistics
 */
router.get('/', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { status, search } = req.query;

    let query = supabase
      .from('profiles')
      .select('*')
      .eq('application_role', 'patient')
      .order('created_at', { ascending: false });

    if (status === 'banned') {
      query = query.eq('is_banned', true);
    } else if (status === 'active') {
      query = query.or('is_banned.is.null,is_banned.eq.false');
    }

    if (search && search.trim()) {
      query = query.ilike('clerk_user_id', `%${search.trim()}%`);
    }

    const { data: profiles, error } = await query;
    if (error) throw error;

    // Fetch aggregate screening counts per patient
    const { data: screenings } = await supabase
      .from('screenings')
      .select('patient_id, id');

    const screeningCounts = {};
    if (screenings) {
      for (const s of screenings) {
        screeningCounts[s.patient_id] = (screeningCounts[s.patient_id] || 0) + 1;
      }
    }

    // Fetch aggregate review request counts
    const { data: reviews } = await supabase
      .from('review_requests')
      .select('patient_id, id');

    const reviewCounts = {};
    if (reviews) {
      for (const r of reviews) {
        reviewCounts[r.patient_id] = (reviewCounts[r.patient_id] || 0) + 1;
      }
    }

    const items = (profiles || []).map((p) => ({
      clerk_user_id: p.clerk_user_id,
      application_role: p.application_role,
      is_banned: Boolean(p.is_banned),
      banned_at: p.banned_at,
      banned_reason: p.banned_reason,
      created_at: p.created_at,
      screenings_count: screeningCounts[p.clerk_user_id] || 0,
      review_requests_count: reviewCounts[p.clerk_user_id] || 0,
    }));

    res.json({ items, total: items.length });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/patients/:id
 * Get patient details with screenings
 */
router.get('/:id', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { id } = req.params;

    const { data: profile, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('clerk_user_id', id)
      .maybeSingle();

    if (error) throw error;
    if (!profile) {
      return res.status(404).json({ error: 'Patient profile not found' });
    }

    // Fetch patient's screenings
    const { data: screenings } = await supabase
      .from('screenings')
      .select('id, created_at, lifecycle_state, screening_results(*)')
      .eq('patient_id', id)
      .order('created_at', { ascending: false })
      .limit(50);

    // Fetch review requests
    const { data: reviews } = await supabase
      .from('review_requests')
      .select('id, screening_id, status, created_at')
      .eq('patient_id', id)
      .order('created_at', { ascending: false });

    res.json({
      profile: {
        clerk_user_id: profile.clerk_user_id,
        application_role: profile.application_role,
        is_banned: Boolean(profile.is_banned),
        banned_at: profile.banned_at,
        banned_reason: profile.banned_reason,
        created_at: profile.created_at,
      },
      screenings: screenings || [],
      review_requests: reviews || [],
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/patients/:id/ban
 * Ban a patient profile
 */
router.post('/:id/ban', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { id } = req.params;
    const { reason } = req.body;

    const now = new Date().toISOString();
    const { data: updated, error } = await supabase
      .from('profiles')
      .update({
        is_banned: true,
        banned_at: now,
        banned_reason: reason ? reason.trim() : 'Banned by administrator',
        updated_at: now,
      })
      .eq('clerk_user_id', id)
      .select()
      .single();

    if (error) throw error;
    res.json({
      message: 'Patient profile has been banned',
      profile: updated,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/patients/:id/unban
 * Unban a patient profile
 */
router.post('/:id/unban', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { id } = req.params;

    const now = new Date().toISOString();
    const { data: updated, error } = await supabase
      .from('profiles')
      .update({
        is_banned: false,
        banned_at: null,
        banned_reason: null,
        updated_at: now,
      })
      .eq('clerk_user_id', id)
      .select()
      .single();

    if (error) throw error;
    res.json({
      message: 'Patient profile has been unbanned and restored to active state',
      profile: updated,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
