import { Disc3, Flame, Library, Sparkles, Tag } from 'lucide-react';

export default function StatsStrip({ records }) {
  const owned = records.filter((r) => r.status !== 'wantlist');
  const wantlist = records.filter((r) => r.status === 'wantlist');
  const totalSpins = owned.reduce((sum, r) => sum + (Number(r.playCount) || 0), 0);

  const genreCounts = owned.reduce((acc, r) => {
    const g = r.genre || 'Other';
    acc[g] = (acc[g] || 0) + 1;
    return acc;
  }, {});
  const topGenreEntry = Object.entries(genreCounts).sort((a, b) => b[1] - a[1])[0];

  const years = owned.map((r) => Number(r.year)).filter((y) => y > 1900);
  const eraSpan =
    years.length > 0
      ? years.length === 1
        ? `${years[0]}`
        : `${Math.min(...years)}–${Math.max(...years)}`
      : '—';

  return (
    <section className="stats-strip" aria-label="Collection summary">
      <div className="stat-tile">
        <span className="stat-icon">
          <Library size={16} />
        </span>
        <div>
          <div className="stat-value">{owned.length}</div>
          <div className="stat-label">In Crate</div>
        </div>
      </div>

      <div className="stat-tile">
        <span className="stat-icon">
          <Disc3 size={16} />
        </span>
        <div>
          <div className="stat-value">{totalSpins}</div>
          <div className="stat-label">Spins Logged</div>
        </div>
      </div>

      <div className="stat-tile">
        <span className="stat-icon">
          <Tag size={16} />
        </span>
        <div>
          <div className="stat-value">{topGenreEntry ? topGenreEntry[0] : '—'}</div>
          <div className="stat-label">Top Genre</div>
        </div>
      </div>

      <div className="stat-tile">
        <span className="stat-icon">
          <Flame size={16} />
        </span>
        <div>
          <div className="stat-value mono">{eraSpan}</div>
          <div className="stat-label">Pressing Era</div>
        </div>
      </div>

      <div className="stat-tile">
        <span className="stat-icon">
          <Sparkles size={16} />
        </span>
        <div>
          <div className="stat-value">{wantlist.length}</div>
          <div className="stat-label">Wantlist</div>
        </div>
      </div>
    </section>
  );
}
