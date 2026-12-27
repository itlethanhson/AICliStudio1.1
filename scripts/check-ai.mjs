// Keep verbose build and test output out of agent context. Never hide a failing exit code.
import { spawn } from 'node:child_process';
import { closeSync, mkdtempSync, openSync, readFileSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

const flags = process.argv.slice(2);
if (!process.env.npm_execpath || flags.some(arg => !['--e2e', '--logs'].includes(arg))) {
  console.error('npm run check:ai -- [--e2e] [--logs]');
  process.exit(2);
}
const dir = mkdtempSync(join(tmpdir(), 'aicli-check-'));

const logs = [];
async function run(name, args) {
  const file = join(dir, name + '.log');
  const fd = openSync(file, 'wx', 0o600);
  logs.push(file);
  let code;
  try {
    code = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [process.env.npm_execpath, ...args], {
        windowsHide: true, stdio: ['ignore', fd, fd],
      });
      child.on('error', reject);
      child.on('close', resolve);
    });
  } finally {
    closeSync(fd);
  }
  const lines = stripVTControlCharacters(readFileSync(file, 'utf8')).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (code !== 0) {
    const index = lines.findIndex(s => /error TS\d+|^FAIL\b|^Error:|AssertionError|^×|error during build/i.test(s));
    const start = index < 0 ? Math.max(0, lines.length - 12) : index;
    console.error(name + ' FAIL\n' + lines.slice(start, start + 12).map(s => s.slice(0, 240)).join('\n'));
    process.exitCode = code ?? 1;
    return false;
  }
  const summary = lines.filter(s => /^(Test Files |Tests +\d|\d+ passed\b|\d+ skipped\b)/.test(s)).slice(-2);
  const warnings = lines.filter(s => /\bwarn(?:ing)?\b|\(!\)/i.test(s)).length;
  console.log([name, 'PASS', ...summary, warnings ? 'warning lines ' + warnings : ''].filter(Boolean).join(' · '));
  return true;
}

const built = await run('build', ['run', 'build']);
const tested = await run('vitest', ['test', '--', '--maxWorkers=3', '--minWorkers=1']);
if (flags.includes('--e2e')) {
  if (built && tested) await run('playwright', ['run', 'test:e2e']);
  else console.error('playwright SKIP');
}
if (process.exitCode || flags.includes('--logs')) console.log(dir);
else {
  for (const file of logs) unlinkSync(file);
  rmdirSync(dir);
}
