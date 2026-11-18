const config = require('./config');

const userCache = new Map();
const CACHE_TTL_MS = 60 * 1000; // 1 minute cache

/**
 * Format Clerk user object into clean patient identity
 */
function formatClerkUser(u) {
  if (!u) return null;
  const fullName = [u.first_name, u.last_name].filter(Boolean).join(' ').trim();
  const primaryEmail =
    u.email_addresses?.find((e) => e.id === u.primary_email_address_id)?.email_address ||
    u.email_addresses?.[0]?.email_address ||
    null;
  const primaryPhone =
    u.phone_numbers?.find((p) => p.id === u.primary_phone_number_id)?.phone_number ||
    u.phone_numbers?.[0]?.phone_number ||
    null;

  return {
    clerk_user_id: u.id,
    display_name: fullName || u.username || `Patient (${u.id.substring(0, 12)}...)`,
    email: primaryEmail,
    phone: primaryPhone,
    avatar_url: u.image_url || null,
    last_sign_in_at: u.last_sign_in_at ? new Date(u.last_sign_in_at).toISOString() : null,
    clerk_created_at: u.created_at ? new Date(u.created_at).toISOString() : null,
    clerk_connected: true,
  };
}

/**
 * Fetch a single user from Clerk Backend API
 */
async function getClerkUser(userId) {
  if (!config.clerkSecretKey) {
    return {
      clerk_user_id: userId,
      display_name: `Patient (${userId.substring(userId.length - 8)})`,
      email: null,
      phone: null,
      avatar_url: null,
      clerk_connected: false,
    };
  }

  // Check cache
  const cached = userCache.get(userId);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const res = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(userId)}`, {
      headers: {
        Authorization: `Bearer ${config.clerkSecretKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      if (res.status === 404) {
        return {
          clerk_user_id: userId,
          display_name: `Patient (${userId.substring(userId.length - 8)})`,
          email: null,
          phone: null,
          avatar_url: null,
          clerk_connected: false,
        };
      }
      throw new Error(`Clerk API error: ${res.statusText}`);
    }

    const userData = await res.json();
    const formatted = formatClerkUser(userData);
    userCache.set(userId, { data: formatted, timestamp: Date.now() });
    return formatted;
  } catch (err) {
    console.warn(`[Clerk] Could not fetch user ${userId}:`, err.message);
    return {
      clerk_user_id: userId,
      display_name: `Patient (${userId.substring(userId.length - 8)})`,
      email: null,
      phone: null,
      avatar_url: null,
      clerk_connected: false,
    };
  }
}

/**
 * Fetch multiple users in batch or list from Clerk
 */
async function getClerkUsers(userIds = []) {
  if (!config.clerkSecretKey || userIds.length === 0) {
    return userIds.map((id) => ({
      clerk_user_id: id,
      display_name: `Patient (${id.substring(id.length - 8)})`,
      email: null,
      phone: null,
      avatar_url: null,
      clerk_connected: false,
    }));
  }

  try {
    const query = new URLSearchParams();
    userIds.forEach((id) => query.append('user_id', id));
    query.set('limit', '100');

    const res = await fetch(`https://api.clerk.com/v1/users?${query.toString()}`, {
      headers: {
        Authorization: `Bearer ${config.clerkSecretKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      // Fallback to individual or placeholder
      return Promise.all(userIds.map(getClerkUser));
    }

    const clerkUsers = await res.json();
    const mapped = {};
    if (Array.isArray(clerkUsers)) {
      clerkUsers.forEach((u) => {
        const f = formatClerkUser(u);
        mapped[u.id] = f;
        userCache.set(u.id, { data: f, timestamp: Date.now() });
      });
    }

    return userIds.map(
      (id) =>
        mapped[id] || {
          clerk_user_id: id,
          display_name: `Patient (${id.substring(id.length - 8)})`,
          email: null,
          phone: null,
          avatar_url: null,
          clerk_connected: false,
        }
    );
  } catch (err) {
    console.warn('[Clerk] Batch fetch failed, falling back:', err.message);
    return Promise.all(userIds.map(getClerkUser));
  }
}

module.exports = {
  getClerkUser,
  getClerkUsers,
};
