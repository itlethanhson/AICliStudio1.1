import { useEffect, useRef, useState } from 'react';
import { MarkdownPreview } from './MarkdownPreview';
import { XIcon } from './Icons';
import './guide.css';

const docs = import.meta.glob<string>('../../../docs/huongdan/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
});
const images = import.meta.glob<string>('../../../docs/huongdan/anh/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
});
const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
const chapters = Object.keys(docs)
  .sort()
  .map((file, index) => {
    const body = docs[file].trim();
    const title = body.split('\n')[0].replace(/^# /, '').trim();
    return { index, title, body, search: normalize(body) };
  });

export default function GuideModal({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState(0);
  const [query, setQuery] = useState('');
  const matches = chapters.filter((c) => c.search.includes(normalize(query.trim())));
  const current = matches.find((c) => c.index === selected) ?? matches[0];
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="modal-backdrop guide"
      aria-label="Hướng dẫn sử dụng"
      aria-modal="true"
      onCancel={onClose}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
          e.preventDefault();
          onClose();
        }
      }}
      onClick={(e) => {
        if (e.target === dialog.current) onClose();
      }}
    >
      <div className="modal-card">
        <div className="guide-head">
          <h3 className="modal-title">Hướng dẫn sử dụng</h3>
          <button className="btn btn-icon-mini" onClick={onClose} aria-label="Đóng">
            <XIcon size={14} />
          </button>
        </div>
        <div className="guide-grid">
          <nav aria-label="Mục lục hướng dẫn">
            <input
              type="search"
              className="input"
              placeholder="Tìm trong hướng dẫn…"
              aria-label="Tìm trong hướng dẫn"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="guide-list">
              {matches.map((c) => (
                <button
                  key={c.index}
                  aria-current={c === current ? 'page' : undefined}
                  onClick={() => setSelected(c.index)}
                >
                  {c.title}
                </button>
              ))}
            </div>
          </nav>
          {current ? (
            <article key={current.index} tabIndex={0} aria-label={current.title}>
              {current.body.split(/^(!\[[^\]]+\]\(anh\/[\w-]+\.png\))\s*$/m).map((part, i) => {
                const image = /^!\[([^\]]+)\]\((anh\/[\w-]+\.png)\)$/.exec(part);
                if (!image) return part.trim() && <MarkdownPreview key={i} content={part.trim()} />;
                return (
                  <figure key={i}>
                    <img src={images['../../../docs/huongdan/' + image[2]]} alt={image[1]} />
                    <figcaption>{image[1]}</figcaption>
                  </figure>
                );
              })}
            </article>
          ) : (
            <p role="status">Không tìm thấy chương phù hợp. Thử từ khóa ngắn hơn.</p>
          )}
        </div>
      </div>
    </dialog>
  );
}
