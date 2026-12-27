import { useEffect, useRef, useState } from 'react';
import { api, apiFetch } from '../../api';
import { compileReview, fingerprint, gitVersion, makeNote, type ReviewNote } from './reviewDraft';

type Props = {
  workspace: string; notes: ReviewNote[]; change: (notes: ReviewNote[]) => void;
  insert?: (text: string) => void;
};
type Version = { version: string; remote?: string };

async function inspect(workspace: string, file: NonNullable<ReviewNote['file']>): Promise<Version> {
  if (!file.remote) {
    const diff = await api.getGitDiff(workspace, file.path);
    return { version: gitVersion(diff.original, diff.modified) };
  }
  const { id, path, plain } = file.remote;
  const local = await api.readIdeFile(workspace, file.path);
  const remote = await apiFetch<{ content: string }>('/api/web/host/read', {
    method: 'POST', body: JSON.stringify({ id, path, allowPlain: plain }),
  });
  return { version: fingerprint(local.content), remote: fingerprint(remote.content) };
}

export function ReviewTray({ workspace, notes, change, insert }: Props) {
  const [editing, setEditing] = useState<string>();
  const [versions, setVersions] = useState<Record<string, Version | null>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [allowHost, setAllowHost] = useState(false);
  const generation = useRef(0);
  const { text, over } = compileReview(notes);
  const files = notes.filter(n => n.selected && n.file);
  const hosts = files.filter(n => n.file?.remote);
  const update = (note: ReviewNote) => change(notes.map(n => n.id === note.id ? note : n));
  const move = (index: number, offset: number) => {
    const next = notes.slice();
    next.splice(index + offset, 0, ...next.splice(index, 1));
    change(next);
  };
  const key = JSON.stringify(files.map(n => [n.id, n.version, n.file?.remote?.version]));
  const stale = (n: ReviewNote, v: Version | null) => !v || v.version !== n.version || v.remote !== n.file?.remote?.version;
  async function check(action?: (value: string) => void) {
    const current = ++generation.current;
    setBusy(true);
    setMessage('');
    const found: Record<string, Version | null> = {};
    const cache = new Map<string, Version | null>();
    for (const n of files) {
      const file = n.file!;
      if (file.remote && !allowHost) continue;
      const id = JSON.stringify([file.path, file.remote?.id, file.remote?.path]);
      if (!cache.has(id)) cache.set(id, await inspect(workspace, file).catch(() => null));
      if (current !== generation.current) return;
      found[n.id] = cache.get(id)!;
    }
    setVersions(found);
    setBusy(false);
    if (action && !files.some(n => stale(n, found[n.id]))) action(text);
  }
  useEffect(() => {
    void check();
    return () => { generation.current++; };
  }, [key, workspace, allowHost]);
  const blocked = !text || busy || over || files.some(n => stale(n, versions[n.id]));
  return <>
    <div className="wp-bar"><strong>Ghi chú trong tab · {notes.length}</strong>
      <button className="btn" disabled={busy} onClick={() => {
        const n = makeNote('Ghi chú', 'Yêu cầu');
        change([...notes, n]); setEditing(n.id);
      }}>Thêm ghi chú</button>
      {files.length > 0 && <button className="btn" disabled={busy} onClick={() => void check()}>Kiểm tra lại</button>}
    </div>
    {hosts.length > 0 && <label className="wp-warn"><input type="checkbox" checked={allowHost} disabled={busy}
      onChange={e => setAllowHost(e.target.checked)} /> Cho phép đọc lại các tệp đã chọn trên host khi kiểm tra và xuất
      {hosts.some(n => n.file?.remote?.plain) && ' · Có kết nối FTP không mã hóa'}</label>}
    <div className="review-list">
      {notes.map((n, i) => {
        const version = versions[n.id];
        return <fieldset key={n.id} disabled={busy} className="review-note">
          <div className="wp-bar">
            <label><input type="checkbox" checked={n.selected} onChange={() => update({ ...n, selected: !n.selected })} />
              {n.source} · {n.location}</label>
            <button className="btn" disabled={!i} onClick={() => move(i, -1)}>Lên</button>
            <button className="btn" disabled={i === notes.length - 1} onClick={() => move(i, 1)}>Xuống</button>
            <button className="btn" onClick={() => setEditing(editing === n.id ? undefined : n.id)}>{editing === n.id ? 'Xong' : 'Sửa'}</button>
            <button className="btn" onClick={() => change(notes.filter(item => item !== n))}>Xóa</button>
          </div>
          {editing === n.id && <textarea autoFocus aria-label="Nhận xét" className="input" value={n.text}
            onChange={e => update({ ...n, text: e.target.value })} />}
          {!busy && n.selected && n.file && n.id in versions && stale(n, version) &&
            <div role="alert" className="wp-warn">{version ? 'Tệp đã thay đổi. Kiểm tra lại vị trí trước khi dùng.' : 'Không đọc được tệp. Hãy thử lại hoặc bỏ chọn.'}
              {version && <button className="btn" onClick={() => update({ ...n, version: version.version,
                file: { ...n.file!, remote: n.file!.remote && { ...n.file!.remote, version: version.remote! } },
              })}>Xác nhận giữ vị trí</button>}</div>}
        </fieldset>;
      })}
    </div>
    <small>Xem trước · {text.length.toLocaleString('vi-VN')} / 32.000 ký tự · Kiểm tra bí mật và thông tin cá nhân trước khi xuất.</small>
    {over && <div role="alert">Vượt 32.000 ký tự. Bỏ chọn hoặc rút gọn ghi chú để xuất.</div>}
    <textarea aria-label="Bản nháp" className="input" value={text} readOnly />
    <div className="wp-bar"><small role="status">{busy ? 'Đang kiểm tra vị trí…' : message}</small>
      {insert && <button className="btn" disabled={blocked} onClick={() => void check(insert)}>Chèn vào Composer</button>}
      <button className="btn btn-primary" disabled={blocked} onClick={() => void check(value => {
        void navigator.clipboard.writeText(value).then(() => setMessage('Đã sao chép.')).catch(() => setMessage('Hãy chọn văn bản rồi nhấn Ctrl+C.'));
      })}>Sao chép cho CLI</button>
    </div>
  </>;
}
