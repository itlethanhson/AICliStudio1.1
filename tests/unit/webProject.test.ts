import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { compareHost } from '../../server/src/services/hostCompareService.js';
import { FileZillaService, hostSegments } from '../../server/src/services/fileZillaService.js';
import { WebIssueService } from '../../server/src/services/webIssueService.js';
import { WorkspaceGuard } from '../../server/src/security/workspaceGuard.js';
import { GmailService, mailContent } from '../../server/src/services/gmailService.js';

let dir: string;
beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-web-')); });
afterEach(() => {
  vi.unstubAllGlobals();
  fs.rmSync(dir, { recursive: true, force: true });
});

const xml = (port: number, protocol = '6') => '<FileZilla3><Servers><Folder>Team &amp; QA<Folder>Sites\n'
  + '<Server><Name>Demo</Name><Protocol>' + protocol + '</Protocol><Host>127.0.0.1</Host><Port>' + port + '</Port>'
  + '<User>private-user</User><Pass encoding="base64">ZHVtbXk=</Pass><Logontype>1</Logontype>'
  + '<Comments>hidden</Comments></Server></Folder></Folder></Servers></FileZilla3>';

describe('FileZilla', () => {
  it('exposes only metadata, reads nested folders and invalidates on change', async () => {
    const file = path.join(dir, 'sites.xml');
    fs.writeFileSync(file, xml(21));
    const service = new FileZillaService(file);
    const result = await service.search('qa demo', '');
    expect(result.items[0]).toMatchObject({ supported: true, folder: 'Team & QA / Sites', protocol: 'FTP' });
    const id = result.items[0].id;
    const pinned = await service.search('absent', id);
    expect(pinned.items).toHaveLength(0);
    expect(pinned.pinned?.id).toBe(id);
    expect(JSON.stringify([result, pinned])).not.toMatch(/private-user|ZHVtbXk|dummy|hidden/);
    await expect(service.browse(id, '', false, false)).rejects.toThrow('Consent');
    fs.writeFileSync(file, xml(22, '1').replace('Demo', 'Another'));
    expect((await service.search('', id)).items[0]).toMatchObject({ supported: false, protocol: 'SFTP' });
    await expect(service.browse(id, '', false, true)).rejects.toThrow('Invalid site');
  });

  it('rejects unsafe paths and XML declarations with entities', async () => {
    for (const bad of ['..', '/a', 'a/../b', '.env', 'a/.git/config', 'foo\r\nDELE test', 'a\\b', '-la']) {
      expect(() => hostSegments(bad)).toThrow();
    }
    const file = path.join(dir, 'sites.xml');
    fs.writeFileSync(file, '<!DOCTYPE foo [<!ENTITY bad "bad">]>' + xml(21));
    await expect(new FileZillaService(file).search('', '')).rejects.toThrow();
  });

  it('lists and reads UTF-8 over local passive FTP without write commands, rejects oversized files', async () => {
    const commands: string[] = [];
    let batch = false;
    let version = 'abcd';
    const abort = new AbortController();
    const server = net.createServer(control => {
      let data: net.Socket;
      let pending = '';
      control.write('220 test\r\n');
      control.on('error', () => {});
      control.on('data', bytes => {
        pending += bytes.toString();
        while (pending.includes('\r\n')) {
          const command = pending.slice(0, pending.indexOf('\r\n'));
          pending = pending.slice(command.length + 2);
          commands.push(command);
          const reply = (line: string) => control.write(line + '\r\n');
          switch (command.split(' ')[0]) {
            case 'USER': reply('331 password'); break;
            case 'PASS': reply(command === 'PASS dummy' ? '230 ok' : '530 failed'); break;
            case 'FEAT': reply('211-Features\r\n MLST type*;size*;\r\n211 End'); break;
            case 'EPSV': {
              const passive = net.createServer(socket => {
                data = socket;
                data.on('error', () => {});
                passive.close();
              });
              passive.listen(0, '127.0.0.1', () => reply('229 Entering Extended Passive Mode (|||'
                + (passive.address() as net.AddressInfo).port + '|)'));
              break;
            }
            case 'MLSD':
            case 'RETR':
              if (batch) {
                if (command === 'RETR denied.php') {
                  data.end();
                  reply('550 not permitted');
                  break;
                }
                if (command === 'RETR lost.php') {
                  data.destroy();
                  control.destroy();
                  break;
                }
                if (command === 'RETR cancel.php') {
                  abort.abort();
                  data.destroy();
                  break;
                }
                reply('150 transfer');
                const response = command === 'MLSD public_html' ? 'type=file;size=4; cart.php\r\n'
                  : command === 'MLSD' ? 'type=dir; public_html\r\n' + ['index.php', 'empty.php', 'only.php', 'denied.php', 'lost.php', 'cancel.php', 'big.php']
                    .map(n => 'type=file;size=' + (n === 'big.php' ? 524289 : n === 'empty.php' ? 0 : 4) + '; ' + n + '\r\n').join('')
                  : command === 'RETR empty.php' ? '' : version;
                data.end(response, () => reply('226 done'));
                break;
              }
              reply('150 transfer');
              data.end(command === 'MLSD' ? 'type=file;size=12; index.php\r\n'
                : command === 'RETR big.php' ? 'x'.repeat(524289) : 'Xin chào', () => reply('226 done'));
              break;
            case 'QUIT': control.end(); break;
            default: reply('200 OK');
          }
        }
      });
    });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    try {
      const file = path.join(dir, 'sites.xml');
      fs.writeFileSync(file, xml((server.address() as net.AddressInfo).port));
      const service = new FileZillaService(file);
      const { id } = (await service.search('', '')).items[0];
      expect(await service.browse(id, 'www', false, true)).toEqual({ entries: [{ name: 'index.php', directory: false, size: 12 }] });
      expect(await service.browse(id, 'www/index.php', true, true)).toEqual({ content: 'Xin chào' });
      await expect(service.browse(id, 'big.php', true, true)).rejects.toThrow();
      expect(commands).toContain('CWD www');
      batch = true;
      const workspace = path.join(dir, 'workspace');
      fs.mkdirSync(workspace);
      fs.writeFileSync(path.join(workspace, 'cart.php'), 'dcba');
      fs.writeFileSync(path.join(workspace, 'empty.php'), '');
      fs.symlinkSync(dir, path.join(workspace, 'escape'), 'junction');
      const guard = new WorkspaceGuard([workspace]);
      const compare = (names: string[], plain = true) => compareHost(guard, service, workspace, id, '',
        names.map(remote => ({ local: remote === 'index.php' || remote === 'absent.php' ? 'cart.php' : remote, remote })),
        plain, abort.signal);
      await expect(compare(['index.php'], false)).rejects.toThrow('Consent');
      await expect(compare(Array(21).fill('index.php'))).rejects.toThrow();
      const start = commands.length;
      const { items } = await compare(['index.php', 'empty.php', 'only.php', 'absent.php', 'none.php',
        'wp-config.php', '../cart.php', 'escape/cart.php', 'big.php', 'denied.php']);
      expect(items.map(row => row.reason ?? row.status)).toEqual(['different', 'same', 'remote', 'local', 'missing',
        'unsafe', 'unsafe', 'unsafe', 'unsupported', 'access']);
      expect(items[0]).toMatchObject({ localText: 'dcba', remoteText: 'abcd' });
      expect(commands.slice(start).filter(line => line.startsWith('USER '))).toHaveLength(1);
      expect(commands.slice(start).filter(line => line === 'MLSD')).toHaveLength(1);
      expect(commands.slice(start).join(' ')).not.toMatch(/wp-config|escape|big\.php/);
      const pinned = await compareHost(guard, service, workspace, id, 'public_html',
        [{ local: 'cart.php', remote: 'cart.php' }], true, abort.signal);
      expect(pinned.items[0].status).toBe('different');
      expect(commands).toContain('RETR public_html/cart.php');
      version = 'dcba';
      expect((await compare(['index.php'])).items[0].status).toBe('same');
      expect((await compare(['lost.php'])).items[0].reason).toBe('connection');
      await expect(compare(['cancel.php'])).rejects.toThrow();
      expect(commands.some(c => /^(STOR|DELE|MKD|RMD|APPE|RNFR)/.test(c))).toBe(false);
    } finally { server.close(); }
  });
});

