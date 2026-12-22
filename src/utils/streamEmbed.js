export function isIOSDevice() {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

/**
 * On iPhone/iPad (especially Home Screen PWAs), opening music:// launches
 * the native Apple Music app directly instead of a broken in-app webview.
 */
export function toAppleMusicHref(httpsUrl) {
  if (!httpsUrl) return '';
  if (isIOSDevice()) {
    return httpsUrl.replace(/^https?:\/\//i, 'music://');
  }
  return httpsUrl;
}

/**
 * Parses a Spotify, Apple Music, or YouTube URL into an iframe embed descriptor.
 * Returns null if the URL is empty or not a recognized streaming link.
 */
export function parseStreamEmbed(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let url;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return null;
  }

  const host = url.hostname.replace(/^www\./, '').toLowerCase();

  // Spotify: open.spotify.com/(intl-xx/)?(album|track|playlist)/<id>
  if (host === 'open.spotify.com') {
    const match = url.pathname.match(
      /^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(album|track|playlist)\/([a-zA-Z0-9]+)/,
    );
    if (match) {
      const [, type, id] = match;
      return {
        provider: 'Spotify',
        type,
        embedUrl: `https://open.spotify.com/embed/${type}/${id}?utm_source=generator&theme=0`,
        externalUrl: `https://open.spotify.com/${type}/${id}`,
        height: type === 'track' ? 152 : 352,
      };
    }
  }

  // Apple Music: (embed.|geo.)music.apple.com/(<region>/)?(album|playlist|song)/...
  if (
    host === 'music.apple.com' ||
    host === 'embed.music.apple.com' ||
    host === 'geo.music.apple.com' ||
    host === 'itunes.apple.com'
  ) {
    const match = url.pathname.match(/^\/(?:([a-z]{2})\/)?((?:album|playlist|song)\/.+)/i);
    if (match) {
      const region = (match[1] || 'us').toLowerCase();
      const restPath = match[2];
      const trackParam = url.searchParams.get('i');
      const embedParams = new URLSearchParams({ theme: 'dark' });
      if (trackParam) embedParams.set('i', trackParam);
      const externalSuffix = trackParam ? `?i=${encodeURIComponent(trackParam)}` : '';
      const isSingleTrack = Boolean(trackParam) || restPath.startsWith('song/');
      return {
        provider: 'Apple Music',
        type: isSingleTrack ? 'track' : 'album',
        embedUrl: `https://embed.music.apple.com/${region}/${restPath}?${embedParams.toString()}`,
        externalUrl: `https://music.apple.com/${region}/${restPath}${externalSuffix}`,
        height: isSingleTrack ? 175 : 380,
      };
    }
  }

  // YouTube & YouTube Music
  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtu.be'
  ) {
    const listId = url.searchParams.get('list');
    let videoId = null;

    if (host === 'youtu.be') {
      videoId = url.pathname.slice(1).split('/')[0] || null;
    } else if (url.pathname === '/watch') {
      videoId = url.searchParams.get('v');
    } else if (url.pathname.startsWith('/embed/')) {
      videoId = url.pathname.split('/')[2] || null;
    } else if (url.pathname.startsWith('/shorts/')) {
      videoId = url.pathname.split('/')[2] || null;
    }

    if (videoId && /^[a-zA-Z0-9_-]{6,}$/.test(videoId)) {
      const listQuery = listId ? `?list=${encodeURIComponent(listId)}` : '';
      return {
        provider: 'YouTube',
        type: listId ? 'playlist' : 'video',
        embedUrl: `https://www.youtube.com/embed/${videoId}${listQuery}`,
        externalUrl: trimmed,
        height: 240,
      };
    }

    if (listId && /^[a-zA-Z0-9_-]{6,}$/.test(listId)) {
      return {
        provider: 'YouTube',
        type: 'playlist',
        embedUrl: `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(listId)}`,
        externalUrl: trimmed,
        height: 240,
      };
    }
  }

  return null;
}

export function buildSearchLinks(artist = '', title = '') {
  const query = encodeURIComponent(`${artist} ${title}`.trim());
  return {
    spotify: `https://open.spotify.com/search/${query}`,
    appleMusic: `https://music.apple.com/us/search?term=${query}`,
    youtube: `https://www.youtube.com/results?search_query=${query}+full+album`,
  };
}
