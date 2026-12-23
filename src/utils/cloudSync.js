const SYNC_TOKEN_KEY = 'vinyl:gh-sync-token:v1';
const SYNC_GIST_ID_KEY = 'vinyl:gh-sync-gist-id:v1';
const GIST_FILENAME = 'vinyl-collection.json';
const GIST_DESCRIPTION = 'Vinyl — Private Collection Sync';

export function getSyncConfig() {
  try {
    return {
      token: localStorage.getItem(SYNC_TOKEN_KEY) || '',
      gistId: localStorage.getItem(SYNC_GIST_ID_KEY) || '',
    };
  } catch {
    return { token: '', gistId: '' };
  }
}

export function saveSyncConfig({ token, gistId }) {
  try {
    if (token !== undefined) {
      const clean = (token || '').trim();
      if (clean) localStorage.setItem(SYNC_TOKEN_KEY, clean);
      else localStorage.removeItem(SYNC_TOKEN_KEY);
    }
    if (gistId !== undefined) {
      const cleanId = (gistId || '').trim();
      if (cleanId) localStorage.setItem(SYNC_GIST_ID_KEY, cleanId);
      else localStorage.removeItem(SYNC_GIST_ID_KEY);
    }
  } catch {
    // ignore
  }
}

function ghHeaders(token) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

/**
 * Finds an existing private Vinyl sync Gist for this GitHub account, if any.
 */
async function findExistingSyncGist(token) {
  const res = await fetch('https://api.github.com/gists?per_page=50', {
    headers: ghHeaders(token),
  });
  if (res.status === 401) {
    throw new Error('Invalid GitHub token. Create a token with the "gist" scope.');
  }
  if (!res.ok) throw new Error(`GitHub API error (HTTP ${res.status}).`);
  const gists = await res.json();
  const match = (Array.isArray(gists) ? gists : []).find(
    (g) => g?.files && Boolean(g.files[GIST_FILENAME]),
  );
  return match?.id || '';
}

/**
 * Pushes the local collection to a private GitHub Gist (creating it on first sync).
 */
export async function pushCollectionToGist(records, tokenOverride = null, gistIdOverride = null) {
  const cfg = getSyncConfig();
  const token = (tokenOverride ?? cfg.token).trim();
  let gistId = (gistIdOverride ?? cfg.gistId).trim();
  if (!token) throw new Error('Connect a GitHub token first.');

  if (!gistId) {
    gistId = await findExistingSyncGist(token);
  }

  const payload = {
    description: GIST_DESCRIPTION,
    public: false,
    files: {
      [GIST_FILENAME]: {
        content: JSON.stringify(records, null, 2),
      },
    },
  };

  const url = gistId
    ? `https://api.github.com/gists/${encodeURIComponent(gistId)}`
    : 'https://api.github.com/gists';

  const res = await fetch(url, {
    method: gistId ? 'PATCH' : 'POST',
    headers: ghHeaders(token),
    body: JSON.stringify(payload),
  });

  if (res.status === 401) {
    throw new Error('Invalid GitHub token. Make sure it has the "gist" scope.');
  }
  if (!res.ok) {
    throw new Error(`Could not save to GitHub Gist (HTTP ${res.status}).`);
  }

  const data = await res.json();
  if (data?.id) {
    saveSyncConfig({ token, gistId: data.id });
  }
  return { gistId: data.id, updatedAt: data.updated_at };
}

/**
 * Pulls the collection from the private GitHub Gist.
 */
export async function pullCollectionFromGist(tokenOverride = null, gistIdOverride = null) {
  const cfg = getSyncConfig();
  const token = (tokenOverride ?? cfg.token).trim();
  let gistId = (gistIdOverride ?? cfg.gistId).trim();
  if (!token) throw new Error('Connect a GitHub token first.');

  if (!gistId) {
    gistId = await findExistingSyncGist(token);
    if (!gistId) return { records: null, gistId: '' };
  }

  const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
    headers: ghHeaders(token),
  });
  if (res.status === 401) {
    throw new Error('Invalid GitHub token. Make sure it has the "gist" scope.');
  }
  if (!res.ok) {
    throw new Error(`Could not load from GitHub Gist (HTTP ${res.status}).`);
  }

  const data = await res.json();
  saveSyncConfig({ token, gistId: data.id });

  const file = data?.files?.[GIST_FILENAME];
  if (!file) return { records: null, gistId: data.id };

  let rawText = file.content || '';
  if (file.truncated && file.raw_url) {
    const rawRes = await fetch(file.raw_url);
    rawText = await rawRes.text();
  }

  const parsed = JSON.parse(rawText);
  return {
    records: Array.isArray(parsed) ? parsed : [],
    gistId: data.id,
    updatedAt: data.updated_at,
  };
}
