import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Disc3,
  ImagePlus,
  KeyRound,
  Loader2,
  Plus,
  ScanBarcode,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import SleeveArtwork from './SleeveArtwork';
import VinylDisc from './VinylDisc';
import BarcodeScannerModal from './BarcodeScannerModal';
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
import {
  fetchDiscogsReleaseDetails,
  getDiscogsToken,
  saveDiscogsToken,
  searchDiscogsByBarcode,
  searchDiscogsVinyl,
} from '../utils/discogsSearch';

function createEmptyRecord(defaultStatus = 'owned') {
  return {
    title: '',
    artist: '',
    year: new Date().getFullYear(),
    genre: '',
    label: '',
    edition: '',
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
    backCoverUrl: '',
    vinylImageUrl: '',
    vinylImageUrlB: '',
    streamUrl: '',
    artStyle: 'bluenote',
    palette: ['#16273d', '#3c6e9c', '#e8d8be'],
    notes: '',
    tracks: [],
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
  const [showMore, setShowMore] = useState(false);

  // Apple Music auto-fill search state
  const [amQuery, setAmQuery] = useState('');
  const [amResults, setAmResults] = useState([]);
  const [amLimit, setAmLimit] = useState(15);
  const [amSearching, setAmSearching] = useState(false);
  const [amFillingId, setAmFillingId] = useState(null);
  const [amError, setAmError] = useState('');

  // Discogs real pressing lookup state
  const [discogsOpen, setDiscogsOpen] = useState(false);
  const [discogsQuery, setDiscogsQuery] = useState('');
  const [discogsToken, setDiscogsTokenState] = useState(() => getDiscogsToken());
  const [discogsTokenInput, setDiscogsTokenInput] = useState(() => getDiscogsToken());
  const [discogsResults, setDiscogsResults] = useState([]);
  const [discogsPage, setDiscogsPage] = useState(1);
  const [discogsTotalPages, setDiscogsTotalPages] = useState(1);
  const [discogsTotalItems, setDiscogsTotalItems] = useState(0);
  const [discogsPhotos, setDiscogsPhotos] = useState([]);
  const [photoTarget, setPhotoTarget] = useState('vinylA'); // 'vinylA' | 'vinylB' | 'cover' | 'backCover'
  const [scannerOpen, setScannerOpen] = useState(false);
  const [discogsSearching, setDiscogsSearching] = useState(false);
  const [discogsLoadingId, setDiscogsLoadingId] = useState(null);
  const [discogsError, setDiscogsError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setUploadError('');
    setShowMore(Boolean(initialRecord));
    setAmQuery('');
    setAmResults([]);
    setAmLimit(15);
    setAmError('');
    setAmSearching(false);
    setAmFillingId(null);

    const savedTok = getDiscogsToken();
    setDiscogsTokenState(savedTok);
    setDiscogsTokenInput(savedTok);
    setDiscogsOpen(false);
    setDiscogsQuery('');
    setDiscogsResults([]);
    setDiscogsPage(1);
    setDiscogsTotalPages(1);
    setDiscogsTotalItems(0);
    setDiscogsPhotos([]);
    setPhotoTarget('vinylA');
    setScannerOpen(false);
    setDiscogsError('');
    setDiscogsSearching(false);
    setDiscogsLoadingId(null);

    if (initialRecord) {
      setForm({
        ...createEmptyRecord(initialRecord.status),
        ...initialRecord,
        tracks: Array.isArray(initialRecord.tracks)
          ? initialRecord.tracks.map((t) => ({ ...t }))
          : [],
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

  const handleAppleMusicSearch = async (nextLimit = 15) => {
    const q = amQuery.trim();
    if (!q) return;
    setAmSearching(true);
    setAmError('');
    setAmLimit(nextLimit);
    try {
      const results = await searchAppleMusicAlbums(q, nextLimit);
      setAmResults(results);
      if (results.length === 0) {
        setAmError('No matching albums found.');
      }
    } catch (err) {
      setAmError(err.message || 'Could not search catalog.');
    } finally {
      setAmSearching(false);
    }
  };

  const handleSelectAppleMusicAlbum = async (album) => {
    setAmFillingId(album.collectionId);
    setAmError('');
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
      const details = await fetchAlbumDetails(album);
      setForm((prev) => ({
        ...prev,
        year: details.year || prev.year,
        genre: details.genre || prev.genre,
        label: details.label || prev.label,
        tracks: details.tracks && details.tracks.length > 0 ? details.tracks : prev.tracks,
      }));
      setAmResults([]);
    } catch (err) {
      setAmError(err.message || 'Filled album details, but could not load tracklist.');
    } finally {
      setAmFillingId(null);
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
      setUploadError(err.message || 'Could not process cover image.');
    }
  };

  const handleVinylPhotoUpload = async (e, targetKey = 'vinylImageUrl') => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    try {
      const dataUrl = await compressImageFile(file);
      updateField(targetKey, dataUrl);
    } catch (err) {
      setUploadError(err.message || 'Could not process image.');
    }
  };

  const handleBarcodeDetected = async (barcode) => {
    setScannerOpen(false);
    setDiscogsOpen(true);
    setDiscogsQuery(barcode);
    if (!discogsToken) {
      setDiscogsError(`Scanned barcode ${barcode}. Connect your free Discogs token below to look it up.`);
      return;
    }
    setDiscogsSearching(true);
    setDiscogsError('');
    setDiscogsPhotos([]);
    try {
      const { items, page, totalPages, totalItems } = await searchDiscogsByBarcode(
        barcode,
        discogsToken,
      );
      setDiscogsResults(items);
      setDiscogsPage(page);
      setDiscogsTotalPages(totalPages);
      setDiscogsTotalItems(totalItems);
      if (items.length === 0) {
        setDiscogsError(`No vinyl pressings matched barcode ${barcode} on Discogs.`);
      }
    } catch (err) {
      setDiscogsError(err.message || 'Barcode lookup failed.');
    } finally {
      setDiscogsSearching(false);
    }
  };

  const runDiscogsSearch = async (
    tokenToUse = discogsToken,
    customQuery = null,
    page = 1,
    append = false,
  ) => {
    const q = (customQuery !== null ? customQuery : `${form.artist} ${form.title}`).trim();
    if (!q) {
      setDiscogsError('Search or enter an album first.');
      setDiscogsOpen(true);
      return;
    }
    setDiscogsQuery(q);
    if (!tokenToUse) {
      setDiscogsOpen(true);
      return;
    }
    setDiscogsOpen(true);
    setDiscogsSearching(true);
    setDiscogsError('');
    if (!append) setDiscogsPhotos([]);
    try {
      const { items, page: resPage, totalPages, totalItems } = await searchDiscogsVinyl(
        q,
        tokenToUse,
        page,
      );
      setDiscogsResults((prev) => (append ? [...prev, ...items] : items));
      setDiscogsPage(resPage);
      setDiscogsTotalPages(totalPages);
      setDiscogsTotalItems(totalItems);
      if (!append && items.length === 0) {
        setDiscogsError('No vinyl pressings found on Discogs.');
      }
    } catch (err) {
      setDiscogsError(err.message || 'Could not search Discogs.');
    } finally {
      setDiscogsSearching(false);
    }
  };

  const handleSaveDiscogsToken = () => {
    const clean = discogsTokenInput.trim();
    saveDiscogsToken(clean);
    setDiscogsTokenState(clean);
    if (clean) {
      runDiscogsSearch(clean);
    }
  };

  const handleSelectDiscogsRelease = async (release) => {
    setDiscogsLoadingId(release.id);
    setDiscogsError('');
    try {
      const details = await fetchDiscogsReleaseDetails(release.id, discogsToken);
      if (details) {
        const editionParts = [details.pressingText, details.country].filter(Boolean).join(' · ');
        setForm((prev) => ({
          ...prev,
          title: prev.title || details.title || '',
          artist: prev.artist || details.artist || '',
          genre: prev.genre || details.genre || '',
          coverUrl: prev.coverUrl || details.coverUrl || '',
          label: details.label || prev.label,
          catalogNumber: details.catalogNumber || prev.catalogNumber,
          year: details.year || prev.year,
          edition: editionParts || prev.edition,
          vinylColor: details.suggestedColor || prev.vinylColor,
          tracks: prev.tracks.length > 0 ? prev.tracks : details.tracks || [],
        }));
        setDiscogsPhotos(details.images || []);
        setDiscogsResults([]);
      }
    } catch (err) {
      setDiscogsError(err.message || 'Could not load Discogs pressing.');
    } finally {
      setDiscogsLoadingId(null);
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
      .filter((t) => t.title && t.title.trim().length > 0)
      .map((t, idx) => ({
        ...t,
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
      edition: form.edition.trim(),
      catalogNumber: form.catalogNumber.trim(),
      backCoverUrl: (form.backCoverUrl || '').trim(),
      vinylImageUrl: form.vinylImageUrl.trim(),
      vinylImageUrlB: (form.vinylImageUrlB || '').trim(),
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
          <h2 id="modal-title">{initialRecord ? 'Edit Vinyl' : 'Add Vinyl'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="modal-body">
            {/* 1. Minimal Album Search Bar */}
            <div className="am-lookup-box">
              <div className="am-lookup-bar">
                <div className="am-input-wrap">
                  <Search size={14} className="am-search-icon" />
                  <input
                    type="text"
                    placeholder="Search album or artist to auto-fill..."
                    value={amQuery}
                    onChange={(e) => setAmQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAppleMusicSearch(15);
                      }
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => handleAppleMusicSearch(15)}
                  disabled={amSearching || !amQuery.trim()}
                >
                  {amSearching ? <Loader2 size={14} className="spin-slow" /> : 'Search'}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setScannerOpen(true)}
                  title="Scan vinyl barcode with camera"
                  aria-label="Scan vinyl barcode"
                >
                  <ScanBarcode size={15} />
                  <span>Scan</span>
                </button>
              </div>

              {amError && <p className="form-error">{amError}</p>}

              {amResults.length > 0 && (
                <div className="am-results-list" role="listbox" aria-label="Album matches">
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
                  {amResults.length >= amLimit && amLimit < 100 && (
                    <button
                      type="button"
                      className="load-more-btn"
                      onClick={() => handleAppleMusicSearch(Math.min(100, amLimit + 25))}
                      disabled={amSearching}
                    >
                      {amSearching ? 'Loading more…' : 'Show more results'}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* 2. Preview + Essential Info */}
            <div className="modal-top-grid">
              <div className="modal-preview-col">
                <div className="modal-preview-stage">
                  <div className="modal-disc-peek">
                    <VinylDisc
                      record={{
                        ...form,
                        title: form.title || 'Album Title',
                        artist: form.artist || 'Artist',
                      }}
                      size="sm"
                    />
                  </div>
                  <div className="modal-sleeve-preview">
                    <SleeveArtwork
                      record={{
                        ...form,
                        title: form.title || 'Album Title',
                        artist: form.artist || 'Artist',
                      }}
                    />
                  </div>
                </div>

                <label className="upload-btn">
                  <ImagePlus size={14} />
                  {form.coverUrl ? 'Change Cover' : 'Upload Cover'}
                  <input type="file" accept="image/*" onChange={handleImageUpload} hidden />
                </label>
                {uploadError && <p className="form-error">{uploadError}</p>}
              </div>

              <div className="modal-fields-col">
                <div className="field-row two-col">
                  <div className="field-group">
                    <label htmlFor="rec-title">Album *</label>
                    <input
                      id="rec-title"
                      type="text"
                      required
                      placeholder="Album title"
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
                      placeholder="Artist name"
                      value={form.artist}
                      onChange={(e) => updateField('artist', e.target.value)}
                    />
                  </div>
                </div>

                <div className="field-row two-col">
                  <div className="field-group">
                    <label htmlFor="rec-edition">Edition / Pressing</label>
                    <input
                      id="rec-edition"
                      type="text"
                      placeholder="e.g. Orange Glitter, 180g Japan"
                      value={form.edition}
                      onChange={(e) => updateField('edition', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="rec-status">Shelf</label>
                    <select
                      id="rec-status"
                      value={form.status}
                      onChange={(e) => updateField('status', e.target.value)}
                    >
                      <option value="owned">Collection</option>
                      <option value="wantlist">Wantlist</option>
                    </select>
                  </div>
                </div>

                <div className="field-row two-col">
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
                      placeholder="Jazz, Pop, Indie..."
                      value={form.genre}
                      onChange={(e) => updateField('genre', e.target.value)}
                    />
                    <datalist id="genre-list">
                      {GENRE_SUGGESTIONS.map((g) => (
                        <option key={g} value={g} />
                      ))}
                    </datalist>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Discogs Real Pressing & Vinyl Appearance */}
            <div className="field-group">
              <div className="vinyl-color-head">
                <label>Vinyl Pressing</label>
                <div className="vinyl-lookup-links">
                  <label className="btn btn--ghost btn--sm">
                    <ImagePlus size={12} />
                    <span>{form.vinylImageUrl ? 'Change Disc' : 'Disc Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleVinylPhotoUpload}
                      hidden
                    />
                  </label>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => runDiscogsSearch()}
                    disabled={discogsSearching}
                  >
                    {discogsSearching ? (
                      <Loader2 size={12} className="spin-slow" />
                    ) : (
                      <Disc3 size={12} />
                    )}
                    <span>Discogs Pressings</span>
                  </button>
                </div>
              </div>

              {discogsOpen && (
                <div className="discogs-panel">
                  {!discogsToken ? (
                    <div className="discogs-token-setup">
                      <p>
                        <KeyRound size={13} className="inline-icon" /> Paste your free{' '}
                        <a
                          href="https://www.discogs.com/settings/developers"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Discogs Personal Access Token
                        </a>{' '}
                        to browse real pressings &amp; disc photos.
                      </p>
                      <div className="discogs-token-row">
                        <input
                          type="password"
                          placeholder="Paste Discogs token..."
                          value={discogsTokenInput}
                          onChange={(e) => setDiscogsTokenInput(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn btn--primary btn--sm"
                          onClick={handleSaveDiscogsToken}
                          disabled={!discogsTokenInput.trim()}
                        >
                          Connect
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="discogs-token-row">
                        <input
                          type="text"
                          placeholder="Refine pressing (e.g. orange, Japan, 180g)..."
                          value={discogsQuery}
                          onChange={(e) => setDiscogsQuery(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              runDiscogsSearch(discogsToken, discogsQuery);
                            }
                          }}
                        />
                        <button
                          type="button"
                          className="btn btn--secondary btn--sm"
                          onClick={() => runDiscogsSearch(discogsToken, discogsQuery)}
                          disabled={discogsSearching || !discogsQuery.trim()}
                        >
                          {discogsSearching ? <Loader2 size={13} className="spin-slow" /> : 'Search'}
                        </button>
                      </div>

                      {discogsError && <p className="form-error">{discogsError}</p>}

                      {discogsResults.length > 0 && (
                        <>
                          <div className="discogs-count-note">
                            Showing {discogsResults.length} of {discogsTotalItems} pressings
                          </div>
                          <div className="am-results-list">
                            {discogsResults.map((rel) => (
                              <button
                                key={rel.id}
                                type="button"
                                className="am-result-item"
                                disabled={discogsLoadingId !== null}
                                onClick={() => handleSelectDiscogsRelease(rel)}
                              >
                                {rel.thumb && (
                                  <img src={rel.thumb} alt="" className="am-result-thumb" />
                                )}
                                <div className="am-result-info">
                                  <div className="am-result-title">{rel.title}</div>
                                  <div className="am-result-sub">
                                    {[rel.year, rel.country, rel.label, rel.formats]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </div>
                                </div>
                                <span className="am-result-cta">
                                  {discogsLoadingId === rel.id ? (
                                    <Loader2 size={13} className="spin-slow" />
                                  ) : (
                                    'Photos'
                                  )}
                                </span>
                              </button>
                            ))}
                            {discogsPage < discogsTotalPages && (
                              <button
                                type="button"
                                className="load-more-btn"
                                onClick={() =>
                                  runDiscogsSearch(
                                    discogsToken,
                                    discogsQuery,
                                    discogsPage + 1,
                                    true,
                                  )
                                }
                                disabled={discogsSearching}
                              >
                                {discogsSearching
                                  ? 'Loading more…'
                                  : `Load more pressings (${discogsTotalItems - discogsResults.length} more)`}
                              </button>
                            )}
                          </div>
                        </>
                      )}

                      {discogsPhotos.length > 0 && (
                        <div className="discogs-photos-wrap">
                          <div className="discogs-photo-target-bar">
                            <span className="discogs-photos-label">Tap a photo to set as:</span>
                            <div className="discogs-target-pills">
                              {[
                                ['vinylA', 'Side A Disc'],
                                ['vinylB', 'Side B Disc'],
                                ['cover', 'Front Cover'],
                                ['backCover', 'Back Cover'],
                              ].map(([key, label]) => (
                                <button
                                  key={key}
                                  type="button"
                                  className={`target-pill ${photoTarget === key ? 'is-active' : ''}`}
                                  onClick={() => setPhotoTarget(key)}
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="discogs-photos-strip">
                            {discogsPhotos.map((img, i) => {
                              const currentVal =
                                photoTarget === 'vinylA'
                                  ? form.vinylImageUrl
                                  : photoTarget === 'vinylB'
                                    ? form.vinylImageUrlB
                                    : photoTarget === 'cover'
                                      ? form.coverUrl
                                      : form.backCoverUrl;
                              return (
                                <button
                                  key={i}
                                  type="button"
                                  className={`discogs-photo-btn ${
                                    photoTarget === 'cover' || photoTarget === 'backCover'
                                      ? 'is-square'
                                      : ''
                                  } ${currentVal === img.uri ? 'is-active' : ''}`}
                                  onClick={() => {
                                    const field =
                                      photoTarget === 'vinylA'
                                        ? 'vinylImageUrl'
                                        : photoTarget === 'vinylB'
                                          ? 'vinylImageUrlB'
                                          : photoTarget === 'cover'
                                            ? 'coverUrl'
                                            : 'backCoverUrl';
                                    updateField(field, img.uri);
                                  }}
                                  title="Assign photo"
                                >
                                  <img src={img.thumb} alt="" />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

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

            {/* 4. Collapsible Details & Tracklist (minimal on Add, open on Edit) */}
            <button
              type="button"
              className="details-toggle-btn"
              onClick={() => setShowMore((prev) => !prev)}
            >
              <span>
                {showMore
                  ? 'Hide details & tracklist'
                  : `More details (cover URL, label, condition, tracklist${
                      form.tracks.length ? ` · ${form.tracks.length}` : ''
                    })`}
              </span>
              {showMore ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>

            {showMore && (
              <div className="more-details-section">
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

                <div className="field-row two-col">
                  <div className="field-group">
                    <label htmlFor="rec-cover-url">Front Cover URL</label>
                    <input
                      id="rec-cover-url"
                      type="url"
                      placeholder="https://..."
                      value={form.coverUrl.startsWith('data:') ? '' : form.coverUrl}
                      onChange={(e) => updateField('coverUrl', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <div className="vinyl-color-head">
                      <label htmlFor="rec-back-url">Back / Gatefold Cover</label>
                      <label className="discogs-lookup-link" style={{ cursor: 'pointer' }}>
                        Upload
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleVinylPhotoUpload(e, 'backCoverUrl')}
                          hidden
                        />
                      </label>
                    </div>
                    <input
                      id="rec-back-url"
                      type="url"
                      placeholder="https://... (or upload)"
                      value={(form.backCoverUrl || '').startsWith('data:') ? '' : form.backCoverUrl || ''}
                      onChange={(e) => updateField('backCoverUrl', e.target.value)}
                    />
                  </div>
                </div>

                <div className="field-row two-col">
                  <div className="field-group">
                    <label htmlFor="rec-vinyl-url">Side A Disc Image URL</label>
                    <input
                      id="rec-vinyl-url"
                      type="url"
                      placeholder="https://..."
                      value={form.vinylImageUrl.startsWith('data:') ? '' : form.vinylImageUrl}
                      onChange={(e) => updateField('vinylImageUrl', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <div className="vinyl-color-head">
                      <label htmlFor="rec-vinyl-b-url">Side B Disc Photo</label>
                      <label className="discogs-lookup-link" style={{ cursor: 'pointer' }}>
                        Upload
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleVinylPhotoUpload(e, 'vinylImageUrlB')}
                          hidden
                        />
                      </label>
                    </div>
                    <input
                      id="rec-vinyl-b-url"
                      type="url"
                      placeholder="https://... (or upload)"
                      value={(form.vinylImageUrlB || '').startsWith('data:') ? '' : form.vinylImageUrlB || ''}
                      onChange={(e) => updateField('vinylImageUrlB', e.target.value)}
                    />
                  </div>
                </div>

                <div className="field-row two-col">
                  <div className="field-group">
                    <label htmlFor="rec-stream-url">Apple Music Link</label>
                    <input
                      id="rec-stream-url"
                      type="url"
                      placeholder="https://music.apple.com/..."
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
                          ? `✓ ${parseStreamEmbed(form.streamUrl).provider} link ready`
                          : 'Paste an Apple Music, Spotify, or YouTube URL'}
                      </span>
                    )}
                  </div>
                  {!form.coverUrl && (
                    <div className="field-group">
                      <label htmlFor="artStyle">Generated Sleeve Style</label>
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
                </div>

                <div className="field-group">
                  <label htmlFor="rec-notes">Pressing &amp; Liner Notes</label>
                  <textarea
                    id="rec-notes"
                    rows={2}
                    placeholder="Matrix runout, pressing details, sound impressions..."
                    value={form.notes}
                    onChange={(e) => updateField('notes', e.target.value)}
                  />
                </div>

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
                          placeholder="3:45"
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
            )}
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

      <BarcodeScannerModal
        isOpen={scannerOpen}
        onDetected={handleBarcodeDetected}
        onClose={() => setScannerOpen(false)}
      />
    </div>
  );
}