describe('Host comparison failures', () => {
  it('marks network timeouts as unknown without exposing provider messages', async () => {
    const hosts = new FileZillaService();
    vi.spyOn(hosts, 'withClient').mockRejectedValueOnce(new Error('Timeout: private host'));
    const result = await compareHost(new WorkspaceGuard([dir]), hosts, dir, 'site', '',
      [{ local: 'test.js', remote: 'test.js' }], false, new AbortController().signal);
    expect(result.items[0]).toMatchObject({ status: 'unknown', reason: 'timeout' });
    expect(JSON.stringify(result)).not.toContain('private');
  });
});

describe('Web issues', () => {
  const base = { id: '', revision: 0, title: 'Sửa giỏ hàng', archived: false, done: [0], pin: { id: '', dir: '' },
    cli: 'codex', sessionId: 'demo', paths: ['src/cart.ts'], result: 'passed', commit: 'abcd1234' };
  it('isolates equal titles, accounts and workspaces, rejects stale changes and preserves work offline', async () => {
    const other = path.join(dir, 'other');
    fs.mkdirSync(other);
    let account: string | undefined = 'a'.repeat(64);
    const store = new WebIssueService(new WorkspaceGuard([dir]), () => account, path.join(dir, 'issues'));
    const first = await store.save(dir, { ...base, mail: { account, threadId: 'one', text: 'private' } });
    account = 'b'.repeat(64);
    const second = await store.save(dir, { ...base, done: [], mail: { account, threadId: 'two' } });
    await expect(store.save(dir, { ...base, mail: first.mail })).rejects.toThrow();
    expect((await store.list(other)).items).toEqual([]);
    await expect(store.list(path.dirname(dir))).rejects.toThrow();
    account = undefined;
    const results = await Promise.allSettled([store.save(dir, { ...first, archived: true }), store.save(dir, first)]);
    expect(results.map(item => item.status)).toEqual(['fulfilled', 'rejected']);
    const { items } = await store.list(dir);
    expect(items).toEqual([{ ...first, archived: true, revision: 2 }, second]);
    expect(JSON.stringify(items)).not.toContain('private');
  });

  it('keeps temporary links out of files and rejects unsafe fields', async () => {
    let account: string | undefined = 'temp-login';
    const folder = path.join(dir, 'issues');
    const store = new WebIssueService(new WorkspaceGuard([dir]), () => account, folder);
    const saved = await store.save(dir, { ...base, mail: { account, threadId: 'temporary' }, password: 'private' });
    expect(saved.mail?.threadId).toBe('temporary');
    expect(fs.readFileSync(path.join(folder, fs.readdirSync(folder)[0]), 'utf8')).not.toMatch(/temporary|private|temp-login/);
    account = undefined;
    expect((await store.list(dir)).items[0].mail).toBeUndefined();
    expect(await store.save(dir, { ...saved, done: [1] })).toMatchObject({ done: [1], revision: 2 });
    for (const patch of [{ title: 'https://host/?token=123' }, { paths: ['../outside'] }, { done: [6] }, { commit: 'xyz' }]) {
      await expect(store.save(dir, { ...base, ...patch })).rejects.toThrow();
    }
  });
});

