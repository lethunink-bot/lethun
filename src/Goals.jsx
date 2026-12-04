import { STATUSES } from './model.js';

function dateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function Goals({ book, patch }) {
  const goals = book.goals || {};
  const days = book.stats?.days || {};
  const words = book.words || 0;
  const setGoal = (k, v) => patch({ goals: { ...goals, [k]: v } });

  const last = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const k = dateKey(d);
    const e = days[k];
    last.push({ k, d, n: e ? Math.max(0, e.end - e.start) : 0 });
  }
  const max = Math.max(goals.daily || 0, ...last.map((x) => x.n), 1);
  const todayN = last[last.length - 1].n;

  let streak = 0;
  for (let i = last.length - 1; i >= 0; i--) {
    if (last[i].n > 0) streak++;
    else if (i === last.length - 1) continue;
    else break;
  }
  const active = last.filter((x) => x.n > 0);
  const avg = active.length ? Math.round(active.reduce((s, x) => s + x.n, 0) / active.length) : 0;
  const remaining = Math.max(0, (goals.total || 0) - words);
  let perDayNeeded = null;
  if (goals.deadline && remaining > 0) {
    const daysLeft = Math.max(1, Math.ceil((new Date(goals.deadline) - new Date()) / 86400000));
    perDayNeeded = Math.ceil(remaining / daysLeft);
  }
  const items = book.kind === 'picture' ? book.pages || [] : (book.chapters || []).filter((c) => c.type !== 'part');
  const pct = goals.total ? Math.min(100, Math.round((words / goals.total) * 100)) : 0;

  return (
    <div className="view goals">
      <div className="view-head">
        <div>
          <h2>Goals &amp; progress</h2>
          <p className="muted">Words count for the whole team, day by day.</p>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat">
          <span className="muted small">Book</span>
          <strong>{words.toLocaleString()}</strong>
          <span className="muted small">of {Number(goals.total || 0).toLocaleString()} words</span>
          <div className="bar"><span style={{ width: `${pct}%` }} /></div>
        </div>
        <div className="stat">
          <span className="muted small">Today</span>
          <strong>{todayN.toLocaleString()}</strong>
          <span className="muted small">of {Number(goals.daily || 0).toLocaleString()} words</span>
          <div className="bar"><span style={{ width: `${goals.daily ? Math.min(100, (todayN / goals.daily) * 100) : 0}%` }} /></div>
        </div>
        <div className="stat">
          <span className="muted small">Writing streak</span>
          <strong>{streak} day{streak === 1 ? '' : 's'}</strong>
          <span className="muted small">average {avg.toLocaleString()} words on writing days</span>
        </div>
        <div className="stat">
          <span className="muted small">To finish on time</span>
          <strong>{perDayNeeded != null ? perDayNeeded.toLocaleString() : remaining === 0 && goals.total ? 'Done!' : '—'}</strong>
          <span className="muted small">{perDayNeeded != null ? 'words a day until your deadline' : 'set a deadline below'}</span>
        </div>
      </div>

      <div className="panel">
        <h3>Last 30 days</h3>
        <div className="chart" role="img" aria-label="Words written each day for the last 30 days">
          {goals.daily > 0 && <div className="goal-line" style={{ bottom: `${(goals.daily / max) * 100}%` }}><span>goal</span></div>}
          {last.map((x) => (
            <div key={x.k} className="col" title={`${x.d.toLocaleDateString()}: ${x.n} words`}>
              <span className={x.n >= (goals.daily || Infinity) ? 'hit' : ''} style={{ height: `${(x.n / max) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className="chart-axis muted small">
          <span>{last[0].d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
          <span>Today</span>
        </div>
      </div>

      <div className="panel form">
        <h3>Set your goals</h3>
        <div className="row gap wrap">
          <div>
            <label>Book word goal</label>
            <input type="number" min="0" value={goals.total || ''} onChange={(e) => setGoal('total', Number(e.target.value) || 0)} />
          </div>
          <div>
            <label>Daily word goal</label>
            <input type="number" min="0" value={goals.daily || ''} onChange={(e) => setGoal('daily', Number(e.target.value) || 0)} />
          </div>
          <div>
            <label>Deadline</label>
            <input type="date" value={goals.deadline || ''} onChange={(e) => setGoal('deadline', e.target.value)} />
          </div>
        </div>
      </div>

      <div className="panel">
        <h3>{book.kind === 'picture' ? 'Pages' : 'Chapters'}</h3>
        <table className="table">
          <thead>
            <tr><th>#</th><th>Name</th>{book.kind !== 'picture' && <th>Status</th>}<th className="num">Words</th></tr>
          </thead>
          <tbody>
            {items.map((c, i) => (
              <tr key={c.id}>
                <td className="muted">{i + 1}</td>
                <td dir="auto">{c.title || c.label}</td>
                {book.kind !== 'picture' && <td>{STATUSES.find((s) => s.id === c.status)?.label}</td>}
                <td className="num">{(c.words || 0).toLocaleString()}{c.target ? ` / ${c.target.toLocaleString()}` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
