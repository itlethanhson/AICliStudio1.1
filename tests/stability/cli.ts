import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { repoRoot, startStudio, type Studio } from '../e2e/fixtures/studio.js';

const builtins = ['codex', 'agy', 'claude'];
const elapsed = (start: number) => Math.round(performance.now() - start);
function stats(samples: number[]) {
  const sorted = [...samples].sort((a, b) => a - b);
  return { samples, median: sorted[Math.floor(sorted.length / 2)], max: sorted.at(-1) };
}

async function firstOutput(studio: Studio, cli: string, observe?: (osc7501: boolean) => void) {
  const start = performance.now();
  const { session: { sessionId } } = await studio.api<{ session: { sessionId: string } }>('POST', '/sessions', {
    workspacePath: studio.workspaces.a, cli, cols: 120, rows: 30, permissionMode: 'default',
  });
  let ws: WebSocket | undefined;
  try {
    const { ticket } = await studio.api<{ticket: string}>('POST', '/ws-ticket', { sessionId });
    const url = studio.baseUrl.replace('http', 'ws') + '/ws?' + new URLSearchParams({ sessionId, ticket });
    const socket = ws = new WebSocket(url, { headers: { Origin: studio.baseUrl } } as unknown as string[]);
    socket.binaryType = 'arraybuffer';
    return await new Promise<number>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(cli + ' output timeout')), 15000);
      socket.onclose = socket.onerror = () => { clearTimeout(timer); reject(new Error(cli + ' closed')); };
      const decoder = new TextDecoder();
      let text = '';
      let first: number | undefined;
      socket.onmessage = event => {
        if (typeof event.data === 'string') return;
        text += decoder.decode(event.data, { stream: true });
        if (first === undefined && /[a-z]{3}/i.test(stripVTControlCharacters(text))) {
          clearTimeout(timer);
          first = elapsed(start);
          if (!observe) resolve(first);
          else setTimeout(() => {
            observe(/(?:\x1b\]|\u009d)7501;/.test(text));
            resolve(first!);
          }, 2500);
        }
      };
    });
  } finally {
    ws?.close();
    await studio.api('DELETE', '/sessions/' + sessionId);
  }
}

async function main() {
  const studio = await startStudio({ benchmarkBuiltins: true });
  try {
    const probe: number[] = [], cached: number[] = [];
    const versions: Record<string, string> = {};
    for (let i = 0; i < 7; i++) {
      const t = performance.now();
      const result = await studio.api<Record<string, {available: boolean; version: string}>>('GET', '/cli/status?refresh=1');
      probe.push(elapsed(t));
      for (const name of builtins) {
        if (!result[name]?.available) throw new Error(name + ' unavailable');
        versions[name] = result[name].version;
      }
      const next = performance.now();
      await studio.api('GET', '/cli/status');
      cached.push(elapsed(next));
    }
    const runs = Object.fromEntries(builtins.map(cli => [cli, [] as number[]]));
    for (let i = 0; i < 5; i++) {
      for (const cli of builtins) runs[cli].push(await firstOutput(studio, cli));
    }
    // Dedicated startup observations, outside the latency samples. No terminal contents are logged.
    const osc7501: Record<string, boolean> = {};
    for (const cli of builtins) await firstOutput(studio, cli, seen => { osc7501[cli] = seen; });
    const assets = path.join(repoRoot, 'client/dist/assets');
    const entry = fs.readdirSync(assets).find(name => /^index-.*\.js$/.test(name))!;
    const report = {
      node: process.version, platform: os.platform(), release: os.release(), osc7501, versions, entryBytes: fs.statSync(path.join(assets, entry)).size,
      refreshMs: stats(probe), cachedMs: stats(cached),
      firstOutputMs: Object.fromEntries(builtins.map(cli => [cli, stats(runs[cli])])),
    };
    const json = JSON.stringify(report, null, 2);
    console.log(json);
    if (process.argv[2]) fs.writeFileSync(process.argv[2], json + '\n');
  } finally {
    await studio.stop();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
