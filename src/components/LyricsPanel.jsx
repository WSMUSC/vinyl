import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Pause, Play, RotateCcw } from 'lucide-react';
import { fetchSyncedLyrics } from '../utils/lyricsLookup';

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export default function LyricsPanel({ record, selectedTrackIndex, onSelectTrackIndex }) {
  const tracks = useMemo(() => record?.tracks || [], [record?.tracks]);
  const activeTrack = tracks[selectedTrackIndex] || tracks[0] || null;

  const [loading, setLoading] = useState(false);
  const [lyricsData, setLyricsData] = useState(null);
  const [notFound, setNotFound] = useState(false);

  // Sync timer state
  const [syncRunning, setSyncRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const activeLineRef = useRef(null);
  const scrollBoxRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    setSyncRunning(false);
    setElapsed(0);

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

  useEffect(() => {
    if (!syncRunning) return undefined;
    const startWall = performance.now() - elapsed * 1000;
    const id = setInterval(() => {
      setElapsed((performance.now() - startWall) / 1000);
    }, 150);
    return () => clearInterval(id);
  }, [syncRunning]);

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

  // Smoothly keep the active lyric line centered inside the lyrics box
  useEffect(() => {
    if (activeLineIndex < 0 || !activeLineRef.current || !scrollBoxRef.current) return;
    const box = scrollBoxRef.current;
    const el = activeLineRef.current;
    const targetTop = el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2;
    box.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
  }, [activeLineIndex]);

  if (tracks.length === 0) return null;

  const handleTapLine = (lineTime) => {
    setElapsed(lineTime);
    setSyncRunning(true);
  };

  return (
    <section className="drawer-section lyrics-section">
      <div className="lyrics-header">
        <h3 className="drawer-section-title">Lyrics</h3>
        <div className="lyrics-controls">
          <select
            aria-label="Select track for lyrics"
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

          {syncedLines.length > 0 && (
            <>
              <button
                type="button"
                className={`lyrics-sync-btn ${syncRunning ? 'is-running' : ''}`}
                onClick={() => setSyncRunning((prev) => !prev)}
                title={syncRunning ? 'Pause lyric sync' : 'Start lyric sync'}
              >
                {syncRunning ? <Pause size={12} /> : <Play size={12} />}
                <span className="mono">{formatClock(elapsed)}</span>
              </button>
              <button
                type="button"
                className="icon-btn icon-btn--xs"
                onClick={() => {
                  setSyncRunning(false);
                  setElapsed(0);
                  if (scrollBoxRef.current) scrollBoxRef.current.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                aria-label="Reset lyric timer"
                title="Reset to 0:00"
              >
                <RotateCcw size={12} />
              </button>
            </>
          )}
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
            <p className="lyrics-hint">Tap play or tap any line to sync with the music</p>
            {syncedLines.map((line, i) => {
              const isActive = i === activeLineIndex;
              const isPast = activeLineIndex >= 0 && i < activeLineIndex;
              return (
                <button
                  key={`${line.time}-${i}`}
                  ref={isActive ? activeLineRef : null}
                  type="button"
                  className={`lyric-line ${isActive ? 'is-active' : ''} ${isPast ? 'is-past' : ''}`}
                  onClick={() => handleTapLine(line.time)}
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
