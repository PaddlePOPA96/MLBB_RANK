'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const KEY_FILE = path.join(ROOT, '.build-key');
const OUT_DIR = path.join(ROOT, 'dist');
const SECURE_DIR = path.join(ROOT, 'dist-server');

// Salted scrypt hash dari kode build unik lokal (plaintext hanya ada di .build-key / env MLBB_BUILD_KEY)
const BUILD_KEY_SALT = 'bfd03aaf0043fcbf9d7775964424eef2';
const BUILD_KEY_HASH = '3150cd4e5745cf873da8d8badabae97b38f22b0916eb7369a96fe91fb95b8dd7';
const REQUIRED_SEALED_FILES = ['dist/index.html', 'dist-server/server.cjs', 'dist-server/login.cjs'];
const SOURCE_LOCK_FILES = [
  'scripts/dev.js',
  'vite.config.mjs',
  'server.js',
  'login.js',
  'scripts/verify-build.js',
  'scripts/build-secure.js',
];

function loadCandidateKey() {
  if (typeof process.env.MLBB_BUILD_KEY === 'string') {
    return process.env.MLBB_BUILD_KEY.trim();
  }
  if (fs.existsSync(KEY_FILE)) {
    return fs.readFileSync(KEY_FILE, 'utf8').trim();
  }
  return '';
}

function deriveKey(candidate) {
  return crypto.scryptSync(candidate, BUILD_KEY_SALT, 32);
}

function fail(msg) {
  console.error(`[build-gate] DITOLAK: ${msg}`);
  process.exit(1);
}

function verifyKey() {
  const candidate = loadCandidateKey();
  if (!candidate) {
    console.error('[build-gate] DITOLAK: Kode build tidak ditemukan.');
    console.error('[build-gate] Simpan kode unik di file .build-key atau set env MLBB_BUILD_KEY.');
    process.exit(1);
  }
  const derived = deriveKey(candidate);
  const expected = Buffer.from(BUILD_KEY_HASH, 'hex');
  if (derived.length !== expected.length || !crypto.timingSafeEqual(derived, expected)) {
    console.error('[build-gate] DITOLAK: CODE HASH tidak cocok.');
    process.exit(1);
  }
  const shortId = crypto.createHash('sha256').update(candidate).digest('hex').slice(0, 12).toUpperCase();
  console.log(`[build-gate] OK — kode build terverifikasi (key-fp: ${shortId}).`);
  return shortId;
}

function sha256File(full) {
  return crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
}

function collectRuntimeFiles(root) {
  const rels = [];
  const assetsDir = path.join(root, 'dist', 'assets');
  if (fs.existsSync(assetsDir)) {
    for (const name of fs.readdirSync(assetsDir).sort()) {
      const full = path.join(assetsDir, name);
      if (fs.statSync(full).isFile() && name !== '.DS_Store') rels.push(path.posix.join('dist/assets', name));
    }
  }
  for (const rel of ['dist/index.html', 'dist-server/server.cjs', 'dist-server/login.cjs']) {
    if (fs.existsSync(path.join(root, rel))) rels.push(rel);
  }
  return rels.sort();
}

function collectSourceFiles(root) {
  for (const rel of SOURCE_LOCK_FILES) {
    if (!fs.existsSync(path.join(root, rel))) fail(`File source lock hilang: ${rel}`);
  }
  return SOURCE_LOCK_FILES.slice();
}

function hashFiles(root, rels) {
  const out = {};
  for (const rel of rels) out[rel] = sha256File(path.join(root, rel));
  return out;
}

function computeSeal(derived, payload) {
  return crypto.createHmac('sha256', derived).update(JSON.stringify(payload)).digest('hex');
}

function stampBuild(keyFp) {
  const derived = deriveKey(loadCandidateKey());
  const runtimeRels = collectRuntimeFiles(ROOT);
  const sourceRels = collectSourceFiles(ROOT);
  const files = hashFiles(ROOT, runtimeRels);
  const sourceFiles = hashFiles(ROOT, sourceRels);
  const h = crypto.createHash('sha256');
  let assetsCount = 0;

  for (const rel of runtimeRels) {
    const full = path.join(ROOT, rel);
    if (rel.startsWith('dist/assets/')) {
      h.update(path.basename(rel));
      h.update(fs.readFileSync(full));
      assetsCount += 1;
    }
  }

  const buildHash = h.digest('hex').slice(0, 16).toUpperCase();
  const payload = { buildHash, keyFingerprint: keyFp, files, sourceFiles };
  const meta = {
    ...payload,
    builtAt: new Date().toISOString(),
    assetsCount,
    seal: computeSeal(derived, payload),
  };
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, 'build-meta.json'), JSON.stringify(meta, null, 2));
  console.log(`[build-gate] Stamped build-meta.json (buildHash: ${buildHash}, ${assetsCount} assets, ${runtimeRels.length} file build + ${sourceRels.length} file source tersegel).`);
}

function loadVerifiedMeta(keyFp) {
  const metaPath = path.join(ROOT, 'dist', 'build-meta.json');
  if (!fs.existsSync(metaPath)) fail('build-meta.json tidak ditemukan. Jalankan npm run build.');
  let meta;
  try {
    meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  } catch {
    fail('build-meta.json rusak.');
  }
  if (!meta || typeof meta.seal !== 'string' || typeof meta.files !== 'object' || !meta.files
    || typeof meta.sourceFiles !== 'object' || !meta.sourceFiles) {
    fail('Segel build tidak ditemukan.');
  }
  if (meta.keyFingerprint !== keyFp) fail('Fingerprint build tidak cocok dengan kode build.');

  const derived = deriveKey(loadCandidateKey());
  const expectedSeal = computeSeal(derived, {
    buildHash: meta.buildHash,
    keyFingerprint: meta.keyFingerprint,
    files: meta.files,
    sourceFiles: meta.sourceFiles,
  });
  const a = Buffer.from(meta.seal, 'hex');
  const b = Buffer.from(expectedSeal, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    fail('Segel build tidak valid (build telah dimodifikasi).');
  }
  return meta;
}

function verifyFileMap(map, label) {
  for (const [rel, expectedHash] of Object.entries(map)) {
    const full = path.resolve(ROOT, rel);
    if (!full.startsWith(ROOT + path.sep) || !fs.existsSync(full)) {
      fail(`${label} hilang: ${rel}`);
    }
    if (sha256File(full) !== expectedHash) {
      fail(`${label} telah dimodifikasi: ${rel}`);
    }
  }
}

function verifyRuntime() {
  const keyFp = verifyKey();
  const meta = loadVerifiedMeta(keyFp);
  for (const required of REQUIRED_SEALED_FILES) {
    if (typeof meta.files[required] !== 'string') fail(`File wajib tidak ada di segel: ${required}`);
  }
  verifyFileMap(meta.files, 'File build');
  console.log(`[build-gate] OK — runtime terverifikasi (buildHash: ${meta.buildHash}).`);
}

function verifyDevLock() {
  const keyFp = verifyKey();
  const meta = loadVerifiedMeta(keyFp);
  verifyFileMap(meta.sourceFiles, 'Source lock');
  console.log(`[build-gate] OK — dev lock terverifikasi (buildHash: ${meta.buildHash}).`);
}

if (require.main === module) {
  const keyFp = verifyKey();
  if (process.argv.includes('--stamp')) {
    stampBuild(keyFp);
  } else if (process.argv.includes('--verify-runtime')) {
    verifyRuntime();
  } else if (process.argv.includes('--verify-dev')) {
    verifyDevLock();
  }
}

module.exports = { verifyKey, stampBuild, verifyRuntime, verifyDevLock };
