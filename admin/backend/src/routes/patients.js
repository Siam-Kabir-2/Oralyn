const express = require('express');
const { getSupabaseClient } = require('../supabase');
const { getClerkUser, getClerkUsers } = require('../clerk');
const banStore = require('../banStore');
const patientDetailsStore = require('../patientDetailsStore');

const router = express.Router();

/**
 * Helper to fetch profiles joined with patient_profiles:
 * select
 *   p.clerk_user_id,
 *   pp.display_name,
 *   pp.verified_email,
 *   pp.clerk_created_at,
 *   pp.synced_at,
 *   (select count(*) from public.screenings s where s.patient_id = p.clerk_user_id) as screening_count
 * from public.profiles p
 * join public.patient_profiles pp using (clerk_user_id)
 * where p.application_role = 'patient'
 * order by pp.clerk_created_at desc;
 */
async function fetchProfilesSafe(supabase, search) {
  try {
    let query = supabase
      .from('profiles')
      .select(`
        clerk_user_id,
        application_role,
        created_at,
        updated_at,
        patient_profiles (
          display_name,
          verified_email,
          clerk_created_at,
          synced_at
        )
      `)
      .eq('application_role', 'patient');

    if (search && search.trim()) {
      query = query.ilike('clerk_user_id', `%${search.trim()}%`);
    }

    const { data, error } = await query;
    if (error) throw error;

    let items = (data || []).map((p) => {
      const pp = p.patient_profiles || {};
      return {
        clerk_user_id: p.clerk_user_id,
        application_role: p.application_role,
        display_name: pp.display_name || null,
        email: pp.verified_email || null,
        clerk_created_at: pp.clerk_created_at || null,
        synced_at: pp.synced_at || null,
        created_at: pp.clerk_created_at || p.created_at,
        updated_at: p.updated_at,
      };
    });

    // If search text was provided, also filter by display_name or email in memory
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter(
        (i) =>
          (i.clerk_user_id && i.clerk_user_id.toLowerCase().includes(q)) ||
          (i.display_name && i.display_name.toLowerCase().includes(q)) ||
          (i.email && i.email.toLowerCase().includes(q))
      );
    }

    // Order by pp.clerk_created_at desc
    items.sort((a, b) => {
      const da = new Date(a.clerk_created_at || a.created_at || 0).getTime();
      const db = new Date(b.clerk_created_at || b.created_at || 0).getTime();
      return db - da;
    });

    return items;
  } catch (err) {
    console.warn('[PatientsSafe] patient_profiles query error, falling back:', err.message);
    try {
      let query = supabase
        .from('profiles')
        .select('clerk_user_id, application_role, created_at, updated_at')
        .eq('application_role', 'patient')
        .order('created_at', { ascending: false });

      if (search && search.trim()) {
        query = query.ilike('clerk_user_id', `%${search.trim()}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    } catch (_) {
      return [];
    }
  }
}

/**
 * GET /api/patients
 * List all patient profiles, safe against missing DB columns and enriched with Clerk + patientDetailsStore
 */
router.get('/', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { status, search } = req.query;

    const profiles = await fetchProfilesSafe(supabase, search);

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

    // Enrich with Clerk identity
    const userIds = profiles.map((p) => p.clerk_user_id);
    const clerkDetails = await getClerkUsers(userIds);
    const clerkMap = {};
    clerkDetails.forEach((c) => {
      clerkMap[c.clerk_user_id] = c;
    });

    const allBans = banStore.getAllBans();
    const allPatientDetails = patientDetailsStore.getAllDetails();

    let items = profiles.map((p) => {
      const pDetails = allPatientDetails[p.clerk_user_id] || {};
      const c = clerkMap[p.clerk_user_id] || {};
      const ban = allBans[p.clerk_user_id] || null;
      const isBanned = Boolean(ban && ban.is_banned);

      const displayName =
        p.display_name ||
        pDetails.display_name ||
        c.display_name ||
        `Patient (${p.clerk_user_id.substring(p.clerk_user_id.length - 8)})`;

      const email = p.email || pDetails.email || c.email || null;
      const phone = p.phone || pDetails.phone || c.phone || null;
      const gender = pDetails.gender || null;
      const notes = pDetails.notes || null;

      const screeningCount = screeningCounts[p.clerk_user_id] || 0;

      return {
        clerk_user_id: p.clerk_user_id,
        application_role: p.application_role,
        display_name: displayName,
        email: email,
        verified_email: email,
        phone: phone,
        gender: gender,
        notes: notes,
        avatar_url: c.avatar_url || null,
        last_sign_in_at: c.last_sign_in_at || null,
        clerk_connected: Boolean(c.clerk_connected),
        is_banned: isBanned,
        banned_at: ban?.banned_at || null,
        banned_reason: ban?.banned_reason || null,
        clerk_created_at: p.clerk_created_at || null,
        synced_at: p.synced_at || null,
        created_at: p.created_at,
        updated_at: p.updated_at,
        screening_count: screeningCount,
        screenings_count: screeningCount,
        review_requests_count: reviewCounts[p.clerk_user_id] || 0,
      };
    });

    // Apply status filter in memory
    if (status === 'banned') {
      items = items.filter((i) => i.is_banned);
    } else if (status === 'active') {
      items = items.filter((i) => !i.is_banned);
    }

    res.json({ items, total: items.length });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/patients/:id
 * Get patient details enriched from Supabase, Clerk, and patientDetailsStore
 */
router.get('/:id', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { id } = req.params;

    let profile = null;
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('clerk_user_id, application_role, display_name, email, phone, created_at, updated_at')
        .eq('clerk_user_id', id)
        .maybeSingle();

      if (error) throw error;
      profile = data;
    } catch (_) {
      const { data, error } = await supabase
        .from('profiles')
        .select('clerk_user_id, application_role, created_at, updated_at')
        .eq('clerk_user_id', id)
        .maybeSingle();

      if (error) throw error;
      profile = data;
    }

    if (!profile) {
      return res.status(404).json({ error: 'Patient profile not found' });
    }

    // Fetch details from patient_profiles, Clerk, and local patient store
    let pp = null;
    try {
      const { data } = await supabase
        .from('patient_profiles')
        .select('display_name, verified_email, clerk_created_at, synced_at')
        .eq('clerk_user_id', id)
        .maybeSingle();
      pp = data;
    } catch (_) {}

    const clerkInfo = await getClerkUser(id);
    const pDetails = patientDetailsStore.getDetails(id) || {};
    const ban = banStore.getBan(id);

    // Fetch patient's screenings
    const { data: screenings } = await supabase
      .from('screenings')
      .select('id, created_at, lifecycle_state, idempotency_key, screening_results(*)')
      .eq('patient_id', id)
      .order('created_at', { ascending: false })
      .limit(50);

    // Fetch review requests
    const { data: reviews } = await supabase
      .from('review_requests')
      .select('id, screening_id, status, consent_at, created_at, preferred_doctor_directory_id')
      .eq('patient_id', id)
      .order('created_at', { ascending: false });

    const displayName =
      pp?.display_name ||
      profile.display_name ||
      pDetails.display_name ||
      clerkInfo.display_name ||
      `Patient (${profile.clerk_user_id.substring(profile.clerk_user_id.length - 8)})`;

    const email = pp?.verified_email || profile.email || pDetails.email || clerkInfo.email || null;
    const phone = profile.phone || pDetails.phone || clerkInfo.phone || null;
    const gender = pDetails.gender || null;
    const notes = pDetails.notes || null;

    res.json({
      profile: {
        clerk_user_id: profile.clerk_user_id,
        application_role: profile.application_role,
        display_name: displayName,
        email: email,
        verified_email: email,
        phone: phone,
        gender: gender,
        notes: notes,
        avatar_url: clerkInfo.avatar_url,
        last_sign_in_at: clerkInfo.last_sign_in_at,
        clerk_connected: clerkInfo.clerk_connected,
        is_banned: Boolean(ban && ban.is_banned),
        banned_at: ban?.banned_at || null,
        banned_reason: ban?.banned_reason || null,
        clerk_created_at: pp?.clerk_created_at || null,
        synced_at: pp?.synced_at || null,
        created_at: pp?.clerk_created_at || profile.created_at,
        updated_at: profile.updated_at,
        screening_count: (screenings || []).length,
        screenings_count: (screenings || []).length,
      },
      screenings: screenings || [],
      review_requests: reviews || [],
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/patients/:id
 * Update patient personal details (display name, email, phone, gender, notes)
 */
router.put('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { display_name, email, phone, gender, notes } = req.body;

    const supabase = getSupabaseClient();
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('clerk_user_id, application_role')
      .eq('clerk_user_id', id)
      .maybeSingle();

    if (error) throw error;
    if (!profile) {
      return res.status(404).json({ error: 'Patient profile not found' });
    }

    const updated = await patientDetailsStore.setDetails(id, {
      display_name,
      email,
      phone,
      gender,
      notes,
    });

    res.json({
      message: 'Patient details updated successfully',
      patient: updated,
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

    const banInfo = banStore.setBan(id, reason);

    // Attempt DB sync if is_banned column exists
    try {
      await supabase
        .from('profiles')
        .update({
          is_banned: true,
          banned_at: banInfo.banned_at,
          banned_reason: banInfo.banned_reason,
        })
        .eq('clerk_user_id', id);
    } catch (_) {
      // Column may not exist on remote schema yet
    }

    res.json({
      message: 'Patient profile has been banned',
      profile: {
        clerk_user_id: id,
        ...banInfo,
      },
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

    banStore.removeBan(id);

    // Attempt DB sync if is_banned column exists
    try {
      await supabase
        .from('profiles')
        .update({
          is_banned: false,
          banned_at: null,
          banned_reason: null,
        })
        .eq('clerk_user_id', id);
    } catch (_) {
      // Column may not exist on remote schema yet
    }

    res.json({
      message: 'Patient profile has been unbanned and restored to active state',
      clerk_user_id: id,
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

    banStore.removeBan(id);
    patientDetailsStore.removeDetails(id);

    // 1. Fetch user's screenings
    const { data: userScreenings } = await supabase
      .from('screenings')
      .select('id')
      .eq('patient_id', id);

    const screeningIds = (userScreenings || []).map((s) => s.id);

    // 2. Fetch user's review requests
    const { data: userRequests } = await supabase
      .from('review_requests')
      .select('id')
      .eq('patient_id', id);

    const requestIds = (userRequests || []).map((r) => r.id);

    // 3. Clean up case assignments, messages, and reviews
    if (requestIds.length > 0) {
      const { data: assignments } = await supabase
        .from('case_assignments')
        .select('id')
        .in('review_request_id', requestIds);

      const assignmentIds = (assignments || []).map((a) => a.id);
      if (assignmentIds.length > 0) {
        await supabase.from('case_audit_events').delete().in('assignment_id', assignmentIds);
        await supabase.from('doctor_reviews').delete().in('assignment_id', assignmentIds);
        await supabase.from('case_assignments').delete().in('id', assignmentIds);
      }

      await supabase
        .from('review_requests')
        .delete()
        .in('id', requestIds);
    }

    // 4. Clean up screenings and results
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

    // 5. Delete profile
    const { error: profileDelError } = await supabase
      .from('profiles')
      .delete()
      .eq('clerk_user_id', id);

    if (profileDelError) throw profileDelError;

    res.json({
      message: 'Patient account and screening records have been removed successfully',
      clerk_user_id: id,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
