const STORAGE_KEY = 'wax-and-sleeve:collection:v1';

const DEFAULT_STREAM_URLS = {
  'rec-kind-of-blue': 'https://open.spotify.com/album/1weenld61qoidwYuZ1GESA',
  'rec-rumours': 'https://open.spotify.com/album/1bt6q2SruMsBtcerNVtpZB',
};

export async function loadInitialCollection() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        const hydrated = parsed.map((rec) =>
          !rec.streamUrl && DEFAULT_STREAM_URLS[rec.id]
            ? { ...rec, streamUrl: DEFAULT_STREAM_URLS[rec.id] }
            : rec,
        );
        return { records: hydrated, source: 'local' };
      }
    }
  } catch (err) {
    console.warn('Could not read saved collection from localStorage:', err);
  }

  const defaults = await fetchDefaultCollection();
  saveCollection(defaults);
  return { records: defaults, source: 'default' };
}

export async function fetchDefaultCollection() {
  try {
    const res = await fetch('./collection.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.warn('Could not load ./collection.json:', err);
    return [];
  }
}

export function saveCollection(records) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch (err) {
    console.warn('Could not save collection to localStorage:', err);
  }
}

export function exportCollectionJson(records) {
  const blob = new Blob([JSON.stringify(records, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'collection.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function parseImportedCollection(text) {
  const data = JSON.parse(text);
  if (!Array.isArray(data)) {
    throw new Error('JSON file must contain an array of records.');
  }
  return data.map((item, idx) => ({
    id: item.id || `rec-${Date.now()}-${idx}`,
    title: String(item.title || 'Untitled Album'),
    artist: String(item.artist || 'Unknown Artist'),
    year: Number(item.year) || new Date().getFullYear(),
    genre: String(item.genre || 'Other'),
    label: String(item.label || ''),
    catalogNumber: String(item.catalogNumber || ''),
    format: String(item.format || 'LP · 33⅓ RPM'),
    vinylColor: item.vinylColor || 'black',
    condition: item.condition || 'NM',
    sleeveCondition: item.sleeveCondition || 'NM',
    rating: Math.min(5, Math.max(0, Number(item.rating) || 0)),
    favorite: Boolean(item.favorite),
    status: item.status === 'wantlist' ? 'wantlist' : 'owned',
    playCount: Math.max(0, Number(item.playCount) || 0),
    lastPlayed: item.lastPlayed || '',
    addedAt: item.addedAt || new Date().toISOString().slice(0, 10),
    coverUrl: item.coverUrl || '',
    streamUrl: item.streamUrl || '',
    artStyle: item.artStyle || 'bluenote',
    palette: Array.isArray(item.palette) && item.palette.length === 3
      ? item.palette
      : ['#2b1d28', '#c85a53', '#f2d9b8'],
    notes: String(item.notes || ''),
    tracks: Array.isArray(item.tracks) ? item.tracks : [],
  }));
}

export function compressImageFile(file, maxSize = 640) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
