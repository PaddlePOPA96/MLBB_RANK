'use strict';

const { spawn } = require('node:child_process');
const path = require('node:path');
const { verifyDevLock } = require('./verify-build.js');

verifyDevLock();

const ROOT = path.resolve(__dirname, '..');
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const childEnv = { ...process.env, MLBB_DEV: '1' };
delete childEnv.NODE_OPTIONS;
const children = [
  spawn(process.execPath, ['server.js'], { cwd: ROOT, stdio: 'inherit', env: childEnv }),
  spawn(npmCmd, ['exec', '--', 'vite'], { cwd: ROOT, stdio: 'inherit' }),
];

let closing = false;
function shutdown(code = 0) {
  if (closing) return;
  closing = true;
  for (const child of children) {
    if (!child.killed) {
      try {
        child.kill('SIGTERM');
      } catch {
        // Ignore
      }
    }
  }
  process.exit(code);
}

for (const child of children) {
  child.on('exit', (code) => {
    if (!closing && code !== 0 && code !== null) shutdown(code);
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
