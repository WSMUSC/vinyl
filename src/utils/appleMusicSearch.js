function formatDuration(ms) {
  if (!ms || Number.isNaN(Number(ms))) return '';
  const totalSec = Math.round(Number(ms) / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function formatDurationSec(sec) {
  if (!sec || Number.isNaN(Number(sec))) return '';
  const totalSec = Math.round(Number(sec));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function upgradeArtworkUrl(url) {
  if (!url) return '';
  return url.replace(/\/\d+x\d+bb\./, '/600x600bb.');
}

function splitToVinylSides(tracks) {
  if (tracks.length === 0) return [];
  const splitIndex = Math.ceil(tracks.length / 2);
  let aCount = 0;
  let bCount = 0;
  return tracks.map((t, idx) => {
    const side = idx < splitIndex ? 'A' : 'B';
    const num = side === 'A' ? ++aCount : ++bCount;
    return {
      side,
      number: `${side}${num}`,
      title: t.title || '',
      duration: t.duration || '',
      previewUrl: t.previewUrl || '',
    };
  });
}

function fetchJsonp(url, callbackParam = 'callback') {
  return new Promise((resolve, reject) => {
    const cbName = `__vinylJsonp_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const script = document.createElement('script');
    const cleanup = () => {
      delete window[cbName];
      script.remove();
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Catalog lookup timed out.'));
    }, 9000);

    window[cbName] = (data) => {
      clearTimeout(timer);
      cleanup();
      resolve(data);
    };

    script.onerror = () => {
      clearTimeout(timer);
      cleanup();
      reject(new Error('Could not reach music catalog.'));
    };

    script.referrerPolicy = 'no-referrer';
    const sep = url.includes('?') ? '&' : '?';
    script.src = `${url}${sep}${callbackParam}=${cbName}`;
    document.head.appendChild(script);
  });
}

async function fetchItunesJson(url) {
  try {
    // Keep this a simple CORS GET (no custom headers / no-store) so iOS Safari
    // does not trigger a preflight OPTIONS request.
    const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    return JSON.parse(text);
  } catch {
    return await fetchJsonp(url, 'callback');
  }
}

function extractAppleMusicAlbumId(input) {
  const match = input.match(/music\.apple\.com\/[a-z]{2}\/album\/(?:[^/]+\/)?(\d+)/i);
  return match ? match[1] : null;
}

async function searchViaItunes(q, limit = 15) {
  const albumId = extractAppleMusicAlbumId(q);
  const url = albumId
    ? `https://itunes.apple.com/lookup?id=${encodeURIComponent(albumId)}&entity=album`
    : `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=album&limit=${limit}`;

  const data = await fetchItunesJson(url);
  const results = Array.isArray(data?.results) ? data.results : [];

  return results
    .filter((item) => item.collectionType === 'Album' || item.collectionId)
    .map((item) => ({
      source: 'itunes',
      collectionId: String(item.collectionId),
      title: item.collectionName || '',
      artist: item.artistName || '',
      year: item.releaseDate ? Number(item.releaseDate.slice(0, 4)) : new Date().getFullYear(),
      genre: item.primaryGenreName || 'Other',
      label: '',
      coverUrl: upgradeArtworkUrl(item.artworkUrl100 || item.artworkUrl60 || ''),
      thumbUrl: item.artworkUrl100 || item.artworkUrl60 || '',
      streamUrl: (item.collectionViewUrl || '').split('?')[0],
    }));
}

async function searchViaDeezer(q, limit = 15) {
  const url = `https://api.deezer.com/search/album?q=${encodeURIComponent(q)}&limit=${limit}&output=jsonp`;
  const data = await fetchJsonp(url, 'callback');
  const results = Array.isArray(data?.data) ? data.data : [];

  return results.map((item) => ({
    source: 'deezer',
    collectionId: String(item.id),
    title: item.title || '',
    artist: item.artist?.name || '',
    year: new Date().getFullYear(),
    genre: '',
    label: '',
    coverUrl: item.cover_big || item.cover_xl || item.cover_medium || '',
    thumbUrl: item.cover_medium || item.cover_small || '',
    streamUrl: '',
  }));
}

export async function searchAppleMusicAlbums(query, limit = 15) {
  const q = query.trim();
  if (!q) return [];

  try {
    return await searchViaItunes(q, limit);
  } catch {
    // iOS Safari standalone PWA or content blockers may block itunes.apple.com;
    // automatically fall back to Deezer JSONP (which works reliably in iOS WebKit).
    return await searchViaDeezer(q, limit);
  }
}

export async function fetchAlbumDetails(album) {
  if (!album?.collectionId) return {};

  if (album.source === 'deezer') {
    const url = `https://api.deezer.com/album/${encodeURIComponent(album.collectionId)}?output=jsonp`;
    const data = await fetchJsonp(url, 'callback');
    const rawTracks = Array.isArray(data?.tracks?.data) ? data.tracks.data : [];
    const tracks = splitToVinylSides(
      rawTracks.map((t) => ({
        title: t.title || '',
        duration: formatDurationSec(t.duration),
        previewUrl: t.preview || '',
      })),
    );
    const year = data?.release_date ? Number(String(data.release_date).slice(0, 4)) : album.year;
    const genre = data?.genres?.data?.[0]?.name || album.genre || 'Other';
    const label = data?.label || '';
    return {
      year: year || album.year,
      genre,
      label,
      tracks,
    };
  }

  // Default: iTunes lookup
  const url = `https://itunes.apple.com/lookup?id=${encodeURIComponent(album.collectionId)}&entity=song`;
  const data = await fetchItunesJson(url);
  const items = Array.isArray(data?.results) ? data.results : [];
  const songs = items.filter((item) => item.wrapperType === 'track' && item.kind === 'song');

  const tracks = splitToVinylSides(
    songs.map((song) => ({
      title: song.trackName || '',
      duration: formatDuration(song.trackTimeMillis),
      previewUrl: song.previewUrl || '',
    })),
  );

  return { tracks };
}

function cleanTrackTitle(title = '') {
  return title
    .replace(/\s*[\(\[][^\)\]]*(?:feat\.|ft\.|remaster|deluxe|version|live|edit|mix|mono|stereo|bonus)[^\)\]]*[\)\]]/gi, '')
    .replace(/\s*-\s*(?:remaster|live|radio edit|mono|stereo).*$/i, '')
    .trim();
}

/**
 * Deezer preview URLs contain a short-lived signed `exp=` token that expires
 * after ~15 minutes. Detect expired/expiring URLs so we fetch a fresh one.
 */
export function isPreviewUrlExpired(url = '') {
  if (!url || typeof url !== 'string') return true;
  if (url.includes('dzcdn.net') || url.includes('hdnea=')) {
    const match = url.match(/exp=(\d+)/);
    if (!match) return true;
    const expSec = Number(match[1]);
    return Date.now() / 1000 >= expSec - 30;
  }
  return false;
}

async function queryItunesPreview(query) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
    query,
  )}&media=music&entity=song&limit=5`;
  const data = await fetchItunesJson(url);
  const match = (data?.results || []).find((r) => r.previewUrl);
  return match?.previewUrl || '';
}

async function queryDeezerPreview(query) {
  const dzUrl = `https://api.deezer.com/search/track?q=${encodeURIComponent(
    query,
  )}&limit=5&output=jsonp`;
  const dzData = await fetchJsonp(dzUrl, 'callback');
  const dzMatch = (dzData?.data || []).find((r) => r.preview);
  return dzMatch?.preview || '';
}

/**
 * On-demand preview audio lookup with cleaned-title retries and iOS-safe Deezer fallback.
 */
export async function lookupTrackPreviewUrl(artist = '', trackTitle = '', albumTitle = '') {
  const cleaned = cleanTrackTitle(trackTitle);
  const queries = [
    `${artist} ${trackTitle}`.trim(),
    cleaned && cleaned !== trackTitle ? `${artist} ${cleaned}`.trim() : '',
    albumTitle ? `${artist} ${albumTitle}`.trim() : '',
  ].filter(Boolean);

  for (const q of queries) {
    try {
      const itunesUrl = await queryItunesPreview(q);
      if (itunesUrl) return itunesUrl;
    } catch {
      // iTunes may be blocked on iOS standalone PWA — fall through to Deezer
      break;
    }
  }

  for (const q of queries) {
    try {
      const dzUrl = await queryDeezerPreview(q);
      if (dzUrl) return dzUrl;
    } catch {
      // Try next query
    }
  }

  return '';
}
