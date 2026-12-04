import { useState } from 'react';
import { api } from './api.js';
import { useApp } from './App.jsx';
import { htmlToText } from './model.js';
import { textToHtml } from './comments.js';

const ACTIONS = [
  ['continue', 'Continue writing'],
  ['simplify', 'Simpler, for little ones'],
  ['vivid', 'More vivid'],
  ['shorten', 'Shorter'],
  ['grammar', 'Fix grammar & spelling'],
  ['translate_dv', 'Translate to Dhivehi'],
  ['translate_en', 'Translate to English'],
  ['ideas', 'Ideas for what happens next'],
  ['summary', 'Write the synopsis'],
];

/* What to ask Thaana.ai for each job (it is pasted in together with the text) */
const THAANA_ASK = {
  continue: 'Continue this children’s story from where it ends, in the same language and style, about 120–180 words:',
  simplify: 'Rewrite this for young children aged 2–5 with short, gentle sentences and simple words. Keep the same language:',
  vivid: 'Rewrite this to be more vivid, with sights, sounds and feelings. Keep the same language and length:',
  shorten: 'Make this shorter and tighter. Keep the same language and meaning:',
  grammar: 'Correct only the spelling, grammar and punctuation of this text. Do not change the wording:',
  translate_dv: 'Translate this into natural, child-friendly Dhivehi. Keep names as they are and keep Arabic duʿas in Arabic:',
  translate_en: 'Translate this into natural, warm English for a children’s book. Keep names as they are and keep Arabic duʿas in Arabic:',
  ideas: 'Suggest 5 short ideas for what could happen next in this story, one line each, in the same language:',
  summary: 'Write a 2–3 sentence synopsis of this chapter in the same language:',
};

const THAANA = /[ހ-޿]/;
const PREF = 'qalam:dhivehiToThaana';

/* AI help for the open chapter. Works on the selected words, or on the whole
   chapter when nothing is selected. Dhivehi work can be handed to Thaana.ai.
   Nothing changes until you choose. */
