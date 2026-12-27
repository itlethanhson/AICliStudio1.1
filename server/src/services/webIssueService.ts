import { createHash, randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { normalizeWorkspacePath, type MailLink, type WebIssue } from '@aiclistudio/shared';
import { APP_DATA_DIR } from '../config/config.js';
import type { WorkspaceGuard } from '../security/workspaceGuard.js';

function check(condition: unknown): asserts condition {
  if (!condition) throw new Error('Invalid or stale issue');
}

function text(value: unknown, max: number, pattern: RegExp) {
  check(typeof value === 'string' && value.length <= max && pattern.test(value)
    && !/[\u0000-\u001f\u007f]|(?:password|passwd|token|secret|api[_-]?key|mật khẩu)\s*[:=]|(?:sk-|ghp_|github_pat_)[\w-]{10,}/iu.test(value));
  return value.trim();
}

function relative(value: unknown) {
  const name = text(value, 512, /^[\p{L}\p{M}\p{N} ._()@+\-/,]+$/u);
  check(name.split('/').every(part => part && part !== '.' && part !== '..' && part.trim() === part));
  return name;
}

// Construct an allowlisted record. Never spread client data into persistent storage.
function parseIssue(raw: unknown, previous?: WebIssue): WebIssue {
  check(raw && typeof raw === 'object');
  const value = raw as WebIssue;
  check(typeof value.archived === 'boolean' && Array.isArray(value.done) && value.done.length <= 6
    && value.done.every(n => Number.isInteger(n) && n >= 0 && n < 6));
  check(Array.isArray(value.paths) && value.paths.length <= 100);
  check(value.result === '' || value.result === 'passed' || value.result === 'failed');
  const title = text(value.title, 140, /^[^<>\r\n=?#\\]+$/);
  check(title && !title.includes('://'));
  const id = text(value.pin?.id, 64, /^(?:[a-f0-9]{64})?$/);
  const dir = value.pin.dir === '' ? '' : relative(value.pin.dir);
  check(id || !dir);
  return {
    id: previous?.id ?? randomUUID(), revision: (previous?.revision ?? 0) + 1,
    title, archived: value.archived, done: [...new Set(value.done)], pin: { id, dir },
    cli: text(value.cli, 80, /^[\w.-]*$/), sessionId: text(value.sessionId, 128, /^[\w.-]*$/),
    paths: [...new Set(value.paths.map(relative))],
    commit: text(value.commit, 64, /^(?:[a-f0-9]{4,64})?$/i), result: value.result,
  };
}

export class WebIssueService {
  private queue = Promise.resolve();
  private temporary = new Map<string, MailLink>();

  constructor(private guard: WorkspaceGuard, private account: () => string | undefined,
    private directory = path.join(APP_DATA_DIR, 'web-issues')) {}

  private file(workspace: string) {
    const root = this.guard.validateWorkspaceRoot(workspace);
    check(root.ok);
    const key = createHash('sha256').update(normalizeWorkspacePath(root.realPath)).digest('hex');
    return path.join(this.directory, key + '.json');
  }

  private async read(file: string): Promise<WebIssue[]> {
    try {
      const items = JSON.parse(await fs.readFile(file, 'utf8'));
      check(Array.isArray(items));
      return items;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw error;
    }
  }

  private visible(item: WebIssue): WebIssue {
    const mail = this.temporary.get(item.id);
    if (mail && mail.account === this.account()) return { ...item, mail };
    this.temporary.delete(item.id);
    return item;
  }

  async list(workspace: string) {
    const items = await this.read(this.file(workspace));
    return { items: items.map(item => this.visible(item)) };
  }

  save(workspace: string, raw: unknown) {
    const task = this.queue.then(() => this.write(workspace, raw));
    this.queue = task.then(() => {}, () => {});
    return task;
  }

  private async write(workspace: string, raw: unknown) {
    const file = this.file(workspace);
    const items = await this.read(file);
    const value = raw as WebIssue;
    const previous = items.find(item => item.id === value.id);
    check(previous ? previous.revision === value.revision : value.id === '' && value.revision === 0);
    const issue = parseIssue(value, previous);
    let temporary: MailLink | undefined;
    if (value.mail) {
      const account = value.mail.account;
      const threadId = text(value.mail.threadId, 128, /^[a-z0-9_-]+$/i);
      if (account.startsWith('temp-')) {
        // An expired temporary link must not block offline progress edits.
        if (account === this.account()) temporary = { account, threadId };
        else check(previous && !previous.mail);
      } else {
        check(!!account && (account === this.account()
          || (previous?.mail?.account === account && previous.mail.threadId === threadId)));
        issue.mail = { account, threadId };
      }
    }
    await fs.mkdir(this.directory, { recursive: true });
    const tmp = file + '.' + randomUUID();
    try {
      await fs.writeFile(tmp, JSON.stringify([issue, ...items.filter(item => item !== previous)]), { mode: 0o600, flag: 'wx' });
      await fs.rename(tmp, file);
    } finally {
      await fs.rm(tmp, { force: true });
    }
    if (temporary) this.temporary.set(issue.id, temporary);
    else this.temporary.delete(issue.id);
    return this.visible(issue);
  }
}
