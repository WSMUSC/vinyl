import { pickDeterministicPalette } from '../utils/vinylThemes';

function isLightHex(hex = '') {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 155;
}

export default function SpineShelf({ records, selectedId, onSelect }) {
  return (
    <section className="spine-shelf-wrap" aria-label="Record spine shelf">
      <div className="spine-shelf">
        {records.map((record) => {
          const palette =
            Array.isArray(record.palette) && record.palette.length === 3
              ? record.palette
              : pickDeterministicPalette(`${record.artist}-${record.title}`);
          const spineBg = palette[0];
          const spineAccent = palette[1];
          const textColor = isLightHex(spineBg) ? '#141416' : '#f4f1ea';
          const isDouble =
            /2x|box/i.test(record.format || '') || (record.tracks && record.tracks.length > 14);
          const isSelected = record.id === selectedId;

          return (
            <button
              key={record.id}
              type="button"
              className={`vinyl-spine ${isDouble ? 'vinyl-spine--thick' : ''} ${
                isSelected ? 'is-selected' : ''
              }`}
              style={{
                '--spine-bg': spineBg,
                '--spine-accent': spineAccent,
                '--spine-ink': textColor,
              }}
              onClick={() => onSelect(record)}
              title={`${record.artist} — ${record.title} (${record.year})`}
            >
              <span className="spine-accent-band" aria-hidden="true" />
              <span className="spine-top-code">
                {record.catalogNumber || record.year || 'LP'}
              </span>
              <span className="spine-main-text">
                <span className="spine-artist">{record.artist}</span>
                <span className="spine-sep">·</span>
                <span className="spine-title">{record.title}</span>
              </span>
              <span className="spine-bottom-mark">
                {record.favorite ? '★' : record.condition || 'LP'}
              </span>
            </button>
          );
        })}
      </div>
      <div className="shelf-ledge" aria-hidden="true" />
    </section>
  );
}
