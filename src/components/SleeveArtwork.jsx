import { useState } from 'react';
import { pickDeterministicArtStyle, pickDeterministicPalette } from '../utils/vinylThemes';

export default function SleeveArtwork({ record, className = '', showLabelText = true }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (record.coverUrl && !imgFailed) {
    return (
      <div className={`sleeve-art sleeve-art--photo ${className}`}>
        <img
          src={record.coverUrl}
          alt={`${record.title} by ${record.artist}`}
          loading="lazy"
          onError={() => setImgFailed(true)}
        />
        <div className="sleeve-sheen" aria-hidden="true" />
      </div>
    );
  }

  const palette =
    Array.isArray(record.palette) && record.palette.length === 3
      ? record.palette
      : pickDeterministicPalette(`${record.artist}-${record.title}`);
  const style = record.artStyle || pickDeterministicArtStyle(record.title);
  const [bg, accent, ink] = palette;

  return (
    <div
      className={`sleeve-art sleeve-art--generated ${className}`}
      style={{ '--art-bg': bg, '--art-accent': accent, '--art-ink': ink }}
    >
      <svg viewBox="0 0 300 300" className="sleeve-svg" aria-hidden="true">
        <rect width="300" height="300" fill={bg} />

        {style === 'bluenote' && (
          <>
            <rect x="0" y="0" width="300" height="170" fill={accent} opacity="0.22" />
            <circle cx="218" cy="186" r="88" fill={accent} opacity="0.88" />
            <circle cx="218" cy="186" r="34" fill={bg} />
            <rect x="24" y="186" width="160" height="3" fill={ink} opacity="0.7" />
            <rect x="24" y="198" width="96" height="2" fill={ink} opacity="0.4" />
          </>
        )}

        {style === 'arch' && (
          <>
            <path d="M55 300 L55 150 A95 95 0 0 1 245 150 L245 300 Z" fill={accent} opacity="0.85" />
            <path d="M92 300 L92 162 A58 58 0 0 1 208 162 L208 300 Z" fill={bg} />
            <circle cx="150" cy="150" r="24" fill={ink} opacity="0.9" />
          </>
        )}

        {style === 'sunburst' && (
          <>
            <circle cx="150" cy="188" r="108" fill={accent} opacity="0.28" />
            <circle cx="150" cy="188" r="76" fill={accent} opacity="0.72" />
            <circle cx="150" cy="188" r="42" fill={ink} opacity="0.9" />
            <rect x="0" y="218" width="300" height="82" fill={bg} opacity="0.92" />
            <line x1="24" y1="218" x2="276" y2="218" stroke={ink} strokeWidth="2" opacity="0.75" />
          </>
        )}

        {style === 'waves' && (
          <>
            <circle cx="215" cy="95" r="46" fill={ink} opacity="0.92" />
            <path d="M0 175 Q75 135 150 175 T300 175 L300 300 L0 300 Z" fill={accent} opacity="0.85" />
            <path d="M0 218 Q75 186 150 218 T300 218 L300 300 L0 300 Z" fill={bg} opacity="0.78" />
            <path d="M0 256 Q75 232 150 256 T300 256 L300 300 L0 300 Z" fill={ink} opacity="0.22" />
          </>
        )}

        {style === 'prism' && (
          <>
            <polygon points="150,70 255,250 45,250" fill="none" stroke={ink} strokeWidth="3" opacity="0.85" />
            <polygon points="150,104 226,234 74,234" fill={accent} opacity="0.78" />
            <line x1="0" y1="184" x2="150" y2="162" stroke={ink} strokeWidth="4" opacity="0.85" />
            <line x1="150" y1="162" x2="300" y2="128" stroke={accent} strokeWidth="6" />
            <line x1="150" y1="162" x2="300" y2="156" stroke={ink} strokeWidth="4" opacity="0.75" />
          </>
        )}

        {style === 'stripes' && (
          <>
            <rect x="0" y="138" width="300" height="18" fill={accent} opacity="0.92" />
            <rect x="0" y="164" width="300" height="12" fill={ink} opacity="0.82" />
            <rect x="0" y="184" width="300" height="8" fill={accent} opacity="0.55" />
            <rect x="0" y="200" width="300" height="4" fill={ink} opacity="0.45" />
            <circle cx="230" cy="170" r="46" fill={bg} stroke={ink} strokeWidth="2.5" />
          </>
        )}

        {style === 'geometric' && (
          <>
            <rect x="28" y="128" width="112" height="112" fill={accent} opacity="0.85" />
            <circle cx="196" cy="184" r="56" fill={ink} opacity="0.88" />
            <circle cx="196" cy="184" r="22" fill={bg} />
            <rect x="140" y="128" width="56" height="56" fill={bg} opacity="0.55" />
          </>
        )}

        {style === 'minimal' && (
          <>
            <rect x="24" y="24" width="252" height="252" fill="none" stroke={ink} strokeWidth="1.5" opacity="0.35" />
            <line x1="24" y1="180" x2="276" y2="180" stroke={accent} strokeWidth="4" />
            <circle cx="72" cy="180" r="14" fill={ink} />
            <circle cx="150" cy="180" r="14" fill={accent} />
            <circle cx="228" cy="180" r="14" fill="none" stroke={ink} strokeWidth="3" />
          </>
        )}

        {/* Subtle analog paper grain & border */}
        <rect x="0.5" y="0.5" width="299" height="299" fill="none" stroke="rgba(255,255,255,0.12)" />
      </svg>

      {showLabelText && (
        <div className="sleeve-art-typo">
          <div className="sleeve-art-top">
            <span className="sleeve-art-cat">{record.catalogNumber || record.label || 'LP'}</span>
          </div>
          <div className="sleeve-art-bottom">
            <div className="sleeve-art-artist">{record.artist}</div>
            <div className="sleeve-art-title">{record.title}</div>
          </div>
        </div>
      )}
      <div className="sleeve-sheen" aria-hidden="true" />
    </div>
  );
}
