export function parseLrc(lrcText = '') {
  if (!lrcText || typeof lrcText !== 'string') return [];
  const lines = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/;

  for (const rawLine of lrcText.split('\n')) {
    const match = rawLine.trim().match(regex);
    if (!match) continue;
    const mins = Number(match[1]);
    const secs = Number(match[2]);
    const fracStr = match[3] || '0';
    const frac = Number(fracStr) / Math.pow(10, fracStr.length);
    const text = (match[4] || '').trim();
    if (!text) continue;
    lines.push({
      time: mins * 60 + secs + frac,
      text,
    });
  }

  return lines.sort((a, b) => a.time - b.time);
}

export async function fetchSyncedLyrics(artist = '', trackName = '', albumName = '') {
  const cleanArtist = artist.trim();
  const cleanTrack = trackName.trim();
  if (!cleanTrack) return null;

  // 1. Try exact match first
  const params = new URLSearchParams({
    artist_name: cleanArtist,
    track_name: cleanTrack,
  });
  if (albumName?.trim()) params.set('album_name', albumName.trim());

  try {
    const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
      mode: 'cors',
      credentials: 'omit',
    });
    if (res.ok) {
      const data = await res.json();
      return {
        syncedLines: parseLrc(data.syncedLyrics),
        plainLyrics: data.plainLyrics || '',
        instrumental: Boolean(data.instrumental),
      };
    }
  } catch {
    // Fall through to search endpoint
  }

  // 2. Fallback to fuzzy search
  const searchParams = new URLSearchParams({
    artist_name: cleanArtist,
    track_name: cleanTrack,
  });
  const searchRes = await fetch(`https://lrclib.net/api/search?${searchParams.toString()}`, {
    mode: 'cors',
    credentials: 'omit',
  });
  if (!searchRes.ok) return null;
  const list = await searchRes.json();
  if (!Array.isArray(list) || list.length === 0) return null;

  // Prefer an entry that has syncedLyrics
  const best = list.find((item) => item.syncedLyrics) || list[0];
  return {
    syncedLines: parseLrc(best.syncedLyrics),
    plainLyrics: best.plainLyrics || '',
    instrumental: Boolean(best.instrumental),
  };
}
