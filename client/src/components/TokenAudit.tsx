import { useEffect, useState } from 'react';
import type { AuditReport, AuditRow } from '@aiclistudio/shared';
import { api } from '../api';
import './tokenAudit.css';

const fmt = (n: number) => n.toLocaleString('vi-VN');
function shift(date: string, days: number) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function totals(rows: AuditRow[]) {
  const t = {
    input: 0,
    output: 0,
    cacheRead: 0,
    cacheWrite: 0,
    calls: 0,
    spikes: 0,
    repeats: 0,
    repeatedReads: 0,
    repeatedPrompts: 0,
    repeatedContext: 0,
    repeatedEstimate: 0,
    largeTools: 0,
    toolEstimate: 0,
  };
  for (const r of rows) for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] += r[k];
  return { ...t, peakInput: rows.reduce((max, r) => Math.max(max, r.peakInput), 0) };
}

export function TokenAudit({ workspace }: { workspace: string }) {
  const [report, setReport] = useState<AuditReport>();
  const [error, setError] = useState(false);
  const [version, refresh] = useState(0);
  const [days, setDays] = useState(7);
  const [end, setEnd] = useState('');
  const [cli, setCli] = useState('');
  const [model, setModel] = useState('');
  const [session, setSession] = useState('');
  const [group, setGroup] = useState<'day' | 'session' | 'model' | 'cli'>('session');
  useEffect(() => {
    let alive = true;
    setError(false);
    setReport(undefined);
    api
      .tokenAudit(workspace)
      .then((r) => {
        if (alive) setReport(r);
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
    };
  }, [workspace, version]);
  const reload = (
    <button className="btn btn-icon-mini" onClick={() => refresh((v) => v + 1)}>
      Làm mới
    </button>
  );
  if (error) return <p role="alert">Không đọc được Token Audit. {reload}</p>;
  if (!report) return <p role="status">Đang tổng hợp lịch sử CLI trên máy…</p>;
  if (!report.enabled) return <p>Token Audit tạm dừng vì workspace đang tắt lưu lịch sử. {reload}</p>;
  const until = end || report.today;
  const from = shift(until, 1 - days);
  const before = shift(from, -days);
  const filter = report.rows.filter(
    (r) => (!cli || r.cli === cli) && (!model || r.model === model) && (!session || r.session === session),
  );
  const current = filter.filter((r) => r.day >= from && r.day <= until);
  const prior = filter.filter((r) => r.day >= before && r.day < from);
  const now = totals(current),
    prev = totals(prior);
  const compare = prior.length > 0 && before >= report.since;
  const mean = (t: ReturnType<typeof totals>) => (t.calls ? fmt(Math.round(t.input / t.calls)) : '—');
  const groups = new Map<string, AuditRow[]>();
  for (const r of current) {
    const key = group === 'session' ? r.cli + ' · ' + r.session : r[group];
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  }
  const list = [...groups]
    .map(([key, rows]) => ({ key, ...totals(rows) }))
    .sort((a, b) => (group === 'day' ? b.key.localeCompare(a.key) : b.input - a.input));
  const pred = report.predict
    .filter((p) => p.day >= from && p.day <= until)
    .reduce(
      (a, p) => ({
        attempts: a.attempts + p.attempts,
        cached: a.cached + p.cached,
        shown: a.shown + p.shown,
        accepted: a.accepted + p.accepted,
      }),
      { attempts: 0, cached: 0, shown: 0, accepted: 0 },
    );
  function metric(label: string, value: number, old: number) {
    return (
      <div>
        <span>{label}</span>
        <strong>{fmt(value)}</strong>
        <small>
          {compare ? (value > old ? '+' : '') + fmt(value - old) + ' so kỳ trước' : 'Chưa đủ dữ liệu so sánh'}
        </small>
      </div>
    );
  }
  const options = (key: 'model' | 'session') =>
    [
      ...new Set(
        report.rows
          .filter((r) => (!cli || r.cli === cli) && (key === 'model' || !model || model === r.model))
          .map((r) => r[key]),
      ),
    ]
      .sort()
      .map((v) => <option key={v}>{v}</option>);
  return (
    <section className="token-audit" aria-label="Token Audit">
      <div className="audit-controls">
        <select
          aria-label="Khoảng thời gian"
          value={days}
          onChange={(e) => {
            setDays(+e.target.value);
            setEnd('');
          }}
        >
          {[1, 7, 30].map((d) => (
            <option key={d} value={d}>
              {d} ngày
            </option>
          ))}
        </select>
        <label>
          Đến{' '}
          <input
            type="date"
            value={until}
            min={shift(report.since, days - 1)}
            max={report.today}
            onChange={(e) => {
              const d = e.target.value;
              if (!d || (d >= e.target.min && d <= report.today)) setEnd(d);
            }}
          />
        </label>
        <select
          aria-label="CLI"
          value={cli}
          onChange={(e) => {
            setCli(e.target.value);
            setModel('');
            setSession('');
          }}
        >
          <option value="">Mọi CLI</option>
          <option value="codex">Codex</option>
          <option value="claude">Claude</option>
        </select>
        <select
          aria-label="Model"
          value={model}
          onChange={(e) => {
            setModel(e.target.value);
            setSession('');
          }}
        >
          <option value="">Mọi model</option>
          {options('model')}
        </select>
        <select aria-label="Phiên" value={session} onChange={(e) => setSession(e.target.value)}>
          <option value="">Mọi phiên</option>
          {options('session')}
        </select>
        {reload}
      </div>
      <p>
        {from} – {until} · {fmt(now.calls)} lượt có số liệu
        {compare && ' · So với ' + before + ' – ' + shift(from, -1)}
      </p>
      {report.skipped > 0 && (
        <p role="alert">Bỏ qua {report.skipped} nguồn không đọc được. Số liệu có thể thiếu.</p>
      )}
      {current.length === 0 ? (
        <p>Không có dữ liệu CLI phù hợp trong kỳ này.</p>
      ) : (
        <>
          <div className="audit-metrics">
            {metric('Input gồm cache', now.input, prev.input)}
            {metric('Đọc cache', now.cacheRead, prev.cacheRead)}
            {metric('Output', now.output, prev.output)}
            {metric('Token lặp ước tính', now.repeatedEstimate, prev.repeatedEstimate)}
          </div>
          <p>
            Input trung bình mỗi lượt <b>{mean(now)}</b>
            {compare && ' · Kỳ trước ' + mean(prev) + ' (' + fmt(prev.calls) + ' lượt)'}
            {now.input > 0 && ' · Đọc cache ' + ((100 * now.cacheRead) / now.input).toFixed(1) + '%'}
          </p>
          <p>
            Ghi cache {fmt(now.cacheWrite)} · Input cao nhất một lượt {fmt(now.peakInput)} · Kết quả công cụ ≈{' '}
            {fmt(now.toolEstimate)} token
          </p>
          <div className="audit-controls">
            <b>Chi tiết theo</b>
            <select
              aria-label="Nhóm theo"
              value={group}
              onChange={(e) => setGroup(e.target.value as typeof group)}
            >
              <option value="session">Phiên</option>
              <option value="day">Ngày</option>
              <option value="cli">CLI</option>
              <option value="model">Model</option>
            </select>
          </div>
          <div className="audit-table">
            <table>
              <thead>
                <tr>
                  <th>Nhóm</th>
                  <th>Input</th>
                  <th>Đọc cache</th>
                  <th>Output</th>
                  <th>Lặp ≈</th>
                  <th>Tăng vọt</th>
                </tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.key}>
                    <td>{r.key}</td>
                    <td>{fmt(r.input)}</td>
                    <td>{fmt(r.cacheRead)}</td>
                    <td>{fmt(r.output)}</td>
                    <td>{fmt(r.repeatedEstimate)}</td>
                    <td>{r.spikes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <b>Gợi ý tối ưu</b>
          <ul>
            {now.repeats > 0 && (
              <li>
                {now.repeats} đoạn lặp trong cùng phiên, gồm {now.repeatedPrompts} prompt,{' '}
                {now.repeatedContext} đoạn ngữ cảnh và {now.repeatedReads} kết quả đọc giống nhau. Thử dẫn lại
                đường dẫn và chỉ đọc phần thay đổi.
              </li>
            )}
            {now.largeTools > 0 && (
              <li>{now.largeTools} kết quả công cụ từ 8.000 ký tự. Dùng rg, giới hạn dòng và tóm tắt log.</li>
            )}
            {now.spikes > 0 && (
              <li>
                {now.spikes} lượt input tăng ít nhất 50% và 8.000 token. Kiểm tra tệp vừa nạp, cân nhắc
                /compact khi chuyển việc.
              </li>
            )}
            {!now.repeats && !now.largeTools && !now.spikes && (
              <li>Chưa thấy dấu hiệu lặp, log dài hay input tăng vọt.</li>
            )}
          </ul>
        </>
      )}
      <b>Predict · toàn workspace trong kỳ</b>
      <p>
        {pred.attempts} lượt gọi · {pred.shown} gợi ý hiển thị ({pred.cached} từ cache) · {pred.accepted} lượt
        nhận bằng Tab.
      </p>
      {pred.shown >= 5 && pred.accepted * 5 < pred.shown && (
        <p>Ít dùng gợi ý. Cân nhắc tắt Predict để giảm lượt gọi.</p>
      )}
      <small>
        Đọc JSONL Codex và Claude có thư mục làm việc trùng workspace. Chưa có token Agy. Dữ liệu lặp và công
        cụ ước tính 4 ký tự/token, không phải chi phí hay mức tiết kiệm chắc chắn. Predict chỉ đếm từ khi cập
        nhật.
      </small>
    </section>
  );
}
