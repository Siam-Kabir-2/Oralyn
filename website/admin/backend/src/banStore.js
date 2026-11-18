const fs = require('fs');
const path = require('path');

const DATA_DIR = path.resolve(__dirname, '../data');
const BANS_FILE = path.join(DATA_DIR, 'banned_patients.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadBans() {
  ensureDataDir();
  if (!fs.existsSync(BANS_FILE)) {
    return {};
  }
  try {
    const raw = fs.readFileSync(BANS_FILE, 'utf8');
    return JSON.parse(raw) || {};
  } catch (err) {
    console.warn('[BanStore] Could not read bans file:', err.message);
    return {};
  }
}

function saveBans(bans) {
  ensureDataDir();
  try {
    fs.writeFileSync(BANS_FILE, JSON.stringify(bans, null, 2), 'utf8');
  } catch (err) {
    console.error('[BanStore] Could not write bans file:', err.message);
  }
}

const banStore = {
  getBan(userId) {
    const bans = loadBans();
    return bans[userId] || null;
  },

  getAllBans() {
    return loadBans();
  },

  setBan(userId, reason = 'Banned by administrator') {
    const bans = loadBans();
    bans[userId] = {
      is_banned: true,
      banned_at: new Date().toISOString(),
      banned_reason: reason.trim(),
    };
    saveBans(bans);
    return bans[userId];
  },

  removeBan(userId) {
    const bans = loadBans();
    delete bans[userId];
    saveBans(bans);
  },

  isBanned(userId) {
    const b = this.getBan(userId);
    return Boolean(b && b.is_banned);
  },
};

module.exports = banStore;
