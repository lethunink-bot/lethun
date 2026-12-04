import { useState } from 'react';
import { useApp } from './App.jsx';
import { exportEpub, exportBackup, printUrl } from './exporters.js';
import { exportDocx } from './docxExport.js';
import { trimOf } from './model.js';
import { printPlan } from './spreads.js';

export default function Export({ book, save }) {
  const { teamFonts, toast } = useApp();
  const [front, setFront] = useState(true);
  const [bleed, setBleed] = useState(!!book.bleed);
  const [busy, setBusy] = useState('');
  const t = trimOf(book);
  const picture = book.kind === 'picture';
  const missingArt = picture ? (book.pages || []).filter((p) => !p.image && p.layout !== 'text-only').length : 0;
  const plan = picture ? printPlan(book, { front }) : null;
  const pageCount = plan ? plan.total : null;
  const badSpreads = plan ? Object.keys(plan.problems).length : 0;

  const openPrint = async (mode) => {
    const win = window.open('', '_blank');
    setBusy(mode);
    try {
      await save({ force: true });
    } catch {}
    setBusy('');
    const url = `${window.location.origin}${window.location.pathname}${printUrl(book, { mode, front, bleed, auto: false })}`;
    if (win) win.location.href = url;
    else window.location.href = url;
  };

  const epub = async () => {
    setBusy('epub');
    try {
      await exportEpub(book, teamFonts, (m) => setBusy('epub:' + m));
      toast('Ebook downloaded.');
    } catch (e) {
      toast('Could not make the ebook: ' + e.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="view export">
      <div className="view-head">
        <div>
          <h2>Export &amp; publish</h2>
          <p className="muted">Make files for printing, ebooks and your editor.</p>
        </div>
      </div>

      {missingArt > 0 && <div className="notice">{missingArt} page{missingArt > 1 ? 's still need' : ' still needs'} a picture.</div>}
      {badSpreads > 0 && (
        <div className="notice">
          {badSpreads} two-page spread{badSpreads > 1 ? 's start' : ' starts'} on a single page, so the halves won't face each other. Fix it in Pages (they're marked in red){front ? '' : ', or include the title and copyright pages'}.
        </div>
      )}

      <div className="export-grid">
        <div className="panel export-card">
          <div className="ex-icon">⎙</div>
          <h3>Print-ready PDF</h3>
          <p className="muted small">
            {t.w} × {t.h} in{bleed ? ' with 0.125 in bleed' : ''}, {picture ? 'full-colour pages' : 'mirrored margins and page numbers'}. Ready for KDP, IngramSpark or a local printer.
            {pageCount != null && ` About ${pageCount} pages${pageCount % 2 ? ', so add one more for an even number' : ''}.`}
          </p>
          <label className="check"><input type="checkbox" checked={front} onChange={(e) => setFront(e.target.checked)} /> Include title, copyright{picture ? '' : ', contents'} and dedication pages</label>
          <label className="check"><input type="checkbox" checked={bleed} onChange={(e) => setBleed(e.target.checked)} /> Add bleed (pictures to the edge)</label>
          <button className="primary" onClick={() => openPrint('book')} disabled={!!busy}>{busy === 'book' ? 'Saving…' : 'Open print preview'}</button>
          <p className="hint">Opens a new tab. Choose “Save as PDF”, Margins “None”, and tick “Background graphics”. Chrome or Edge on a computer gives the best result.</p>
        </div>

        <div className="panel export-card">
          <div className="ex-icon">▤</div>
          <h3>Ebook (EPUB)</h3>
          <p className="muted small">For Kindle (upload the EPUB to KDP), Apple Books, Google Play Books and Kobo. Includes cover, contents and your team fonts.</p>
          <button className="primary" onClick={epub} disabled={!!busy}>{busy.startsWith('epub') ? busy.slice(5) || 'Making ebook…' : 'Download EPUB'}</button>
        </div>

        <div className="panel export-card">
          <div className="ex-icon">✎</div>
          <h3>Word document (.docx)</h3>
          <p className="muted small">A proper Word file with headings, formatting, right-to-left Dhivehi paragraphs and a page break before each chapter. It opens in Microsoft Word and Google Docs, for editors and proofreaders.</p>
          <button
            className="ghost"
            disabled={!!busy}
            onClick={async () => {
              setBusy('docx');
              try {
                await exportDocx(book);
              } catch (e) {
                toast('Could not make the Word file: ' + e.message);
              } finally {
                setBusy('');
              }
            }}
          >
            {busy === 'docx' ? 'Making Word file…' : 'Download .docx'}
          </button>
        </div>

        <div className="panel export-card">
          <div className="ex-icon">▥</div>
          <h3>Full cover (back, spine, front)</h3>
          <p className="muted small">A single cover PDF sized for your page count and paper, with your blurb and space for the barcode.</p>
          <a className="btn ghost" href={`#/book/${book.id}/design`}>Set up the cover</a>
        </div>

        {picture && (
          <div className="panel export-card">
            <div className="ex-icon">✿</div>
            <h3>Illustration brief</h3>
            <p className="muted small">Every page's text and picture notes plus your character and place cards, ready to send to an illustrator or to use with an AI art tool.</p>
            <button className="ghost" onClick={() => openPrint('brief')} disabled={!!busy}>Open brief</button>
          </div>
        )}

        <div className="panel export-card">
          <div className="ex-icon">⇩</div>
          <h3>Backup</h3>
          <p className="muted small">The whole book as one file you can keep or import again later.</p>
          <button className="ghost" onClick={() => exportBackup(book)}>Download backup</button>
        </div>
      </div>
    </div>
  );
}
