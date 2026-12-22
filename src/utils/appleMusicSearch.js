function formatDuration(ms) {
  if (!ms || Number.isNaN(Number(ms))) return '';
  const totalSec = Math.round(Number(ms) / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function upgradeArtworkUrl(url) {
  if (!url) return '';
  return url.replace(/\/\d+x\d+bb\./, '/600x600bb.');
}

/**
 * Fetches JSON from iTunes Search/Lookup API, falling back to JSONP if needed.
 */
async function fetchItunesJson(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch {
    return new Promise((resolve, reject) => {
      const cbName = `__itunesCb_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      const script = document.createElement('script');
      const cleanup = () => {
        delete window[cbName];
        script.remove();
      };
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error('Apple Music lookup timed out.'));
      }, 8000);

      window[cbName] = (data) => {
        clearTimeout(timer);
        cleanup();
        resolve(data);
      };

      script.onerror = () => {
        clearTimeout(timer);
        cleanup();
        reject(new Error('Could not reach Apple Music catalog.'));
      };

      const sep = url.includes('?') ? '&' : '?';
      script.src = `${url}${sep}callback=${cbName}`;
      document.head.appendChild(script);
    });
  }
}

export async function searchAppleMusicAlbums(query) {
  const q = query.trim();
  if (!q) return [];
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=album&limit=6`;
  const data = await fetchItunesJson(url);
  const results = Array.isArray(data?.results) ? data.results : [];

  return results
    .filter((item) => item.collectionType === 'Album' || item.collectionId)
    .map((item) => ({
      collectionId: item.collectionId,
      title: item.collectionName || '',
      artist: item.artistName || '',
      year: item.releaseDate ? Number(item.releaseDate.slice(0, 4)) : new Date().getFullYear(),
      genre: item.primaryGenreName || 'Other',
      coverUrl: upgradeArtworkUrl(item.artworkUrl100 || item.artworkUrl60 || ''),
      thumbUrl: item.artworkUrl100 || item.artworkUrl60 || '',
      streamUrl: (item.collectionViewUrl || '').split('?')[0],
      trackCount: item.trackCount || 0,
      copyright: item.copyright || '',
    }));
}

export async function fetchAppleMusicTracklist(collectionId) {
  if (!collectionId) return [];
  const url = `https://itunes.apple.com/lookup?id=${encodeURIComponent(collectionId)}&entity=song`;
  const data = await fetchItunesJson(url);
  const items = Array.isArray(data?.results) ? data.results : [];
  const songs = items.filter((item) => item.wrapperType === 'track' && item.kind === 'song');

  if (songs.length === 0) return [];

  // Split tracks naturally into Side A / Side B (or Side A/B/C/D for multi-disc)
  const splitIndex = Math.ceil(songs.length / 2);
  let aCount = 0;
  let bCount = 0;

  return songs.map((song, idx) => {
    const side = idx < splitIndex ? 'A' : 'B';
    const num = side === 'A' ? ++aCount : ++bCount;
    return {
      side,
      number: `${side}${num}`,
      title: song.trackName || '',
      duration: formatDuration(song.trackTimeMillis),
    };
  });
}
