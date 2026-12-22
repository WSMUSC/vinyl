import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Disc3,
  Edit3,
  ExternalLink,
  Heart,
  Maximize2,
  Minimize2,
  Music2,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import SleeveArtwork from './SleeveArtwork';
import VinylDisc from './VinylDisc';
import LyricsPanel from './LyricsPanel';
import { VINYL_COLORS } from '../utils/vinylThemes';
import { buildSearchLinks, parseStreamEmbed } from '../utils/streamEmbed';
import { lookupTrackPreviewUrl } from '../utils/appleMusicSearch';

function parseDurationSec(durStr) {
  if (!durStr || typeof durStr !== 'string') return 210;
  const parts = durStr.trim().split(':').map(Number);
  if (parts.length === 2 && !parts.some(Number.isNaN)) {
    return Math.max(30, parts[0] * 60 + parts[1]);
  }
  return 210;
}

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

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
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [selectedTrackIndex, setSelectedTrackIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [lyricOffset, setLyricOffset] = useState(0);
  const [activeLyricLine, setActiveLyricLine] = useState('');
  const [audioLoading, setAudioLoading] = useState(false);

  const scrollRef = useRef(null);
  const audioRef = useRef(null);
  const previewCacheRef = useRef({});
  const isSpinningRef = useRef(isSpinning);
  isSpinningRef.current = isSpinning;

  const tracks = useMemo(() => record?.tracks || [], [record?.tracks]);
  const activeTrack = tracks[selectedTrackIndex] || tracks[0] || null;

  // Stop audio cleanly on record switch or drawer close
  const stopAudio = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
    }
  }, []);

  // Load and play a specific track's audio preview natively
  const playTrackAudio = useCallback(
    async (track, startAtSec = 0) => {
      const audio = audioRef.current;
      if (!audio || !record) return;

      const trackTitle = track?.title || record.title;
      const cacheKey = `${record.id}::${trackTitle}`;
      let url = track?.previewUrl || previewCacheRef.current[cacheKey] || '';

      if (!url) {
        setAudioLoading(true);
        try {
          url = await lookupTrackPreviewUrl(record.artist, trackTitle);
          if (url) previewCacheRef.current[cacheKey] = url;
        } finally {
          setAudioLoading(false);
        }
      }

      if (!url || !isSpinningRef.current) return;

      try {
        if (audio.src !== url) {
          audio.src = url;
          audio.load();
        }
        if (startAtSec > 0 && Number.isFinite(audio.duration) && startAtSec < audio.duration) {
          audio.currentTime = startAtSec;
        } else if (startAtSec === 0) {
          audio.currentTime = 0;
        }
        await audio.play();
      } catch {
        // Browser may require a direct user gesture on first autoSpin; visual spin continues
      }
    },
    [record],
  );

  // Reset state when record changes
  useEffect(() => {
    stopAudio();
    setIsSpinning(autoSpin);
    setIsFullScreen(false);
    setConfirmDelete(false);
    setSelectedTrackIndex(0);
    setElapsed(0);
    setLyricOffset(0);
    setActiveLyricLine('');
    if (scrollRef.current) scrollRef.current.scrollTop = 0;

    if (autoSpin && record) {
      const firstTrack = record.tracks?.[0] || null;
      playTrackAudio(firstTrack, 0);
    }
    return () => stopAudio();
  }, [record?.id, autoSpin]);

  // Fallback gentle timer when spinning a track that has no audio preview (or while audio is loading)
  useEffect(() => {
    if (!isSpinning) return undefined;
    const id = setInterval(() => {
      const audio = audioRef.current;
      if (audio && !audio.paused && !Number.isNaN(audio.currentTime)) {
        setElapsed(audio.currentTime);
      } else {
        setElapsed((prev) => prev + 0.15);
      }
    }, 150);
    return () => clearInterval(id);
  }, [isSpinning]);

  useEffect(() => {
    if (!record) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isFullScreen) {
          setIsFullScreen(false);
        } else {
          stopAudio();
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [record, onClose, isFullScreen, stopAudio]);

  // Calculate exact needle angle across the active side's grooves (21.5deg outer -> 36.5deg inner)
  const { activeSide, needleAngle } = useMemo(() => {
    if (!isSpinning) {
      return { activeSide: activeTrack?.side || 'A', needleAngle: -6 };
    }
    if (tracks.length === 0 || !activeTrack) {
      const progress = Math.min(1, elapsed / 1200);
      return { activeSide: 'A', needleAngle: 21.5 + progress * 15 };
    }

    const side = (activeTrack.side || 'A').toUpperCase();
    const sideTracks = tracks.filter((t) => (t.side || 'A').toUpperCase() === side);
    const durations = sideTracks.map((t) => parseDurationSec(t.duration));
    const totalSideSec = durations.reduce((a, b) => a + b, 0) || 1200;
    const indexInSide = Math.max(0, sideTracks.indexOf(activeTrack));
    const priorSec = durations.slice(0, indexInSide).reduce((a, b) => a + b, 0);
    const currentTrackDur = durations[indexInSide] || 210;
    const currentPosSec = priorSec + Math.min(elapsed, currentTrackDur);
    const progress = Math.min(1, Math.max(0, currentPosSec / totalSideSec));

    return {
      activeSide: side,
      needleAngle: 21.5 + progress * 15,
    };
  }, [isSpinning, tracks, activeTrack, elapsed]);

  if (!record) return null;

  const colorInfo = VINYL_COLORS[record.vinylColor] || VINYL_COLORS.black;
  const streamEmbed = parseStreamEmbed(record.streamUrl);
  const searchLinks = buildSearchLinks(record.artist, record.title);
  const openHref = streamEmbed ? streamEmbed.externalUrl : searchLinks.appleMusic;

  const groupedTracks = tracks.reduce((acc, track) => {
    const side = (track.side || 'A').toUpperCase();
    if (!acc[side]) acc[side] = [];
    acc[side].push(track);
    return acc;
  }, {});
  const sides = Object.keys(groupedTracks).sort();

  const handleCloseDrawer = () => {
    stopAudio();
    setIsSpinning(false);
    onClose();
  };

  // Drop needle = spin + play audio simultaneously; Lift needle = stop both simultaneously
  const handleToggleSpin = () => {
    if (isSpinning) {
      setIsSpinning(false);
      stopAudio();
    } else {
      setIsSpinning(true);
      isSpinningRef.current = true;
      if (record.status !== 'wantlist') {
        onLogSpin(record.id);
      }
      playTrackAudio(activeTrack, elapsed);
    }
  };

  // Switching track moves needle to that track's groove and plays immediately if spinning
  const handleSelectTrackIndex = (nextIdx) => {
    setSelectedTrackIndex(nextIdx);
    setElapsed(0);
    setLyricOffset(0);
    const nextTrack = tracks[nextIdx] || null;
    if (isSpinning) {
      playTrackAudio(nextTrack, 0);
    } else {
      stopAudio();
    }
  };

  // Tapping any lyric line locks the lyric offset to what you currently hear
  // (works even when a 30-second preview starts mid-song!)
  const handleSeekLyrics = (lineTimeSec) => {
    if (!isSpinning) {
      setIsSpinning(true);
      isSpinningRef.current = true;
      setElapsed(0);
      setLyricOffset(lineTimeSec);
      playTrackAudio(activeTrack, 0);
      return;
    }
    const audio = audioRef.current;
    const currentAudioPos =
      audio && !audio.paused && !Number.isNaN(audio.currentTime) ? audio.currentTime : elapsed;
    setLyricOffset(lineTimeSec - currentAudioPos);
  };

  // Auto-advance to the next track when audio finishes
  const handleAudioEnded = () => {
    if (selectedTrackIndex + 1 < tracks.length) {
      const nextIdx = selectedTrackIndex + 1;
      setSelectedTrackIndex(nextIdx);
      setElapsed(0);
      setLyricOffset(0);
      playTrackAudio(tracks[nextIdx], 0);
    } else {
      setIsSpinning(false);
      setElapsed(0);
      setLyricOffset(0);
    }
  };

  return (
    <div className="drawer-backdrop" onClick={handleCloseDrawer} role="presentation">
      {/* Hidden native turntable audio element synced to needle & lyrics */}
      <audio
        ref={audioRef}
        playsInline
        onTimeUpdate={(e) => setElapsed(e.currentTarget.currentTime)}
        onEnded={handleAudioEnded}
      />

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
              onClick={handleCloseDrawer}
              aria-label="Close drawer"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="drawer-scroll" ref={scrollRef}>
          {/* Interactive Turntable Platter */}
          <div className="turntable-stage">
            <div className="turntable-plinth">
              <div className="turntable-sleeve-mini">
                <SleeveArtwork record={record} showLabelText={false} />
              </div>

              <button
                type="button"
                className="turntable-platter turntable-platter-btn"
                onClick={() => setIsFullScreen(true)}
                aria-label="Open full-screen vinyl player"
                title="Open full-screen vinyl player"
              >
                <VinylDisc record={record} spinning={isSpinning} size="lg" />
              </button>

              <button
                type="button"
                className="turntable-expand-btn"
                onClick={() => setIsFullScreen(true)}
                aria-label="Full-screen vinyl player"
                title="Full-screen vinyl player"
              >
                <Maximize2 size={14} />
              </button>

              <div
                className={`tonearm ${isSpinning ? 'is-playing' : ''}`}
                style={{ '--needle-angle': `${needleAngle.toFixed(2)}deg` }}
                aria-hidden="true"
              >
                <div className="tonearm-base" />
                <div className="tonearm-rod" />
                <div className="tonearm-headshell" />
              </div>

              <div className="turntable-status-led">
                <span className={`led-dot ${isSpinning ? 'is-on' : ''}`} />
                <span className="mono-label">
                  {audioLoading
                    ? 'LOADING…'
                    : isSpinning
                      ? `SIDE ${activeSide} · 33⅓ RPM`
                      : 'STANDBY'}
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
                {isSpinning ? 'Lift Needle' : 'Drop Needle & Play'}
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

          {/* Title, Rating & Quick Apple Music Link */}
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
              <a
                href={openHref}
                target="_blank"
                rel="noopener noreferrer"
                className="stream-ext-pill"
              >
                <Music2 size={12} />
                {streamEmbed ? `Open in ${streamEmbed.provider}` : 'Apple Music'}
                <ExternalLink size={11} />
              </a>
            </div>
          </div>

          {/* Automatic Synced Lyrics (synced directly to turntable audio) */}
          <LyricsPanel
            record={record}
            selectedTrackIndex={selectedTrackIndex}
            onSelectTrackIndex={handleSelectTrackIndex}
            elapsed={Math.max(0, elapsed + lyricOffset)}
            onSeek={handleSeekLyrics}
            onActiveLineChange={setActiveLyricLine}
          />

          {/* Embedded Apple Music Player (when linked) */}
          {streamEmbed && (
            <section className="drawer-section">
              <div className="stream-embed-frame">
                <iframe
                  key={streamEmbed.embedUrl}
                  src={streamEmbed.embedUrl}
                  title={`${record.title} on ${streamEmbed.provider}`}
                  width="100%"
                  height={streamEmbed.height}
                  frameBorder="0"
                  allow="autoplay *; encrypted-media *; fullscreen *; clipboard-write"
                  loading="lazy"
                />
              </div>
            </section>
          )}

          {/* Tracklist (only shown when there is no embedded Music frame) */}
          {!streamEmbed && sides.length > 0 && (
            <section className="drawer-section">
              <h3 className="drawer-section-title">Tracklist</h3>
              <div className="tracklist-sides">
                {sides.map((side) => (
                  <div key={side} className="tracklist-side">
                    <div className="side-heading">Side {side}</div>
                    <ol className="track-list">
                      {groupedTracks[side].map((track, i) => {
                        const globalIdx = tracks.indexOf(track);
                        const isCurrent = globalIdx === selectedTrackIndex;
                        return (
                          <li
                            key={`${side}-${i}`}
                            className={`track-item track-item--clickable ${
                              isCurrent ? 'is-current' : ''
                            }`}
                            onClick={() => {
                              setSelectedTrackIndex(globalIdx);
                              setElapsed(0);
                              setIsSpinning(true);
                              isSpinningRef.current = true;
                              playTrackAudio(track, 0);
                            }}
                          >
                            <span className="track-num">{track.number || `${side}${i + 1}`}</span>
                            <span className="track-title">{track.title}</span>
                            <span className="track-dur">{track.duration || ''}</span>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                ))}
              </div>
            </section>
          )}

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
                    onClick={() => {
                      stopAudio();
                      onDelete(record.id);
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Full-Screen Vinyl Player Overlay */}
      {isFullScreen && (
        <div
          className="fs-player"
          style={{
            '--fs-glow':
              Array.isArray(record.palette) && record.palette[1]
                ? record.palette[1]
                : '#d99b52',
          }}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label={`Full-screen vinyl player for ${record.title}`}
        >
          <header className="fs-topbar">
            <div className="fs-status">
              <span className={`led-dot ${isSpinning ? 'is-on' : ''}`} />
              <span className="mono-label">
                {audioLoading
                  ? 'LOADING…'
                  : isSpinning
                    ? `SIDE ${activeSide} · 33⅓ RPM`
                    : 'STANDBY'}
              </span>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setIsFullScreen(false)}
              aria-label="Exit full-screen vinyl player"
              title="Exit full screen"
            >
              <Minimize2 size={17} />
            </button>
          </header>

          <div className="fs-turntable-stage">
            <button
              type="button"
              className="fs-platter"
              onClick={handleToggleSpin}
              aria-label={isSpinning ? 'Lift needle and pause' : 'Drop needle and play'}
              title={isSpinning ? 'Tap to lift needle & pause' : 'Tap to drop needle & play'}
            >
              <VinylDisc record={record} spinning={isSpinning} size="lg" />
            </button>

            <div
              className={`fs-tonearm ${isSpinning ? 'is-playing' : ''}`}
              style={{ '--needle-angle': `${needleAngle.toFixed(2)}deg` }}
              aria-hidden="true"
            >
              <div className="fs-tonearm-base" />
              <div className="fs-tonearm-rod" />
              <div className="fs-tonearm-headshell" />
            </div>
          </div>

          <footer className="fs-footer">
            {activeLyricLine && isSpinning && (
              <p className="fs-live-lyric">{activeLyricLine}</p>
            )}

            <div className="fs-track-info">
              {activeTrack ? (
                <>
                  <div className="fs-track-kicker">
                    <span className="mono">{activeTrack.number || `Side ${activeSide}`}</span>
                    {activeTrack.duration && (
                      <>
                        <span>·</span>
                        <span className="mono">
                          {formatClock(elapsed)} / {activeTrack.duration}
                        </span>
                      </>
                    )}
                    <span>·</span>
                    <span>
                      Track {selectedTrackIndex + 1} of {tracks.length}
                    </span>
                  </div>
                  <h2 className="fs-title">{activeTrack.title}</h2>
                  <p className="fs-artist">
                    {record.artist} · {record.title}
                    {record.year ? ` (${record.year})` : ''}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="fs-title">{record.title}</h2>
                  <p className="fs-artist">
                    {record.artist}
                    {record.year ? ` · ${record.year}` : ''}
                  </p>
                </>
              )}
            </div>

            {tracks.length > 0 && (
              <div className="fs-track-nav">
                <button
                  type="button"
                  className="icon-btn"
                  disabled={selectedTrackIndex <= 0}
                  onClick={() => handleSelectTrackIndex(Math.max(0, selectedTrackIndex - 1))}
                  aria-label="Previous track"
                >
                  <SkipBack size={15} />
                </button>
                <select
                  aria-label="Select track"
                  className="fs-track-select"
                  value={selectedTrackIndex}
                  onChange={(e) => handleSelectTrackIndex(Number(e.target.value))}
                >
                  {tracks.map((t, i) => (
                    <option key={i} value={i}>
                      {t.number ? `${t.number} · ` : `${i + 1}. `}
                      {t.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={selectedTrackIndex >= tracks.length - 1}
                  onClick={() =>
                    handleSelectTrackIndex(Math.min(tracks.length - 1, selectedTrackIndex + 1))
                  }
                  aria-label="Next track"
                >
                  <SkipForward size={15} />
                </button>
              </div>
            )}

            <div className="fs-actions">
              <button
                type="button"
                className={`btn ${isSpinning ? 'btn--secondary' : 'btn--primary'}`}
                onClick={handleToggleSpin}
              >
                {isSpinning ? <Pause size={15} /> : <Play size={15} />}
                {isSpinning ? 'Lift Needle' : 'Drop Needle & Play'}
              </button>
              <a
                href={openHref}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--ghost"
              >
                <Music2 size={15} />
                {streamEmbed ? `Open in ${streamEmbed.provider}` : 'Apple Music'}
              </a>
            </div>
          </footer>
        </div>
      )}
    </div>
  );
}
