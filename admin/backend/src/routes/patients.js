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
      const term = `%${search.trim()}%`;
      query = query.or(
        `clerk_user_id.ilike.${term},display_name.ilike.${term},email.ilike.${term},phone.ilike.${term}`
      );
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
      display_name: p.display_name || null,
      email: p.email || null,
      phone: p.phone || null,
      gender: p.gender || null,
      notes: p.notes || null,
      is_banned: Boolean(p.is_banned),
      banned_at: p.banned_at,
      banned_reason: p.banned_reason,
      created_at: p.created_at,
      updated_at: p.updated_at,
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
 * Get patient details with screenings, doctor reviews, and conversations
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
      .select('id, created_at, lifecycle_state, idempotency_key, screening_results(*)')
      .eq('patient_id', id)
      .order('created_at', { ascending: false })
      .limit(50);

    // Fetch review requests with preferred doctor details
    const { data: reviews } = await supabase
      .from('review_requests')
      .select('id, screening_id, status, consent_at, created_at, preferred_doctor_directory_id')
      .eq('patient_id', id)
      .order('created_at', { ascending: false });

    // Fetch conversations if any
    const { data: assignments } = await supabase
      .from('case_assignments')
      .select('id, assigned_at, revoked_at, doctor_id, review_requests!inner(patient_id, screening_id)')
      .eq('review_requests.patient_id', id);

    res.json({
      profile: {
        clerk_user_id: profile.clerk_user_id,
        application_role: profile.application_role,
        display_name: profile.display_name || null,
        email: profile.email || null,
        phone: profile.phone || null,
        gender: profile.gender || null,
        notes: profile.notes || null,
        is_banned: Boolean(profile.is_banned),
        banned_at: profile.banned_at,
        banned_reason: profile.banned_reason,
        created_at: profile.created_at,
        updated_at: profile.updated_at,
      },
      screenings: screenings || [],
      review_requests: reviews || [],
      case_assignments: assignments || [],
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/patients/:id
 * Update patient details (name, email, phone, gender, notes)
 */
router.put('/:id', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { id } = req.params;
    const { display_name, email, phone, gender, notes } = req.body;

    const updates = {
      updated_at: new Date().toISOString(),
    };
    if (display_name !== undefined) updates.display_name = display_name ? display_name.trim() : null;
    if (email !== undefined) updates.email = email ? email.trim() : null;
    if (phone !== undefined) updates.phone = phone ? phone.trim() : null;
    if (gender !== undefined) updates.gender = gender ? gender.trim() : null;
    if (notes !== undefined) updates.notes = notes ? notes.trim() : null;

    const { data: updated, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('clerk_user_id', id)
      .select()
      .single();

    if (error) throw error;
    res.json({
      message: 'Patient profile updated successfully',
      profile: updated,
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

/**
 * DELETE /api/patients/:id
 * Remove / delete a patient account and related screening records
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { id } = req.params;

    // Call stored procedure admin_delete_patient if exists, else cascade manually
    const { error: rpcError } = await supabase.rpc('admin_delete_patient', {
      p_patient_id: id,
    });

    if (rpcError) {
      // Manual cascade delete fallback
      const { data: userScreenings } = await supabase
        .from('screenings')
        .select('id')
        .eq('patient_id', id);

      const screeningIds = (userScreenings || []).map((s) => s.id);

      const { data: userRequests } = await supabase
        .from('review_requests')
        .select('id')
        .eq('patient_id', id);

      const requestIds = (userRequests || []).map((r) => r.id);

      if (requestIds.length > 0) {
        await supabase
          .from('case_assignments')
          .delete()
          .in('review_request_id', requestIds);

        await supabase
          .from('review_requests')
          .delete()
          .in('id', requestIds);
      }

      if (screeningIds.length > 0) {
        await supabase
          .from('screening_results')
          .delete()
          .in('screening_id', screeningIds);

        await supabase
          .from('image_assets')
          .delete()
          .in('screening_id', screeningIds);

        await supabase
          .from('screenings')
          .delete()
          .in('id', screeningIds);
      }

      const { error: profileDelError } = await supabase
        .from('profiles')
        .delete()
        .eq('clerk_user_id', id);

      if (profileDelError) throw profileDelError;
    }

    res.json({
      message: 'Patient account and screening records have been removed successfully',
      clerk_user_id: id,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
