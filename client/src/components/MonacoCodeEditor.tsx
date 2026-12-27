import { useRef, useState } from 'react';
import type { DiffRange } from '../features/review/reviewDraft';
import * as monaco from 'monaco-editor';
import Editor, { DiffEditor, loader } from '@monaco-editor/react';
import editorWorker from 'monaco-editor/editor/editor.worker.js?worker';
import jsonWorker from 'monaco-editor/language/json/json.worker.js?worker';
import cssWorker from 'monaco-editor/language/css/css.worker.js?worker';
import htmlWorker from 'monaco-editor/language/html/html.worker.js?worker';
import tsWorker from 'monaco-editor/language/typescript/ts.worker.js?worker';

(self as unknown as { MonacoEnvironment: unknown }).MonacoEnvironment = {
  getWorker(_: unknown, label: string) {
    if (label === 'json') return new jsonWorker();
    if (label === 'css' || label === 'scss' || label === 'less') return new cssWorker();
    if (label === 'html' || label === 'handlebars' || label === 'razor') return new htmlWorker();
    if (label === 'typescript' || label === 'javascript') return new tsWorker();
    return new editorWorker();
  },
};
loader.config({ monaco });

interface MonacoCodeEditorProps {
  mode: 'edit' | 'diff';
  language: string;
  content: string;
  diffOriginal: string;
  onChange: (value: string) => void;
  onAnnotate?: (range: DiffRange, comment: string) => void;
  onSelectionChange?: (sel: { startLine: number; endLine: number; text: string } | null) => void;
}

export default function MonacoCodeEditor({
  mode,
  language,
  content,
  diffOriginal,
  onChange,
  onSelectionChange,
  onAnnotate,
}: MonacoCodeEditorProps) {
  const side = useRef<DiffRange['side']>('modified');
  const diff = useRef<monaco.editor.IStandaloneDiffEditor | null>(null);
  const [comment, setComment] = useState('');
  if (mode === 'edit') {
    return (
      <Editor
        height="100%"
        theme="vs-dark"
        language={language}
        value={content}
        onChange={(v) => onChange(v ?? '')}
        onMount={(editor) => {
          editor.onDidChangeCursorSelection(() => {
            if (!onSelectionChange) return;
            const sel = editor.getSelection();
            const model = editor.getModel();
            if (!sel || !model || sel.isEmpty()) {
              onSelectionChange(null);
              return;
            }
            const selectedText = model.getValueInRange(sel);
            if (!selectedText.trim()) {
              onSelectionChange(null);
              return;
            }
            onSelectionChange({
              startLine: sel.startLineNumber,
              endLine: sel.endLineNumber,
              text: selectedText.slice(0, 4000),
            });
          });
        }}
        options={{
          minimap: { enabled: false },
          fontSize: 13,
          scrollBeyondLastLine: false,
          automaticLayout: true,
        }}
      />
    );
  }

  return (
    <div className="review-diff">
    {onAnnotate && <form className="review-entry" onSubmit={e => {
      e.preventDefault();
      const editor = side.current === 'original' ? diff.current?.getOriginalEditor() : diff.current?.getModifiedEditor();
      const range = editor?.getSelection();
      if (!range || !editor?.getModel()) return;
      const start = range.startLineNumber;
      const end = range.endLineNumber - Number(range.endColumn === 1 && range.endLineNumber > start);
      onAnnotate({ side: side.current, start, end }, comment.trim());
      setComment('');
    }}>
      <input className="input" aria-label="Nhận xét diff" placeholder="Chọn dòng rồi ghi nhận xét…" value={comment}
        onChange={e => setComment(e.target.value)} />
      <button className="btn" disabled={!comment.trim()}>Thêm nhận xét diff</button>
    </form>}
    <DiffEditor
      height="100%"
      theme="vs-dark"
      language={language}
      // The React wrapper normally disposes both models before detaching the diff widget.
      keepCurrentOriginalModel
      keepCurrentModifiedModel
      onMount={(editor) => {
        diff.current = editor;
        editor.getOriginalEditor().onDidFocusEditorText(() => { side.current = 'original'; });
        editor.getModifiedEditor().onDidFocusEditorText(() => { side.current = 'modified'; });
        const models = editor.getModel();
        editor.onDidDispose(() => {
          queueMicrotask(() => {
            models?.original.dispose();
            models?.modified.dispose();
          });
        });
      }}
      original={diffOriginal}
      modified={content}
      options={{
        readOnly: true,
        renderSideBySide: true,
        minimap: { enabled: false },
        fontSize: 13,
        automaticLayout: true,
      }}
    />
    </div>
  );
}
