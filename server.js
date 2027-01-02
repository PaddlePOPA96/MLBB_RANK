'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');

const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT) || 47821;
const DATA_DIR = process.env.MLBB_DATA_DIR ? path.resolve(process.env.MLBB_DATA_DIR) : __dirname;
if (process.env.MLBB_DATA_DIR) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
const STATE_FILE = path.join(DATA_DIR, '.state.json');
const SESSION_FILE = path.join(DATA_DIR, '.session.json');
const SNAPSHOT_FILE = path.join(__dirname, 'data', 'snapshot.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const DIST_DIR = path.join(__dirname, 'dist');
const ICONS_DIR = path.join(PUBLIC_DIR, 'icons');

const MOONTON_BASE_INFO_URL = 'https://sg-api.mobilelegends.com/base/getBaseInfo';
const MOONTON_HEADERS = {
  accept: 'application/json, text/plain, */*',
  'content-type': 'application/x-www-form-urlencoded;charset=UTF-8',
  origin: 'https://www.mobilelegends.com',
  referer: 'https://www.mobilelegends.com/',
  'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36',
  'x-actid': '2669607',
  'x-appid': '2669606',
  'x-lang': 'en',
};
const AUTH_POLL_MS = Number(process.env.POLL_MS) || 15_000;

const RANKS = [
  { id: 'warrior-3',      bigrank: 1, tier: 'Warrior',           division: 'III', start: 1,   end: 4,    minStars: 0,   maxStars: 3,    icon: '/icons/warrior.png',     tierClass: 'warrior' },
  { id: 'warrior-2',      bigrank: 1, tier: 'Warrior',           division: 'II',  start: 5,   end: 7,    minStars: 1,   maxStars: 3,    icon: '/icons/warrior.png',     tierClass: 'warrior' },
  { id: 'warrior-1',      bigrank: 1, tier: 'Warrior',           division: 'I',   start: 8,   end: 10,   minStars: 1,   maxStars: 3,    icon: '/icons/warrior.png',     tierClass: 'warrior' },
  { id: 'elite-3',        bigrank: 2, tier: 'Elite',             division: 'III', start: 11,  end: 15,   minStars: 0,   maxStars: 4,    icon: '/icons/elite.png',       tierClass: 'elite' },
  { id: 'elite-2',        bigrank: 2, tier: 'Elite',             division: 'II',  start: 16,  end: 20,   minStars: 0,   maxStars: 4,    icon: '/icons/elite.png',       tierClass: 'elite' },
  { id: 'elite-1',        bigrank: 2, tier: 'Elite',             division: 'I',   start: 21,  end: 25,   minStars: 0,   maxStars: 4,    icon: '/icons/elite.png',       tierClass: 'elite' },
  { id: 'master-4',       bigrank: 3, tier: 'Master',            division: 'IV',  start: 26,  end: 30,   minStars: 0,   maxStars: 4,    icon: '/icons/master.png',      tierClass: 'master' },
  { id: 'master-3',       bigrank: 3, tier: 'Master',            division: 'III', start: 31,  end: 35,   minStars: 0,   maxStars: 4,    icon: '/icons/master.png',      tierClass: 'master' },
  { id: 'master-2',       bigrank: 3, tier: 'Master',            division: 'II',  start: 36,  end: 40,   minStars: 0,   maxStars: 4,    icon: '/icons/master.png',      tierClass: 'master' },
  { id: 'master-1',       bigrank: 3, tier: 'Master',            division: 'I',   start: 41,  end: 45,   minStars: 0,   maxStars: 4,    icon: '/icons/master.png',      tierClass: 'master' },
  { id: 'grandmaster-5',  bigrank: 4, tier: 'Grandmaster',       division: 'V',   start: 46,  end: 51,   minStars: 0,   maxStars: 5,    icon: '/icons/grandmaster.png', tierClass: 'grandmaster' },
  { id: 'grandmaster-4',  bigrank: 4, tier: 'Grandmaster',       division: 'IV',  start: 52,  end: 57,   minStars: 0,   maxStars: 5,    icon: '/icons/grandmaster.png', tierClass: 'grandmaster' },
  { id: 'grandmaster-3',  bigrank: 4, tier: 'Grandmaster',       division: 'III', start: 58,  end: 63,   minStars: 0,   maxStars: 5,    icon: '/icons/grandmaster.png', tierClass: 'grandmaster' },
  { id: 'grandmaster-2',  bigrank: 4, tier: 'Grandmaster',       division: 'II',  start: 64,  end: 69,   minStars: 0,   maxStars: 5,    icon: '/icons/grandmaster.png', tierClass: 'grandmaster' },
  { id: 'grandmaster-1',  bigrank: 4, tier: 'Grandmaster',       division: 'I',   start: 70,  end: 75,   minStars: 0,   maxStars: 5,    icon: '/icons/grandmaster.png', tierClass: 'grandmaster' },
  { id: 'epic-5',         bigrank: 5, tier: 'Epic',              division: 'V',   start: 76,  end: 81,   minStars: 0,   maxStars: 5,    icon: '/icons/epic.png',        tierClass: 'epic' },
  { id: 'epic-4',         bigrank: 5, tier: 'Epic',              division: 'IV',  start: 82,  end: 87,   minStars: 0,   maxStars: 5,    icon: '/icons/epic.png',        tierClass: 'epic' },
  { id: 'epic-3',         bigrank: 5, tier: 'Epic',              division: 'III', start: 88,  end: 93,   minStars: 0,   maxStars: 5,    icon: '/icons/epic.png',        tierClass: 'epic' },
  { id: 'epic-2',         bigrank: 5, tier: 'Epic',              division: 'II',  start: 94,  end: 99,   minStars: 0,   maxStars: 5,    icon: '/icons/epic.png',        tierClass: 'epic' },
  { id: 'epic-1',         bigrank: 5, tier: 'Epic',              division: 'I',   start: 100, end: 105,  minStars: 0,   maxStars: 5,    icon: '/icons/epic.png',        tierClass: 'epic' },
  { id: 'legend-5',       bigrank: 6, tier: 'Legend',            division: 'V',   start: 106, end: 111,  minStars: 0,   maxStars: 5,    icon: '/icons/legend.png',      tierClass: 'legend' },
  { id: 'legend-4',       bigrank: 6, tier: 'Legend',            division: 'IV',  start: 112, end: 117,  minStars: 0,   maxStars: 5,    icon: '/icons/legend.png',      tierClass: 'legend' },
  { id: 'legend-3',       bigrank: 6, tier: 'Legend',            division: 'III', start: 118, end: 123,  minStars: 0,   maxStars: 5,    icon: '/icons/legend.png',      tierClass: 'legend' },
  { id: 'legend-2',       bigrank: 6, tier: 'Legend',            division: 'II',  start: 124, end: 129,  minStars: 0,   maxStars: 5,    icon: '/icons/legend.png',      tierClass: 'legend' },
  { id: 'legend-1',       bigrank: 6, tier: 'Legend',            division: 'I',   start: 130, end: 135,  minStars: 0,   maxStars: 5,    icon: '/icons/legend.png',      tierClass: 'legend' },
  { id: 'mythic',         bigrank: 7, tier: 'Mythic',            division: '',    start: 136, end: 160,  minStars: 0,   maxStars: 24,   icon: '/icons/mythic.png',      tierClass: 'mythic' },
  { id: 'honor',          bigrank: 7, tier: 'Mythical Honor',    division: '',    start: 161, end: 185,  minStars: 25,  maxStars: 49,   icon: '/icons/honor.png',       tierClass: 'honor' },
  { id: 'glory',          bigrank: 7, tier: 'Mythical Glory',    division: '',    start: 186, end: 235,  minStars: 50,  maxStars: 99,   icon: '/icons/glory.png',       tierClass: 'glory' },
  { id: 'immortal',       bigrank: 7, tier: 'Mythical Immortal', division: '',    start: 236, end: 9999, minStars: 100, maxStars: 9863, icon: '/icons/immortal.png',    tierClass: 'immortal' },
].map((r) => ({ ...r, name: r.division ? `${r.tier} ${r.division}` : r.tier }));

const MIN_LEVEL = 1;
const MAX_LEVEL = 9999;
const MAX_HISTORY = 500;
const VALID_THEMES = new Set(['esports', 'pixel', 'minimal', 'cyber', 'royal']);
const ALLOWED_ICONS = new Set(RANKS.map((r) => path.basename(r.icon)));

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function loadSnapshot() {
  try {
    if (fs.existsSync(SNAPSHOT_FILE)) {
      return JSON.parse(fs.readFileSync(SNAPSHOT_FILE, 'utf8'));
    }
  } catch (err) {
    console.error('[snapshot] Gagal memuat snapshot lokal:', err.message);
  }
  return {
    meta: { gameVersion: '-', syncedAt: null, source: 'Tidak ditemukan' },
    heroes: [],
    equipment: [],
    emblems: [],
    spells: [],
    esports: { id: [], ph: [], my: [], kh: [] },
  };
}

const snapshot = loadSnapshot();

function loadAppBuildInfo() {
  let appVersion = '1.0.0';
  let buildHash = '';
  try {
    const pkgPath = path.join(__dirname, 'package.json');
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      if (pkg && typeof pkg.version === 'string' && pkg.version.trim()) {
        appVersion = pkg.version.trim();
      }
    }
  } catch {
    // Ignore package.json read error
  }
  try {
    const metaPath = path.join(DIST_DIR, 'build-meta.json');
    if (fs.existsSync(metaPath)) {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      if (meta && typeof meta.appVersion === 'string' && meta.appVersion.trim()) {
        appVersion = meta.appVersion.trim();
      }
      if (meta && typeof meta.buildHash === 'string') {
        buildHash = meta.buildHash.trim();
      }
    }
  } catch {
    // Ignore build-meta.json read error
  }
  return { appVersion, buildHash };
}

