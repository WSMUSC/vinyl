import { useEffect, useState } from 'react';
import {
  ExternalLink,
  ImagePlus,
  Link2,
  Loader2,
  Music2,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import SleeveArtwork from './SleeveArtwork';
import VinylDisc from './VinylDisc';
import {
  ART_STYLES,
  CONDITION_OPTIONS,
  FORMAT_OPTIONS,
  GENRE_SUGGESTIONS,
  VINYL_COLORS,
  pickDeterministicArtStyle,
  pickDeterministicPalette,
} from '../utils/vinylThemes';
import { compressImageFile } from '../utils/storage';
import { parseStreamEmbed } from '../utils/streamEmbed';
import {
  fetchAlbumDetails,
  searchAppleMusicAlbums,
} from '../utils/appleMusicSearch';
import { extractCoverColors } from '../utils/extractCoverColors';
import { findYouTubeAlbumUrl } from '../utils/youtubeLookup';

function createEmptyRecord(defaultStatus = 'owned') {
  return {
    title: '',
    artist: '',
    year: new Date().getFullYear(),
    genre: 'Jazz',
    label: '',
    catalogNumber: '',
    format: 'LP · 33⅓ RPM',
    vinylColor: 'auto',
    condition: 'NM',
    sleeveCondition: 'NM',
    rating: 4,
    favorite: false,
    status: defaultStatus,
    playCount: 0,
    lastPlayed: '',
    coverUrl: '',
    vinylImageUrl: '',
    streamUrl: '',
    artStyle: 'bluenote',
    palette: ['#16273d', '#3c6e9c', '#e8d8be'],
    notes: '',
    tracks: [
      { side: 'A', number: 'A1', title: '', duration: '' },
      { side: 'B', number: 'B1', title: '', duration: '' },
    ],
  };
}

export default function RecordModal({
  isOpen,
  initialRecord,
  defaultStatus = 'owned',
  onClose,
  onSave,
}) {
  const [form, setForm] = useState(() => createEmptyRecord(defaultStatus));
  const [uploadError, setUploadError] = useState('');

  // Apple Music auto-fill search state
  const [amQuery, setAmQuery] = useState('');
  const [amResults, setAmResults] = useState([]);
  const [amSearching, setAmSearching] = useState(false);
  const [amFillingId, setAmFillingId] = useState(null);
  const [amError, setAmError] = useState('');
  const [ytFinding, setYtFinding] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setUploadError('');
    setAmQuery('');
    setAmResults([]);
    setAmError('');
    setAmSearching(false);
    setAmFillingId(null);
    setYtFinding(false);
    if (initialRecord) {
      setForm({
        ...createEmptyRecord(initialRecord.status),
        ...initialRecord,
        tracks:
          initialRecord.tracks && initialRecord.tracks.length > 0
            ? initialRecord.tracks.map((t) => ({ ...t }))
            : [{ side: 'A', number: 'A1', title: '', duration: '' }],
      });
    } else {
      setForm(createEmptyRecord(defaultStatus));
    }
  }, [isOpen, initialRecord, defaultStatus]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !form.coverUrl) return undefined;
    let cancelled = false;
    extractCoverColors(form.coverUrl, `${form.artist}-${form.title}`).then((palette) => {
      if (!cancelled) {
        setForm((prev) => ({ ...prev, palette }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, form.coverUrl]);

  if (!isOpen) return null;

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleAppleMusicSearch = async () => {
    const q = amQuery.trim();
    if (!q) return;
    setAmSearching(true);
    setAmError('');
    try {
      const results = await searchAppleMusicAlbums(q);
      setAmResults(results);
      if (results.length === 0) {
        setAmError('No matching albums found on Apple Music.');
      }
    } catch (err) {
      setAmError(err.message || 'Could not search Apple Music.');
    } finally {
      setAmSearching(false);
    }
  };

  const handleSelectAppleMusicAlbum = async (album) => {
    setAmFillingId(album.collectionId);
    setAmError('');
    // Fill immediate fields right away while tracks load
    setForm((prev) => ({
      ...prev,
      title: album.title || prev.title,
      artist: album.artist || prev.artist,
      year: album.year || prev.year,
      genre: album.genre || prev.genre,
      label: album.label || prev.label,
      coverUrl: album.coverUrl || prev.coverUrl,
      streamUrl: album.streamUrl || prev.streamUrl,
    }));
    try {
      const [details, ytUrl] = await Promise.all([
        fetchAlbumDetails(album),
        findYouTubeAlbumUrl(album.artist, album.title).catch(() => ''),
      ]);
      setForm((prev) => ({
        ...prev,
        year: details.year || prev.year,
        genre: details.genre || prev.genre,
        label: details.label || prev.label,
        streamUrl: ytUrl || album.streamUrl || prev.streamUrl,
        tracks: details.tracks && details.tracks.length > 0 ? details.tracks : prev.tracks,
      }));
      setAmResults([]);
    } catch (err) {
      setAmError(err.message || 'Filled album details, but could not load tracklist.');
    } finally {
      setAmFillingId(null);
    }
  };

  const handleAutoFindYouTube = async () => {
    if (!form.title.trim() && !form.artist.trim()) return;
    setYtFinding(true);
    setAmError('');
    try {
      const ytUrl = await findYouTubeAlbumUrl(form.artist, form.title);
      if (ytUrl) {
        updateField('streamUrl', ytUrl);
      } else {
        setAmError('Could not find a matching YouTube album automatically.');
      }
    } catch {
      setAmError('Could not reach YouTube search right now.');
    } finally {
      setYtFinding(false);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    try {
      const dataUrl = await compressImageFile(file);
      updateField('coverUrl', dataUrl);
    } catch (err) {
      setUploadError(err.message || 'Could not process that image.');
    }
  };

  const handleVinylPhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    try {
      const dataUrl = await compressImageFile(file);
      updateField('vinylImageUrl', dataUrl);
    } catch (err) {
      setUploadError(err.message || 'Could not process that vinyl photo.');
    }
  };

  const updateTrack = (index, key, value) => {
    setForm((prev) => {
      const next = prev.tracks.map((t, i) => (i === index ? { ...t, [key]: value } : t));
      return { ...prev, tracks: next };
    });
  };

  const addTrack = () => {
    setForm((prev) => {
      const lastSide = prev.tracks[prev.tracks.length - 1]?.side || 'A';
      const countOnSide = prev.tracks.filter((t) => t.side === lastSide).length + 1;
      return {
        ...prev,
        tracks: [
          ...prev.tracks,
          { side: lastSide, number: `${lastSide}${countOnSide}`, title: '', duration: '' },
        ],
      };
    });
  };

  const removeTrack = (index) => {
    setForm((prev) => ({
      ...prev,
      tracks: prev.tracks.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.artist.trim()) return;

    const cleanTracks = form.tracks
      .filter((t) => t.title.trim().length > 0)
      .map((t, idx) => ({
        side: (t.side || 'A').toUpperCase(),
        number: t.number?.trim() || `${(t.side || 'A').toUpperCase()}${idx + 1}`,
        title: t.title.trim(),
        duration: t.duration?.trim() || '',
      }));

    const seed = `${form.artist.trim()}-${form.title.trim()}`;
    const saved = {
      ...form,
      id: initialRecord?.id || `rec-${Date.now()}`,
      title: form.title.trim(),
      artist: form.artist.trim(),
      year: Number(form.year) || new Date().getFullYear(),
      genre: form.genre.trim() || 'Other',
      label: form.label.trim(),
      catalogNumber: form.catalogNumber.trim(),
      vinylImageUrl: form.vinylImageUrl.trim(),
      streamUrl: form.streamUrl.trim(),
      notes: form.notes.trim(),
      addedAt: initialRecord?.addedAt || new Date().toISOString().slice(0, 10),
      palette:
        Array.isArray(form.palette) && form.palette.length === 3
          ? form.palette
          : pickDeterministicPalette(seed),
      artStyle: form.artStyle || pickDeterministicArtStyle(seed),
      tracks: cleanTracks,
    };

    onSave(saved);
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="record-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <header className="modal-header">
          <h2 id="modal-title">
            {initialRecord ? 'Edit Vinyl Record' : 'Add Record to Crate'}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </header>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="modal-body">
            {/* Apple Music Quick Auto-Fill */}
            <div className="am-lookup-box">
              <div className="am-lookup-head">
                <Music2 size={14} className="inline-icon" />
                <span>Auto-fill Album</span>
                <span className="am-lookup-sub">
                  Pulls cover art, tracklist &amp; full-length YouTube album player
                </span>
              </div>
              <div className="am-lookup-bar">
                <div className="am-input-wrap">
                  <Search size={14} className="am-search-icon" />
                  <input
                    type="text"
                    placeholder="Search album or artist (e.g. Stevie Wonder Songs in the Key of Life)"
                    value={amQuery}
                    onChange={(e) => setAmQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAppleMusicSearch();
                      }
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={handleAppleMusicSearch}
                  disabled={amSearching || !amQuery.trim()}
                >
                  {amSearching ? <Loader2 size={14} className="spin-slow" /> : 'Search'}
                </button>
              </div>

              {amError && <p className="form-error">{amError}</p>}

              {amResults.length > 0 && (
                <div className="am-results-list" role="listbox" aria-label="Apple Music matches">
                  {amResults.map((album) => (
                    <button
                      key={album.collectionId}
                      type="button"
                      className="am-result-item"
                      disabled={amFillingId !== null}
                      onClick={() => handleSelectAppleMusicAlbum(album)}
                    >
                      <img src={album.thumbUrl} alt="" className="am-result-thumb" />
                      <div className="am-result-info">
                        <div className="am-result-title">{album.title}</div>
                        <div className="am-result-sub">
                          {[album.artist, album.source === 'itunes' ? album.year : null, album.genre]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                      <span className="am-result-cta">
                        {amFillingId === album.collectionId ? (
                          <Loader2 size={14} className="spin-slow" />
                        ) : (
                          'Use'
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Top section: Preview + Core fields */}
            <div className="modal-top-grid">
              <div className="modal-preview-col">
                <div className="modal-preview-stage">
                  <div className="modal-disc-peek">
                    <VinylDisc
                      record={{
                        ...form,
                        title: form.title || 'Album Title',
                        artist: form.artist || 'Artist Name',
                      }}
                      size="sm"
                    />
                  </div>
                  <div className="modal-sleeve-preview">
                    <SleeveArtwork
                      record={{
                        ...form,
                        title: form.title || 'Album Title',
                        artist: form.artist || 'Artist Name',
                      }}
                    />
                  </div>
                </div>

                <label className="upload-btn">
                  <ImagePlus size={15} />
                  Upload Cover Photo
                  <input type="file" accept="image/*" onChange={handleImageUpload} hidden />
                </label>

                {form.coverUrl && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => updateField('coverUrl', '')}
                  >
                    Use Vintage Sleeve Art
                  </button>
                )}

                {!form.coverUrl && (
                  <div className="field-group">
                    <label htmlFor="artStyle">Sleeve Art Style</label>
                    <select
                      id="artStyle"
                      value={form.artStyle}
                      onChange={(e) => updateField('artStyle', e.target.value)}
                    >
                      {ART_STYLES.map((style) => (
                        <option key={style} value={style}>
                          {style.charAt(0).toUpperCase() + style.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {uploadError && <p className="form-error">{uploadError}</p>}
              </div>

              <div className="modal-fields-col">
                <div className="field-row two-col">
                  <div className="field-group">
                    <label htmlFor="rec-title">Album Title *</label>
                    <input
                      id="rec-title"
                      type="text"
                      required
                      placeholder="e.g. Kind of Blue"
                      value={form.title}
                      onChange={(e) => updateField('title', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="rec-artist">Artist *</label>
                    <input
                      id="rec-artist"
                      type="text"
                      required
                      placeholder="e.g. Miles Davis"
                      value={form.artist}
                      onChange={(e) => updateField('artist', e.target.value)}
                    />
                  </div>
                </div>

                <div className="field-row three-col">
                  <div className="field-group">
                    <label htmlFor="rec-year">Year</label>
                    <input
                      id="rec-year"
                      type="number"
                      min="1900"
                      max="2099"
                      value={form.year}
                      onChange={(e) => updateField('year', e.target.value)}
                    />
                  </div>

                  <div className="field-group">
                    <label htmlFor="rec-genre">Genre</label>
                    <input
                      id="rec-genre"
                      type="text"
                      list="genre-list"
                      placeholder="Jazz, Soul, Indie..."
                      value={form.genre}
                      onChange={(e) => updateField('genre', e.target.value)}
                    />
                    <datalist id="genre-list">
                      {GENRE_SUGGESTIONS.map((g) => (
                        <option key={g} value={g} />
                      ))}
                    </datalist>
                  </div>

                  <div className="field-group">
                    <label htmlFor="rec-status">Shelf</label>
                    <select
                      id="rec-status"
                      value={form.status}
                      onChange={(e) => updateField('status', e.target.value)}
                    >
                      <option value="owned">In Collection</option>
                      <option value="wantlist">Wantlist</option>
                    </select>
                  </div>
                </div>

                <div className="field-row three-col">
                  <div className="field-group">
                    <label htmlFor="rec-label">Record Label</label>
                    <input
                      id="rec-label"
                      type="text"
                      placeholder="e.g. Blue Note"
                      value={form.label}
                      onChange={(e) => updateField('label', e.target.value)}
                    />
                  </div>

                  <div className="field-group">
                    <label htmlFor="rec-cat">Catalog #</label>
                    <input
                      id="rec-cat"
                      type="text"
                      placeholder="e.g. BLP 4003"
                      value={form.catalogNumber}
                      onChange={(e) => updateField('catalogNumber', e.target.value)}
                    />
                  </div>

                  <div className="field-group">
                    <label htmlFor="rec-format">Format</label>
                    <select
                      id="rec-format"
                      value={form.format}
                      onChange={(e) => updateField('format', e.target.value)}
                    >
                      {FORMAT_OPTIONS.map((fmt) => (
                        <option key={fmt} value={fmt}>
                          {fmt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="field-group">
                  <label htmlFor="rec-cover-url">Cover Image URL (optional)</label>
                  <input
                    id="rec-cover-url"
                    type="url"
                    placeholder="https://... (or upload a photo on the left)"
                    value={form.coverUrl.startsWith('data:') ? '' : form.coverUrl}
                    onChange={(e) => updateField('coverUrl', e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <div className="vinyl-color-head">
                    <label htmlFor="rec-stream-url">
                      <Link2 size={12} className="inline-icon" /> Streaming Link — YouTube, Apple Music, or Spotify
                    </label>
                    {(form.title.trim() || form.artist.trim()) && (
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={handleAutoFindYouTube}
                        disabled={ytFinding}
                      >
                        {ytFinding ? <Loader2 size={12} className="spin-slow" /> : 'Auto-find YouTube'}
                      </button>
                    )}
                  </div>
                  <input
                    id="rec-stream-url"
                    type="url"
                    placeholder="Auto-filled with YouTube full album, or paste Apple Music / Spotify URL"
                    value={form.streamUrl}
                    onChange={(e) => updateField('streamUrl', e.target.value)}
                  />
                  {form.streamUrl.trim() && (
                    <span
                      className={`stream-hint ${
                        parseStreamEmbed(form.streamUrl) ? 'is-valid' : 'is-invalid'
                      }`}
                    >
                      {parseStreamEmbed(form.streamUrl)
                        ? `✓ ${parseStreamEmbed(form.streamUrl).provider} ${
                            parseStreamEmbed(form.streamUrl).type
                          } detected — ready to play in drawer`
                        : 'Paste a Spotify, Apple Music, or YouTube album, track, or video URL'}
                    </span>
                  )}
                </div>

                <div className="field-row three-col">
                  <div className="field-group">
                    <label htmlFor="rec-cond">Media Grade</label>
                    <select
                      id="rec-cond"
                      value={form.condition}
                      onChange={(e) => updateField('condition', e.target.value)}
                    >
                      {CONDITION_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field-group">
                    <label htmlFor="rec-sleeve-cond">Sleeve Grade</label>
                    <select
                      id="rec-sleeve-cond"
                      value={form.sleeveCondition}
                      onChange={(e) => updateField('sleeveCondition', e.target.value)}
                    >
                      {CONDITION_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field-group">
                    <label>Rating</label>
                    <div className="rating-picker">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          className={`star-pick-btn ${n <= form.rating ? 'is-on' : ''}`}
                          onClick={() => updateField('rating', n)}
                          aria-label={`Rate ${n} stars`}
                        >
                          <Star size={16} fill={n <= form.rating ? 'currentColor' : 'none'} />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="field-group">
                  <div className="vinyl-color-head">
                    <label>Physical Vinyl Appearance</label>
                    {(form.title.trim() || form.artist.trim()) && (
                      <div className="vinyl-lookup-links">
                        <a
                          href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(
                            `${form.artist} ${form.title} vinyl record`,
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="discogs-lookup-link"
                        >
                          Photos
                          <ExternalLink size={11} />
                        </a>
                        <a
                          href={`https://www.discogs.com/search/?q=${encodeURIComponent(
                            `${form.artist} ${form.title}`.trim(),
                          )}&format_exact=Vinyl&type=release`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="discogs-lookup-link"
                        >
                          Discogs
                          <ExternalLink size={11} />
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Custom Physical Vinyl Photo (Camera / Photo Library / URL) */}
                  <div className="vinyl-photo-row">
                    <label className="btn btn--secondary btn--sm vinyl-photo-upload">
                      <ImagePlus size={14} />
                      <span>{form.vinylImageUrl ? 'Change Vinyl Photo' : 'Upload Vinyl Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleVinylPhotoUpload}
                        hidden
                      />
                    </label>
                    <input
                      type="url"
                      placeholder="Or paste real vinyl image URL..."
                      value={form.vinylImageUrl.startsWith('data:') ? '' : form.vinylImageUrl}
                      onChange={(e) => updateField('vinylImageUrl', e.target.value)}
                      className="vinyl-photo-url"
                    />
                    {form.vinylImageUrl && (
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => updateField('vinylImageUrl', '')}
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="color-swatches">
                    {Object.entries(VINYL_COLORS).map(([key, info]) => (
                      <button
                        key={key}
                        type="button"
                        className={`swatch-btn ${
                          !form.vinylImageUrl && form.vinylColor === key ? 'is-active' : ''
                        }`}
                        onClick={() => {
                          updateField('vinylImageUrl', '');
                          updateField('vinylColor', key);
                        }}
                        title={info.name}
                      >
                        <span className="swatch-circle" style={{ background: info.swatch }} />
                        <span>{info.short || info.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Notes */}
            <div className="field-group">
              <label htmlFor="rec-notes">Pressing &amp; Liner Notes</label>
              <textarea
                id="rec-notes"
                rows={2}
                placeholder="Matrix runout, reissue details, where you found it, sound impressions..."
                value={form.notes}
                onChange={(e) => updateField('notes', e.target.value)}
              />
            </div>

            {/* Tracklist Editor */}
            <div className="field-group">
              <div className="track-editor-head">
                <label>Tracklist</label>
                <button type="button" className="btn btn--ghost btn--sm" onClick={addTrack}>
                  <Plus size={14} />
                  Add Track
                </button>
              </div>
              <div className="track-editor-list">
                {form.tracks.map((track, idx) => (
                  <div key={idx} className="track-editor-row">
                    <select
                      aria-label="Side"
                      value={track.side}
                      onChange={(e) => updateTrack(idx, 'side', e.target.value)}
                      className="track-side-select"
                    >
                      <option value="A">Side A</option>
                      <option value="B">Side B</option>
                      <option value="C">Side C</option>
                      <option value="D">Side D</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Track title"
                      value={track.title}
                      onChange={(e) => updateTrack(idx, 'title', e.target.value)}
                      className="track-title-input"
                    />
                    <input
                      type="text"
                      placeholder="4:12"
                      value={track.duration}
                      onChange={(e) => updateTrack(idx, 'duration', e.target.value)}
                      className="track-dur-input"
                    />
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => removeTrack(idx)}
                      aria-label="Remove track"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <footer className="modal-footer">
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={amFillingId !== null}
            >
              {amFillingId !== null
                ? 'Loading tracks...'
                : initialRecord
                  ? 'Save Changes'
                  : 'Add to Collection'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
