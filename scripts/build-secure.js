'use strict';

const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const JavaScriptObfuscator = require('javascript-obfuscator');
const { verifyKey } = require('./verify-build.js');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'dist-server');

const OBFUSCATOR_OPTIONS = {
  compact: true,
  controlFlowFlattening: true,
  controlFlowFlatteningThreshold: 0.5,
  deadCodeInjection: false,
  debugProtection: false,
  disableConsoleOutput: false,
  identifierNamesGenerator: 'hexadecimal',
  renameGlobals: false,
  selfDefending: true,
  simplify: true,
  splitStrings: true,
  splitStringsChunkLength: 8,
  stringArray: true,
  stringArrayEncoding: ['base64'],
  stringArrayRotate: true,
  stringArrayShuffle: true,
  stringArrayThreshold: 0.75,
  transformObjectKeys: false,
  unicodeEscapeSequence: false,
};

async function buildSecure(entry, outfile, external = []) {
  const result = await esbuild.build({
    entryPoints: [path.join(ROOT, entry)],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    write: false,
    external,
    define: { 'process.env.MLBB_DEV': '"0"' },
    legalComments: 'none',
    logLevel: 'silent',
  });
  const bundled = result.outputFiles[0].text;
  const code = JavaScriptObfuscator.obfuscate(bundled, OBFUSCATOR_OPTIONS).getObfuscatedCode();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(ROOT, outfile), code);
  console.log(`[secure-build] ${outfile} (${Math.round(code.length / 1024)} KB, terobfuskasi)`);
}

(async () => {
  verifyKey();
  await buildSecure('server.js', 'dist-server/server.cjs');
  await buildSecure('login.js', 'dist-server/login.cjs', ['puppeteer-core']);
})().catch((err) => {
  console.error('[secure-build] Gagal:', err.message);
  process.exit(1);
});