describe('Gmail', () => {
  const encoded = (value: string) => ({ data: Buffer.from(value).toString('base64url') });
  it('prefers text, ignores attachments and converts HTML to inert text', async () => {
    const html = { mimeType: 'text/html', body: encoded('<p>Xin &amp; chào</p><img src="https://example.org"><script>alert(1)</script>') };
    expect((await mailContent({ id: '1', payload: html })).text).toBe('Xin & chào');
    const parts = [html, { filename: 'private.txt', mimeType: 'text/plain', body: encoded('hidden') },
      { parts: [{ mimeType: 'text/plain', body: encoded('Văn bản') }] }];
    expect((await mailContent({ id: '1', payload: { parts } })).text).toBe('Văn bản');
  });

  it('uses PKCE and single-use state, fetches search and message content with a server-only token', async () => {
    const file = path.join(dir, 'gmail-client.json');
    fs.writeFileSync(file, JSON.stringify({ installed: { client_id: 'test.apps.googleusercontent.com', client_secret: 'secret' } }));
    const service = new GmailService(file);
    const url = new URL((await service.connect(7777)).url);
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.href).not.toContain('secret');
    const scope = 'https://www.googleapis.com/auth/gmail.readonly';
    expect(url.searchParams.get('scope')).toBe(scope);
    const state = url.searchParams.get('state')!;
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ access_token: 'hidden', scope, expires_in: 3600 }))
      .mockResolvedValueOnce(Response.json({ emailAddress: 'demo@example.org' }))
      .mockResolvedValueOnce(Response.json({ messages: [{ id: 'ab' }] }))
      .mockResolvedValueOnce(Response.json({ id: 'ab', threadId: 't1', payload: { headers: [{ name: 'Subject', value: 'Test' }] } }))
      .mockResolvedValueOnce(Response.json({ id: 'ab', payload: { mimeType: 'text/plain', body: encoded('Hello') } }));
    vi.stubGlobal('fetch', fetcher);
    await expect(service.finish('wrong', 'code')).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
    await service.finish(state, 'code');
    await expect(service.finish(state, 'code')).rejects.toThrow();
    expect(await service.status()).toEqual({ configured: true, connected: true, pending: false });
    const [item] = (await service.search('a&b')).items;
    expect(item).toMatchObject({ subject: 'Test', threadId: 't1' });
    expect(item.account).toMatch(/^[a-f0-9]{64}$/);
    expect(fetcher.mock.calls[2][0]).toContain('q=a%26b');
    expect(fetcher.mock.calls[2][1].headers.Authorization).toBe('Bearer hidden');
    expect((await service.read('ab', item.account)).text).toBe('Hello');
    fetcher.mockResolvedValueOnce(Response.json({ messages: ['ab','cd'].map(id => ({ id, threadId: 't1', snippet: 'private' })) }));
    const thread = await service.thread('t1', item.account);
    expect(thread.items.map(m => m.id)).toEqual(['ab','cd']);
    expect(JSON.stringify(thread)).not.toContain('private');
    expect(fetcher.mock.calls[5][0]).toContain('/threads/t1?format=metadata');
    service.disconnect();
    await expect(service.read('ab', item.account)).rejects.toThrow();
    expect(fetcher).toHaveBeenCalledTimes(6);
    const next = new URL((await service.connect(7777)).url);
    fetcher.mockResolvedValueOnce(Response.json({ access_token: 'next', scope, expires_in: 3600 }))
      .mockResolvedValueOnce(Response.json({ emailAddress: 'other@example.org' }));
    await service.finish(next.searchParams.get('state')!, 'code');
    await expect(service.thread('t1', item.account)).rejects.toThrow();
    await expect(service.read('ab', item.account)).rejects.toThrow();
    expect(fetcher).toHaveBeenCalledTimes(8);
  });
});
