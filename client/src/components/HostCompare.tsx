import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { HostComparison, HostMapping, HostSite } from '@aiclistudio/shared';
import { api, apiFetch } from '../api';

const Monaco = lazy(() => import('./MonacoCodeEditor'));
const labels = { same: 'Trùng', different: 'Khác', local: 'Chỉ có ở máy', remote: 'Chỉ có trên host', unknown: 'Chưa xác minh' };
const reasons = {
  access: 'Không có quyền đọc', timeout: 'Hết thời gian chờ', connection: 'Lỗi kết nối hoặc danh sách host',
  missing: 'Thiếu ở cả hai bên', unsafe: 'Đường dẫn bị chặn', unsupported: 'Không phải văn bản UTF-8 hỗ trợ hoặc quá 512 KiB',
  localError: 'Không đọc được tệp trên máy',
};

interface Props {
  workspace: string;
  pin: { id: string; dir: string };
  paths?: string[];
  chooseHost: () => void;
}

export default function HostCompare({ workspace, pin, paths, chooseHost }: Props) {
  const [site, setSite] = useState<HostSite>();
  const [plain, setPlain] = useState(false);
  const [files, setFiles] = useState<HostMapping[]>([]);
  const [manual, setManual] = useState('');
  const [candidates, setCandidates] = useState<string[]>();
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<HostComparison[]>();
  const [selected, setSelected] = useState<number[]>([]);
  const [diff, setDiff] = useState<HostComparison>();
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    const request = new AbortController();
    if (pin.id) void apiFetch<{ pinned?: HostSite }>('/api/web/host/sites', {
      method: 'POST', signal: request.signal, body: JSON.stringify({ query: '', pinnedId: pin.id }),
    }).then(data => {
      if (!data.pinned?.supported) throw new Error('Site đã ghim không còn khả dụng.');
      setSite(data.pinned);
    }).catch(e => { if (!request.signal.aborted) setError(e.message); });
    return () => { request.abort(); controller.current?.abort(); };
  }, [pin.id]);

  const update = (next: HostMapping[]) => {
    setFiles(next);
    setResults(undefined);
    setSelected([]);
    setError('');
  };
  const add = (names: string[], clear = false) => {
    const next = [...files];
    for (const name of names) {
      const local = name.trim().replaceAll('\\', '/');
      if (local && !next.some(f => f.local === local)) next.push({ local, remote: local });
    }
    if (next.length > 20) return setError('Mỗi lượt tối đa 20 tệp. Hãy chọn ít tệp hơn.');
    update(next);
    if (clear) setManual('');
  };
  const git = async () => {
    setLoading(true);
    setError('');
    try {
      const { files } = await api.getGitWorkingTree(workspace);
      setCandidates(files.map(f => f.path));
    }
    catch { setError('Không đọc được thay đổi Git.'); }
    finally { setLoading(false); }
  };
  const compare = async () => {
    const request = new AbortController();
    controller.current = request;
    setBusy(true);
    setResults(undefined);
    setSelected([]);
    setError('');
    try {
      const { items } = await apiFetch<{ items: HostComparison[] }>('/api/web/host/compare', {
        method: 'POST', signal: request.signal,
        body: JSON.stringify({ workspace, id: pin.id, dir: pin.dir, allowPlain: plain, files }),
      });
      if (!request.signal.aborted) setResults(items);
    } catch (e) {
      setError(request.signal.aborted ? 'Đã hủy so sánh.' : (e as Error).message);
    } finally { controller.current = null; setBusy(false); }
  };
  const download = () => {
    const rows = results?.filter((_, i) => selected.includes(i)).map(r =>
      [r.local, [pin.dir, r.remote].filter(Boolean).join('/'), labels[r.status]].join('\t')) ?? [];
    const blob = new Blob([['Máy\tHost\tTrạng thái', ...rows].join('\r\n')], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'tep-upload.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  if (!pin.id) return <div className="wp-bar">
    <strong>Ghim thư mục đích trong Host · FileZilla để so sánh.</strong>
    <button className="btn" onClick={chooseHost}>Chọn host</button>
  </div>;
  if (diff) return <>
    <div className="wp-bar">
      <button className="btn" onClick={() => setDiff(undefined)}>Về danh sách</button>
      <strong>{labels[diff.status]} · {diff.local}</strong>
    </div>
    <small>Trái · Host /{[pin.dir, diff.remote].filter(Boolean).join('/')}　 Phải · Máy /{diff.local}</small>
    <div className="wp-diff wp-compare-diff"><Suspense fallback="Đang tải trình so sánh…">
      <Monaco mode="diff" language="plaintext" diffOriginal={diff.remoteText ?? ''} content={diff.localText ?? ''} onChange={() => {}} />
    </Suspense></div>
  </>;

  return <>
    <div className="wp-bar">
      <strong>{site ? site.name + ' · ' + site.protocol + ' · ' + site.host + ':' + site.port + ' /' + pin.dir : 'Thư mục đã ghim /' + pin.dir}</strong>
      <button className="btn" disabled={busy} onClick={chooseHost}>Chọn host</button>
    </div>
    {error && <div role="alert">{error}</div>}
    {site?.protocol === 'FTP' && <label className="wp-warn">
      <input type="checkbox" disabled={busy} checked={plain} onChange={e => setPlain(e.target.checked)} />
      Tôi đồng ý dùng FTP cho site này. Mật khẩu và mã nguồn truyền không mã hóa.
    </label>}
    <div className="wp-bar">
      <button className="btn" disabled={loading || busy} onClick={git}>{loading ? 'Đang đọc…' : 'Thay đổi Git'}</button>
      {!!paths?.length && <button className="btn" disabled={busy || loading} onClick={() => setCandidates(paths)}>Tệp từ phiếu</button>}
      <small>{files.length}/20 tệp · UTF-8 tối đa 512 KiB/tệp. Chỉnh đường dẫn đích trước khi so sánh.</small>
    </div>
    {candidates ? <>
      <div className="wp-bar">
        <strong>{candidates.length ? 'Chọn tệp để thêm vào danh sách' : 'Không có tệp để thêm.'}</strong>
        <button className="btn" onClick={() => setCandidates(undefined)}>Xong</button>
      </div>
      <div className="wp-list">{candidates.map(name =>
        <button key={name} className="wp-item" disabled={busy || files.length >= 20 || files.some(f => f.local === name)}
          onClick={() => add([name])}><span>{name}</span>{files.some(f => f.local === name) ? 'Đã thêm' : 'Thêm'}</button>)}</div>
    </> : <>
      <div className="wp-bar">
        <textarea className="input wp-paths" aria-label="Đường dẫn trên máy" placeholder="src/cart.js · mỗi dòng một đường dẫn tương đối"
          disabled={busy} value={manual} onChange={e => setManual(e.target.value)} />
        <button className="btn" disabled={busy || !manual.trim()} onClick={() => add(manual.split('\n'), true)}>Thêm tệp</button>
      </div>
      <div className="wp-list wp-compare">
        <div className="wp-mapping"><strong>Trên máy</strong><strong>Trên host</strong><strong>Kết quả</strong><span /></div>
        {files.map((f, i) => {
          const result = results?.[i];
          const upload = result?.status === 'different' || result?.status === 'local';
          return <div key={i} className="wp-mapping">
            <label>{upload && <input type="checkbox" aria-label={'Xuất ' + f.local} checked={selected.includes(i)}
              onChange={e => setSelected(e.target.checked ? [...selected, i] : selected.filter(n => n !== i))} />}{f.local}</label>
            <input className="input" aria-label={'Đích của ' + f.local} disabled={busy} value={f.remote}
              onChange={e => update(files.map((item, n) => n === i ? { ...item, remote: e.target.value } : item))} />
            {result ? result.reason ? <small>{labels.unknown} · {reasons[result.reason]}</small> :
              <button className="btn" data-state={result.status} onClick={() => setDiff(result)}>{labels[result.status]} · Diff</button>
              : <small>{busy ? 'Đang đọc…' : 'Chưa so sánh'}</small>}
            <button className="btn" disabled={busy} aria-label={'Bỏ ' + f.local} onClick={() => update(files.filter((_, n) => n !== i))}>Bỏ</button>
          </div>;
        })}
      </div>
      <div className="wp-bar">
        <small>{results ? 'Chọn tệp khác hoặc chỉ có ở máy để xuất danh sách. Studio không upload.' : 'Chỉ đọc máy và host. Không thay đổi tệp.'}</small>
        {results && <button className="btn" disabled={!selected.length} onClick={download}>Xuất danh sách ({selected.length})</button>}
        {busy ? <button className="btn" onClick={() => controller.current?.abort()}>Hủy so sánh</button>
          : <button className="btn btn-primary" disabled={!site || !files.length || files.some(f => !f.remote.trim())
            || (site.protocol === 'FTP' && !plain)} onClick={compare}>{results ? 'Kiểm tra lại' : 'Bắt đầu so sánh'}</button>}
      </div>
    </>}
  </>;
}
