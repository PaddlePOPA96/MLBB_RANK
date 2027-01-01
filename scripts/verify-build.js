'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const KEY_FILE = path.join(ROOT, '.build-key');
const OUT_DIR = path.join(ROOT, 'dist');

// Salted scrypt hash dari kode build unik lokal (plaintext hanya ada di .build-key / env MLBB_BUILD_KEY)
const BUILD_KEY_SALT = '36f269c6b84499029b0111909e6f89e9';
const BUILD_KEY_HASH = '8affbb58aace564c0429f22e9b9a3c2fa10cdf33d522e7ed9f05201f1bc134a9';

function loadCandidateKey() {
  if (typeof process.env.MLBB_BUILD_KEY === 'string') {
    return process.env.MLBB_BUILD_KEY.trim();
  }
  if (fs.existsSync(KEY_FILE)) {
    return fs.readFileSync(KEY_FILE, 'utf8').trim();
  }
  return '';
}

function verifyKey() {
  const candidate = loadCandidateKey();
  if (!candidate) {
    console.error('[build-gate] DITOLAK: Kode build tidak ditemukan.');
    console.error('[build-gate] Simpan kode unik di file .build-key atau set env MLBB_BUILD_KEY.');
    process.exit(1);
  }
  const derived = crypto.scryptSync(candidate, BUILD_KEY_SALT, 32);
  const expected = Buffer.from(BUILD_KEY_HASH, 'hex');
  if (derived.length !== expected.length || !crypto.timingSafeEqual(derived, expected)) {
    console.error('[build-gate] DITOLAK: CODE HASH tidak cocok.');
    process.exit(1);
  }
  const shortId = crypto.createHash('sha256').update(candidate).digest('hex').slice(0, 12).toUpperCase();
  console.log(`[build-gate] OK — kode build terverifikasi (key-fp: ${shortId}).`);
  return shortId;
}

function stampBuild(keyFp) {
  const assetsDir = path.join(OUT_DIR, 'assets');
  const h = crypto.createHash('sha256');
  const files = [];
  if (fs.existsSync(assetsDir)) {
    for (const name of fs.readdirSync(assetsDir).sort()) {
      const full = path.join(assetsDir, name);
      if (fs.statSync(full).isFile()) {
        h.update(name);
        h.update(fs.readFileSync(full));
        files.push(name);
      }
    }
  }
  const buildHash = h.digest('hex').slice(0, 16).toUpperCase();
  let appVersion = '1.0.0';
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    if (pkg && typeof pkg.version === 'string' && pkg.version.trim()) {
      appVersion = pkg.version.trim();
    }
  } catch {
    // Ignore package.json read error
  }
  const meta = {
    appVersion,
    buildHash,
    keyFingerprint: keyFp,
    builtAt: new Date().toISOString(),
    assetsCount: files.length,
  };
  fs.writeFileSync(path.join(OUT_DIR, 'build-meta.json'), JSON.stringify(meta, null, 2));
  console.log(`[build-gate] Stamped build-meta.json (buildHash: ${buildHash}, ${files.length} assets).`);
}

const keyFp = verifyKey();
if (process.argv.includes('--stamp')) {
  stampBuild(keyFp);
}
