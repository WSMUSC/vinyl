import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Disc3,
  Edit3,
  ExternalLink,
  Heart,
  Link2,
  Music2,
  Pause,
  Play,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import SleeveArtwork from './SleeveArtwork';
import VinylDisc from './VinylDisc';
import { VINYL_COLORS } from '../utils/vinylThemes';
import { buildSearchLinks, parseStreamEmbed } from '../utils/streamEmbed';

export default function RecordDrawer({
  record,
  autoSpin = false,
  onClose,
  onEdit,
  onDelete,
  onLogSpin,
  onToggleFavorite,
  onMoveToOwned,
}) {
  const [isSpinning, setIsSpinning] = useState(autoSpin);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setIsSpinning(autoSpin);
    setConfirmDelete(false);
  }, [record?.id, autoSpin]);

  useEffect(() => {
    if (!record) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [record, onClose]);

  if (!record) return null;

  const colorInfo = VINYL_COLORS[record.vinylColor] || VINYL_COLORS.black;
  const streamEmbed = parseStreamEmbed(record.streamUrl);
  const searchLinks = buildSearchLinks(record.artist, record.title);

  // Group tracks by side (A, B, C, D...)
  const groupedTracks = (record.tracks || []).reduce((acc, track) => {
    const side = (track.side || 'A').toUpperCase();
    if (!acc[side]) acc[side] = [];
    acc[side].push(track);
    return acc;
  }, {});
  const sides = Object.keys(groupedTracks).sort();

  const handleToggleSpin = () => {
    const next = !isSpinning;
    setIsSpinning(next);
    if (next && record.status !== 'wantlist') {
      onLogSpin(record.id);
    }
  };

  return (
    <div className="drawer-backdrop" onClick={onClose} role="presentation">
      <aside
        className="record-drawer"
        onClick={(e) => e.stopPropagation()}
        aria-label={`${record.title} by ${record.artist}`}
      >
        <header className="drawer-header">
          <div className="drawer-header-meta">
            <span className="mono-chip">{record.catalogNumber || record.year}</span>
            {record.status === 'wantlist' && (
              <span className="badge badge--want">Wantlist</span>
            )}
          </div>
          <div className="drawer-header-actions">
            <button
              type="button"
              className={`icon-btn fav-btn ${record.favorite ? 'is-active' : ''}`}
              onClick={() => onToggleFavorite(record.id)}
              aria-label={record.favorite ? 'Remove from favorites' : 'Add to favorites'}
            >
              <Heart size={17} fill={record.favorite ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => onEdit(record)}
              aria-label="Edit record"
              title="Edit record"
            >
              <Edit3 size={17} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Close drawer"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="drawer-scroll">
          {/* Interactive Turntable Platter */}
          <div className="turntable-stage">
            <div className="turntable-plinth">
              <div className="turntable-sleeve-mini">
                <SleeveArtwork record={record} showLabelText={false} />
              </div>

              <div className="turntable-platter">
                <VinylDisc record={record} spinning={isSpinning} size="lg" />
              </div>

              <div className={`tonearm ${isSpinning ? 'is-playing' : ''}`} aria-hidden="true">
                <div className="tonearm-base" />
                <div className="tonearm-rod" />
                <div className="tonearm-headshell" />
              </div>

              <div className="turntable-status-led">
                <span className={`led-dot ${isSpinning ? 'is-on' : ''}`} />
                <span className="mono-label">
                  {isSpinning ? 'SPINNING · 33⅓ RPM' : 'STANDBY'}
                </span>
              </div>
            </div>

            <div className="turntable-controls">
              <button
                type="button"
                className={`btn ${isSpinning ? 'btn--secondary' : 'btn--primary'}`}
                onClick={handleToggleSpin}
              >
                {isSpinning ? <Pause size={15} /> : <Play size={15} />}
                {isSpinning ? 'Lift Needle' : 'Drop Needle & Spin'}
              </button>

              {record.status === 'wantlist' ? (
                <button
                  type="button"
                  className="btn btn--accent"
                  onClick={() => onMoveToOwned(record.id)}
                >
                  <CheckCircle2 size={15} />
                  Move to Crate
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => onLogSpin(record.id)}
                  title="Increment spin counter"
                >
                  <Plus size={15} />
                  Log Spin ({record.playCount || 0})
                </button>
              )}
            </div>
          </div>

          {/* Title & Rating */}
          <div className="drawer-title-block">
            <p className="drawer-artist">{record.artist}</p>
            <h2 className="drawer-title">{record.title}</h2>
            <div className="drawer-rating-row">
              <div className="stars-display" aria-label={`Rated ${record.rating || 0} of 5`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    size={15}
                    className={n <= (record.rating || 0) ? 'star-filled' : 'star-empty'}
                    fill={n <= (record.rating || 0) ? 'currentColor' : 'none'}
                  />
                ))}
              </div>
              <span className="genre-chip">{record.genre}</span>
              <span className="mono-chip">{record.year}</span>
            </div>
          </div>

          {/* Embedded Music Player (Spotify / Apple Music / YouTube) */}
          <section className="drawer-section">
            <div className="stream-section-head">
              <h3 className="drawer-section-title">
                <Music2 size={13} className="inline-icon" /> Stream Album
              </h3>
              {streamEmbed && (
                <a
                  href={streamEmbed.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="stream-ext-pill"
                >
                  Open in {streamEmbed.provider}
                  <ExternalLink size={12} />
                </a>
              )}
            </div>

            {streamEmbed ? (
              <div className="stream-embed-frame">
                <iframe
                  key={streamEmbed.embedUrl}
                  src={streamEmbed.embedUrl}
                  title={`${record.title} on ${streamEmbed.provider}`}
                  width="100%"
                  height={streamEmbed.height}
                  frameBorder="0"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  loading="lazy"
                  sandbox={
                    streamEmbed.provider === 'Apple Music'
                      ? 'allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation'
                      : undefined
                  }
                />
              </div>
            ) : (
              <div className="stream-empty-box">
                <p>Paste a Spotify, Apple Music, or YouTube link to play this album here.</p>
                <div className="stream-empty-actions">
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => onEdit(record)}
                  >
                    <Link2 size={13} />
                    Add Streaming Link
                  </button>
                  <div className="stream-quick-find">
                    <span>Find on:</span>
                    <a href={searchLinks.spotify} target="_blank" rel="noopener noreferrer">
                      Spotify
                    </a>
                    <a href={searchLinks.appleMusic} target="_blank" rel="noopener noreferrer">
                      Apple Music
                    </a>
                    <a href={searchLinks.youtube} target="_blank" rel="noopener noreferrer">
                      YouTube
                    </a>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Pressing Details Grid */}
          <dl className="specs-grid">
            <div className="spec-item">
              <dt>Label</dt>
              <dd>{record.label || '—'}</dd>
            </div>
            <div className="spec-item">
              <dt>Format</dt>
              <dd>{record.format || 'LP · 33⅓ RPM'}</dd>
            </div>
            <div className="spec-item">
              <dt>Wax Color</dt>
              <dd className="spec-color">
                <span className="color-dot" style={{ background: colorInfo.swatch }} />
                {colorInfo.name}
              </dd>
            </div>
            <div className="spec-item">
              <dt>Condition</dt>
              <dd>
                Media <strong>{record.condition || 'NM'}</strong> · Sleeve{' '}
                <strong>{record.sleeveCondition || 'NM'}</strong>
              </dd>
            </div>
            <div className="spec-item">
              <dt>Spins Logged</dt>
              <dd className="mono">
                <Disc3 size={13} className="inline-icon" /> {record.playCount || 0}
              </dd>
            </div>
            <div className="spec-item">
              <dt>Last Spun</dt>
              <dd className="mono">{record.lastPlayed || 'Never'}</dd>
            </div>
          </dl>

          {/* Liner Notes */}
          {record.notes && (
            <section className="drawer-section">
              <h3 className="drawer-section-title">Pressing &amp; Liner Notes</h3>
              <p className="liner-notes">{record.notes}</p>
            </section>
          )}

          {/* Tracklist */}
          {sides.length > 0 && (
            <section className="drawer-section">
              <h3 className="drawer-section-title">Tracklist</h3>
              <div className="tracklist-sides">
                {sides.map((side) => (
                  <div key={side} className="tracklist-side">
                    <div className="side-heading">Side {side}</div>
                    <ol className="track-list">
                      {groupedTracks[side].map((track, i) => (
                        <li key={`${side}-${i}`} className="track-item">
                          <span className="track-num">{track.number || `${side}${i + 1}`}</span>
                          <span className="track-title">{track.title}</span>
                          <span className="track-dur">{track.duration || ''}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Danger Zone */}
          <div className="drawer-footer-danger">
            {!confirmDelete ? (
              <button
                type="button"
                className="btn btn--danger-ghost"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={14} />
                Remove from {record.status === 'wantlist' ? 'Wantlist' : 'Collection'}
              </button>
            ) : (
              <div className="confirm-delete-bar">
                <span>Remove this record permanently?</span>
                <div className="confirm-delete-btns">
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn--danger btn--sm"
                    onClick={() => onDelete(record.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
