'use strict';
/*
 * Buka Chrome → login Moonton (sekali) → auto-ambil token → kirim ke server lokal.
 * Tidak perlu copy-paste JWT manual.
 *
 * Jalankan manual : node login.js
 * Atau via tombol : dashboard → "Login Moonton" → POST /api/auth/login
 */
const puppeteer = require('puppeteer-core');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const SERVER_HOST = process.env.SERVER_HOST || '127.0.0.1';
const SERVER_PORT = Number(process.env.PORT) || 47821;
const BROWSER_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
].filter(Boolean);
const CHROME_PATH = BROWSER_CANDIDATES.find((p) => fs.existsSync(p)) || BROWSER_CANDIDATES[0];
const PROFILE_DIR = path.join(__dirname, '.chrome-profile');
const LOGIN_URL = process.env.LOGIN_URL || 'https://www.mobilelegends.com/';
const TIMEOUT_MS = Number(process.env.LOGIN_TIMEOUT_MS) || 300_000; // 5 menit

const JWT_RE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

function isJwt(s) {
  const v = String(s || '').trim().replace(/^Bearer\s+/i, '');
  return JWT_RE.test(v) ? v : null;
}

function log(msg) {
  console.log(`[login] ${msg}`);
}

function postToken(jwt) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ jwt });
    const req = http.request(
      {
        host: SERVER_HOST,
        port: SERVER_PORT,
        path: '/api/auth/set-token',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => {
          let json = null;
          try {
            json = JSON.parse(raw);
          } catch {
            json = { raw };
          }
          resolve({ status: res.statusCode, json });
        });
      }
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function scanStorage(page) {
  try {
    return await page.evaluate(() => {
      const out = [];
      const re = /[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
      for (const store of [localStorage, sessionStorage]) {
        for (let i = 0; i < store.length; i++) {
          const v = store.getItem(store.key(i));
          if (v && re.test(v)) out.push(v);
        }
      }
      const c = document.cookie.match(re);
      if (c) out.push(...c);
      return out;
    });
  } catch {
    return [];
  }
}

(async () => {
  const headless = process.env.LOGIN_HEADLESS === '1';
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless,
    userDataDir: PROFILE_DIR,
    defaultViewport: null,
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const page = await browser.newPage();

  let captured = null;
  const done = [];
  let finished = false;

  async function tryToken(token) {
    const jwt = isJwt(token);
    if (!jwt) return false;
    if (done.includes(jwt)) return false;
    done.push(jwt);
    log('Token ditemukan, kirim ke server...');
    try {
      const { status, json } = await postToken(jwt);
      if (status === 200 && json.ok) {
        const p = json.auth?.profile;
        log(`OK — ${p?.name || '?'} (Role ${p?.roleId}, Zone ${p?.zoneId}, ${p?.rank?.name || '?'})`);
        return true;
      }
      log(`Token ditolak server (HTTP ${status}): ${json.error || json.msg || ''}`);
    } catch (err) {
      log(`Gagal kirim token: ${err.message}`);
    }
    return false;
  }

  // 1) Tangkap header authorization / x-token dari network
  page.on('request', (req) => {
    if (finished) return;
    const h = req.headers() || {};
    const cand = h['authorization'] || h['x-token'] || h['token'] || h['x_token'];
    if (cand) tryToken(cand).then((ok) => { if (ok) finish(); });
  });

  async function finish() {
    if (finished) return;
    finished = true;
    await browser.close().catch(() => {});
    process.exit(0);
  }

  // 2) Cadangan: scan localStorage / sessionStorage / cookie berkala
  const scanTimer = setInterval(async () => {
    if (finished) return;
    const vals = await scanStorage(page);
    for (const v of vals) {
      if (isJwt(v)) {
        const ok = await tryToken(v);
        if (ok) { clearInterval(scanTimer); await finish(); return; }
      }
    }
  }, 2000);

  const killTimer = setTimeout(() => {
    log('Timeout: tidak ada token valid yang ditemukan.');
    finish();
  }, TIMEOUT_MS);

  log(headless ? 'Membuka Chrome headless untuk refresh token...' : 'Membuka Chrome...');
  log(headless
    ? 'Mencari JWT dari sesi login tersimpan...'
    : 'Silakan LOGIN di jendela Chrome yang muncul (Google/Facebook/Moonton).');
  log('Token akan terdeteksi otomatis dan dikirim ke server.');
  await page.goto(LOGIN_URL, { waitUntil: 'domcontentloaded', timeout: 60_000 }).catch((e) => {
    log(`Navigasi gagal (tapi lanjut): ${e.message}`);
  });

  // Jaga proses tetap hidup sampai token ditemukan / timeout
  await new Promise((resolve) => {
    const iv = setInterval(() => {
      if (finished) { clearInterval(iv); clearTimeout(killTimer); resolve(); }
    }, 500);
  });
})().catch((err) => {
  console.error('[login] Error:', err.message);
  process.exit(1);
});
