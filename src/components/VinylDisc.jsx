import { VINYL_COLORS, pickDeterministicPalette } from '../utils/vinylThemes';

export default function VinylDisc({
  record,
  side = 'A',
  spinning = false,
  size = 'md',
  className = '',
}) {
  const colorMeta = VINYL_COLORS[record.vinylColor] || VINYL_COLORS.auto;
  const palette =
    Array.isArray(record.palette) && record.palette.length === 3
      ? record.palette
      : pickDeterministicPalette(`${record.artist}-${record.title}`);
  const [deepColor, primaryColor, accentColor] = palette;
  const effect = colorMeta.effect || 'solid';

  const sideUpper = String(side || 'A').toUpperCase();
  const activeVinylPhoto =
    sideUpper === 'B' && record.vinylImageUrlB
      ? record.vinylImageUrlB
      : record.vinylImageUrl || '';
  const hasCustomVinylPhoto = Boolean(activeVinylPhoto);
  const isPictureDisc = !hasCustomVinylPhoto && effect === 'picture' && Boolean(record.coverUrl);
  const isAutoMatch = !hasCustomVinylPhoto && effect === 'auto';

  const discBackground = isAutoMatch
    ? `conic-gradient(from 25deg, ${deepColor}, ${primaryColor}, ${deepColor}, ${accentColor}, ${primaryColor}, ${deepColor})`
    : colorMeta.disc;

  return (
    <div
      className={`vinyl-disc vinyl-disc--${size} vinyl-effect--${effect} ${spinning ? 'is-spinning' : ''} ${className}`}
      style={{
        '--disc-color': discBackground,
        '--disc-groove': colorMeta.groove,
        '--disc-sheen': colorMeta.sheen,
        '--label-accent': primaryColor,
        '--label-ink': accentColor,
      }}
      aria-hidden="true"
    >
      {hasCustomVinylPhoto ? (
        <>
          <img src={activeVinylPhoto} alt="" className="vinyl-custom-photo" />
          <div className="vinyl-grooves vinyl-grooves--subtle" />
          <div className="vinyl-sheen" />
          <span className="vinyl-photo-spindle" />
        </>
      ) : (
        <>
          {isPictureDisc && (
            <img src={record.coverUrl} alt="" className="vinyl-picture-img" />
          )}
          {effect === 'splatter' && <div className="vinyl-splatter-layer" />}
          {effect === 'glitter' && <div className="vinyl-glitter-layer" />}
          {(effect === 'marble' || isAutoMatch) && <div className="vinyl-marble-layer" />}
          <div className="vinyl-grooves" />
          <div className="vinyl-sheen" />
          <div className="vinyl-label">
            {record.coverUrl && !isPictureDisc && (
              <img src={record.coverUrl} alt="" className="vinyl-label-art" />
            )}
            <span className="vinyl-label-ring" />
            <span className="vinyl-label-spindle" />
          </div>
        </>
      )}
    </div>
  );
}