const { appVersion: APP_VERSION, buildHash: BUILD_HASH } = loadAppBuildInfo();

function defaultState() {
  return {
    rankLevel: 136,
    startRankLevel: 136,
    wins: 0,
    losses: 0,
    streak: 0,
    goalRankLevel: 186,
    goalStars: 50,
    goalLabel: 'Road to Glory',
    showWL: true,
    showStreak: false,
    showGoal: false,
    theme: 'esports',
    syncRankToOverlay: true,
    syncedRoleId: null,
    history: [],
    updatedAt: new Date().toISOString(),
  };
}

function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const p = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      const rankLevel = clamp(Math.trunc(Number(p.rankLevel) || 136), MIN_LEVEL, MAX_LEVEL);
      const goalStars = clamp(Math.trunc(Number(p.goalStars) || 50), 1, 9999);
      const rawGoalLvl = Math.trunc(Number(p.goalRankLevel));
      const goalRankLevel = Number.isFinite(rawGoalLvl) && rawGoalLvl >= MIN_LEVEL
        ? clamp(rawGoalLvl, MIN_LEVEL, MAX_LEVEL)
        : clamp(136 + goalStars, MIN_LEVEL, MAX_LEVEL);
      const rawStartLvl = Math.trunc(Number(p.startRankLevel));
      const startRankLevel = Number.isFinite(rawStartLvl) && rawStartLvl >= MIN_LEVEL
        ? clamp(rawStartLvl, MIN_LEVEL, MAX_LEVEL)
        : rankLevel;
      return {
        rankLevel,
        startRankLevel,
        wins: Math.max(0, Math.trunc(Number(p.wins) || 0)),
        losses: Math.max(0, Math.trunc(Number(p.losses) || 0)),
        streak: Math.trunc(Number(p.streak) || 0),
        goalRankLevel,
        goalStars,
        goalLabel: typeof p.goalLabel === 'string' && p.goalLabel.trim() ? p.goalLabel.trim().slice(0, 32) : 'Road to Glory',
        showWL: p.showWL !== false,
        showStreak: p.showStreak === true,
        showGoal: p.showGoal === true,
        theme: VALID_THEMES.has(p.theme) ? p.theme : 'esports',
        syncRankToOverlay: p.syncRankToOverlay === true,
        syncedRoleId: p.syncedRoleId != null ? String(p.syncedRoleId) : null,
        history: Array.isArray(p.history) ? p.history.slice(0, MAX_HISTORY) : [],
        updatedAt: p.updatedAt || new Date().toISOString(),
      };
    }
  } catch {
    // Fallback to default
  }
  return defaultState();
}

let state = loadState();
const sseClients = new Set();

