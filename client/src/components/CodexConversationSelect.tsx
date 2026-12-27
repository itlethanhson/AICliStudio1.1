import { useRef, useState } from 'react';
import type { CodexConversation } from '@aiclistudio/shared';
import { api } from '../api';
import { FileTextIcon } from './Icons';
import { PillSelect } from './PillSelect';

interface Props {
  workspace: string;
  value: string;
  disabled: boolean;
  running: boolean;
  onChange: (id: string) => void;
}

// Keyed by workspace and tab. Keep only the selected label between openings.
export function CodexConversationSelect({ workspace, value, disabled, running, onChange }: Props) {
  const [items, setItems] = useState<CodexConversation[]>([]);
  const [selected, setSelected] = useState<CodexConversation>();
  const [cursor, setCursor] = useState<string>();
  const [status, setStatus] = useState<'closed' | 'loading' | 'failed' | 'ready'>('closed');
  const current = useRef<AbortController | null>(null);
  const load = async (next?: string) => {
    current.current?.abort();
    const request = new AbortController();
    current.current = request;
    setStatus('loading');
    if (!next) {
      setItems([]);
      setSelected(undefined);
    }
    try {
      const page = await api.listCodexConversations(workspace, next, request.signal);
      if (current.current !== request) return;
      setItems(prev => [...new Map([...(next ? prev : []), ...page.conversations].map(c => [c.id, c])).values()]);
      const match = page.conversations.find(c => c.id === value);
      if (match) setSelected(match);
      setCursor(page.nextCursor && page.nextCursor !== next ? page.nextCursor : undefined);
      setStatus('ready');
    } catch {
      if (current.current !== request) return;
      setItems([]);
      setCursor(undefined);
      setSelected(undefined);
      setStatus('failed');
    }
  };
  const label = selected?.id === value ? selected.title : 'Codex · ' + value.slice(0, 8);
  return <PillSelect<string> icon={<FileTextIcon />} label={running ? 'Chat' : 'Phiên chat'}
    title="Chọn phiên Codex của workspace" value={value} allowReselect={running && !value} searchable searchPlaceholder="Tìm trong các phiên đã tải"
    menuMaxHeight="min(300px, 38vh)" disabled={disabled || !workspace}
    options={[
      { value: '', label: 'Phiên mới' },
      ...(value && status === 'closed' ? [{ value, label }] : []),
      ...items.map(c => ({ value: c.id, label: c.title, group: 'Codex · Workspace hiện tại',
        description: new Date(c.updatedAt * 1000).toLocaleString('vi-VN') + ' · ' + c.id.slice(0, 8) })),
    ]}
    onOpen={() => void load()}
    onClose={() => {
      current.current?.abort();
      current.current = null;
      setItems([]);
      setCursor(undefined);
      setStatus('closed');
    }}
    onChange={id => { setSelected(items.find(i => i.id === id)); onChange(id); }}
    footer={<div style={{ display: 'grid', gap: 6, fontSize: 12 }}>
      {status === 'loading' && <span role="status">Đang tải phiên…</span>}
      {status === 'failed' && <><span role="alert">Không tải được lịch sử Codex.</span>
        <button className="btn btn-icon-mini" onClick={() => void load()}>Thử lại</button></>}
      {status === 'ready' && cursor && <button className="btn btn-icon-mini" onClick={() => void load(cursor)}>Tải thêm</button>}
      {status === 'ready' && !cursor && !items.length && <span>Chưa có phiên trong thư mục này.</span>}
      {running && <span>Chọn phiên khác để mở trong tab mới.</span>}
    </div>} />;
}
