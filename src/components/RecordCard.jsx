import { Heart } from 'lucide-react';
import SleeveArtwork from './SleeveArtwork';
import VinylDisc from './VinylDisc';

export default function RecordCard({
  record,
  viewMode,
  isSelected,
  onSelect,
  onToggleFavorite,
}) {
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
          <h3 className="record-row-title">{record.title}</h3>
          <p className="record-row-artist">{record.artist}</p>
        </div>

        <div className="record-row-meta">
          <span className="row-year">{record.year}</span>
          {record.genre && <span className="row-genre">{record.genre}</span>}
        </div>

        <button
          type="button"
          className={`icon-btn icon-btn--bare fav-btn ${record.favorite ? 'is-active' : ''}`}
          aria-label={record.favorite ? 'Remove from favorites' : 'Add to favorites'}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(record.id);
          }}
        >
          <Heart size={15} fill={record.favorite ? 'currentColor' : 'none'} />
        </button>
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
            <Heart size={14} fill={record.favorite ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      <div className="record-card-body">
        <h3 className="record-card-title" title={record.title}>
          {record.title}
        </h3>
        <p className="record-card-artist" title={`${record.artist} · ${record.year}`}>
          {record.artist}
          {record.year ? ` · ${record.year}` : ''}
        </p>
      </div>
    </article>
  );
}