// --- Optional Direct Moonton Session (stored locally in .session.json, never exposed) ---
function loadSession() {
  try {
    if (!fs.existsSync(SESSION_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
    if (raw && typeof raw.jwt === 'string' && raw.jwt.length > 0) return raw;
  } catch {
    // Ignore corrupted session
  }
  return null;
}

function saveSession(data) {
  session = data;
  fs.writeFileSync(SESSION_FILE, JSON.stringify(data, null, 2), { mode: 0o600 });
}

function clearSession() {
  session = null;
  try {
    if (fs.existsSync(SESSION_FILE)) fs.unlinkSync(SESSION_FILE);
  } catch {
    // Ignore unlink error
  }
}

function normalizeJwt(raw) {
  return String(raw || '').trim().replace(/^Bearer\s+/i, '').trim();
}

function decodeJwtMeta(jwt) {
  try {
    const parts = String(jwt || '').split('.');
    if (parts.length !== 3) return {};
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return {
      expIso: payload.exp ? new Date(Number(payload.exp) * 1000).toISOString() : null,
      expMs: payload.exp ? Number(payload.exp) * 1000 : null,
      roleId: payload.Ext?.roleId ?? null,
      zoneId: payload.Ext?.zoneId ?? null,
    };
  } catch {
    return {};
  }
}

let session = loadSession();
let authData = {
  profile: null,
  lastSynced: null,
  error: null,
  sessionExpired: false,
};
let authPollTimer = null;
let authBusy = false;
let loginLaunchedAt = 0;
let jwtRefreshLastAt = 0;
let jwtRefreshBusy = false;
let jwtRefreshFailTimer = null;
const JWT_REFRESH_BEFORE_MS = Number(process.env.JWT_REFRESH_BEFORE_MS) || 5 * 60_000;
const JWT_REFRESH_COOLDOWN_MS = 30_000;

async function triggerJwtRefresh(reason = 'auto') {
  if (jwtRefreshBusy) return false;
  const now = Date.now();
  if (now - jwtRefreshLastAt < JWT_REFRESH_COOLDOWN_MS) return true;
  jwtRefreshBusy = true;
  jwtRefreshLastAt = now;
  try {
    if (process.env.TAURI_BRIDGE_URL) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      try {
        const res = await fetch(`${process.env.TAURI_BRIDGE_URL}/refresh-jwt`, {
          method: 'POST',
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return true;
      } finally {
        clearTimeout(timer);
      }
    }
    const loginScript = path.join(__dirname, 'login.js');
    if (!fs.existsSync(loginScript)) return false;
    const child = spawn(process.execPath, [loginScript], {
      cwd: __dirname,
      env: {
        ...process.env,
        PORT: String(PORT),
        SERVER_HOST: '127.0.0.1',
        LOGIN_HEADLESS: '1',
        LOGIN_TIMEOUT_MS: '25000',
      },
      detached: true,
      stdio: 'ignore',
    });
    child.unref();
    return true;
  } catch (err) {
    jwtRefreshLastAt = 0;
    console.error(`[auth] Gagal trigger refresh JWT (${reason}):`, err.message);
    return false;
  } finally {
    jwtRefreshBusy = false;
  }
}

async function fetchMoontonBaseInfo(jwt) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const res = await fetch(MOONTON_BASE_INFO_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        ...MOONTON_HEADERS,
        authorization: jwt,
        'x-token': jwt,
      },
      body: '',
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text };
    }
    return { ok: res.ok, status: res.status, json };
  } finally {
    clearTimeout(timer);
  }
}

