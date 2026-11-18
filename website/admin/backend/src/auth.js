const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');

const DATA_DIR = path.resolve(__dirname, '../data');
const TOTP_SECRET_FILE = path.join(DATA_DIR, 'totp_secret.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'active_sessions.json');

// Session duration: Exactly 15 minutes
const SESSION_DURATION_MS = 15 * 60 * 1000;

// In-memory active sessions store: Map<token, { token, createdAt, expiresAt, expires_at_timestamp }>
const activeSessions = new Map();

/**
 * Ensure data directory exists.
 */
function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

/**
 * Load persisted active sessions from disk into memory.
 */
function loadPersistedSessions() {
  try {
    ensureDataDir();
    if (fs.existsSync(SESSIONS_FILE)) {
      const raw = fs.readFileSync(SESSIONS_FILE, 'utf8');
      const list = JSON.parse(raw);
      const now = Date.now();
      if (Array.isArray(list)) {
        for (const s of list) {
          if (s && s.token && s.expires_at_timestamp && s.expires_at_timestamp > now) {
            activeSessions.set(s.token, s);
          }
        }
      }
    }
  } catch (err) {
    console.error('[Auth] Failed to load persisted sessions:', err.message);
  }
}

/**
 * Persist active sessions to disk so restarts don't invalidate live 15-minute sessions.
 */
function savePersistedSessions() {
  try {
    ensureDataDir();
    const now = Date.now();
    const list = [];
    for (const s of activeSessions.values()) {
      if (s.expires_at_timestamp > now) {
        list.push(s);
      }
    }
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify(list, null, 2), 'utf8');
  } catch (err) {
    console.error('[Auth] Failed to save active sessions:', err.message);
  }
}

// Initialize active sessions from disk
loadPersistedSessions();

/**
 * Base32 decode an RFC 3548 / RFC 4648 Base32 string into a Buffer.
 */
function base32Decode(str) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const cleaned = String(str).toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (let i = 0; i < cleaned.length; i++) {
    const val = alphabet.indexOf(cleaned[i]);
    if (val === -1) {
      throw new Error(`Invalid Base32 character: ${cleaned[i]}`);
    }
    value = (value << 5) | val;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/**
 * Generate a random Base32 secret string.
 */
function generateRandomBase32(length = 32) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bytes = crypto.randomBytes(length);
  let result = '';
  for (let i = 0; i < length; i++) {
    result += alphabet[bytes[i] % 32];
  }
  return result;
}

/**
 * Generate an RFC 6238 TOTP 6-digit code for a given epoch second.
 */
function generateTOTP(secret, timeStepSec = 30, epochSec = Math.floor(Date.now() / 1000)) {
  const counter = Math.floor(epochSec / timeStepSec);
  const buf = Buffer.alloc(8);
  buf.writeBigInt64BE(BigInt(counter), 0);

  const key = base32Decode(secret);
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();

  const offset = hmac[hmac.length - 1] & 0x0f;
  const codeInt = (
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff)
  ) % 1000000;

  return codeInt.toString().padStart(6, '0');
}

/**
 * Verify a 6-digit TOTP code with +/- 1 time-step window tolerance for clock drift.
 */
function verifyTOTP(token, secret, window = 1) {
  if (!token || !secret) return false;
  const cleanToken = String(token).replace(/\s+/g, '').replace(/-/g, '').trim();
  if (cleanToken.length !== 6 || !/^\d{6}$/.test(cleanToken)) return false;

  const epochSec = Math.floor(Date.now() / 1000);
  for (let w = -window; w <= window; w++) {
    const checkEpoch = epochSec + w * 30;
    try {
      const expected = generateTOTP(secret, 30, checkEpoch);
      if (expected === cleanToken) {
        return true;
      }
    } catch (_) {
      return false;
    }
  }
  return false;
}

/**
 * Ensure data directory exists.
 */
function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

/**
 * Get or initialize persistent TOTP secret for the Super Admin.
 */
