import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Disc3,
  Download,
  Heart,
  LayoutGrid,
  List,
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
import StatsStrip from './components/StatsStrip';
import {
  exportCollectionJson,
  fetchDefaultCollection,
  loadInitialCollection,
  parseImportedCollection,
  saveCollection,
} from './utils/storage';

const SORT_OPTIONS = [
  { value: 'added-desc', label: 'Recently Added' },
  { value: 'artist-asc', label: 'Artist A–Z' },
  { value: 'title-asc', label: 'Album A–Z' },
  { value: 'year-desc', label: 'Year (Newest)' },
  { value: 'year-asc', label: 'Year (Oldest)' },
  { value: 'spins-desc', label: 'Most Spun' },
  { value: 'rating-desc', label: 'Highest Rated' },
];

export default function App() {
  const [records, setRecords] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Navigation & filters
  const [activeTab, setActiveTab] = useState('owned'); // 'owned' | 'wantlist'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [selectedDecade, setSelectedDecade] = useState('All');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortBy, setSortBy] = useState('added-desc');
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'

  // Active drawer & modal
  const [selectedId, setSelectedId] = useState(null);
  const [autoSpinDrawer, setAutoSpinDrawer] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);

  // Toast feedback
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);
  const importInputRef = useRef(null);

  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3000);
  };

  useEffect(() => {
    let active = true;
    loadInitialCollection().then(({ records: loaded }) => {
      if (!active) return;
      setRecords(loaded);
      setIsLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (isLoaded) {
      saveCollection(records);
    }
  }, [records, isLoaded]);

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

  const availableDecades = useMemo(() => {
    const set = new Set(
      tabRecords
        .map((r) => Math.floor(Number(r.year) / 10) * 10)
        .filter((d) => !Number.isNaN(d) && d >= 1900),
    );
    return ['All', ...Array.from(set).sort((a, b) => a - b).map((d) => `${d}s`)];
  }, [tabRecords]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = tabRecords.filter((rec) => {
      if (selectedGenre !== 'All' && rec.genre !== selectedGenre) return false;
      if (selectedDecade !== 'All') {
        const decadeNum = parseInt(selectedDecade, 10);
        const recDecade = Math.floor(Number(rec.year) / 10) * 10;
        if (recDecade !== decadeNum) return false;
      }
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
  }, [tabRecords, searchQuery, selectedGenre, selectedDecade, favoritesOnly, sortBy]);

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

  // Actions
  const handleSelectRecord = (rec) => {
    setAutoSpinDrawer(false);
    setSelectedId(rec.id);
  };

  const handleSpinRandom = () => {
    const pool = filteredRecords.length > 0 ? filteredRecords : tabRecords;
    if (pool.length === 0) {
      showToast('No records to spin in this view.');
      return;
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setAutoSpinDrawer(true);
    setSelectedId(pick.id);
    if (pick.status !== 'wantlist') {
      handleLogSpin(pick.id, false);
    }
    showToast(`Now spinning: ${pick.title} — ${pick.artist}`);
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
    if (notify) showToast('Spin logged to listening history!');
  };

  const handleMoveToOwned = (id) => {
    const today = new Date().toISOString().slice(0, 10);
    setRecords((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, status: 'owned', addedAt: today } : r,
      ),
    );
    setActiveTab('owned');
    showToast('Moved from Wantlist to your Crate!');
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
    showToast(editingRecord ? 'Record updated!' : `Added "${saved.title}" to crate!`);
  };

  const handleDeleteRecord = (id) => {
    const target = records.find((r) => r.id === id);
    setRecords((prev) => prev.filter((r) => r.id !== id));
    setSelectedId(null);
    if (target) showToast(`Removed "${target.title}".`);
  };

  const handleExport = () => {
    exportCollectionJson(records);
    showToast('Exported collection.json (ready for backup or GitHub).');
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedCollection(text);
      setRecords(imported);
      setSelectedId(null);
      showToast(`Imported ${imported.length} records.`);
    } catch (err) {
      showToast(`Import failed: ${err.message}`);
    }
  };

  const handleResetDemo = async () => {
    const defaults = await fetchDefaultCollection();
    setRecords(defaults);
    setSelectedId(null);
    showToast(
      defaults.length > 0
        ? `Restored ${defaults.length} records from collection.json.`
        : 'Cleared crate to empty.',
    );
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedGenre('All');
    setSelectedDecade('All');
    setFavoritesOnly(false);
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedGenre !== 'All' ||
    selectedDecade !== 'All' ||
    favoritesOnly;

  return (
    <div className="app-shell">
      {/* Top Header */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <Disc3 size={22} />
            </div>
            <div>
              <h1 className="brand-title">Wax &amp; Sleeve</h1>
              <p className="brand-subtitle">Analog Vinyl Catalog</p>
            </div>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={handleSpinRandom}
              title="Pick a random record and drop the needle"
            >
              <Shuffle size={15} />
              <span>Spin Random</span>
            </button>

            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                setEditingRecord(null);
                setModalOpen(true);
              }}
            >
              <Plus size={16} />
              <span>Add Record</span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">
        {/* Stats Telemetry Strip */}
        <StatsStrip records={records} />

        {/* Shelf Tabs + Backup Tools */}
        <div className="shelf-bar">
          <div className="shelf-tabs" role="tablist" aria-label="Collection shelves">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'owned'}
              className={`shelf-tab ${activeTab === 'owned' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveTab('owned');
                setSelectedGenre('All');
                setSelectedDecade('All');
              }}
            >
              My Crate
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
                setSelectedDecade('All');
              }}
            >
              Wantlist
              <span className="tab-count">{wantlistCount}</span>
            </button>
          </div>

          <div className="shelf-utilities">
            <button
              type="button"
              className="util-btn"
              onClick={handleExport}
              title="Download collection.json backup"
            >
              <Download size={14} />
              <span>Export</span>
            </button>
            <button
              type="button"
              className="util-btn"
              onClick={() => importInputRef.current?.click()}
              title="Import collection.json"
            >
              <Upload size={14} />
              <span>Import</span>
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              hidden
            />
            <button
              type="button"
              className="util-btn"
              onClick={handleResetDemo}
              title="Reset crate to published collection.json"
            >
              <RotateCcw size={14} />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Search, Filters & Sort Controls */}
        <section className="controls-panel" aria-label="Filter and sort records">
          <div className="search-box">
            <Search size={16} className="search-icon" />
            <input
              type="search"
              placeholder="Search artist, album, label, or track..."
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
                <X size={14} />
              </button>
            )}
          </div>

          <div className="controls-right">
            <select
              aria-label="Filter by decade"
              className="control-select"
              value={selectedDecade}
              onChange={(e) => setSelectedDecade(e.target.value)}
            >
              {availableDecades.map((d) => (
                <option key={d} value={d}>
                  {d === 'All' ? 'All Decades' : d}
                </option>
              ))}
            </select>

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
              className={`fav-filter-btn ${favoritesOnly ? 'is-active' : ''}`}
              onClick={() => setFavoritesOnly((prev) => !prev)}
              title="Show favorites only"
            >
              <Heart size={15} fill={favoritesOnly ? 'currentColor' : 'none'} />
              <span>Favorites</span>
            </button>

            <div className="view-toggle" role="group" aria-label="View mode">
              <button
                type="button"
                className={viewMode === 'grid' ? 'is-active' : ''}
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                title="Sleeve grid view"
              >
                <LayoutGrid size={16} />
              </button>
              <button
                type="button"
                className={viewMode === 'list' ? 'is-active' : ''}
                onClick={() => setViewMode('list')}
                aria-label="List view"
                title="Catalog list view"
              >
                <List size={16} />
              </button>
            </div>
          </div>
        </section>

        {/* Genre Filter Pills */}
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
              Clear filters
            </button>
          )}
        </div>

        {/* Crate Grid or Catalog List */}
        {!isLoaded ? (
          <div className="empty-state">
            <Disc3 size={34} className="spin-slow" />
            <p>Digging through your crate…</p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="empty-state">
            <Disc3 size={36} />
            <h3>No records match this crate</h3>
            <p>
              {hasActiveFilters
                ? 'Try clearing your search or genre filters.'
                : activeTab === 'wantlist'
                  ? 'Add grails and future pressings to your wantlist.'
                  : 'Start building your analog library by adding your first LP.'}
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
                <Plus size={16} />
                Add Your First Record
              </button>
            )}
          </div>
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

      {/* Turntable Detail Drawer */}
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

      {/* Add / Edit Record Modal */}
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

      {/* Toast Notification */}
      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <Disc3 size={15} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
