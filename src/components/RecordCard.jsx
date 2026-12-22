import { Disc3, Heart, Music2, Star } from 'lucide-react';
import SleeveArtwork from './SleeveArtwork';
import VinylDisc from './VinylDisc';
import { VINYL_COLORS } from '../utils/vinylThemes';
import { parseStreamEmbed } from '../utils/streamEmbed';

export default function RecordCard({
  record,
  viewMode,
  isSelected,
  onSelect,
  onToggleFavorite,
}) {
  const colorInfo = VINYL_COLORS[record.vinylColor] || VINYL_COLORS.black;
  const hasStream = Boolean(parseStreamEmbed(record.streamUrl));

  if (viewMode === 'list') {
    return (
      <article
        className={`record-row ${isSelected ? 'is-selected' : ''}`}
        onClick={() => onSelect(record)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(record);
          }
        }}
      >
        <div className="record-row-thumb">
          <SleeveArtwork record={record} showLabelText={false} />
        </div>

        <div className="record-row-main">
          <div className="record-row-title-line">
            <h3 className="record-row-title">{record.title}</h3>
            {record.status === 'wantlist' && (
              <span className="badge badge--want">Wantlist</span>
            )}
          </div>
          <p className="record-row-artist">
            {record.artist}
            {record.label ? ` · ${record.label}` : ''}
          </p>
        </div>

        <div className="record-row-meta">
          <span className="mono-chip">{record.year}</span>
          <span className="genre-chip">{record.genre}</span>
          <span className="color-dot-pill" title={`Vinyl: ${colorInfo.name}`}>
            <span className="color-dot" style={{ background: colorInfo.swatch }} />
            {record.condition}
          </span>
        </div>

        <div className="record-row-stats">
          <span className="spin-mini" title="Spins logged">
            <Disc3 size={14} />
            {record.playCount || 0}
          </span>
          <span className="rating-mini" aria-label={`Rated ${record.rating} out of 5`}>
            <Star size={13} fill={record.rating > 0 ? 'currentColor' : 'none'} />
            {record.rating || '—'}
          </span>
          <button
            type="button"
            className={`icon-btn fav-btn ${record.favorite ? 'is-active' : ''}`}
            aria-label={record.favorite ? 'Remove from favorites' : 'Add to favorites'}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(record.id);
            }}
          >
            <Heart size={15} fill={record.favorite ? 'currentColor' : 'none'} />
          </button>
        </div>
      </article>
    );
  }

  return (
    <article
      className={`record-card ${isSelected ? 'is-selected' : ''}`}
      onClick={() => onSelect(record)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(record);
        }
      }}
    >
      <div className="record-sleeve-stage">
        <div className="record-disc-peek">
          <VinylDisc record={record} size="sm" />
        </div>
        <div className="record-sleeve-wrap">
          <SleeveArtwork record={record} />
          <button
            type="button"
            className={`card-fav-btn ${record.favorite ? 'is-active' : ''}`}
            aria-label={record.favorite ? 'Remove from favorites' : 'Add to favorites'}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(record.id);
            }}
          >
            <Heart size={15} fill={record.favorite ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      <div className="record-card-body">
        <div className="record-card-head">
          <h3 className="record-card-title" title={record.title}>
            {record.title}
          </h3>
          <span className="record-card-year">{record.year}</span>
        </div>
        <p className="record-card-artist" title={record.artist}>
          {record.artist}
        </p>
        <div className="record-card-footer">
          <div className="card-footer-tags">
            <span className="genre-chip">{record.genre}</span>
            <span className="mono-chip" title={`Media ${record.condition}`}>
              {record.condition}
            </span>
          </div>
          <span className="card-meta-right">
            {hasStream && (
              <span className="stream-ready-dot" title="Streaming player linked">
                <Music2 size={12} />
              </span>
            )}
            <span
              className="color-dot"
              style={{ background: colorInfo.swatch }}
              title={`Vinyl: ${colorInfo.name}`}
            />
            {record.playCount > 0 && (
              <span className="spin-mini" title={`${record.playCount} spins`}>
                <Disc3 size={12} />
                {record.playCount}
              </span>
            )}
          </span>
        </div>
      </div>
    </article>
  );
}