function getTOTPSecret() {
  // 1. Check process.env
  if (process.env.SUPER_ADMIN_TOTP_SECRET && process.env.SUPER_ADMIN_TOTP_SECRET.trim()) {
    return process.env.SUPER_ADMIN_TOTP_SECRET.trim();
  }

  // 2. Check JSON file in data/
  ensureDataDir();
  if (fs.existsSync(TOTP_SECRET_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(TOTP_SECRET_FILE, 'utf8'));
      if (data.secret && typeof data.secret === 'string') {
        return data.secret;
      }
    } catch (err) {
      console.warn('[Auth] Could not read TOTP secret file:', err.message);
    }
  }

  // 3. Generate a new permanent 32-character Base32 secret
  const newSecret = generateRandomBase32(32);
  try {
    fs.writeFileSync(
      TOTP_SECRET_FILE,
      JSON.stringify(
        {
          secret: newSecret,
          issuer: 'Oralyn',
          account: 'Oralyn Super Admin',
          created_at: new Date().toISOString(),
        },
        null,
        2
      ),
      'utf8'
    );
    console.log('[Auth] Generated new Super Admin TOTP secret:', newSecret);
  } catch (err) {
    console.error('[Auth] Failed to write TOTP secret file:', err.message);
  }

  return newSecret;
}

/**
 * Build OTPAuth URL for Google Authenticator.
 */
function getOtpAuthUrl(secret, account = 'admin@oralyn.com', issuer = 'Oralyn') {
  const label = encodeURIComponent(`${issuer} Super Admin:${account}`);
  const encIssuer = encodeURIComponent(issuer);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encIssuer}&algorithm=SHA1&digits=6&period=30`;
}

/**
 * Format secret into 4-character chunks for easy manual reading/entry.
 */
function formatSecretKey(secret) {
  return secret.replace(/(.{4})/g, '$1 ').trim();
}

/**
 * Create a new Super Admin session valid for 15 minutes.
 */
function createSession() {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  const expiresAt = now + SESSION_DURATION_MS;

  const session = {
    token,
    created_at: new Date(now).toISOString(),
    expires_at: new Date(expiresAt).toISOString(),
    expires_at_timestamp: expiresAt,
  };

  activeSessions.set(token, session);
  savePersistedSessions();
  return session;
}

/**
 * Validate an existing session token. Returns null if expired or invalid.
 */
function validateSession(token) {
  if (!token) return null;
  const session = activeSessions.get(token);
  if (!session) return null;

  if (Date.now() >= session.expires_at_timestamp) {
    activeSessions.delete(token);
    savePersistedSessions();
    return null;
  }

  return session;
}

/**
 * Revoke / invalidate a session token (logout).
 */
function revokeSession(token) {
  if (token) {
    activeSessions.delete(token);
    savePersistedSessions();
  }
}

/**
 * Clean up expired sessions periodically.
 */
setInterval(() => {
  const now = Date.now();
  let changed = false;
  for (const [token, session] of activeSessions.entries()) {
    if (now >= session.expires_at_timestamp) {
      activeSessions.delete(token);
      changed = true;
    }
  }
  if (changed) {
    savePersistedSessions();
  }
}, 60 * 1000).unref();

/**
 * Express middleware to protect Super Admin routes.
 */
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Super Admin authentication required. Please provide a valid 15-minute session token.',
      code: 'AUTH_REQUIRED',
    });
  }

  const token = authHeader.substring(7).trim();
  const session = validateSession(token);

  if (!session) {
    return res.status(401).json({
      error: 'Super Admin session expired or invalid (15-minute limit). Please log in again with your Google Authenticator code.',
      code: 'SESSION_EXPIRED',
    });
  }

  req.adminSession = session;
  next();
}

module.exports = {
  SESSION_DURATION_MS,
  getTOTPSecret,
  generateTOTP,
  verifyTOTP,
  getOtpAuthUrl,
  formatSecretKey,
  createSession,
  validateSession,
  revokeSession,
  authMiddleware,
};