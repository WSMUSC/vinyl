import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Cloud,
  Disc3,
  Download,
  Heart,
  KeyRound,
  LayoutGrid,
  Library,
  List,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  Upload,
  X,
} from 'lucide-react';
import RecordCard from './components/RecordCard';
import RecordDrawer from './components/RecordDrawer';
import RecordModal from './components/RecordModal';
import SpineShelf from './components/SpineShelf';
import {
  exportCollectionJson,
  fetchDefaultCollection,
  loadInitialCollection,
  parseImportedCollection,
  saveCollection,
} from './utils/storage';
import { getDiscogsToken, saveDiscogsToken } from './utils/discogsSearch';
import {
  getSyncConfig,
  pullCollectionFromGist,
  pushCollectionToGist,
  saveSyncConfig,
} from './utils/cloudSync';

const SORT_OPTIONS = [
  { value: 'added-desc', label: 'Recent' },
  { value: 'artist-asc', label: 'Artist' },
  { value: 'title-asc', label: 'Title' },
  { value: 'year-desc', label: 'Newest' },
  { value: 'year-asc', label: 'Oldest' },
  { value: 'spins-desc', label: 'Most Spun' },
  { value: 'rating-desc', label: 'Top Rated' },
];

export default function App() {
  const [records, setRecords] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Navigation & filters
  const [activeTab, setActiveTab] = useState('owned');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortBy, setSortBy] = useState('added-desc');
  const [viewMode, setViewMode] = useState('grid');

  // Menus, drawer & modal
  const [menuOpen, setMenuOpen] = useState(false);
  const [discogsModalOpen, setDiscogsModalOpen] = useState(false);
  const [discogsTokenDraft, setDiscogsTokenDraft] = useState(() => getDiscogsToken());
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [syncTokenDraft, setSyncTokenDraft] = useState(() => getSyncConfig().token);
  const [syncBusy, setSyncBusy] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const skipNextCloudPushRef = useRef(true);
  const [autoSpinDrawer, setAutoSpinDrawer] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);

  // Toast feedback
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);
  const importInputRef = useRef(null);
  const menuRef = useRef(null);

  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2600);
  };

  useEffect(() => {
    let active = true;
    loadInitialCollection().then(async ({ records: loaded }) => {
      if (!active) return;
      setRecords(loaded);
      setIsLoaded(true);

      // If Cloud Sync is connected, pull latest collection automatically on launch
      const { token } = getSyncConfig();
      if (token) {
        try {
          const { records: cloudRecords } = await pullCollectionFromGist();
          if (active && Array.isArray(cloudRecords) && cloudRecords.length > 0) {
            skipNextCloudPushRef.current = true;
            setRecords(cloudRecords);
            saveCollection(cloudRecords);
          }
        } catch {
          // Offline or invalid token — keep local collection quietly
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded) return undefined;
    saveCollection(records);

    if (skipNextCloudPushRef.current) {
      skipNextCloudPushRef.current = false;
      return undefined;
    }

    const { token } = getSyncConfig();
    if (!token) return undefined;

    const timer = setTimeout(() => {
      pushCollectionToGist(records).catch(() => {});
    }, 1500);
    return () => clearTimeout(timer);
  }, [records, isLoaded]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [menuOpen]);

  const tabRecords = useMemo(
    () =>
      records.filter((r) =>
        activeTab === 'wantlist' ? r.status === 'wantlist' : r.status !== 'wantlist',
      ),
    [records, activeTab],
  );

  const availableGenres = useMemo(() => {
    const set = new Set(tabRecords.map((r) => r.genre).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [tabRecords]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = tabRecords.filter((rec) => {
      if (selectedGenre !== 'All' && rec.genre !== selectedGenre) return false;
      if (favoritesOnly && !rec.favorite) return false;

      if (q) {
        const haystack = [
          rec.title,
          rec.artist,
          rec.genre,
          rec.label,
          rec.catalogNumber,
          rec.notes,
          String(rec.year),
          ...(rec.tracks || []).map((t) => t.title),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'artist-asc':
          return a.artist.localeCompare(b.artist) || a.year - b.year;
        case 'title-asc':
          return a.title.localeCompare(b.title);
        case 'year-desc':
          return (Number(b.year) || 0) - (Number(a.year) || 0);
        case 'year-asc':
          return (Number(a.year) || 0) - (Number(b.year) || 0);
        case 'spins-desc':
          return (b.playCount || 0) - (a.playCount || 0);
        case 'rating-desc':
          return (b.rating || 0) - (a.rating || 0);
        case 'added-desc':
        default:
          return (b.addedAt || '').localeCompare(a.addedAt || '');
      }
    });
  }, [tabRecords, searchQuery, selectedGenre, favoritesOnly, sortBy]);

  const selectedRecord = useMemo(
    () => records.find((r) => r.id === selectedId) || null,
    [records, selectedId],
  );

  const ownedCount = useMemo(
    () => records.filter((r) => r.status !== 'wantlist').length,
    [records],
  );
  const wantlistCount = useMemo(
    () => records.filter((r) => r.status === 'wantlist').length,
    [records],
  );

  const handleSelectRecord = (rec) => {
    setAutoSpinDrawer(false);
    setSelectedId(rec.id);
  };

  const handleSpinRandom = () => {
    const pool = filteredRecords.length > 0 ? filteredRecords : tabRecords;
    if (pool.length === 0) {
      showToast('Add a record first to spin.');
      return;
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setAutoSpinDrawer(true);
    setSelectedId(pick.id);
    if (pick.status !== 'wantlist') {
      handleLogSpin(pick.id, false);
    }
    showToast(`Spinning ${pick.title}`);
  };

  const handleToggleFavorite = (id) => {
    setRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, favorite: !r.favorite } : r)),
    );
  };

  const handleLogSpin = (id, notify = true) => {
    const today = new Date().toISOString().slice(0, 10);
    setRecords((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, playCount: (Number(r.playCount) || 0) + 1, lastPlayed: today }
          : r,
      ),
    );
    if (notify) showToast('Spin logged');
  };

  const handleMoveToOwned = (id) => {
    const today = new Date().toISOString().slice(0, 10);
    setRecords((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, status: 'owned', addedAt: today } : r,
      ),
    );
    setActiveTab('owned');
    showToast('Moved to Collection');
  };

  const handleSaveRecord = (saved) => {
    setRecords((prev) => {
      const exists = prev.some((r) => r.id === saved.id);
      if (exists) {
        return prev.map((r) => (r.id === saved.id ? saved : r));
      }
      return [saved, ...prev];
    });
    setModalOpen(false);
    setEditingRecord(null);
    setSelectedId(saved.id);
    showToast(editingRecord ? 'Updated' : `Added ${saved.title}`);
  };

  const handleDeleteRecord = (id) => {
    const target = records.find((r) => r.id === id);
    setRecords((prev) => prev.filter((r) => r.id !== id));
    setSelectedId(null);
    if (target) showToast(`Removed ${target.title}`);
  };

  const handleExport = () => {
    setMenuOpen(false);
    exportCollectionJson(records);
    showToast('Exported collection.json');
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setMenuOpen(false);
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedCollection(text);
      setRecords(imported);
      setSelectedId(null);
      showToast(`Imported ${imported.length} records`);
    } catch (err) {
      showToast(`Import failed: ${err.message}`);
    }
  };

  const handleReset = async () => {
    setMenuOpen(false);
    const defaults = await fetchDefaultCollection();
    setRecords(defaults);
    setSelectedId(null);
    showToast(defaults.length > 0 ? `Restored ${defaults.length} records` : 'Collection cleared');
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedGenre('All');
    setFavoritesOnly(false);
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' || selectedGenre !== 'All' || favoritesOnly;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <Disc3 size={20} className="brand-icon" aria-hidden="true" />
            <h1 className="brand-title">Vinyl</h1>
          </div>

          <div className="topbar-actions">
            {tabRecords.length > 1 && (
              <button
                type="button"
                className="icon-btn"
                onClick={handleSpinRandom}
                aria-label="Spin random record"
                title="Spin random"
              >
                <Shuffle size={16} />
              </button>
            )}

            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                setEditingRecord(null);
                setModalOpen(true);
              }}
            >
              <Plus size={15} />
              <span>Add</span>
            </button>

            <div className="menu-anchor" ref={menuRef}>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="More options"
                aria-expanded={menuOpen}
              >
                <MoreHorizontal size={17} />
              </button>

              {menuOpen && (
                <div className="dropdown-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setSyncTokenDraft(getSyncConfig().token);
                      setSyncModalOpen(true);
                    }}
                  >
                    <Cloud size={14} />
                    <span>{getSyncConfig().token ? 'Cloud Sync (On)' : 'Cloud Sync'}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setDiscogsTokenDraft(getDiscogsToken());
                      setDiscogsModalOpen(true);
                    }}
                  >
                    <KeyRound size={14} />
                    <span>{getDiscogsToken() ? 'Discogs (Connected)' : 'Connect Discogs'}</span>
                  </button>
                  <button type="button" role="menuitem" onClick={handleExport}>
                    <Download size={14} />
                    <span>Export JSON</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => importInputRef.current?.click()}
                  >
                    <Upload size={14} />
                    <span>Import JSON</span>
                  </button>
                  <button type="button" role="menuitem" onClick={handleReset}>
                    <RotateCcw size={14} />
                    <span>Reset Collection</span>
                  </button>
                </div>
              )}
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                hidden
              />
            </div>
          </div>
        </div>
      </header>

      <main className="main-container">
        {/* Minimal Shelf Tabs + Controls */}
        <div className="toolbar">
          <div className="shelf-tabs" role="tablist" aria-label="Shelves">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'owned'}
              className={`shelf-tab ${activeTab === 'owned' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveTab('owned');
                setSelectedGenre('All');
              }}
            >
              Collection
              <span className="tab-count">{ownedCount}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'wantlist'}
              className={`shelf-tab ${activeTab === 'wantlist' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveTab('wantlist');
                setSelectedGenre('All');
              }}
            >
              Wantlist
              <span className="tab-count">{wantlistCount}</span>
            </button>
          </div>

          {tabRecords.length > 0 && (
            <div className="toolbar-controls">
              <div className="search-box">
                <Search size={14} className="search-icon" />
                <input
                  type="search"
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="search-clear"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <select
                aria-label="Sort records"
                className="control-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                className={`icon-btn fav-btn ${favoritesOnly ? 'is-active' : ''}`}
                onClick={() => setFavoritesOnly((prev) => !prev)}
                aria-label="Favorites only"
                title="Favorites only"
              >
                <Heart size={15} fill={favoritesOnly ? 'currentColor' : 'none'} />
              </button>

              <div className="view-toggle" role="group" aria-label="View mode">
                <button
                  type="button"
                  className={viewMode === 'grid' ? 'is-active' : ''}
                  onClick={() => setViewMode('grid')}
                  aria-label="Grid view"
                  title="Cover grid"
                >
                  <LayoutGrid size={15} />
                </button>
                <button
                  type="button"
                  className={viewMode === 'list' ? 'is-active' : ''}
                  onClick={() => setViewMode('list')}
                  aria-label="List view"
                  title="List view"
                >
                  <List size={15} />
                </button>
                <button
                  type="button"
                  className={viewMode === 'spine' ? 'is-active' : ''}
                  onClick={() => setViewMode('spine')}
                  aria-label="Spine shelf view"
                  title="Record spine shelf"
                >
                  <Library size={15} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Genre Pills (only when 2+ genres exist) */}
        {availableGenres.length > 2 && (
          <div className="genre-strip" role="group" aria-label="Filter by genre">
            {availableGenres.map((genre) => (
              <button
                key={genre}
                type="button"
                className={`filter-pill ${selectedGenre === genre ? 'is-active' : ''}`}
                onClick={() => setSelectedGenre(genre)}
              >
                {genre}
              </button>
            ))}
            {hasActiveFilters && (
              <button type="button" className="filter-pill filter-pill--clear" onClick={clearFilters}>
                Clear
              </button>
            )}
          </div>
        )}

        {/* Crate Grid or List */}
        {!isLoaded ? (
          <div className="empty-state">
            <Disc3 size={28} className="spin-slow" />
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="empty-state">
            <Disc3 size={30} className="empty-disc" />
            <h3>
              {hasActiveFilters
                ? 'No matching records'
                : activeTab === 'wantlist'
                  ? 'Your wantlist is empty'
                  : 'Your collection is empty'}
            </h3>
            <p>
              {hasActiveFilters
                ? 'Try clearing your search or filters.'
                : 'Add an album manually or auto-fill directly from Apple Music.'}
            </p>
            {hasActiveFilters ? (
              <button type="button" className="btn btn--secondary" onClick={clearFilters}>
                Clear Filters
              </button>
            ) : (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  setEditingRecord(null);
                  setModalOpen(true);
                }}
              >
                <Plus size={15} />
                Add Record
              </button>
            )}
          </div>
        ) : viewMode === 'spine' ? (
          <SpineShelf
            records={filteredRecords}
            selectedId={selectedId}
            onSelect={handleSelectRecord}
          />
        ) : (
          <section
            className={viewMode === 'grid' ? 'crate-grid' : 'crate-list'}
            aria-label="Vinyl records"
          >
            {filteredRecords.map((record) => (
              <RecordCard
                key={record.id}
                record={record}
                viewMode={viewMode}
                isSelected={record.id === selectedId}
                onSelect={handleSelectRecord}
                onToggleFavorite={handleToggleFavorite}
              />
            ))}
          </section>
        )}
      </main>

      <RecordDrawer
        record={selectedRecord}
        autoSpin={autoSpinDrawer}
        onClose={() => setSelectedId(null)}
        onEdit={(rec) => {
          setEditingRecord(rec);
          setModalOpen(true);
        }}
        onDelete={handleDeleteRecord}
        onLogSpin={handleLogSpin}
        onToggleFavorite={handleToggleFavorite}
        onMoveToOwned={handleMoveToOwned}
      />

      <RecordModal
        isOpen={modalOpen}
        initialRecord={editingRecord}
        defaultStatus={activeTab}
        onClose={() => {
          setModalOpen(false);
          setEditingRecord(null);
        }}
        onSave={handleSaveRecord}
      />

      {syncModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setSyncModalOpen(false)}
          role="presentation"
        >
          <div
            className="token-dialog"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="sync-dialog-title"
          >
            <header className="modal-header">
              <h2 id="sync-dialog-title">Cloud Sync (GitHub Gist)</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSyncModalOpen(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </header>
            <div className="token-dialog-body">
              <p>
                Sync your vinyl collection automatically across Mac, iPad, and iPhone using a
                private GitHub Gist. Paste the same token on each device.
              </p>
              <a
                href="https://github.com/settings/tokens/new?scopes=gist&description=Vinyl+App+Sync"
                target="_blank"
                rel="noopener noreferrer"
                className="token-help-link"
              >
                Create a GitHub token (gist scope) ↗
              </a>
              <input
                type="password"
                placeholder="Paste GitHub Personal Access Token..."
                value={syncTokenDraft}
                onChange={(e) => setSyncTokenDraft(e.target.value)}
              />
              {getSyncConfig().token && (
                <div className="sync-action-row">
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    disabled={syncBusy}
                    onClick={async () => {
                      setSyncBusy(true);
                      try {
                        const { records: cloud } = await pullCollectionFromGist();
                        if (Array.isArray(cloud)) {
                          skipNextCloudPushRef.current = true;
                          setRecords(cloud);
                          saveCollection(cloud);
                          showToast(`Pulled ${cloud.length} records from cloud`);
                        } else {
                          showToast('No cloud backup found yet');
                        }
                      } catch (err) {
                        showToast(err.message || 'Pull failed');
                      } finally {
                        setSyncBusy(false);
                      }
                    }}
                  >
                    Pull from Cloud
                  </button>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    disabled={syncBusy}
                    onClick={async () => {
                      setSyncBusy(true);
                      try {
                        await pushCollectionToGist(records);
                        showToast(`Synced ${records.length} records to cloud`);
                      } catch (err) {
                        showToast(err.message || 'Push failed');
                      } finally {
                        setSyncBusy(false);
                      }
                    }}
                  >
                    Push to Cloud
                  </button>
                </div>
              )}
            </div>
            <footer className="modal-footer">
              {getSyncConfig().token && (
                <button
                  type="button"
                  className="btn btn--danger-ghost"
                  onClick={() => {
                    saveSyncConfig({ token: '', gistId: '' });
                    setSyncTokenDraft('');
                    setSyncModalOpen(false);
                    showToast('Cloud Sync disconnected');
                  }}
                >
                  Disconnect
                </button>
              )}
              <button
                type="button"
                className="btn btn--primary"
                disabled={syncBusy}
                onClick={async () => {
                  const clean = syncTokenDraft.trim();
                  if (!clean) {
                    saveSyncConfig({ token: '', gistId: '' });
                    setSyncModalOpen(false);
                    return;
                  }
                  setSyncBusy(true);
                  try {
                    const { records: cloud } = await pullCollectionFromGist(clean, '');
                    if (Array.isArray(cloud) && cloud.length > 0 && records.length === 0) {
                      skipNextCloudPushRef.current = true;
                      setRecords(cloud);
                      saveCollection(cloud);
                      showToast(`Connected & loaded ${cloud.length} records`);
                    } else {
                      await pushCollectionToGist(records, clean);
                      showToast('Cloud Sync connected & backed up');
                    }
                    setSyncModalOpen(false);
                  } catch (err) {
                    showToast(err.message || 'Could not connect Cloud Sync');
                  } finally {
                    setSyncBusy(false);
                  }
                }}
              >
                {syncBusy ? 'Syncing…' : 'Save & Sync'}
              </button>
            </footer>
          </div>
        </div>
      )}

      {discogsModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setDiscogsModalOpen(false)}
          role="presentation"
        >
          <div
            className="token-dialog"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="discogs-dialog-title"
          >
            <header className="modal-header">
              <h2 id="discogs-dialog-title">Discogs Token</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setDiscogsModalOpen(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </header>
            <div className="token-dialog-body">
              <p>
                Connect your free Discogs Personal Access Token to browse real vinyl pressings and
                collector disc photos. Stored only on this device.
              </p>
              <a
                href="https://www.discogs.com/settings/developers"
                target="_blank"
                rel="noopener noreferrer"
                className="token-help-link"
              >
                Get a free token at discogs.com/settings/developers ↗
              </a>
              <input
                type="password"
                placeholder="Paste Discogs Personal Access Token..."
                value={discogsTokenDraft}
                onChange={(e) => setDiscogsTokenDraft(e.target.value)}
              />
            </div>
            <footer className="modal-footer">
              {getDiscogsToken() && (
                <button
                  type="button"
                  className="btn btn--danger-ghost"
                  onClick={() => {
                    saveDiscogsToken('');
                    setDiscogsTokenDraft('');
                    setDiscogsModalOpen(false);
                    showToast('Discogs disconnected');
                  }}
                >
                  Disconnect
                </button>
              )}
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  saveDiscogsToken(discogsTokenDraft);
                  setDiscogsModalOpen(false);
                  showToast(discogsTokenDraft.trim() ? 'Discogs connected' : 'Token cleared');
                }}
              >
                Save
              </button>
            </footer>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
