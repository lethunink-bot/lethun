import { useRef, useState } from 'react';
import Modal from './Modal.jsx';
import { api } from './api.js';
import { readManuscript, parseManuscript, buildBooks } from './importer.js';
import { TRIMS } from './model.js';
import './extra.css';

const LANG_NAME = { en: 'English', dv: 'Dhivehi' };

export default function ImportModal({ onClose, onDone }) {
  const fileRef = useRef(null);
  const [parsed, setParsed] = useState(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [editions, setEditions] = useState([]);
  const [series, setSeries] = useState({ en: '', dv: '' });
  const [author, setAuthor] = useState({ en: '', dv: '' });
  const [trim, setTrim] = useState('');

  const pick = async (file) => {
    if (!file) return;
    setError('');
    setParsed(null);
    setBusy('Reading the manuscript…');
    try {
      const blocks = await readManuscript(file);
      const p = parseManuscript(blocks);
      if (!p.books.length) throw new Error('No pages or chapters were found. Mark them with lines like “Page 1” or “Chapter 1”, then try again.');
      setParsed(p);
      setFileName(file.name);
      setEditions(p.langs.length ? p.langs : ['en']);
      setSeries({ en: p.meta.title.en || '', dv: p.meta.title.dv || '' });
      setAuthor({ en: p.meta.author.en || '', dv: p.meta.author.dv || '' });
      setTrim(p.books[0].pages.length ? '8.5x8.5' : '6x9');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  };

  const create = async () => {
    const books = buildBooks(parsed, { editions, series, author, trim });
    let made = 0;
    try {
      for (const b of books) {
        setBusy(`Creating ${++made} of ${books.length}: ${b.title}`);
        await api.createBook(b);
      }
      onDone(books.length);
    } catch (e) {
      setError(`Stopped after ${made - 1} books: ${e.message}`);
      setBusy('');
    }
  };

  const toggle = (L) => setEditions((e) => (e.includes(L) ? e.filter((x) => x !== L) : [...e, L]));
  const picture = parsed?.books[0]?.pages.length > 0;
  const total = parsed ? parsed.books.length * editions.length : 0;

  return (
    <Modal title="Import a manuscript" onClose={busy ? undefined : onClose} wide>
      {!parsed && (
        <div className="import-drop">
          <p><strong>Choose your Word file (.docx)</strong> or a plain text file.</p>
          <p className="muted small">
            Mark the parts with lines like <b>Book 1: Title</b>, <b>Page 1</b> (or <b>Pages 4–5</b> for a two-page spread), <b>Chapter 1</b>,
            <b> Cover concept</b> and <b>Pause &amp; Play</b>. English and Dhivehi side by side, or one after the other, both work.
          </p>
          <button className="primary" disabled={!!busy} onClick={() => fileRef.current?.click()}>{busy || 'Choose file'}</button>
          <input ref={fileRef} type="file" accept=".docx,.txt,.md,.pdf" hidden onChange={(e) => { pick(e.target.files[0]); e.target.value = ''; }} />
          {error && <p className="error">{error}</p>}
        </div>
      )}

      {parsed && (
        <div className="form">
          <p className="muted small">
            From <b>{fileName}</b>: {parsed.books.length} book{parsed.books.length > 1 ? 's' : ''}
            {parsed.langs.length > 1 ? ' in English and Dhivehi' : ''}.
            {parsed.sections.dedication && ' Dedication found.'}
            {parsed.sections.characters && ` ${parsed.sections.characters.cards.en.length || parsed.sections.characters.cards.dv.length} character profiles found.`}
          </p>

          <div className="import-summary">
            {parsed.books.map((b) => {
              const n = b.pages.length || b.chapters.length;
              const spreads = b.pages.filter((p) => p.span === 2).length;
              const prompts = b.pages.filter((p) => p.prompt.en.length || p.prompt.dv.length).length;
              const missing = editions.filter((L) => (b.pages.length ? b.pages : b.chapters).some((x) => !(x.text || x.body)[L].length));
              return (
                <div key={b.num} className="import-book">
                  <div className="titles">
                    <span className="pill">Book {b.num}</span>
                    {b.titles.en && <span>{b.titles.en}</span>}
                    {b.titles.dv && <span dir="rtl" style={{ fontFamily: "'MV Utheemu', 'Faruma', 'Noto Sans Thaana'" }}>{b.titles.dv}</span>}
                  </div>
                  <span className="muted small">
                    {b.pages.length ? `${n} pages` : `${n} chapters`}
                    {spreads ? ` · ${spreads} two-page spread${spreads > 1 ? 's' : ''}` : ''}
                    {b.cover.en.length || b.cover.dv.length ? ' · cover concept' : ''}
                    {prompts ? ` · ${prompts} prompts kept as notes` : ''}
                  </span>
                  {missing.map((L) => (
                    <span key={L} className="error small">Some {b.pages.length ? 'pages' : 'chapters'} have no {LANG_NAME[L]} text.</span>
                  ))}
                </div>
              );
            })}
          </div>

          <label>Make these editions</label>
          <div className="edition-row">
            {['en', 'dv'].filter((L) => parsed.langs.includes(L)).map((L) => (
              <label key={L} className="check">
                <input type="checkbox" checked={editions.includes(L)} onChange={() => toggle(L)} /> {LANG_NAME[L]} edition
              </label>
            ))}
          </div>

          {editions.map((L) => (
            <div key={L} className="row gap wrap">
              <div className="grow">
                <label>{LANG_NAME[L]} series name</label>
                <input dir="auto" value={series[L]} onChange={(e) => setSeries((s) => ({ ...s, [L]: e.target.value }))} />
              </div>
              <div className="grow">
                <label>{LANG_NAME[L]} author name</label>
                <input dir="auto" value={author[L]} onChange={(e) => setAuthor((s) => ({ ...s, [L]: e.target.value }))} />
              </div>
            </div>
          ))}

          <label>Page size</label>
          <select value={trim} onChange={(e) => setTrim(e.target.value)}>
            {TRIMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          {picture && <p className="hint">Pause &amp; Play prompts go into each page's notes, which are not printed. Cover concepts go into the illustration brief.</p>}
          {error && <p className="error">{error}</p>}

          <div className="modal-actions">
            <button className="ghost" disabled={!!busy} onClick={() => { setParsed(null); setError(''); }}>Choose another file</button>
            <button className="primary" disabled={!!busy || !editions.length} onClick={create}>
              {busy || `Create ${total} book${total === 1 ? '' : 's'}`}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