// --- Login "verification code" (roleId + server + validate slider Aliyun) ---
// Kontrak sama dengan widget resmi $autologin: POST form polos (tanpa sign).
async function moontonFormPost(pathname, data) {
  const res = await fetch(`https://sg-api.mobilelegends.com${pathname}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
      origin: 'https://www.mobilelegends.com',
      referer: 'https://www.mobilelegends.com/',
      'user-agent': MOONTON_HEADERS['user-agent'],
    },
    body: new URLSearchParams(data).toString(),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { ok: res.ok, status: res.status, json };
}

function getPublicAuthStatus() {
  const meta = session?.jwt ? decodeJwtMeta(session.jwt) : {};
  return {
    loggedIn: Boolean(session?.jwt),
    roleId: session?.roleId ?? meta.roleId ?? null,
    zoneId: session?.zoneId ?? meta.zoneId ?? null,
    jwtExp: meta.expIso ?? null,
    profile: authData.profile,
    lastSynced: authData.lastSynced,
    syncRankToOverlay: state.syncRankToOverlay === true,
    pollIntervalSec: Math.round(AUTH_POLL_MS / 1000),
    error: authData.error,
    sessionExpired: authData.sessionExpired,
  };
}

function applyAccountRankToOverlay(source = 'Auto-sync Moonton', { baseline = false } = {}) {
  const raw = Number(authData.profile?.rank?.raw);
  if (!Number.isFinite(raw) || raw < MIN_LEVEL || raw > MAX_LEVEL) return false;
  const nextLevel = Math.trunc(raw);
  const currentRoleId =
    authData.profile?.roleId != null
      ? String(authData.profile.roleId)
      : session?.roleId != null
        ? String(session.roleId)
        : null;
  const storedRoleId = state.syncedRoleId || null;
  const effectiveRoleId =
    currentRoleId || (storedRoleId && storedRoleId !== 'unknown' ? storedRoleId : 'unknown');
  const isRoleSwitch = Boolean(
    currentRoleId && storedRoleId && storedRoleId !== 'unknown' && storedRoleId !== currentRoleId
  );

  if (isRoleSwitch) {
    state.rankLevel = nextLevel;
    state.startRankLevel = nextLevel;
    state.wins = 0;
    state.losses = 0;
    state.streak = 0;
    state.history = [];
    state.goalRankLevel = 186;
    state.goalStars = 50;
    state.goalLabel = 'Road to Glory';
    state.syncedRoleId = effectiveRoleId;
    saveState();
    broadcastState();
    return true;
  }

  if (!storedRoleId) {
    // Sync pertama / migrasi state lama: samakan rank tanpa menghitung W/L.
    const hasExistingProgress =
      state.history.length > 0 || state.wins > 0 || state.losses > 0 || state.startRankLevel !== 136;
    const changed = state.rankLevel !== nextLevel || state.syncedRoleId !== effectiveRoleId;
    state.rankLevel = nextLevel;
    if (!hasExistingProgress) {
      state.startRankLevel = nextLevel;
    }
    state.syncedRoleId = effectiveRoleId;
    if (changed) {
      saveState();
      broadcastState();
    }
    return true;
  }

  let metaChanged = false;
  if (storedRoleId !== effectiveRoleId) {
    state.syncedRoleId = effectiveRoleId;
    metaChanged = true;
  }

  if (state.rankLevel !== nextLevel) {
    if (baseline) {
      state.rankLevel = nextLevel;
      saveState();
      broadcastState();
      return true;
    }
    const prevLevel = state.rankLevel;
    const prev = resolveRank(prevLevel);
    state.rankLevel = nextLevel;

    const delta = calcStarDelta(prevLevel, nextLevel);
    if (source === 'Auto-sync Moonton') {
      if (delta > 0) {
        state.wins += 1;
        state.streak = state.streak >= 0 ? state.streak + 1 : 1;
      } else if (delta < 0) {
        state.losses += 1;
        state.streak = state.streak <= 0 ? state.streak - 1 : -1;
      }
    }
    pushHistory(delta > 0 ? 'W' : 'L', delta, '', source, prev);
    saveState();
    broadcastState();
    return true;
  }

  if (metaChanged) saveState();
  return true;
}

async function fetchAccountData({ baseline = false } = {}) {
  if (!session?.jwt || authBusy) return getPublicAuthStatus();
  const jwtMeta = decodeJwtMeta(session.jwt);
  if (jwtMeta.expMs && jwtMeta.expMs - Date.now() <= JWT_REFRESH_BEFORE_MS) {
    triggerJwtRefresh('expiring');
  }
  authBusy = true;
  try {
    const infoRes = await fetchMoontonBaseInfo(session.jwt);
    const code = infoRes.json?.code;
    const isAuthError = infoRes.status === 401 || infoRes.status === 403 || code === 10001 || code === 10002 || /token|login|expire|auth/i.test(String(infoRes.json?.msg || ''));
    if (isAuthError) {
      const refreshStarted = await triggerJwtRefresh('expired');
      clearSession();
      stopAuthPolling();
      authData = {
        profile: null,
        lastSynced: null,
        error: refreshStarted
          ? 'Sesi JWT berakhir. Mencoba refresh otomatis dari sesi browser/login tersimpan...'
          : 'Sesi JWT berakhir atau ditolak Moonton. Silakan login ulang di mobilelegends.com lalu simpan JWT baru.',
        sessionExpired: true,
      };
      broadcastAuth();
      if (refreshStarted) {
        if (jwtRefreshFailTimer) clearTimeout(jwtRefreshFailTimer);
        jwtRefreshFailTimer = setTimeout(() => {
          if (!session?.jwt && authData.sessionExpired) {
            authData.error = 'Sesi JWT berakhir dan refresh otomatis gagal. Silakan login ulang lewat tombol Login Moonton.';
            broadcastAuth();
          }
        }, 32_000);
      }
      return getPublicAuthStatus();
    }

    const d = infoRes.json?.data;
    if (!infoRes.ok || (code !== undefined && code !== 0) || !d) {
      authData.error = infoRes.json?.msg || infoRes.json?.message || `Gagal mengambil profil (HTTP ${infoRes.status})`;
      broadcastAuth();
      return getPublicAuthStatus();
    }

    authData.profile = {
      name: d.name || 'Unknown Player',
      avatar: typeof d.avatar === 'string' ? d.avatar : '',
      level: d.level ?? null,
      country: d.reg_country || '',
      roleId: d.roleId ?? session.roleId,
      zoneId: d.zoneId ?? session.zoneId,
      rank: resolveRank(d.rank_level),
      historyRank: resolveRank(d.history_rank_level),
    };
    authData.error = null;
    authData.sessionExpired = false;
    authData.lastSynced = new Date().toISOString();

    if (state.syncRankToOverlay) {
      applyAccountRankToOverlay('Auto-sync Moonton', { baseline });
    }

    broadcastAuth();
    return getPublicAuthStatus();
  } catch (err) {
    authData.error = `Koneksi Moonton error: ${err.message}`;
    broadcastAuth();
    return getPublicAuthStatus();
  } finally {
    authBusy = false;
  }
}

function startAuthPolling() {
  stopAuthPolling();
  if (!session?.jwt || !state.syncRankToOverlay) return;
  authPollTimer = setInterval(() => {
    if (session?.jwt && state.syncRankToOverlay) {
      fetchAccountData();
    }
  }, AUTH_POLL_MS);
}

function stopAuthPolling() {
  if (authPollTimer) {
    clearInterval(authPollTimer);
    authPollTimer = null;
  }
}

function saveState() {
  state.updatedAt = new Date().toISOString();
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

function resolveRank(rankLevel) {
  const lvl = clamp(Math.trunc(Number(rankLevel) || 1), MIN_LEVEL, MAX_LEVEL);
  const match = RANKS.find((r) => lvl >= r.start && lvl <= r.end) || RANKS[0];
  const isMythic = match.bigrank === 7;
  const stars = isMythic ? lvl - 136 : match.minStars + (lvl - match.start);

  return {
    id: match.id,
    raw: lvl,
    bigrank: match.bigrank,
    tier: match.tier,
    division: match.division,
    name: match.name,
    stars,
    minStars: match.minStars,
    maxStars: match.maxStars,
    icon: match.icon,
    tierClass: match.tierClass,
    isMythic,
  };
}

function rankToLevel(rankId, starsInput) {
  const target = RANKS.find((r) => r.id === rankId);
  if (!target) return null;
  const rawStars = Math.trunc(Number(starsInput));
  const stars = Number.isFinite(rawStars) ? clamp(rawStars, target.minStars, target.maxStars) : target.minStars;
  return target.bigrank === 7
    ? clamp(136 + stars, target.start, target.end)
    : target.start + (stars - target.minStars);
}

function isPromotionSkippedZero(lvl) {
  const r = resolveRank(lvl);
  // Elite..Legend (bigrank 2..6): slot ★0 ada saat turun/kalah, dilewati saat naik divisi karena menang.
  return r.bigrank >= 2 && r.bigrank <= 6 && r.stars === 0;
}

function stepRankLevel(startLevel, steps) {
  let lvl = clamp(Math.trunc(Number(startLevel) || 1), MIN_LEVEL, MAX_LEVEL);
  const count = Math.trunc(Number(steps) || 0);
  if (count > 0) {
    for (let i = 0; i < count && lvl < MAX_LEVEL; i++) {
      lvl += 1;
      if (lvl < MAX_LEVEL && isPromotionSkippedZero(lvl)) {
        lvl += 1;
      }
    }
  } else if (count < 0) {
    lvl = clamp(lvl + count, MIN_LEVEL, MAX_LEVEL);
  }
  return lvl;
}

function calcStarDelta(fromLevel, toLevel) {
  const from = clamp(Math.trunc(Number(fromLevel) || 1), MIN_LEVEL, MAX_LEVEL);
  const to = clamp(Math.trunc(Number(toLevel) || 1), MIN_LEVEL, MAX_LEVEL);
  if (from === to) return 0;
  if (to > from) {
    let stars = 0;
    for (let l = from + 1; l <= to; l++) {
      if (!isPromotionSkippedZero(l)) stars += 1;
    }
    return Math.max(1, stars);
  }
  return to - from;
}

function getPublicState() {
  const total = state.wins + state.losses;
  const winRate = total > 0 ? Math.round((state.wins / total) * 1000) / 10 : 0;
  const rank = resolveRank(state.rankLevel);
  const startRank = resolveRank(state.startRankLevel);
  const goalRank = resolveRank(state.goalRankLevel);
  const goalTotal = state.goalRankLevel > state.startRankLevel ? calcStarDelta(state.startRankLevel, state.goalRankLevel) : 0;
  const goalCurrent = calcStarDelta(state.startRankLevel, state.rankLevel);
  const goalRemaining = state.goalRankLevel > state.rankLevel ? calcStarDelta(state.rankLevel, state.goalRankLevel) : 0;
  const goalPct = state.rankLevel >= state.goalRankLevel
    ? 100
    : (goalTotal > 0 ? clamp(Math.round((goalCurrent / goalTotal) * 100), 0, 100) : 0);

  return {
    rankLevel: state.rankLevel,
    rank,
    startRankLevel: state.startRankLevel,
    startRank,
    wins: state.wins,
    losses: state.losses,
    totalMatches: total,
    winRate,
    streak: state.streak,
    goalRankLevel: state.goalRankLevel,
    goalRank,
    goalStars: state.goalStars,
    goalLabel: state.goalLabel,
    goalCurrent,
    goalTotal,
    goalRemaining,
    goalPct,
    showWL: state.showWL,
    showStreak: state.showStreak,
    showGoal: state.showGoal,
    theme: state.theme,
    syncRankToOverlay: state.syncRankToOverlay === true,
    history: state.history,
    updatedAt: state.updatedAt,
    appVersion: APP_VERSION,
    buildHash: BUILD_HASH,
  };
}

function broadcastSse(chunk) {
  for (const res of sseClients) {
    try {
      res.write(chunk);
    } catch {
      sseClients.delete(res);
    }
  }
}

function broadcastState() {
  broadcastSse(`data: ${JSON.stringify(getPublicState())}\n\n`);
}

function broadcastAuth() {
  broadcastSse(`event: auth\ndata: ${JSON.stringify(getPublicAuthStatus())}\n\n`);
}

function pushHistory(result, deltaStars, hero, note, prevRank = null) {
  const after = resolveRank(state.rankLevel);
  state.history.unshift({
    id: crypto.randomBytes(4).toString('hex'),
    result,
    deltaStars,
    prevRankName: prevRank ? prevRank.name : '',
    prevStars: prevRank ? prevRank.stars : null,
    rankName: after.name,
    starsAfter: after.stars,
    hero: hero ? String(hero).trim().slice(0, 32) : '',
    note: note ? String(note).trim().slice(0, 60) : '',
    ts: new Date().toISOString(),
  });
  if (state.history.length > MAX_HISTORY) {
    state.history.length = MAX_HISTORY;
  }
}

function applyAction(body) {
  const type = String(body?.type || '');
  let autoSyncDisabled = false;
  const disableAutoSync = () => {
    if (!state.syncRankToOverlay) return;
    state.syncRankToOverlay = false;
    stopAuthPolling();
    autoSyncDisabled = true;
  };
  switch (type) {
    case 'win': {
      const deltaStars = body.deltaStars === undefined ? 1 : clamp(Math.trunc(Number(body.deltaStars) || 0), 0, 10);
      const prev = resolveRank(state.rankLevel);
      state.wins += 1;
      state.streak = state.streak >= 0 ? state.streak + 1 : 1;
      state.rankLevel = stepRankLevel(state.rankLevel, deltaStars);
      pushHistory('W', calcStarDelta(prev.raw, state.rankLevel), body.hero, deltaStars === 2 ? 'Double Star' : (body.note || 'Match Win'), prev);
      disableAutoSync();
      break;
    }
    case 'lose': {
      const deltaStars = body.deltaStars === undefined ? 1 : clamp(Math.trunc(Number(body.deltaStars) || 0), 0, 10);
      const prev = resolveRank(state.rankLevel);
      state.losses += 1;
      state.streak = state.streak <= 0 ? state.streak - 1 : -1;
      state.rankLevel = stepRankLevel(state.rankLevel, -deltaStars);
      pushHistory('L', calcStarDelta(prev.raw, state.rankLevel), body.hero, deltaStars === 0 ? 'Star Protect' : (body.note || 'Match Lose'), prev);
      disableAutoSync();
      break;
    }
    case 'star': {
      const prev = resolveRank(state.rankLevel);
      const delta = clamp(Math.trunc(Number(body.delta) || 0), -100, 100);
      state.rankLevel = stepRankLevel(state.rankLevel, delta);
      const actualDelta = calcStarDelta(prev.raw, state.rankLevel);
      if (actualDelta !== 0) {
        pushHistory(actualDelta > 0 ? '+' : '-', actualDelta, body.hero, 'Koreksi Bintang', prev);
      }
      disableAutoSync();
      break;
    }
    case 'win-only': {
      const delta = clamp(Math.trunc(Number(body.delta) || 0), -100, 100);
      state.wins = Math.max(0, state.wins + delta);
      if (delta > 0) {
        state.streak = state.streak >= 0 ? state.streak + delta : delta;
      } else if (delta < 0 && state.streak > 0) {
        state.streak = Math.max(0, state.streak + delta);
      }
      break;
    }
    case 'lose-only': {
      const delta = clamp(Math.trunc(Number(body.delta) || 0), -100, 100);
      state.losses = Math.max(0, state.losses + delta);
      if (delta > 0) {
        state.streak = state.streak <= 0 ? state.streak - delta : -delta;
      } else if (delta < 0 && state.streak < 0) {
        state.streak = Math.min(0, state.streak - delta);
      }
      break;
    }
    case 'set-rank': {
      const nextLevel = rankToLevel(body.rankId, body.stars);
      if (nextLevel === null) return { ok: false, error: 'Rank tidak valid.' };
      const prev = resolveRank(state.rankLevel);
      state.rankLevel = nextLevel;
      const actualDelta = calcStarDelta(prev.raw, nextLevel);
      if (actualDelta !== 0) {
        pushHistory(actualDelta > 0 ? '+' : '-', actualDelta, '', 'Set Rank Manual', prev);
      }
      if (body.setAsStart === true) state.startRankLevel = nextLevel;
      disableAutoSync();
      break;
    }
    case 'set-start-rank': {
      if (body.useCurrent === true) {
        state.startRankLevel = state.rankLevel;
      } else {
        const startLvl = rankToLevel(body.rankId, body.stars);
        if (startLvl === null) return { ok: false, error: 'Rank awal tidak valid.' };
        state.startRankLevel = startLvl;
      }
      break;
    }
    case 'set-wl': {
      const w = Math.trunc(Number(body.wins));
      const l = Math.trunc(Number(body.losses));
      if (Number.isFinite(w)) state.wins = Math.max(0, w);
      if (Number.isFinite(l)) state.losses = Math.max(0, l);
      break;
    }
    case 'set-goal': {
      if (body.goalRankId) {
        const nextGoal = rankToLevel(body.goalRankId, body.goalStars);
        if (nextGoal === null) return { ok: false, error: 'Target rank tidak valid.' };
        state.goalRankLevel = nextGoal;
        state.goalStars = resolveRank(nextGoal).stars;
      } else {
        const gs = Math.trunc(Number(body.goalStars));
        if (Number.isFinite(gs)) {
          state.goalStars = clamp(gs, 1, 9999);
          state.goalRankLevel = clamp(136 + state.goalStars, MIN_LEVEL, MAX_LEVEL);
        }
      }
      if (typeof body.goalLabel === 'string') {
        const clean = body.goalLabel.trim().slice(0, 32);
        state.goalLabel = clean || 'Road to Glory';
      }
      break;
    }
    case 'toggle-wl': {
      state.showWL = typeof body.showWL === 'boolean' ? body.showWL : !state.showWL;
      break;
    }
    case 'toggle-options': {
      if (typeof body.showWL === 'boolean') state.showWL = body.showWL;
      if (typeof body.showStreak === 'boolean') state.showStreak = body.showStreak;
      if (typeof body.showGoal === 'boolean') state.showGoal = body.showGoal;
      break;
    }
    case 'set-theme': {
      if (!VALID_THEMES.has(body.theme)) {
        return { ok: false, error: `Tema tidak valid: ${body.theme}` };
      }
      state.theme = body.theme;
      break;
    }
    case 'delete-history': {
      state.history = state.history.filter((item) => item.id !== body.id);
      break;
    }
    case 'clear-history': {
      state.history = [];
      break;
    }
    case 'reset-wl': {
      state.wins = 0;
      state.losses = 0;
      state.streak = 0;
      break;
    }
    case 'reset-session': {
      state.wins = 0;
      state.losses = 0;
      state.streak = 0;
      state.history = [];
      break;
    }
    default:
      return { ok: false, error: `Action tidak dikenal: ${type}` };
  }

  saveState();
  broadcastState();
  if (autoSyncDisabled) broadcastAuth();
  return { ok: true, state: getPublicState(), autoSyncDisabled };
}

function sendJson(res, statusCode, body) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

function serveFile(res, filePath, contentType, cacheControl = 'no-store') {
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': cacheControl,
    });
    res.end(content);
  });
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 16_384) {
        reject(new Error('Body terlalu besar'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('JSON tidak valid'));
      }
    });
    req.on('error', reject);
  });
}

if (process.env.TAURI_BRIDGE_URL) {
  process.stdin.resume();
  process.stdin.on('end', () => process.exit(0));
  process.stdin.on('close', () => process.exit(0));
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  try {
    if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
      res.writeHead(302, { Location: session?.jwt ? '/dashboard' : '/login' });
      res.end();
      return;
    }

    if (req.method === 'GET' && (pathname === '/login' || pathname === '/dashboard' || pathname === '/overlay')) {
      const builtIndex = path.join(DIST_DIR, 'index.html');
      if (fs.existsSync(builtIndex)) {
        serveFile(res, builtIndex, 'text/html; charset=utf-8', 'no-store');
      } else {
        res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end('Aplikasi React belum di-build. Jalankan npm run build (dengan .build-key / MLBB_BUILD_KEY).');
      }
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/assets/')) {
      const assetsDir = path.join(DIST_DIR, 'assets');
      const rel = pathname.slice('/assets/'.length);
      const target = path.resolve(assetsDir, rel);
      if (!target.startsWith(assetsDir + path.sep)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      const ext = path.extname(target).toLowerCase();
      const mimeMap = {
        '.js': 'application/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.svg': 'image/svg+xml',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.woff2': 'font/woff2',
        '.json': 'application/json; charset=utf-8',
      };
      serveFile(res, target, mimeMap[ext] || 'application/octet-stream', 'public, max-age=31536000, immutable');
      return;
    }

    if (req.method === 'GET' && pathname === '/build-meta.json') {
      serveFile(res, path.join(DIST_DIR, 'build-meta.json'), 'application/json; charset=utf-8', 'no-store');
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/bg/')) {
      const fname = path.basename(pathname);
      if (fname !== 'mlbb-dark.png' && fname !== 'mlbb-logo.png') {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      serveFile(res, path.join(PUBLIC_DIR, 'bg', fname), 'image/png', 'public, max-age=604800');
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/icons/')) {
      const fname = path.basename(pathname);
      if (!ALLOWED_ICONS.has(fname)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      serveFile(res, path.join(ICONS_DIR, fname), 'image/png', 'public, max-age=604800');
      return;
    }

    if (req.method === 'GET' && pathname === '/api/health') {
      sendJson(res, 200, { ok: true, mode: 'local' });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/ranks') {
      sendJson(res, 200, { items: RANKS });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/state') {
      sendJson(res, 200, getPublicState());
      return;
    }

    // Local snapshot endpoints (zero external network calls)
    if (req.method === 'GET' && pathname === '/api/data/meta') {
      sendJson(res, 200, {
        ...snapshot.meta,
        counts: {
          heroes: snapshot.heroes.length,
          equipment: snapshot.equipment.length,
          emblems: snapshot.emblems.length,
          spells: snapshot.spells.length,
        },
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/data/heroes') {
      sendJson(res, 200, { meta: snapshot.meta, items: snapshot.heroes });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/data/academy') {
      sendJson(res, 200, {
        meta: snapshot.meta,
        equipment: snapshot.equipment,
        emblems: snapshot.emblems,
        spells: snapshot.spells,
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/data/esports') {
      sendJson(res, 200, { meta: snapshot.meta, leagues: snapshot.esports });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      });
      if (typeof res.flushHeaders === 'function') res.flushHeaders();
      res.write(`data: ${JSON.stringify(getPublicState())}\n\n`);
      res.write(`event: auth\ndata: ${JSON.stringify(getPublicAuthStatus())}\n\n`);
      sseClients.add(res);
      const keepAlive = setInterval(() => {
        try {
          res.write(': ping\n\n');
        } catch {
          cleanup();
        }
      }, 25_000);
      const cleanup = () => {
        clearInterval(keepAlive);
        sseClients.delete(res);
      };
      req.on('close', cleanup);
      res.on('error', cleanup);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/action') {
      const body = await readJsonBody(req);
      const result = applyAction(body);
      sendJson(res, result.ok ? 200 : 400, result);
      return;
    }

    // Stream Deck / local hotkey GET triggers
    // Saat auto-sync aktif, rank mengikuti Moonton; trigger W/L cukup mencatat W/L saja.
    if (req.method === 'GET' && pathname === '/api/sd/win') {
      if (state.syncRankToOverlay) {
        sendJson(res, 200, applyAction({ type: 'win-only', delta: 1 }));
        return;
      }
      const stars = url.searchParams.has('stars') ? Number(url.searchParams.get('stars')) : 1;
      const hero = url.searchParams.get('hero') || '';
      sendJson(res, 200, applyAction({ type: 'win', deltaStars: stars, hero }));
      return;
    }

    if (req.method === 'GET' && pathname === '/api/sd/lose') {
      if (state.syncRankToOverlay) {
        sendJson(res, 200, applyAction({ type: 'lose-only', delta: 1 }));
        return;
      }
      const stars = url.searchParams.has('stars') ? Number(url.searchParams.get('stars')) : 1;
      const hero = url.searchParams.get('hero') || '';
      sendJson(res, 200, applyAction({ type: 'lose', deltaStars: stars, hero }));
      return;
    }

    if (req.method === 'GET' && pathname === '/api/sd/win-only') {
      const delta = url.searchParams.has('delta') ? Number(url.searchParams.get('delta')) : 1;
      sendJson(res, 200, applyAction({ type: 'win-only', delta }));
      return;
    }

    if (req.method === 'GET' && pathname === '/api/sd/lose-only') {
      const delta = url.searchParams.has('delta') ? Number(url.searchParams.get('delta')) : 1;
      sendJson(res, 200, applyAction({ type: 'lose-only', delta }));
      return;
    }

    if (req.method === 'GET' && pathname === '/api/sd/star') {
      const delta = Number(url.searchParams.get('delta') || 1);
      sendJson(res, 200, applyAction({ type: 'star', delta }));
      return;
    }

    if (req.method === 'GET' && pathname === '/api/sd/reset-wl') {
      sendJson(res, 200, applyAction({ type: 'reset-wl' }));
      return;
    }

    // --- Optional Direct Moonton Auth Routes (zero third-party proxy) ---
    if (req.method === 'GET' && pathname === '/api/auth/status') {
      sendJson(res, 200, getPublicAuthStatus());
      return;
    }

    // Buka jendela login Moonton (WebView Tauri jika tersedia, fallback Chrome login.js)
    if (req.method === 'POST' && pathname === '/api/auth/login') {
      if (Date.now() - loginLaunchedAt < 5_000) {
        sendJson(res, 409, { ok: false, error: 'Jendela login Moonton baru saja dibuka. Selesaikan login di sana dulu.' });
        return;
      }
      if (process.env.TAURI_LOGIN_TRIGGER_URL) {
        loginLaunchedAt = Date.now();
        try {
          const r = await fetch(process.env.TAURI_LOGIN_TRIGGER_URL, { method: 'POST' });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          sendJson(res, 200, {
            ok: true,
            msg: 'Jendela login Moonton (WebView) dibuka. Silakan login, data akun akan masuk otomatis.',
          });
        } catch (err) {
          sendJson(res, 500, { ok: false, error: `Gagal membuka WebView login: ${err.message}` });
        }
        return;
      }
      if (!fs.existsSync(path.join(__dirname, 'login.js'))) {
        sendJson(res, 500, { ok: false, error: 'login.js tidak ditemukan.' });
        return;
      }
      loginLaunchedAt = Date.now();
      const child = spawn(process.execPath, [path.join(__dirname, 'login.js')], {
        cwd: __dirname,
        env: { ...process.env, PORT: String(PORT), SERVER_HOST: '127.0.0.1' },
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
      sendJson(res, 200, {
        ok: true,
        msg: 'Jendela Chrome dibuka. Login Moonton di sana, data akun akan muncul otomatis.',
      });
      return;
    }

    // --- Login "verification code" (roleId + server), 2 langkah ---

    // Langkah 1: kirim kode verifikasi (roleId + server + validate dari slider Aliyun)
    if (req.method === 'POST' && pathname === '/api/auth/send-code') {
      const body = await readJsonBody(req);
      const roleId = String(body.roleId || '').trim();
      const zoneId = String(body.zoneId || '').trim();
      const validate = String(body.validate || '').trim();
      if (!roleId || !zoneId || !validate) {
        sendJson(res, 400, { ok: false, error: 'roleId, zoneId, dan verifikasi keamanan (validate) wajib diisi.' });
        return;
      }
      const r = await moontonFormPost('/base/sendVc', { roleId, zoneId, validate });
      console.log('[send-code]', r.status, JSON.stringify(r.json).slice(0, 300));
      const code = r.json?.code;
      if (code === 0) {
        sendJson(res, 200, { ok: true, msg: 'Kode verifikasi terkirim. Cek mail in-game yang terikat akun.' });
      } else {
        const map = {
          30006: 'Verifikasi keamanan gagal / kadaluarsa. Ulangi slider lalu coba lagi.',
          '-20006': 'Terlalu sering mengirim kode. Coba lagi nanti.',
          '-20007': 'Gagal mengirim kode ke akun. Pastikan Role ID & Server benar.',
        };
        sendJson(res, 400, { ok: false, error: map[code] || r.json?.msg || r.json?.message || `Kirim kode gagal (HTTP ${r.status})`, raw: r.json });
      }
      return;
    }

function onAuthSuccess(d, jwt) {
  const meta = decodeJwtMeta(jwt);
  if (jwtRefreshFailTimer) {
    clearTimeout(jwtRefreshFailTimer);
    jwtRefreshFailTimer = null;
  }
  jwtRefreshLastAt = 0;
  saveSession({
    jwt,
    roleId: d.roleId ?? meta.roleId ?? null,
    zoneId: d.zoneId ?? meta.zoneId ?? null,
    loggedInAt: new Date().toISOString(),
  });
  authData = {
    profile: {
      name: d.name || 'Unknown Player',
      avatar: typeof d.avatar === 'string' ? d.avatar : '',
      level: d.level ?? null,
      country: d.reg_country || '',
      roleId: d.roleId ?? meta.roleId ?? null,
      zoneId: d.zoneId ?? meta.zoneId ?? null,
      rank: resolveRank(d.rank_level),
      historyRank: resolveRank(d.history_rank_level),
    },
    lastSynced: new Date().toISOString(),
    error: null,
    sessionExpired: false,
  };
  state.syncRankToOverlay = true;
  applyAccountRankToOverlay();
  startAuthPolling();
  broadcastAuth();
}

    // Langkah 2: masukkan kode verifikasi → login → simpan JWT
    if (req.method === 'POST' && pathname === '/api/auth/verify-code') {
      const body = await readJsonBody(req);
      const roleId = String(body.roleId || '').trim();
      const zoneId = String(body.zoneId || '').trim();
      const code = String(body.code || '').trim();
      if (!roleId || !zoneId || !code) {
        sendJson(res, 400, { ok: false, error: 'roleId, zoneId, dan kode verifikasi wajib diisi.' });
        return;
      }
      const r = await moontonFormPost('/base/login', {
        roleId,
        zoneId,
        vc: code,
        referer: 'mobilelegends',
        type: 'web',
      });
      console.log('[verify-code]', r.status, JSON.stringify(r.json).slice(0, 300));
      const jwt = r.json?.data?.jwt || r.json?.data?.token || null;
      if (!jwt || r.json?.code !== 0) {
        const map = {
          '-20010': 'Kode verifikasi salah atau kadaluarsa.',
          '-20008': 'Kode verifikasi salah atau kadaluarsa.',
          '-20009': 'Terlalu banyak percobaan. Minta kode baru.',
        };
        sendJson(res, 400, { ok: false, error: map[r.json?.code] || r.json?.msg || r.json?.message || `Login gagal (HTTP ${r.status})`, raw: r.json });
        return;
      }
      // Validasi JWT lewat getBaseInfo + simpan
      const check = await fetchMoontonBaseInfo(jwt);
      const d = check.json?.data;
      if (!check.ok || check.json?.code !== 0 || !d) {
        sendJson(res, 400, { ok: false, error: check.json?.msg || `JWT dari login ditolak saat getBaseInfo (HTTP ${check.status})` });
        return;
      }
      onAuthSuccess(d, jwt);
      sendJson(res, 200, { ok: true, auth: getPublicAuthStatus() });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/set-token') {
      const body = await readJsonBody(req);
      const jwt = normalizeJwt(body.jwt);
      if (!jwt || jwt.split('.').length !== 3) {
        sendJson(res, 400, { ok: false, error: 'Format JWT tidak valid (harus terdiri dari 3 bagian dipisah titik).' });
        return;
      }
      const check = await fetchMoontonBaseInfo(jwt);
      const d = check.json?.data;
      if (!check.ok || check.json?.code !== 0 || !d) {
        sendJson(res, 400, {
          ok: false,
          error: check.json?.msg || `JWT ditolak Moonton (HTTP ${check.status}). Pastikan copy nilai authorization / x-token terbaru.`,
        });
        return;
      }
      onAuthSuccess(d, jwt);
      sendJson(res, 200, { ok: true, auth: getPublicAuthStatus() });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/app/check-update') {
      if (!process.env.TAURI_BRIDGE_URL) {
        sendJson(res, 200, {
          ok: true,
          status: 'dev',
          message: 'Cek update otomatis hanya aktif di aplikasi desktop (.exe).',
        });
        return;
      }
      try {
        const r = await fetch(`${process.env.TAURI_BRIDGE_URL}/check-update`, { method: 'POST' });
        const json = await r.json();
        sendJson(res, 200, json);
      } catch (err) {
        sendJson(res, 500, { ok: false, message: `Gagal cek update: ${err.message}` });
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/logout') {
      clearSession();
      stopAuthPolling();
      authData = {
        profile: null,
        lastSynced: null,
        error: null,
        sessionExpired: false,
      };
      broadcastAuth();
      sendJson(res, 200, { ok: true, auth: getPublicAuthStatus() });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/refresh') {
      if (!session?.jwt) {
        sendJson(res, 401, { ok: false, error: 'Belum ada sesi JWT lokal.' });
        return;
      }
      const status = await fetchAccountData();
      sendJson(res, 200, { ok: !status.error, auth: status });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/auto-refresh') {
      const started = await triggerJwtRefresh('manual');
      sendJson(res, started ? 200 : 429, {
        ok: started,
        message: started
          ? 'Refresh JWT otomatis dimulai dari sesi browser/login tersimpan.'
          : 'Refresh JWT otomatis sedang berjalan atau belum bisa dimulai.',
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/apply-rank') {
      if (session?.jwt) await fetchAccountData();
      if (!authData.profile?.rank) {
        sendJson(res, 400, { ok: false, error: 'Data rank akun belum tersedia.' });
        return;
      }
      const applied = applyAccountRankToOverlay('Salin dari Moonton');
      sendJson(res, applied ? 200 : 400, {
        ok: applied,
        error: applied ? undefined : `Nilai rank_level (${authData.profile.rank.raw}) di luar rentang 1-9999.`,
        state: getPublicState(),
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/sync-toggle') {
      const body = await readJsonBody(req);
      state.syncRankToOverlay = Boolean(body.enabled);
      saveState();
      if (state.syncRankToOverlay && session?.jwt) {
        await fetchAccountData({ baseline: true });
        startAuthPolling();
      } else {
        stopAuthPolling();
      }
      broadcastState();
      broadcastAuth();
      sendJson(res, 200, { ok: true, auth: getPublicAuthStatus(), state: getPublicState() });
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    console.error('[server] Error:', err);
    sendJson(res, 500, { ok: false, error: err.message || 'Internal server error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`MLBB Rank Tracker (Lokal + Direct Moonton Opsional) berjalan di:`);
  console.log(`  Dashboard : http://localhost:${PORT}/dashboard`);
  console.log(`  Overlay   : http://localhost:${PORT}/overlay`);
  console.log(`  Snapshot  : Patch ${snapshot.meta.gameVersion} (${snapshot.heroes.length} hero, ${snapshot.equipment.length} item)`);
  if (session?.jwt) {
    console.log(`  Sesi lokal ditemukan (Role ${session.roleId} / Zone ${session.zoneId}), memuat getBaseInfo langsung dari Moonton...`);
    fetchAccountData().then(() => startAuthPolling());
  }
});
