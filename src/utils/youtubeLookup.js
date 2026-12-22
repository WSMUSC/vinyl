const PIPED_INSTANCES = [
  'https://api.piped.private.coffee',
];

async function queryPiped(query, filter) {
  for (const base of PIPED_INSTANCES) {
    try {
      const url = `${base}/search?q=${encodeURIComponent(query)}&filter=${encodeURIComponent(filter)}`;
      const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
      if (!res.ok) continue;
      const data = await res.json();
      if (Array.isArray(data?.items) && data.items.length > 0) {
        return data.items;
      }
    } catch {
      // Try next instance
    }
  }
  return [];
}

/**
 * Automatically finds an official YouTube full-album playlist (or full album video)
 * for a given artist + album title. Returns a standard youtube.com URL or ''.
 */
export async function findYouTubeAlbumUrl(artist = '', title = '') {
  const cleanQuery = `${artist} ${title}`.trim();
  if (!cleanQuery) return '';

  // 1. Prefer official YouTube Music album playlist (full tracks in order)
  const albums = await queryPiped(cleanQuery, 'music_albums');
  const playlistMatch = albums.find(
    (item) => typeof item?.url === 'string' && item.url.includes('list='),
  );
  if (playlistMatch) {
    return `https://www.youtube.com${playlistMatch.url}`;
  }

  // 2. Fallback: full album video
  const videos = await queryPiped(`${cleanQuery} full album`, 'videos');
  const videoMatch = videos.find(
    (item) => typeof item?.url === 'string' && item.url.includes('/watch?v='),
  );
  if (videoMatch) {
    return `https://www.youtube.com${videoMatch.url}`;
  }

  return '';
}
