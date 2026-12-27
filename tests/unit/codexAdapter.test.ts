import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../../server/src/config/config.js';
import { CodexAdapter } from '../../server/src/adapters/CodexAdapter.js';

it.each(['npm/codex.ps1', 'npm/node_modules/@openai/codex/bin/codex.js'])('builds resume argv for %s', file => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-codex-'));
  try {
    const entry = path.join(root, file);
    fs.mkdirSync(path.dirname(entry), { recursive: true });
    fs.writeFileSync(entry, '');
    vi.stubEnv('APPDATA', root);
    vi.stubEnv('CODEX_HOME', root);
    const adapter = new CodexAdapter(DEFAULT_CONFIG);
    const id = '01234567-89ab-7abc-9def-0123456789ab';
    const opts = { cwd: root, model: 'example', reasoningEffort: 'high' as const, permissionMode: 'default' as const };
    const plain = adapter.buildPtyLaunchConfig(opts);
    expect(plain.args).not.toContain('resume');
    const { args } = adapter.buildPtyLaunchConfig({ ...opts, resume: { kind: 'id', id } });
    expect(args.slice(args.indexOf(entry) + 1)).toEqual(['resume', '--no-alt-screen', '--model', 'example', '-c', 'model_reasoning_effort="high"', id]);
    if (file.endsWith('.ps1')) expect(args.slice(0, 4)).toEqual(['-NoLogo', '-NoProfile', '-WindowStyle', 'Hidden']);
  } finally {
    vi.unstubAllEnvs();
    fs.rmSync(root, { recursive: true, force: true });
  }
});
