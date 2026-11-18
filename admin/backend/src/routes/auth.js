const express = require('express');
const QRCode = require('qrcode');
const {
  getTOTPSecret,
  verifyTOTP,
  getOtpAuthUrl,
  formatSecretKey,
  createSession,
  validateSession,
  revokeSession,
  SESSION_DURATION_MS,
} = require('../auth');

const router = express.Router();

/**
 * GET /api/auth/setup
 * Returns TOTP secret, formatted manual entry key, otpauth URL, and QR Code data URL.
 */
router.get('/setup', async (req, res, next) => {
  try {
    const secret = getTOTPSecret();
    const formattedSecret = formatSecretKey(secret);
    const otpauthUrl = getOtpAuthUrl(secret, 'admin@oralyn.com', 'Oralyn');

    // Generate high-resolution QR code for Google Authenticator
    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 256,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    });

    res.json({
      secret,
      formatted_secret: formattedSecret,
      account: 'Oralyn Super Admin',
      issuer: 'Oralyn',
      otpauth_url: otpauthUrl,
      qr_code: qrCodeDataUrl,
      session_duration_minutes: SESSION_DURATION_MS / (60 * 1000),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/login
 * Verify Google Authenticator 6-digit TOTP code and issue 15-minute session token.
 */
router.post('/login', async (req, res) => {
  try {
    const { code } = req.body || {};

    if (!code) {
      return res.status(400).json({
        error: 'Please enter the 6-digit Google Authenticator code.',
      });
    }

    const secret = getTOTPSecret();
    const isValid = verifyTOTP(code, secret, 1);

    if (!isValid) {
      return res.status(401).json({
        error: 'Invalid authenticator code. Please check your Google Authenticator app and enter the current 6-digit code.',
      });
    }

    // Create 15-minute Super Admin session
    const session = createSession();

    res.json({
      message: 'Super Admin authentication successful',
      token: session.token,
      expires_at: session.expires_at,
      expires_at_timestamp: session.expires_at_timestamp,
      duration_minutes: SESSION_DURATION_MS / (60 * 1000),
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Authentication failed' });
  }
});

/**
 * GET /api/auth/session
 * Check if the current session token is still valid within the 15-minute window.
 */
router.get('/session', (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ valid: false, error: 'No session token provided' });
  }

  const token = authHeader.substring(7).trim();
  const session = validateSession(token);

  if (!session) {
    return res.status(401).json({
      valid: false,
      error: 'Session has expired or is invalid. 15-minute limit reached.',
    });
  }

  const remainingMs = Math.max(0, session.expires_at_timestamp - Date.now());

  res.json({
    valid: true,
    expires_at: session.expires_at,
    expires_at_timestamp: session.expires_at_timestamp,
    remaining_ms: remainingMs,
    remaining_seconds: Math.floor(remainingMs / 1000),
  });
});

/**
 * POST /api/auth/logout
 * Invalidate current Super Admin session immediately.
 */
router.post('/logout', (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7).trim();
    revokeSession(token);
  }

  res.json({ message: 'Super Admin logged out successfully' });
});

module.exports = router;