import { useEffect, useState } from 'react';
import { api } from './api.js';
import { useApp } from './App.jsx';

const LANGS = [
  ['en-US', 'English (US)'],
  ['en-GB', 'English (UK)'],
  ['ar', 'Arabic'],
  ['auto', 'Detect automatically'],
];
const PREF = 'qalam:grammarLang';
const THAANA = /[ހ-޿]/;
const MAX = 18000;

/* The editor's text, with a map from each character back to its place in the document */
function docText(doc) {
  let text = '';
  const map = [];
  doc.descendants((node, pos) => {
    if (node.isText) {
      for (let k = 0; k < node.text.length; k++) map.push(pos + k);
      text += node.text;
    } else if ((node.isBlock || node.type.name === 'hardBreak') && text && !text.endsWith('\n')) {
      map.push(-1);
      text += '\n';
    }
  });
  return { text, map };
}

async function check(text, language) {
  try {
    const res = await fetch('https://api.languagetool.org/v2/check', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: new URLSearchParams({ text, language }),
    });
    if (res.status === 429) throw Object.assign(new Error('The free grammar checker is busy. Try again in a minute.'), { final: true });
    if (!res.ok) throw new Error('direct failed');
    return (await res.json()).matches || [];
  } catch (e) {
    if (e.final) throw e;
    // The browser could not reach LanguageTool directly: go through Qalam instead
    return (await api.grammarProxy(text, language)).matches || [];
  }
}

/* Free grammar and spelling check with LanguageTool. Nothing changes until you pick a fix. */
export default function GrammarPanel({ chapter, editorRef, rtl }) {
  const { toast } = useApp();
  const [lang, setLang] = useState(() => {
    try {
      return localStorage.getItem(PREF) || 'en-US';
    } catch {
      return 'en-US';
    }
  });
  const [busy, setBusy] = useState(false);
  const [matches, setMatches] = useState(null);
  const [scope, setScope] = useState('');

  useEffect(() => setMatches(null), [chapter.id]);

  const pickLang = (v) => {
    setLang(v);
    try {
      localStorage.setItem(PREF, v);
    } catch {}
  };

  const ed = () => {
    const e = editorRef.current;
    return e && !e.isDestroyed ? e : null;
  };

  const run = async () => {
    const e = ed();
    if (!e) return;
    const { text, map } = docText(e.state.doc);
    const { from, to } = e.state.selection;
    let start = 0;
    let end = text.length;
    if (to > from) {
      start = map.findIndex((p) => p >= from);
      const last = map.findLastIndex((p) => p >= 0 && p < to);
      if (start < 0 || last < start) start = 0;
      else end = last + 1;
    }
    const part = text.slice(start, end);
    if (!part.trim()) return toast('Write something first.');
    if (THAANA.test(part) && !/[A-Za-z؀-ۿ]{3}/.test(part.replace(/[ހ-޿]/g, ''))) {
      return toast('The free grammar checker does not support Dhivehi yet.');
    }
    if (part.length > MAX) return toast('This chapter is long. Select a part of it (up to about 3,000 words) and check that.');
    setBusy(true);
    try {
      const found = await check(part, lang);
      setMatches(found.map((m, i) => ({ ...m, key: i, offset: m.offset + start })));
      setScope(start > 0 || end < text.length ? 'the selected words' : 'this chapter');
    } catch (err) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const apply = (m, value) => {
    const e = ed();
    if (!e) return;
    const { text, map } = docText(e.state.doc);
    const wrong = text.slice(m.offset, m.offset + m.length);
    const expected = m.context.text.slice(m.context.offset, m.context.offset + m.context.length);
    const from = map[m.offset];
    const last = map[m.offset + m.length - 1];
    if (wrong !== expected || from == null || from < 0 || last == null || last < 0) {
      toast('The text has changed since the check. Check again.');
      return;
    }
    e.chain().focus().insertContentAt({ from, to: last + 1 }, value).run();
    const delta = value.length - m.length;
    setMatches((all) => all.filter((x) => x.key !== m.key).map((x) => (x.offset > m.offset ? { ...x, offset: x.offset + delta } : x)));
  };

  const show = (m) => {
    const e = ed();
    if (!e) return;
    const { map } = docText(e.state.doc);
    const from = map[m.offset];
    const last = map[m.offset + m.length - 1];
    if (from >= 0 && last >= 0) e.chain().focus().setTextSelection({ from, to: last + 1 }).scrollIntoView().run();
  };

  const ignore = (m) => setMatches((all) => all.filter((x) => x.key !== m.key));

  return (
    <div className="grammar-panel">
      <p className="muted small">Checks spelling and grammar in English and Arabic. Select some words to check just those, or check the whole chapter. Nothing changes until you pick a fix.</p>
      {rtl && <p className="muted small">Dhivehi isn&rsquo;t supported by the free checker yet; English and Arabic parts can still be checked.</p>}
      <div className="row gap wrap">
        <select value={lang} onChange={(e) => pickLang(e.target.value)} aria-label="Language">
          {LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <button className="primary small" disabled={busy} onClick={run}>{busy ? 'Checking…' : 'Check now'}</button>
      </div>
      {matches && matches.length === 0 && <p className="note small">No problems found in {scope}.</p>}
      {matches && matches.length > 0 && (
        <>
          <p className="small"><strong>{matches.length}</strong> suggestion{matches.length === 1 ? '' : 's'} in {scope}</p>
          <ul className="gm-list">
            {matches.map((m) => {
              const c = m.context;
              return (
                <li key={m.key} className={'gm ' + (m.rule?.issueType === 'misspelling' ? 'spell' : 'gram')}>
                  <button className="gm-context" dir="auto" onClick={() => show(m)} title="Show in the chapter">
                    {c.text.slice(0, c.offset)}
                    <mark>{c.text.slice(c.offset, c.offset + c.length)}</mark>
                    {c.text.slice(c.offset + c.length)}
                  </button>
                  <div className="small">{m.message}</div>
                  <div className="row gap wrap">
                    {(m.replacements || []).slice(0, 4).map((r) => (
                      <button key={r.value} className="ghost small gm-fix" dir="auto" onClick={() => apply(m, r.value)}>{r.value || '(remove)'}</button>
                    ))}
                    <button className="ghost small" onClick={() => ignore(m)}>Ignore</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <p className="hint">
        Free checking by <a href="https://languagetool.org" target="_blank" rel="noreferrer">LanguageTool</a>. Your text is sent to LanguageTool to be checked.
      </p>
    </div>
  );
}
