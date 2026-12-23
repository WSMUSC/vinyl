const TOKEN_KEY = 'vinyl:discogs-token:v1';

export function getDiscogsToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function saveDiscogsToken(token) {
  try {
    const clean = (token || '').trim();
    if (clean) {
      localStorage.setItem(TOKEN_KEY, clean);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function mapDiscogsColorToPreset(text = '') {
  const s = text.toLowerCase();
  if (!s) return null;
  if (s.includes('picture disc')) return 'picture-disc';
  if (s.includes('splatter')) return 'splatter';
  if (s.includes('orange') && s.includes('glitter')) return 'orange-glitter';
  if (s.includes('coke bottle')) return 'coke-bottle';
  if (s.includes('lavender') || s.includes('lilac') || s.includes('purple') || s.includes('violet')) {
    return 'lavender-marble';
  }
  if (s.includes('smoke') || s.includes('grey') || s.includes('gray') || s.includes('silver')) {
    return 'smoke-marble';
  }
  if (s.includes('clear') || s.includes('crystal') || s.includes('transparent')) return 'clear';
  if (s.includes('orange') || s.includes('tangerine')) return 'orange-glitter';
  if (s.includes('amber') || s.includes('gold') || s.includes('yellow')) return 'amber';
  if (s.includes('pink') || s.includes('rose') || s.includes('magenta')) return 'pink';
  if (s.includes('red') || s.includes('ruby') || s.includes('crimson') || s.includes('oxblood') || s.includes('burgundy')) {
    return 'red';
  }
  if (s.includes('blue') || s.includes('cobalt') || s.includes('teal') || s.includes('turquoise')) {
    return 'cobalt';
  }
  if (s.includes('green') || s.includes('emerald') || s.includes('jade') || s.includes('olive')) {
    return 'forest';
  }
  if (s.includes('cream') || s.includes('bone') || s.includes('white') || s.includes('ivory') || s.includes('beige')) {
    return 'cream';
  }
  if (s.includes('black')) return 'black';
  return null;
}

export async function searchDiscogsVinyl(query, token, page = 1) {
  const q = (query || '').trim();
  const tok = (token || '').trim();
  if (!q) return { items: [], page: 1, totalPages: 1, totalItems: 0 };
  if (!tok) throw new Error('Please enter your free Discogs Personal Access Token first.');

  const url = `https://api.discogs.com/database/search?q=${encodeURIComponent(
    q,
  )}&type=release&format=vinyl&per_page=25&page=${page}&token=${encodeURIComponent(tok)}`;

  const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (res.status === 401) {
    throw new Error('Invalid Discogs token. Check your token at discogs.com/settings/developers.');
  }
  if (!res.ok) {
    throw new Error(`Discogs error (HTTP ${res.status}).`);
  }
  const data = await res.json();
  const rawItems = Array.isArray(data?.results) ? data.results : [];
  const pagination = data?.pagination || {};

  const items = rawItems.map((item) => ({
    id: item.id,
    title: item.title || '',
    year: item.year ? Number(item.year) : null,
    country: item.country || '',
    label: Array.isArray(item.label) ? item.label[0] || '' : '',
    catno: item.catno || '',
    formats: Array.isArray(item.format) ? item.format.join(', ') : '',
    thumb: item.thumb || item.cover_image || '',
  }));

  return {
    items,
    page: pagination.page || page,
    totalPages: pagination.pages || 1,
    totalItems: pagination.items || items.length,
  };
}

export async function searchDiscogsByBarcode(barcode, token) {
  const code = String(barcode || '').replace(/\s+/g, '').trim();
  const tok = (token || '').trim();
  if (!code) return { items: [], page: 1, totalPages: 1, totalItems: 0 };
  if (!tok) throw new Error('Connect your free Discogs token to look up scanned barcodes.');

  const url = `https://api.discogs.com/database/search?barcode=${encodeURIComponent(
    code,
  )}&type=release&format=vinyl&per_page=15&token=${encodeURIComponent(tok)}`;

  const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (res.status === 401) {
    throw new Error('Invalid Discogs token. Check your token at discogs.com/settings/developers.');
  }
  if (!res.ok) {
    throw new Error(`Discogs barcode lookup error (HTTP ${res.status}).`);
  }
  const data = await res.json();
  const rawItems = Array.isArray(data?.results) ? data.results : [];
  const pagination = data?.pagination || {};

  const items = rawItems.map((item) => ({
    id: item.id,
    title: item.title || '',
    year: item.year ? Number(item.year) : null,
    country: item.country || '',
    label: Array.isArray(item.label) ? item.label[0] || '' : '',
    catno: item.catno || '',
    formats: Array.isArray(item.format) ? item.format.join(', ') : '',
    thumb: item.thumb || item.cover_image || '',
  }));

  return {
    items,
    page: pagination.page || 1,
    totalPages: pagination.pages || 1,
    totalItems: pagination.items || items.length,
  };
}

export async function fetchDiscogsReleaseDetails(releaseId, token) {
  const tok = (token || '').trim();
  if (!releaseId || !tok) return null;

  const url = `https://api.discogs.com/releases/${encodeURIComponent(
    releaseId,
  )}?token=${encodeURIComponent(tok)}`;

  const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (!res.ok) {
    throw new Error(`Could not load Discogs pressing (HTTP ${res.status}).`);
  }
  const data = await res.json();

  const firstFormat = Array.isArray(data?.formats) ? data.formats[0] : null;
  const formatDesc = Array.isArray(firstFormat?.descriptions)
    ? firstFormat.descriptions.join(', ')
    : '';
  const pressingText = firstFormat?.text || formatDesc || '';
  const firstLabel = Array.isArray(data?.labels) ? data.labels[0] : null;

  const images = Array.isArray(data?.images)
    ? data.images
        .filter((img) => img?.uri || img?.uri150)
        .slice(0, 12)
        .map((img) => ({
          type: img.type || 'secondary',
          uri: img.uri || img.uri150,
          thumb: img.uri150 || img.uri,
        }))
    : [];

  const artistNames = Array.isArray(data?.artists)
    ? data.artists
        .map((a) => (a?.name || '').replace(/\s*\(\d+\)$/, ''))
        .filter(Boolean)
        .join(', ')
    : '';

  const rawTracks = Array.isArray(data?.tracklist) ? data.tracklist : [];
  const tracks = rawTracks
    .filter((t) => t?.type_ !== 'heading' && t?.title)
    .map((t, idx) => {
      const pos = String(t.position || '').trim();
      const sideMatch = pos.match(/^([A-D])/i);
      const side = sideMatch ? sideMatch[1].toUpperCase() : idx < rawTracks.length / 2 ? 'A' : 'B';
      return {
        side,
        number: pos || `${side}${idx + 1}`,
        title: t.title,
        duration: t.duration || '',
        previewUrl: '',
      };
    });

  return {
    id: data.id,
    title: data.title || '',
    artist: artistNames,
    genre: Array.isArray(data?.genres) ? data.genres[0] || '' : '',
    label: firstLabel?.name || '',
    catalogNumber: firstLabel?.catno && firstLabel.catno !== 'none' ? firstLabel.catno : '',
    year: data.year ? Number(data.year) : null,
    country: data.country || '',
    pressingText,
    suggestedColor: mapDiscogsColorToPreset(`${pressingText} ${formatDesc}`),
    coverUrl: images[0]?.uri || '',
    images,
    tracks,
  };
}
