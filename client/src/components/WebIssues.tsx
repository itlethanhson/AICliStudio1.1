import { useEffect, useState } from 'react';
import type { WebIssue } from '@aiclistudio/shared';
import { apiFetch } from '../api';

type Progress = Pick<WebIssue, 'pin' | 'done'>;
export type IssueSession = Pick<WebIssue, 'cli' | 'sessionId'>;

export function useWebIssues(workspace: string) {
  const [items, setItems] = useState<WebIssue[]>();
  const [selected, select] = useState('');
  const [pending, setPending] = useState<WebIssue>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const post = <T,>(route: string, issue?: WebIssue) => apiFetch<T>('/api/web/issues/' + route,
    { method: 'POST', body: JSON.stringify({ workspace, issue }) });
  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try { await action(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Không thể cập nhật phiếu.'); }
    finally { setPending(undefined); setBusy(false); }
  };
  const load = () => run(async () => {
    setItems((await post<{ items: WebIssue[] }>('list')).items);
  });
  const save = (issue: WebIssue, after?: () => void) => run(async () => {
    if (issue.id === selected && selected && !issue.archived) setPending(issue);
    const saved = await post<WebIssue>('save', issue);
    setItems(prev => [saved, ...(prev ?? []).filter(item => item.id !== saved.id)]);
    select(saved.archived ? '' : saved.id);
    after?.();
  });
  const active = pending ?? items?.find(item => item.id === selected && !item.archived);
  return { active, items, busy, error, select, load, save };
}

type Issues = ReturnType<typeof useWebIssues>;

export function WebIssues({ issues, legacy, session, navigate }: {
  issues: Issues; legacy: Progress; session?: IssueSession; navigate: (index: number) => void;
}) {
  const { items, busy, active, load, save, select } = issues;
  const [query, setQuery] = useState('');
  const [archived, setArchived] = useState(false);
  const [edit, setEdit] = useState<WebIssue>();
  const [copy, setCopy] = useState(false);
  useEffect(() => { if (!items) void load(); }, []);
  const shown = items?.filter(item => item.archived === archived
    && (item.title + ' #' + item.id.slice(0, 8)).toLowerCase().includes(query.trim().toLowerCase()));
  if (edit) return <form className="wp-editor" onSubmit={e => {
    e.preventDefault();
    void save({ ...edit, ...(!edit.id && copy ? legacy : {}),
      paths: edit.paths.map(p => p.trim()).filter(Boolean) }, () => {
      setEdit(undefined);
      setQuery('');
      setArchived(false);
    });
  }}>
    <label>Tên yêu cầu<input className="input" required maxLength={140} value={edit.title}
      onChange={e => setEdit({ ...edit, title: e.target.value })} /></label>
    <small>Chỉ ghi tên ngắn gọn. Không nhập nội dung thư, mã nguồn, URL hoặc mật khẩu.</small>
    {!edit.id && !items?.length && (legacy.done.length > 0 || legacy.pin.id) &&
      <label><input type="checkbox" checked={copy} onChange={e => setCopy(e.target.checked)} /> Sao chép tiến độ và thư mục ghim của workspace</label>}
    <div className="wp-bar">
      <strong>{edit.cli ? edit.cli + ' · ' + edit.sessionId : 'Chưa liên kết phiên CLI'}</strong>
      {session && <button type="button" className="btn" onClick={() => setEdit({ ...edit, ...session })}>Dùng phiên hiện tại</button>}
      {edit.cli && <button type="button" className="btn" onClick={() => setEdit({ ...edit, cli: '', sessionId: '' })}>Bỏ phiên</button>}
    </div>
    <label>Tệp liên quan · mỗi dòng một đường dẫn tương đối
      <textarea className="input" value={edit.paths.join('\n')} placeholder="src/cart.ts"
        onChange={e => setEdit({ ...edit, paths: e.target.value.replaceAll('\\', '/').split('\n') })} /></label>
    <div className="wp-bar">
      <input aria-label="Mã commit" placeholder="Mã commit Git" className="input" pattern="[a-fA-F0-9]{4,64}"
        value={edit.commit} onChange={e => setEdit({ ...edit, commit: e.target.value })} />
      <select className="input" aria-label="Kết quả kiểm thử" value={edit.result}
        onChange={e => setEdit({ ...edit, result: e.target.value as WebIssue['result'] })}>
        <option value="">Chưa kiểm thử</option><option value="passed">Đạt</option><option value="failed">Chưa đạt</option>
      </select>
    </div>
    <div className="wp-bar">
      <button className="btn btn-primary" disabled={busy || !edit.title.trim()}>Lưu phiếu</button>
      <button className="btn" type="button" disabled={busy} onClick={() => setEdit(undefined)}>Hủy</button>
    </div>
  </form>;
  return <>
    <div className="wp-bar">
      <input className="input" aria-label="Tìm yêu cầu" placeholder="Tìm theo tên hoặc mã phiếu" value={query} onChange={e => setQuery(e.target.value)} />
      <button className="btn" aria-pressed={archived} onClick={() => setArchived(!archived)}>{archived ? 'Xem đang làm' : 'Đã lưu trữ'}</button>
      <button className="btn" disabled={busy} onClick={load}>Tải lại</button>
      <button className="btn btn-primary" disabled={!items || busy} onClick={() => {
        setCopy(false);
        setEdit({ title: '', id: '', revision: 0, done: [], pin: { id: '', dir: '' },
          cli: '', sessionId: '', commit: '', paths: [], result: '', archived: false });
      }}>Tạo phiếu</button>
    </div>
    {active && <div className="wp-bar">
      <button className="btn" onClick={() => navigate(0)}>Mở quy trình</button>
      <button className="btn" onClick={() => navigate(1)}>Chọn host</button>
      <button className="btn" onClick={() => navigate(2)}>{active.mail ? 'Thư đã liên kết' : 'Chọn thư Gmail'}</button>
      {active.mail && <button className="btn" disabled={busy} onClick={() => save({ ...active, mail: undefined })}>Bỏ liên kết thư</button>}
    </div>}
    {busy && <small role="status">Đang cập nhật…</small>}
    {shown?.length === 0 && <small>{archived ? 'Không có phiếu lưu trữ phù hợp.' : 'Chưa có yêu cầu phù hợp. Tạo phiếu để theo dõi riêng sáu bước.'}</small>}
    <div className="wp-list">{shown?.map(item =>
      <div key={item.id} className="wp-item wp-issue">
        <span><strong>{item.title}</strong>
          <small>#{item.id.slice(0, 8)} · {item.done.length}/6 bước · {item.paths.length} tệp · {item.result === 'passed' ? 'Đạt' : item.result ? 'Chưa đạt' : 'Chưa kiểm thử'}
            {item.commit && ' · ' + item.commit}{item.cli && ' · ' + item.cli}{item.pin.id && ' · /' + item.pin.dir}
            {item.mail && (item.mail.account.startsWith('temp-') ? ' · Gmail tạm thời' : ' · Gmail')}</small>
        </span>
        {!archived && <>
          <button className="btn" disabled={busy || active?.id === item.id} onClick={() => select(item.id)}>{active?.id === item.id ? 'Đang chọn' : 'Chọn'}</button>
          <button className="btn" disabled={busy} onClick={() => setEdit(item)}>Sửa</button>
        </>}
        <button className="btn" disabled={busy} onClick={() => save({ ...item, archived: !archived })}>{archived ? 'Khôi phục' : 'Lưu trữ'}</button>
      </div>)}</div>
  </>;
}