export default function AIPanel({ book, chapter, patchItem, editorRef }) {
  const { toast } = useApp();
  const [busy, setBusy] = useState('');
  const [result, setResult] = useState(null); // {task, text, from, to, hadSelection, viaThaana}
  const [toThaana, setToThaana] = useState(() => {
    try {
      return localStorage.getItem(PREF) !== '0';
    } catch {
      return true;
    }
  });

  const setPref = (on) => {
    setToThaana(on);
    try {
      localStorage.setItem(PREF, on ? '1' : '0');
    } catch {}
  };

  const run = async (task) => {
    const ed = editorRef.current;
    const full = htmlToText(chapter.html || '');
    let text = full;
    let from = null;
    let to = null;
    let context = '';
    if (ed && !ed.isDestroyed) {
      const sel = ed.state.selection;
      from = sel.from;
      to = sel.to;
      const selected = ed.state.doc.textBetween(sel.from, sel.to, '\n');
      if (task === 'continue') {
        text = ed.state.doc.textBetween(0, sel.to, '\n').slice(-5000) || full.slice(-5000);
      } else if (selected.trim() && task !== 'summary' && task !== 'ideas') {
        text = selected;
        context = ed.state.doc.textBetween(0, sel.from, '\n').slice(-3000);
      } else if (task === 'ideas') {
        text = full.slice(-6000);
      }
    }
    if (!text.trim()) {
      toast('Write something first, or select some words.');
      return;
    }
    const hadSelection = from !== null && to > from && !['continue', 'summary', 'ideas'].includes(task);

    // Dhivehi work goes to Thaana.ai when that is switched on
    const dhivehi = task === 'translate_dv' || THAANA.test(text);
    if (toThaana && dhivehi) {
      const win = window.open('https://thaana.ai', '_blank');
      const ask = `${THAANA_ASK[task]}\n\n${text}`;
      let copied = false;
      try {
        await navigator.clipboard.writeText(ask);
        copied = true;
      } catch {}
      if (!win) toast('Open thaana.ai in a new tab to continue.');
      setResult({ task, text: '', ask, copied, from, to, hadSelection, viaThaana: true });
      return;
    }

    setBusy(task);
    setResult(null);
    try {
      const r = await api.ai({ task, text, context, title: book.title });
      setResult({ task, text: r.text, from, to, hadSelection });
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy('');
    }
  };

  const ed = () => {
    const e = editorRef.current;
    return e && !e.isDestroyed ? e : null;
  };

  const insert = () => {
    const e = ed();
    if (!e) return;
    const at = result.to ?? e.state.doc.content.size;
    e.chain().focus().insertContentAt(Math.min(at, e.state.doc.content.size), textToHtml(result.text)).run();
    setResult(null);
  };
  const replace = () => {
    const e = ed();
    if (!e) return;
    const html = textToHtml(result.text);
    const single = !result.text.includes('\n');
    e.chain().focus().insertContentAt({ from: result.from, to: result.to }, single ? result.text : html).run();
    setResult(null);
  };
  const copy = async (t) => {
    try {
      await navigator.clipboard.writeText(t);
      toast('Copied.');
    } catch {
      toast('Could not copy. Select the text and copy it instead.');
    }
  };

  const ready = result && result.text.trim();

  return (
    <div className="ai-panel">
      <p className="muted small">Select some words to work on just those, or use the whole chapter. Nothing changes until you choose what to do with the answer.</p>
      <label className="check small">
        <input type="checkbox" checked={toThaana} onChange={(e) => setPref(e.target.checked)} /> Send Dhivehi work to Thaana.ai
      </label>
      <div className="ai-actions">
        {ACTIONS.map(([k, l]) => (
          <button key={k} className="ghost small" disabled={!!busy} onClick={() => run(k)}>
            {busy === k ? 'Thinking…' : l}
          </button>
        ))}
      </div>
      {result && (
        <div className="ai-result">
          {result.viaThaana && (
            <div className="thaana-steps" style={{ display: 'grid', gap: '.5rem' }}>
              <strong>Finish this in Thaana.ai</strong>
              <ol className="small">
                <li>
                  {result.copied ? 'The request is copied. ' : ''}In the Thaana.ai tab, paste it into the chat and send.
                  {!result.copied && (
                    <>
                      {' '}
                      <button className="ghost small" onClick={() => copy(result.ask)}>Copy the request</button>
                    </>
                  )}
                </li>
                <li>Copy Thaana.ai&rsquo;s answer, come back here and paste it below.</li>
              </ol>
              <div className="row gap wrap">
                <a className="btn ghost small" href="https://thaana.ai" target="_blank" rel="noreferrer">Open Thaana.ai</a>
                {result.copied && <button className="ghost small" onClick={() => copy(result.ask)}>Copy the request again</button>}
              </div>
              <textarea
                dir="auto"
                rows={6}
                value={result.text}
                placeholder="Paste Thaana.ai's answer here"
                onChange={(e) => setResult((r) => ({ ...r, text: e.target.value }))}
              />
            </div>
          )}
          {!result.viaThaana && <div className="ai-text" dir="auto">{result.text}</div>}
          <div className="row gap wrap">
            {result.task === 'summary' ? (
              <button className="primary small" disabled={!ready} onClick={() => { patchItem('chapters', chapter.id, { synopsis: result.text.trim() }); setResult(null); toast('Saved as the synopsis.'); }}>
                Use as synopsis
              </button>
            ) : result.hadSelection ? (
              <button className="primary small" disabled={!ready} onClick={replace}>Replace selected words</button>
            ) : null}
            {result.task !== 'summary' && <button className={result.hadSelection ? 'ghost small' : 'primary small'} disabled={!ready} onClick={insert}>Insert {result.task === 'continue' ? 'here' : 'below'}</button>}
            {!result.viaThaana && <button className="ghost small" onClick={() => copy(result.text)}>Copy</button>}
            <button className="ghost small" onClick={() => setResult(null)}>Discard</button>
          </div>
        </div>
      )}
      <p className="hint">{toThaana ? 'Dhivehi text and translations into Dhivehi go to Thaana.ai; everything else uses Claude.' : 'AI can make mistakes, especially in Dhivehi.'} Always read it through before keeping it.</p>
    </div>
  );
}
