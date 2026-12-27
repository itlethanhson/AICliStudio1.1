import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import type { WorkspaceTab } from '../types/workspaceTabs';

const labels = { permission: 'Chờ chọn', error: 'Lỗi', done: 'Đã xong', offline: 'Mất kết nối', readonly: 'Chỉ xem' };
type Reason = keyof typeof labels;
type Report = (id: string, reason?: Reason) => void;

// One live snapshot per session. Replayed screens replace the same row.
function Watch({ tab, active, report }: { tab: WorkspaceTab; active: boolean; report: Report }) {
  const { phase, start } = useSyncExternalStore(tab.activity.subscribe, tab.activity.get);
  const pending = useRef<number | null>(null);
  const seen = useRef<number | null>(null);
  const online = tab.controllerReady && tab.sessionState === 'running';
  useLayoutEffect(() => {
    // Reconnect resets the terminal parser. An idle replay doesn't consume an unseen turn.
    if (phase === 'done' && seen.current !== start) pending.current = start;
    if (phase === 'running' || phase === 'permission' || phase === 'error') pending.current = null;
    if (online && active && pending.current !== null) {
      seen.current = pending.current;
      pending.current = null;
    }
    report(tab.id, tab.takenOver ? 'readonly' : !online ? 'offline'
      : phase === 'permission' || phase === 'error' ? phase
      : pending.current !== null ? 'done' : undefined);
  }, [phase, start, active, online, tab.takenOver, tab.id, report]);
  useLayoutEffect(() => () => report(tab.id), [tab.id, report]);
  return null;
}

type Props = {
  tabs: WorkspaceTab[]; active: string; open: boolean;
  onOpen: (open: boolean) => void; onPick: (id: string) => void;
};

export function AttentionList({ tabs, active, open, onOpen, onPick }: Props) {
  const [states, setStates] = useState<Record<string, Reason>>({});
  const report = useCallback<Report>((id, reason) => setStates(prev => {
    if (prev[id] === reason) return prev;
    const next = { ...prev };
    if (reason) next[id] = reason;
    else delete next[id];
    return next;
  }), []);
  useEffect(() => {
    if (!open) return;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') onOpen(false); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [open, onOpen]);
  const live = tabs.filter(t => t.session && t.sessionState !== 'exited' && t.sessionState !== 'closing');
  const rows = live.filter(t => states[t.id]);
  const group = (reasons: Reason[]) => reasons.flatMap(reason => rows.filter(t => states[t.id] === reason).map(t =>
    <button key={t.id} type="button" className="attention-row" data-reason={reason} onClick={() => {
      onOpen(false);
      onPick(t.id);
    }}>
      <strong>{labels[reason]}</strong><span>Tab {tabs.indexOf(t) + 1} · {t.cli}</span>
      <small title={t.workspacePath}>{t.workspacePath}</small>
    </button>));
  const offline = open && group(['offline', 'readonly']);
  return <>
    {live.map(t => <Watch key={t.id + t.session!.sessionId} tab={t} active={active === t.id} report={report} />)}
    <button type="button" className="btn attention-toggle" onClick={() => onOpen(true)} aria-expanded={open}>
      Cần xử lý <b>{rows.length}</b>
    </button>
    {open && createPortal(<div className="modal-backdrop" onClick={e => { if (e.target === e.currentTarget) onOpen(false); }}>
      <section role="dialog" aria-label="Cần xử lý" aria-modal="true" className="modal-card attention-list">
        <header className="modal-header"><h3>Cần xử lý</h3>
          <button type="button" autoFocus className="btn" onClick={() => onOpen(false)}>Đóng</button></header>
        {!rows.length && <p>Không có phiên cần xử lý.</p>}
        {group(['permission', 'error', 'done'])}
        {offline && offline.length > 0 && <><h4>Kết nối và quyền điều khiển</h4>{offline}</>}
      </section>
    </div>, document.body)}
  </>;
}
