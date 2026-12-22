import { VINYL_COLORS, pickDeterministicPalette } from '../utils/vinylThemes';

export default function VinylDisc({
  record,
  spinning = false,
  size = 'md',
  className = '',
}) {
  const colorMeta = VINYL_COLORS[record.vinylColor] || VINYL_COLORS.black;
  const palette =
    Array.isArray(record.palette) && record.palette.length === 3
      ? record.palette
      : pickDeterministicPalette(`${record.artist}-${record.title}`);
  const labelAccent = palette[1];
  const labelInk = palette[2];

  return (
    <div
      className={`vinyl-disc vinyl-disc--${size} ${spinning ? 'is-spinning' : ''} ${className}`}
      style={{
        '--disc-color': colorMeta.disc,
        '--disc-groove': colorMeta.groove,
        '--disc-sheen': colorMeta.sheen,
        '--label-accent': labelAccent,
        '--label-ink': labelInk,
      }}
      aria-hidden="true"
    >
      <div className="vinyl-grooves" />
      <div className="vinyl-sheen" />
      <div className="vinyl-label">
        <span className="vinyl-label-ring" />
        <span className="vinyl-label-brand">{record.label || 'WAX'}</span>
        <span className="vinyl-label-title">{record.title}</span>
        <span className="vinyl-label-spindle" />
      </div>
    </div>
  );
}
