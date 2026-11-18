const express = require('express');
const { getSupabaseClient } = require('../supabase');
const config = require('../config');
const doctorFeeStore = require('../doctorFeeStore');

const router = express.Router();

/**
 * Helper to check and compute suspension status and consultation fees.
 */
function enrichDoctor(doctor) {
  const isSuspended = doctor.verification_state === 'suspended';
  let isSuspensionExpired = false;
  let remainingMs = null;

  if (isSuspended && doctor.suspended_until) {
    const until = new Date(doctor.suspended_until).getTime();
    const now = Date.now();
    if (until <= now) {
      isSuspensionExpired = true;
    } else {
      remainingMs = until - now;
    }
  }

  const fee = doctor.consultation_fee !== undefined
    ? doctor.consultation_fee
    : doctorFeeStore.getDoctorFee(doctor.clerk_user_id);

  return {
    ...doctor,
    consultation_fee: fee,
    is_suspended: isSuspended,
    is_suspension_expired: isSuspensionExpired,
    suspension_remaining_ms: remainingMs,
  };
}

/**
 * GET /api/doctors
 * List all doctors with optional filters (status, search)
 */
router.get('/', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { status, search } = req.query;

    let query = supabase
      .from('doctor_profiles')
      .select('*, profiles!inner(created_at, application_role)')
      .order('updated_at', { ascending: false });

    if (status && status !== 'all') {
      query = query.eq('verification_state', status);
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      query = query.or(
        `display_name.ilike.${term},specialization.ilike.${term},workplace.ilike.${term},registration_reference.ilike.${term}`
      );
    }

    const { data: doctors, error } = await query;
    if (error) throw error;

    // Fetch active assignments count per doctor
    const { data: assignments } = await supabase
      .from('case_assignments')
      .select('doctor_id')
      .is('revoked_at', null);

    const assignmentCounts = {};
    if (assignments) {
      for (const a of assignments) {
        assignmentCounts[a.doctor_id] = (assignmentCounts[a.doctor_id] || 0) + 1;
      }
    }

    const items = (doctors || []).map((doc) => {
      const enriched = enrichDoctor(doc);
      return {
        ...enriched,
        active_assignments_count: assignmentCounts[doc.clerk_user_id] || 0,
        registered_at: doc.profiles?.created_at,
      };
    });

    res.json({ items, total: items.length });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/doctors/:id
 * Retrieve doctor by clerk_user_id
 */
router.get('/:id', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { id } = req.params;

    const { data: doctor, error } = await supabase
      .from('doctor_profiles')
      .select('*, profiles!inner(created_at, application_role)')
      .eq('clerk_user_id', id)
      .maybeSingle();

    if (error) throw error;
    if (!doctor) {
      return res.status(404).json({ error: 'Doctor not found' });
    }

    // Load doctor's case assignments
    const { data: cases } = await supabase
      .from('case_assignments')
      .select('id, assigned_at, revoked_at, review_requests(id, screening_id, status)')
      .eq('doctor_id', id)
      .order('assigned_at', { ascending: false })
      .limit(20);

    res.json({
      ...enrichDoctor(doctor),
      cases: cases || [],
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/doctors
 * Add a new doctor directly
 */
router.post('/', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const {
      clerk_user_id,
      display_name,
      specialization,
      qualification,
      registration_reference,
      workplace,
      verification_state = 'verified',
    } = req.body;

    if (!display_name || !specialization || !qualification || !registration_reference) {
      return res.status(400).json({
        error: 'Missing required doctor fields (display_name, specialization, qualification, registration_reference)',
      });
    }

    let doctorUserId = (clerk_user_id && clerk_user_id.trim()) || '';
    if (!doctorUserId) {
      // Must satisfy check constraint: profiles_clerk_id: (clerk_user_id ~ '^user_[A-Za-z0-9]+$')
      const rand = Math.random().toString(36).substring(2, 10);
      doctorUserId = `user_doc${Date.now()}${rand}`;
    } else {
      // Sanitize: ensure prefix is 'user_' followed strictly by alphanumeric characters
      const clean = doctorUserId.replace(/^user_/, '').replace(/[^A-Za-z0-9]/g, '');
      doctorUserId = `user_${clean || ('doc' + Date.now())}`;
    }

    // 1. Ensure profile exists in profiles table
    const { error: profileError } = await supabase
      .from('profiles')
      .upsert({
        clerk_user_id: doctorUserId,
        application_role: 'doctor',
      }, { onConflict: 'clerk_user_id' });

    if (profileError) throw profileError;

    // 2. Insert into doctor_profiles
    const now = new Date().toISOString();
    const isVerified = verification_state === 'verified';
    const consultationFee = req.body.consultation_fee !== undefined
      ? parseInt(req.body.consultation_fee, 10) || 500
      : 500;

    const { data: doctor, error: docError } = await supabase
      .from('doctor_profiles')
      .insert({
        clerk_user_id: doctorUserId,
        display_name: display_name.trim(),
        specialization: specialization.trim(),
        qualification: qualification.trim(),
        registration_reference: registration_reference.trim(),
        workplace: workplace ? workplace.trim() : null,
        verification_state,
        verified_at: isVerified ? now : null,
        verified_by: isVerified ? config.operatorId : null,
      })
      .select()
      .single();

    if (docError) throw docError;

    await doctorFeeStore.setDoctorFee(doctorUserId, consultationFee);

    res.status(201).json({
      message: 'Doctor added successfully',
      doctor: enrichDoctor(doctor),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/doctors/:id
 * Update doctor profile
 */
router.put('/:id', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { id } = req.params;
    const {
      display_name,
      specialization,
      qualification,
      registration_reference,
      workplace,
    } = req.body;

    const updates = {
      updated_at: new Date().toISOString(),
    };
    if (display_name !== undefined) updates.display_name = display_name.trim();
    if (specialization !== undefined) updates.specialization = specialization.trim();
    if (qualification !== undefined) updates.qualification = qualification.trim();
    if (registration_reference !== undefined) updates.registration_reference = registration_reference.trim();
    if (workplace !== undefined) updates.workplace = workplace ? workplace.trim() : null;

    if (req.body.consultation_fee !== undefined) {
      const fee = parseInt(req.body.consultation_fee, 10) || 500;
      await doctorFeeStore.setDoctorFee(id, fee);
    }

    let updated = null;
    try {
      const { data, error } = await supabase
        .from('doctor_profiles')
        .update(updates)
        .eq('clerk_user_id', id)
        .select()
        .single();
      if (error) throw error;
      updated = data;
    } catch (_) {
      // In case column update failed on older schema
      delete updates.consultation_fee;
      const { data } = await supabase
        .from('doctor_profiles')
        .update(updates)
        .eq('clerk_user_id', id)
        .select()
        .single();
      updated = data;
    }

    res.json({
      message: 'Doctor profile updated',
      doctor: enrichDoctor(updated || { clerk_user_id: id, ...updates }),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/doctors/:id/fee
 * Superadmin updates consultation fee for a doctor
 */
router.put('/:id/fee', async (req, res, next) => {
  try {
    const { id } = req.params;
    const fee = parseInt(req.body.consultation_fee, 10);
    if (isNaN(fee) || fee < 0) {
      return res.status(400).json({ error: 'Valid consultation fee is required' });
    }

    const savedFee = await doctorFeeStore.setDoctorFee(id, fee);
    res.json({
      success: true,
      doctor_id: id,
      consultation_fee: savedFee,
      message: `Doctor consultation fee updated to ${savedFee} BDT`,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/doctors/:id/verify
 * Approve/verify a doctor
 */
router.post('/:id/verify', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { id } = req.params;

    const now = new Date().toISOString();
    const { data: updated, error } = await supabase
      .from('doctor_profiles')
      .update({
        verification_state: 'verified',
        verified_at: now,
        verified_by: config.operatorId,
        suspended_until: null,
        suspension_reason: null,
        updated_at: now,
      })
      .eq('clerk_user_id', id)
      .select()
      .single();

    if (error) throw error;
    res.json({
      message: 'Doctor verified successfully',
      doctor: enrichDoctor(updated),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/doctors/:id/reject
 * Reject a doctor application
 */
router.post('/:id/reject', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { id } = req.params;
    const { reason } = req.body;

    const now = new Date().toISOString();
    const { data: updated, error } = await supabase
      .from('doctor_profiles')
      .update({
        verification_state: 'rejected',
        suspension_reason: reason ? reason.trim() : 'Application rejected by admin',
        updated_at: now,
      })
      .eq('clerk_user_id', id)
      .select()
      .single();

    if (error) throw error;
    res.json({
      message: 'Doctor application rejected',
      doctor: enrichDoctor(updated),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/doctors/:id/suspend
 * Suspend doctor for a given duration (days: 1, 3, 7, 30, null for indefinite)
 */
router.post('/:id/suspend', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { id } = req.params;
    const { days, reason } = req.body;

    const numDays = days !== null && days !== undefined ? parseInt(days, 10) : null;
    let suspendedUntil = null;
    if (numDays && numDays > 0) {
      const targetDate = new Date();
      targetDate.setDate(targetDate.getDate() + numDays);
      suspendedUntil = targetDate.toISOString();
    }

    const now = new Date().toISOString();

    // 1. Update doctor_profiles
    const { data: updated, error: docError } = await supabase
      .from('doctor_profiles')
      .update({
        verification_state: 'suspended',
        suspended_until: suspendedUntil,
        suspension_reason: reason ? reason.trim() : `Suspended for ${numDays ? `${numDays} days` : 'indefinite period'}`,
        updated_at: now,
      })
      .eq('clerk_user_id', id)
      .select()
      .single();

    if (docError) throw docError;

    // 2. Revoke active case assignments so doctor cannot access cases during suspension
    await supabase
      .from('case_assignments')
      .update({
        revoked_at: now,
        revoked_by: config.operatorId,
      })
      .eq('doctor_id', id)
      .is('revoked_at', null);

    res.json({
      message: `Doctor suspended ${numDays ? `for ${numDays} days (until ${suspendedUntil})` : 'indefinitely'}`,
      doctor: enrichDoctor(updated),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/doctors/:id/reinstate
 * Reinstate a suspended doctor
 */
router.post('/:id/reinstate', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { id } = req.params;

    const now = new Date().toISOString();
    const { data: updated, error } = await supabase
      .from('doctor_profiles')
      .update({
        verification_state: 'verified',
        suspended_until: null,
        suspension_reason: null,
        verified_at: now,
        verified_by: config.operatorId,
        updated_at: now,
      })
      .eq('clerk_user_id', id)
      .select()
      .single();

    if (error) throw error;
    res.json({
      message: 'Doctor reinstated to verified status',
      doctor: enrichDoctor(updated),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/doctors/:id
 * Remove doctor
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { id } = req.params;
    const now = new Date().toISOString();

    // Delete or revoke any active assignments & reviews
    const { data: assignments } = await supabase
      .from('case_assignments')
      .select('id')
      .eq('doctor_id', id);

    const assignmentIds = (assignments || []).map((a) => a.id);
    if (assignmentIds.length > 0) {
      await supabase.from('case_audit_events').delete().in('assignment_id', assignmentIds);
      await supabase.from('doctor_reviews').delete().in('assignment_id', assignmentIds);
      await supabase.from('case_assignments').delete().in('id', assignmentIds);
    }

    // Delete doctor_profiles entry
    const { error: delError } = await supabase
      .from('doctor_profiles')
      .delete()
      .eq('clerk_user_id', id);

    if (delError) {
      await supabase
        .from('doctor_profiles')
        .update({
          verification_state: 'rejected',
          suspension_reason: 'Removed by administrator',
          updated_at: now,
        })
        .eq('clerk_user_id', id);
    }

    // Reset profile application_role to patient
    await supabase
      .from('profiles')
      .update({ application_role: 'patient' })
      .eq('clerk_user_id', id);

    res.json({
      message: 'Doctor removed successfully from clinical roster',
      clerk_user_id: id,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
