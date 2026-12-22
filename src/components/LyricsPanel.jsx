import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { fetchSyncedLyrics } from '../utils/lyricsLookup';

export default function LyricsPanel({
  record,
  selectedTrackIndex,
  onSelectTrackIndex,
  elapsed,
  onSeek,
  onActiveLineChange,
}) {
  const tracks = useMemo(() => record?.tracks || [], [record?.tracks]);
  const activeTrack = tracks[selectedTrackIndex] || tracks[0] || null;

  const [loading, setLoading] = useState(false);
  const [lyricsData, setLyricsData] = useState(null);
  const [notFound, setNotFound] = useState(false);

  const activeLineRef = useRef(null);
  const scrollBoxRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    if (!activeTrack?.title) {
      setLyricsData(null);
      setNotFound(false);
      return undefined;
    }

    setLoading(true);
    setNotFound(false);
    fetchSyncedLyrics(record.artist, activeTrack.title, record.title)
      .then((res) => {
        if (cancelled) return;
        if (!res || (!res.syncedLines.length && !res.plainLyrics && !res.instrumental)) {
          setLyricsData(null);
          setNotFound(true);
        } else {
          setLyricsData(res);
          setNotFound(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLyricsData(null);
          setNotFound(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [record?.id, record?.artist, record?.title, activeTrack?.title]);

  const syncedLines = lyricsData?.syncedLines || [];

  const activeLineIndex = useMemo(() => {
    if (syncedLines.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < syncedLines.length; i += 1) {
      if (syncedLines[i].time <= elapsed + 0.15) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [syncedLines, elapsed]);

  // Share the currently active lyric line with the full-screen vinyl player
  useEffect(() => {
    if (!onActiveLineChange) return;
    const text = activeLineIndex >= 0 ? syncedLines[activeLineIndex]?.text || '' : '';
    onActiveLineChange(text);
  }, [activeLineIndex, syncedLines, onActiveLineChange]);

  useEffect(() => {
    if (activeLineIndex < 0 || !activeLineRef.current || !scrollBoxRef.current) return;
    const box = scrollBoxRef.current;
    const el = activeLineRef.current;
    const targetTop = el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2;
    box.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
  }, [activeLineIndex]);

  if (tracks.length === 0) return null;

  return (
    <section className="drawer-section lyrics-section">
      <div className="lyrics-header">
        <h3 className="drawer-section-title">Lyrics</h3>
        <div className="lyrics-controls">
          <select
            aria-label="Select track"
            className="lyrics-track-select"
            value={selectedTrackIndex}
            onChange={(e) => onSelectTrackIndex(Number(e.target.value))}
          >
            {tracks.map((t, i) => (
              <option key={i} value={i}>
                {t.number ? `${t.number} · ` : `${i + 1}. `}
                {t.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="lyrics-box" ref={scrollBoxRef}>
        {loading ? (
          <div className="lyrics-status">
            <Loader2 size={16} className="spin-slow" />
            <span>Loading lyrics…</span>
          </div>
        ) : notFound ? (
          <div className="lyrics-status">No lyrics found for “{activeTrack?.title}”.</div>
        ) : lyricsData?.instrumental ? (
          <div className="lyrics-status">Instrumental track</div>
        ) : syncedLines.length > 0 ? (
          <div className="lyrics-lines">
            <p className="lyrics-hint">Tap the line you hear to lock sync</p>
            {syncedLines.map((line, i) => {
              const isActive = i === activeLineIndex;
              const isPast = activeLineIndex >= 0 && i < activeLineIndex;
              return (
                <button
                  key={`${line.time}-${i}`}
                  ref={isActive ? activeLineRef : null}
                  type="button"
                  className={`lyric-line ${isActive ? 'is-active' : ''} ${isPast ? 'is-past' : ''}`}
                  onClick={() => onSeek(line.time)}
                >
                  {line.text}
                </button>
              );
            })}
          </div>
        ) : (
          <pre className="lyrics-plain">{lyricsData?.plainLyrics}</pre>
        )}
      </div>
    </section>
  );
}
