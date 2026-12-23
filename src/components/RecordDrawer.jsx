import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Disc3,
  Edit3,
  ExternalLink,
  Heart,
  Maximize2,
  Minimize2,
  Music2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  SkipBack,
  SkipForward,
  Star,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import SleeveArtwork from './SleeveArtwork';
import VinylDisc from './VinylDisc';
import { VINYL_COLORS } from '../utils/vinylThemes';
import { buildSearchLinks, parseStreamEmbed } from '../utils/streamEmbed';
import { isPreviewUrlExpired, lookupTrackPreviewUrl } from '../utils/appleMusicSearch';
import {
  analogAudio,
  getAnalogSoundEnabled,
  setAnalogSoundEnabled,
} from '../utils/analogAudio';

const MEDLEY_CROSSFADE_SEC = 1.5;
const TRIGGER_BEFORE_END_SEC = 1.8;
const SKIP_FADE_SEC = 0.35;
const DROP_FADE_SEC = 0.3;
const LIFT_FADE_SEC = 0.15;
const SILENT_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

function parseDurationSec(durStr) {
  if (!durStr || typeof durStr !== 'string') return 210;
  const parts = durStr.trim().split(':').map(Number);
  if (parts.length === 2 && !parts.some(Number.isNaN)) {
    return Math.max(30, parts[0] * 60 + parts[1]);
  }
  return 210;
}

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function supportsVolumeFade(audioEl) {
  if (!audioEl) return false;
  const prev = audioEl.volume;
  try {
    audioEl.volume = 0.5;
    const supported = Math.abs(audioEl.volume - 0.5) < 0.05;
    audioEl.volume = prev;
    return supported;
  } catch {
    return false;
  }
}

export default function RecordDrawer({
  record,
  autoSpin = false,
  onClose,
  onEdit,
  onDelete,
  onLogSpin,
  onToggleFavorite,
  onMoveToOwned,
}) {
  const [isSpinning, setIsSpinning] = useState(autoSpin);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [sleeveViewerOpen, setSleeveViewerOpen] = useState(false);
  const [sleeveFlipped, setSleeveFlipped] = useState(false);
  const [isFlippingDisc, setIsFlippingDisc] = useState(false);
  const [manualSide, setManualSide] = useState('A');
  const [analogEnabled, setAnalogEnabled] = useState(() => getAnalogSoundEnabled());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [selectedTrackIndex, setSelectedTrackIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [audioLoading, setAudioLoading] = useState(false);

  const scrollRef = useRef(null);
  const deckARef = useRef(null);
  const deckBRef = useRef(null);
  const activeDeckRef = useRef('A'); // 'A' | 'B'
  const fadeTimerRef = useRef(null);
  const crossfadingRef = useRef(false);
  const previewCacheRef = useRef({});
  const preloadedDeckRef = useRef({ deck: null, idx: -1, url: '' });
  const decksUnlockedRef = useRef(false);
  const isSpinningRef = useRef(isSpinning);
  const selectedTrackIndexRef = useRef(selectedTrackIndex);
  const isSwitchingTrackRef = useRef(false);

  isSpinningRef.current = isSpinning;
  selectedTrackIndexRef.current = selectedTrackIndex;

  const tracks = useMemo(() => record?.tracks || [], [record?.tracks]);
  const activeTrack = tracks[selectedTrackIndex] || tracks[0] || null;

  const getDeck = useCallback(
    (which) => (which === 'A' ? deckARef.current : deckBRef.current),
    [],
  );

  const cancelFade = useCallback(() => {
    if (fadeTimerRef.current) {
      clearInterval(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    crossfadingRef.current = false;
  }, []);

  const stopAllDecks = useCallback(
    (fadeOut = false) => {
      cancelFade();
      analogAudio.stopCrackle();
      const activeDeck = getDeck(activeDeckRef.current);
      const otherDeck = getDeck(activeDeckRef.current === 'A' ? 'B' : 'A');

      if (otherDeck) {
        isSwitchingTrackRef.current = true;
        otherDeck.pause();
        try {
          otherDeck.volume = 1;
        } catch {
          // iOS
        }
        isSwitchingTrackRef.current = false;
      }

      if (
        fadeOut &&
        activeDeck &&
        !activeDeck.paused &&
        activeDeck.src !== SILENT_WAV &&
        supportsVolumeFade(activeDeck)
      ) {
        const startVol = activeDeck.volume;
        const startTime = performance.now();
        const fadeMs = LIFT_FADE_SEC * 1000;
        fadeTimerRef.current = setInterval(() => {
          const t = Math.min(1, (performance.now() - startTime) / fadeMs);
          try {
            activeDeck.volume = Math.max(0, startVol * Math.cos((t * Math.PI) / 2));
          } catch {
            // ignore
          }
          if (t >= 1) {
            cancelFade();
            isSwitchingTrackRef.current = true;
            activeDeck.pause();
            try {
              activeDeck.volume = 1;
            } catch {
              // ignore
            }
            isSwitchingTrackRef.current = false;
          }
        }, 30);
        return;
      }

      isSwitchingTrackRef.current = true;
      if (activeDeck) {
        activeDeck.pause();
        try {
          activeDeck.volume = 1;
        } catch {
          // iOS
        }
      }
      isSwitchingTrackRef.current = false;
    },
    [cancelFade, getDeck],
  );

  const resolvePreviewUrl = useCallback(
    async (track, forceFresh = false) => {
      if (!record) return '';
      const trackTitle = track?.title || record.title;
      const cacheKey = `${record.id}::${trackTitle}`;

      if (!forceFresh) {
        if (track?.previewUrl && !isPreviewUrlExpired(track.previewUrl)) {
          return track.previewUrl;
        }
        const cached = previewCacheRef.current[cacheKey];
        if (cached && !isPreviewUrlExpired(cached)) {
          return cached;
        }
      }

      const url = await lookupTrackPreviewUrl(record.artist, trackTitle, record.title);
      if (url) previewCacheRef.current[cacheKey] = url;
      return url || '';
    },
    [record],
  );

  // Unlock both audio decks inside a user gesture so iOS Safari allows automated crossfades
  const unlockBothDecks = useCallback(() => {
    if (decksUnlockedRef.current) return;
    decksUnlockedRef.current = true;
    [deckARef.current, deckBRef.current].forEach((d) => {
      if (!d || d.src) return;
      try {
        d.src = SILENT_WAV;
        const p = d.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (d.src === SILENT_WAV) {
              d.pause();
            }
          }).catch(() => {});
        }
      } catch {
        // ignore
      }
    });
  }, []);

  // Pre-fetch AND pre-buffer the next track directly into the standby deck for zero-gap crossfade
  const prefetchNextTrack = useCallback(
    async (currentIdx) => {
      if (!tracks.length || tracks.length === 1) return;
      const nextIdx = (currentIdx + 1) % tracks.length;
      const standbyName = activeDeckRef.current === 'A' ? 'B' : 'A';
      const standbyDeck = getDeck(standbyName);
      if (!standbyDeck) return;

      try {
        const url = await resolvePreviewUrl(tracks[nextIdx]);
        if (!url || !isSpinningRef.current || crossfadingRef.current) return;
        // Don't overwrite if active deck switched while resolving
        if (activeDeckRef.current === standbyName) return;
        if (standbyDeck.src !== url) {
          isSwitchingTrackRef.current = true;
          standbyDeck.src = url;
          standbyDeck.preload = 'auto';
          standbyDeck.load();
          isSwitchingTrackRef.current = false;
        }
        preloadedDeckRef.current = { deck: standbyName, idx: nextIdx, url };
      } catch {
        // ignore prefetch failure
      }
    },
    [tracks, getDeck, resolvePreviewUrl],
  );

  // Play a specific track immediately (or with a quick smooth crossfade on manual skip)
  const playTrackIndex = useCallback(
    async (idx, { resumeCurrent = false, crossfadeSec = 0 } = {}) => {
      if (!record) return;
      const targetTrack = tracks[idx] || null;

      const currentDeckName = activeDeckRef.current;
      const currentDeck = getDeck(currentDeckName);
      const nextDeckName = currentDeckName === 'A' ? 'B' : 'A';
      const nextDeck = getDeck(nextDeckName);

      if (!currentDeck || !nextDeck) return;

      // Resume same deck if paused mid-song (with smooth 1s fade-in)
      if (resumeCurrent && currentDeck.src && currentDeck.src !== SILENT_WAV && !currentDeck.ended) {
        const canFadeIn = supportsVolumeFade(currentDeck);
        if (canFadeIn) currentDeck.volume = 0;
        try {
          await currentDeck.play();
          prefetchNextTrack(idx);
          if (canFadeIn) {
            cancelFade();
            const startTime = performance.now();
            const fadeMs = DROP_FADE_SEC * 1000;
            fadeTimerRef.current = setInterval(() => {
              const t = Math.min(1, (performance.now() - startTime) / fadeMs);
              try {
                currentDeck.volume = Math.min(1, Math.sin((t * Math.PI) / 2));
              } catch {
                // ignore
              }
              if (t >= 1) {
                cancelFade();
                try {
                  currentDeck.volume = 1;
                } catch {
                  // ignore
                }
              }
            }, 30);
          }
          return;
        } catch {
          // Fall through to reload
        }
      }

      // Use pre-buffered standby deck if it already has this exact track loaded and non-expired!
      const isPreloaded =
        preloadedDeckRef.current.deck === nextDeckName &&
        preloadedDeckRef.current.idx === idx &&
        Boolean(preloadedDeckRef.current.url) &&
        !isPreviewUrlExpired(preloadedDeckRef.current.url) &&
        nextDeck.src === preloadedDeckRef.current.url;

      let url = isPreloaded ? preloadedDeckRef.current.url : '';
      if (!url) {
        setAudioLoading(true);
        try {
          url = await resolvePreviewUrl(targetTrack, false);
        } finally {
          setAudioLoading(false);
        }
      }

      if (!url || !isSpinningRef.current) return;

      const hasOutgoing = !currentDeck.paused && currentDeck.src !== SILENT_WAV;
      const canVolumeFade = supportsVolumeFade(nextDeck);

      cancelFade();
      isSwitchingTrackRef.current = true;

      try {
        if (nextDeck.src !== url) {
          nextDeck.src = url;
          nextDeck.load();
        }
        nextDeck.currentTime = 0;
        if (canVolumeFade) {
          nextDeck.volume = 0;
        } else {
          try {
            nextDeck.volume = 1;
          } catch {
            // iOS
          }
        }

        try {
          await nextDeck.play();
        } catch (playErr) {
          // If the saved URL failed/expired (e.g. 403), force a fresh lookup and retry once
          if (playErr?.name !== 'AbortError' && isSpinningRef.current) {
            const freshUrl = await resolvePreviewUrl(targetTrack, true);
            if (freshUrl && freshUrl !== url) {
              nextDeck.src = freshUrl;
              nextDeck.load();
              nextDeck.currentTime = 0;
              await nextDeck.play();
            } else {
              throw playErr;
            }
          } else {
            throw playErr;
          }
        }

        activeDeckRef.current = nextDeckName;
        setSelectedTrackIndex(idx);
        setElapsed(0);

        if (canVolumeFade) {
          crossfadingRef.current = hasOutgoing;
          const fadeMs = (crossfadeSec > 0 ? crossfadeSec : DROP_FADE_SEC) * 1000;
          const startTime = performance.now();
          const outStartVol = hasOutgoing ? currentDeck.volume : 0;

          fadeTimerRef.current = setInterval(() => {
            const t = Math.min(1, (performance.now() - startTime) / fadeMs);
            const fadeOut = Math.cos((t * Math.PI) / 2);
            const fadeIn = Math.sin((t * Math.PI) / 2);
            try {
              if (hasOutgoing) {
                currentDeck.volume = Math.max(0, Math.min(1, outStartVol * fadeOut));
              }
              nextDeck.volume = Math.max(0, Math.min(1, fadeIn));
            } catch {
              // ignore
            }
            if (t >= 1) {
              cancelFade();
              isSwitchingTrackRef.current = true;
              if (hasOutgoing) currentDeck.pause();
              try {
                currentDeck.volume = 1;
                nextDeck.volume = 1;
              } catch {
                // ignore
              }
              isSwitchingTrackRef.current = false;
              prefetchNextTrack(idx);
            }
          }, 30);
        } else if (hasOutgoing) {
          // On iOS (hardware volume), overlap smoothly then stop outgoing deck cleanly
          const overlapMs = (crossfadeSec > 0 ? crossfadeSec : SKIP_FADE_SEC) * 1000;
          crossfadingRef.current = true;
          fadeTimerRef.current = setTimeout(() => {
            cancelFade();
            isSwitchingTrackRef.current = true;
            currentDeck.pause();
            isSwitchingTrackRef.current = false;
            prefetchNextTrack(idx);
          }, overlapMs);
        } else {
          currentDeck.pause();
          prefetchNextTrack(idx);
        }
      } catch {
        // Autoplay may be blocked until direct user tap
      } finally {
        isSwitchingTrackRef.current = false;
      }
    },
    [record, tracks, getDeck, resolvePreviewUrl, prefetchNextTrack, cancelFade],
  );

  // Trigger continuous 1.5-second crossfade into the next track
  const triggerNextCrossfade = useCallback(() => {
    if (!isSpinningRef.current || crossfadingRef.current || tracks.length === 0) return;
    const nextIdx = (selectedTrackIndexRef.current + 1) % tracks.length;
    crossfadingRef.current = true;
    playTrackIndex(nextIdx, { crossfadeSec: MEDLEY_CROSSFADE_SEC });
  }, [tracks.length, playTrackIndex]);

  // Reset state when switching records
  useEffect(() => {
    stopAllDecks();
    setIsSpinning(autoSpin);
    setIsFullScreen(false);
    setSleeveViewerOpen(false);
    setSleeveFlipped(false);
    setManualSide('A');
    setConfirmDelete(false);
    setSelectedTrackIndex(0);
    setElapsed(0);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;

    if (autoSpin && record) {
      playTrackIndex(0, { crossfadeSec: 0 });
    }
    return () => stopAllDecks();
  }, [record?.id, autoSpin]);

  // Keep gentle vinyl crackle synced to spinning state & toggle
  useEffect(() => {
    if (isSpinning && analogEnabled) {
      analogAudio.startCrackle();
    } else {
      analogAudio.stopCrackle();
    }
  }, [isSpinning, analogEnabled]);

  // Smooth elapsed tracker + automatic crossfade trigger before track end
  useEffect(() => {
    if (!isSpinning) return undefined;
    const id = setInterval(() => {
      const activeDeck = getDeck(activeDeckRef.current);
      if (activeDeck && !activeDeck.paused && Number.isFinite(activeDeck.currentTime)) {
        setElapsed(activeDeck.currentTime);

        if (
          tracks.length > 1 &&
          !crossfadingRef.current &&
          Number.isFinite(activeDeck.duration) &&
          activeDeck.duration > 4
        ) {
          const remaining = activeDeck.duration - activeDeck.currentTime;
          if (remaining <= TRIGGER_BEFORE_END_SEC) {
            triggerNextCrossfade();
          }
        }
      } else {
        setElapsed((prev) => prev + 0.15);
      }
    }, 150);
    return () => clearInterval(id);
  }, [isSpinning, tracks.length, getDeck, triggerNextCrossfade]);

  useEffect(() => {
    if (!record) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (sleeveViewerOpen) {
          setSleeveViewerOpen(false);
        } else if (isFullScreen) {
          setIsFullScreen(false);
        } else {
          stopAllDecks();
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [record, onClose, isFullScreen, sleeveViewerOpen, stopAllDecks]);

  // Sync Lock Screen / CarPlay Now Playing / AirPods / steering wheel controls
  useEffect(() => {
    if (!record || typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return undefined;
    }
    try {
      navigator.mediaSession.playbackState = isSpinning ? 'playing' : 'paused';
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: activeTrack?.title || record.title,
        artist: record.artist,
        album: record.title,
        artwork: record.coverUrl
          ? [
              { src: record.coverUrl, sizes: '256x256', type: 'image/jpeg' },
              { src: record.coverUrl, sizes: '512x512', type: 'image/jpeg' },
            ]
          : [],
      });
      navigator.mediaSession.setActionHandler('play', () => {
        setIsSpinning(true);
        isSpinningRef.current = true;
        playTrackIndex(selectedTrackIndexRef.current, { resumeCurrent: true });
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        setIsSpinning(false);
        stopAllDecks(false);
      });
      navigator.mediaSession.setActionHandler('stop', () => {
        setIsSpinning(false);
        stopAllDecks(false);
      });
      if (tracks.length > 1) {
        navigator.mediaSession.setActionHandler('nexttrack', () => {
          const nextIdx = (selectedTrackIndexRef.current + 1) % tracks.length;
          setIsSpinning(true);
          isSpinningRef.current = true;
          playTrackIndex(nextIdx, { crossfadeSec: document.hidden ? 0 : SKIP_FADE_SEC });
        });
        navigator.mediaSession.setActionHandler('previoustrack', () => {
          const prevIdx = (selectedTrackIndexRef.current - 1 + tracks.length) % tracks.length;
          setIsSpinning(true);
          isSpinningRef.current = true;
          playTrackIndex(prevIdx, { crossfadeSec: document.hidden ? 0 : SKIP_FADE_SEC });
        });
      }
    } catch {
      // Ignore on unsupported browsers
    }
    return undefined;
  }, [record, activeTrack, isSpinning, tracks.length, playTrackIndex, stopAllDecks]);

  // Calculate exact needle angle across the active side's grooves (21.5deg outer -> 36.5deg inner)
  const { activeSide, needleAngle } = useMemo(() => {
    const currentSide =
      tracks.length > 0 && activeTrack ? (activeTrack.side || 'A').toUpperCase() : manualSide;

    if (!isSpinning) {
      return { activeSide: currentSide, needleAngle: -6 };
    }
    if (tracks.length === 0 || !activeTrack) {
      const progress = Math.min(1, elapsed / 1200);
      return { activeSide: manualSide, needleAngle: 21.5 + progress * 15 };
    }

    const sideTracks = tracks.filter((t) => (t.side || 'A').toUpperCase() === currentSide);
    const durations = sideTracks.map((t) => parseDurationSec(t.duration));
    const totalSideSec = durations.reduce((a, b) => a + b, 0) || 1200;
    const indexInSide = Math.max(0, sideTracks.indexOf(activeTrack));
    const priorSec = durations.slice(0, indexInSide).reduce((a, b) => a + b, 0);
    const currentTrackDur = durations[indexInSide] || 210;
    const currentPosSec = priorSec + Math.min(elapsed, currentTrackDur);
    const progress = Math.min(1, Math.max(0, currentPosSec / totalSideSec));

    return {
      activeSide: currentSide,
      needleAngle: 21.5 + progress * 15,
    };
  }, [isSpinning, tracks, activeTrack, elapsed, manualSide]);

  if (!record) return null;

  const colorInfo = VINYL_COLORS[record.vinylColor] || VINYL_COLORS.black;
  const streamEmbed = parseStreamEmbed(record.streamUrl);
  const searchLinks = buildSearchLinks(record.artist, record.title);
  const openHref = streamEmbed ? streamEmbed.externalUrl : searchLinks.appleMusic;

  const groupedTracks = tracks.reduce((acc, track) => {
    const side = (track.side || 'A').toUpperCase();
    if (!acc[side]) acc[side] = [];
    acc[side].push(track);
    return acc;
  }, {});
  const sides = Object.keys(groupedTracks).sort();

  const handleCloseDrawer = () => {
    stopAllDecks();
    setIsSpinning(false);
    onClose();
  };

  // Drop needle = spin + needle-drop thump + 0.3s soft fade-in; Lift needle = 0.15s crisp stop
  const handleToggleSpin = () => {
    if (isSpinning) {
      setIsSpinning(false);
      stopAllDecks(true);
    } else {
      unlockBothDecks();
      if (analogEnabled) {
        analogAudio.playNeedleDrop();
      }
      setIsSpinning(true);
      isSpinningRef.current = true;
      if (record.status !== 'wantlist') {
        onLogSpin(record.id);
      }
      playTrackIndex(selectedTrackIndex, { resumeCurrent: true, crossfadeSec: DROP_FADE_SEC });
    }
  };

  const handleToggleAnalogSound = () => {
    const next = !analogEnabled;
    setAnalogEnabled(next);
    setAnalogSoundEnabled(next);
  };

  // Flip vinyl Side A <-> Side B with a tactile 3D disc flip animation
  const handleFlipRecord = () => {
    setIsFlippingDisc(true);
    setTimeout(() => setIsFlippingDisc(false), 560);

    const targetSide = activeSide === 'A' ? 'B' : 'A';
    setManualSide(targetSide);

    const firstIdxOnSide = tracks.findIndex(
      (t) => (t.side || 'A').toUpperCase() === targetSide,
    );
    if (firstIdxOnSide >= 0) {
      handleSelectTrackIndex(firstIdxOnSide);
    }
  };

  // Manual track switch (prev / next / dropdown) smoothly crossfades 0.35s if already playing
  const handleSelectTrackIndex = (nextIdx) => {
    unlockBothDecks();
    setSelectedTrackIndex(nextIdx);
    setElapsed(0);
    if (isSpinning) {
      playTrackIndex(nextIdx, { crossfadeSec: SKIP_FADE_SEC });
    } else {
      stopAllDecks(false);
    }
  };

  // When a deck finishes: if screen is locked/backgrounded, reuse the SAME audio element
  // so iOS keeps playing seamlessly in background; otherwise crossfade via dual decks.
  const handleDeckEnded = async (deckName) => {
    if (deckName !== activeDeckRef.current) return;
    if (!isSpinningRef.current || crossfadingRef.current) return;
    if (tracks.length <= 1) {
      setIsSpinning(false);
      setElapsed(0);
      return;
    }

    if (document.hidden) {
      const nextIdx = (selectedTrackIndexRef.current + 1) % tracks.length;
      const activeDeck = getDeck(deckName);
      if (!activeDeck) return;
      try {
        const nextUrl = await resolvePreviewUrl(tracks[nextIdx], false);
        if (!nextUrl || !isSpinningRef.current) return;
        isSwitchingTrackRef.current = true;
        activeDeck.src = nextUrl;
        activeDeck.currentTime = 0;
        await activeDeck.play();
        setSelectedTrackIndex(nextIdx);
        setElapsed(0);
        prefetchNextTrack(nextIdx);
      } catch {
        setIsSpinning(false);
      } finally {
        isSwitchingTrackRef.current = false;
      }
      return;
    }

    triggerNextCrossfade();
  };

  const handleDeckPlay = (deckName) => {
    if (deckName === activeDeckRef.current) {
      setIsSpinning(true);
    }
  };

  const handleDeckPause = (deckName, e) => {
    if (
      deckName === activeDeckRef.current &&
      !isSwitchingTrackRef.current &&
      !crossfadingRef.current &&
      !e.currentTarget.ended
    ) {
      setIsSpinning(false);
    }
  };

  return (
    <div className="drawer-backdrop" onClick={handleCloseDrawer} role="presentation">
      {/* Dual audio decks for seamless equal-power crossfade medley */}
      <audio
        ref={deckARef}
        playsInline
        onPlay={() => handleDeckPlay('A')}
        onPause={(e) => handleDeckPause('A', e)}
        onEnded={() => handleDeckEnded('A')}
      />
      <audio
        ref={deckBRef}
        playsInline
        onPlay={() => handleDeckPlay('B')}
        onPause={(e) => handleDeckPause('B', e)}
        onEnded={() => handleDeckEnded('B')}
      />

      <aside
        className="record-drawer"
        onClick={(e) => e.stopPropagation()}
        aria-label={`${record.title} by ${record.artist}`}
      >
        <header className="drawer-header">
          <div className="drawer-header-meta">
            <span className="mono-chip">{record.catalogNumber || record.year}</span>
            {record.status === 'wantlist' && (
              <span className="badge badge--want">Wantlist</span>
            )}
          </div>
          <div className="drawer-header-actions">
            <button
              type="button"
              className={`icon-btn fav-btn ${record.favorite ? 'is-active' : ''}`}
              onClick={() => onToggleFavorite(record.id)}
              aria-label={record.favorite ? 'Remove from favorites' : 'Add to favorites'}
            >
              <Heart size={17} fill={record.favorite ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => onEdit(record)}
              aria-label="Edit record"
              title="Edit record"
            >
              <Edit3 size={17} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={handleCloseDrawer}
              aria-label="Close drawer"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="drawer-scroll" ref={scrollRef}>
          <div className="drawer-layout">
            {/* Interactive Turntable Platter */}
            <div className="turntable-stage">
            <div className="turntable-plinth">
              <button
                type="button"
                className="turntable-sleeve-mini turntable-sleeve-btn"
                onClick={() => {
                  setSleeveFlipped(false);
                  setSleeveViewerOpen(true);
                }}
                aria-label="Inspect & flip album sleeve"
                title="Tap to view & flip sleeve"
              >
                <SleeveArtwork record={record} showLabelText={false} />
              </button>

              <button
                type="button"
                className={`turntable-platter turntable-platter-btn ${
                  isFlippingDisc ? 'is-flipping' : ''
                }`}
                onClick={() => setIsFullScreen(true)}
                aria-label="Open full-screen vinyl player"
                title="Open full-screen vinyl player"
              >
                <VinylDisc
                  record={record}
                  side={activeSide}
                  spinning={isSpinning}
                  size="lg"
                />
              </button>

              <div className="turntable-corner-tools">
                <button
                  type="button"
                  className="turntable-mini-btn"
                  onClick={() => setIsFullScreen(true)}
                  aria-label="Full-screen vinyl player"
                  title="Full-screen player"
                >
                  <Maximize2 size={13} />
                </button>
                <button
                  type="button"
                  className="turntable-mini-btn"
                  onClick={handleFlipRecord}
                  aria-label={`Flip to Side ${activeSide === 'A' ? 'B' : 'A'}`}
                  title={`Flip to Side ${activeSide === 'A' ? 'B' : 'A'}`}
                >
                  <RefreshCw size={13} />
                </button>
                <button
                  type="button"
                  className={`turntable-mini-btn ${analogEnabled ? 'is-on' : ''}`}
                  onClick={handleToggleAnalogSound}
                  aria-label={analogEnabled ? 'Mute vinyl crackle' : 'Enable vinyl crackle'}
                  title={analogEnabled ? 'Vinyl crackle: ON' : 'Vinyl crackle: OFF'}
                >
                  {analogEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
                </button>
              </div>

              <div
                className={`tonearm ${isSpinning ? 'is-playing' : ''}`}
                style={{ '--needle-angle': `${needleAngle.toFixed(2)}deg` }}
                aria-hidden="true"
              >
                <div className="tonearm-base" />
                <div className="tonearm-rod" />
                <div className="tonearm-headshell" />
              </div>

              <div className="turntable-status-led">
                <span className={`led-dot ${isSpinning ? 'is-on' : ''}`} />
                <span className="mono-label">
                  {audioLoading
                    ? 'LOADING…'
                    : isSpinning
                      ? `SIDE ${activeSide} · 33⅓ RPM`
                      : 'STANDBY'}
                </span>
              </div>
            </div>

            <div className="turntable-controls">
              <button
                type="button"
                className={`btn ${isSpinning ? 'btn--secondary' : 'btn--primary'}`}
                onClick={handleToggleSpin}
              >
                {isSpinning ? <Pause size={15} /> : <Play size={15} />}
                {isSpinning ? 'Lift Needle' : 'Drop Needle & Play'}
              </button>

              {record.status === 'wantlist' ? (
                <button
                  type="button"
                  className="btn btn--accent"
                  onClick={() => onMoveToOwned(record.id)}
                >
                  <CheckCircle2 size={15} />
                  Move to Crate
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => onLogSpin(record.id)}
                  title="Increment spin counter"
                >
                  <Plus size={15} />
                  Log Spin ({record.playCount || 0})
                </button>
              )}
            </div>
          </div>

          {/* Right column in landscape: Title, Tracklist, Specs, Notes */}
          <div className="drawer-details-col">
            {/* Title, Rating & Quick Apple Music Link */}
            <div className="drawer-title-block">
            <p className="drawer-artist">{record.artist}</p>
            <h2 className="drawer-title">{record.title}</h2>
            <div className="drawer-rating-row">
              <div className="stars-display" aria-label={`Rated ${record.rating || 0} of 5`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    size={15}
                    className={n <= (record.rating || 0) ? 'star-filled' : 'star-empty'}
                    fill={n <= (record.rating || 0) ? 'currentColor' : 'none'}
                  />
                ))}
              </div>
              <span className="genre-chip">{record.genre}</span>
              <span className="mono-chip">{record.year}</span>
              <a
                href={openHref}
                target="_blank"
                rel="noopener noreferrer"
                className="stream-ext-pill"
              >
                <Music2 size={12} />
                {streamEmbed ? `Open in ${streamEmbed.provider}` : 'Apple Music'}
                <ExternalLink size={11} />
              </a>
            </div>
          </div>

          {/* Clickable Tracklist synced directly to the turntable needle & audio */}
          {sides.length > 0 && (
            <section className="drawer-section">
              <h3 className="drawer-section-title">Tracklist</h3>
              <div className="tracklist-sides">
                {sides.map((side) => (
                  <div key={side} className="tracklist-side">
                    <div className="side-heading">Side {side}</div>
                    <ol className="track-list">
                      {groupedTracks[side].map((track, i) => {
                        const globalIdx = tracks.indexOf(track);
                        const isCurrent = globalIdx === selectedTrackIndex;
                        const isTrackPlaying = isCurrent && isSpinning;
                        return (
                          <li
                            key={`${side}-${i}`}
                            className={`track-item track-item--clickable ${
                              isCurrent ? 'is-current' : ''
                            }`}
                            onClick={() => {
                              if (isTrackPlaying) {
                                setIsSpinning(false);
                                stopAllDecks(true);
                              } else {
                                unlockBothDecks();
                                setIsSpinning(true);
                                isSpinningRef.current = true;
                                playTrackIndex(globalIdx, {
                                  crossfadeSec: isSpinning ? SKIP_FADE_SEC : DROP_FADE_SEC,
                                });
                              }
                            }}
                          >
                            <span className="track-num">
                              {isTrackPlaying ? (
                                <Pause size={12} />
                              ) : (
                                track.number || `${side}${i + 1}`
                              )}
                            </span>
                            <span className="track-title">{track.title}</span>
                            <span className="track-dur">{track.duration || ''}</span>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Pressing Details Grid */}
          <dl className="specs-grid">
            {record.edition && (
              <div className="spec-item spec-item--wide">
                <dt>Edition / Pressing</dt>
                <dd>{record.edition}</dd>
              </div>
            )}
            <div className="spec-item">
              <dt>Label</dt>
              <dd>{record.label || '—'}</dd>
            </div>
            <div className="spec-item">
              <dt>Format</dt>
              <dd>{record.format || 'LP · 33⅓ RPM'}</dd>
            </div>
            <div className="spec-item">
              <dt>Wax Color</dt>
              <dd className="spec-color">
                <span className="color-dot" style={{ background: colorInfo.swatch }} />
                {colorInfo.name}
              </dd>
            </div>
            <div className="spec-item">
              <dt>Condition</dt>
              <dd>
                Media <strong>{record.condition || 'NM'}</strong> · Sleeve{' '}
                <strong>{record.sleeveCondition || 'NM'}</strong>
              </dd>
            </div>
            <div className="spec-item">
              <dt>Spins Logged</dt>
              <dd className="mono">
                <Disc3 size={13} className="inline-icon" /> {record.playCount || 0}
              </dd>
            </div>
            <div className="spec-item">
              <dt>Last Spun</dt>
              <dd className="mono">{record.lastPlayed || 'Never'}</dd>
            </div>
          </dl>

          {/* Liner Notes */}
          {record.notes && (
            <section className="drawer-section">
              <h3 className="drawer-section-title">Pressing &amp; Liner Notes</h3>
              <p className="liner-notes">{record.notes}</p>
            </section>
          )}

            {/* Danger Zone */}
            <div className="drawer-footer-danger">
              {!confirmDelete ? (
                <button
                  type="button"
                  className="btn btn--danger-ghost"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={14} />
                  Remove from {record.status === 'wantlist' ? 'Wantlist' : 'Collection'}
                </button>
              ) : (
                <div className="confirm-delete-bar">
                  <span>Remove this record permanently?</span>
                  <div className="confirm-delete-btns">
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => setConfirmDelete(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn btn--danger btn--sm"
                      onClick={() => {
                        stopAllDecks();
                        onDelete(record.id);
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
          </div>
        </div>
      </aside>

      {/* Full-Screen Vinyl Player Overlay */}
      {isFullScreen && (
        <div
          className="fs-player"
          style={{
            '--fs-glow':
              Array.isArray(record.palette) && record.palette[1]
                ? record.palette[1]
                : '#d99b52',
          }}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label={`Full-screen vinyl player for ${record.title}`}
        >
          <header className="fs-topbar">
            <div className="fs-status">
              <span className={`led-dot ${isSpinning ? 'is-on' : ''}`} />
              <span className="mono-label">
                {audioLoading
                  ? 'LOADING…'
                  : isSpinning
                    ? `SIDE ${activeSide} · 33⅓ RPM`
                    : `SIDE ${activeSide} · STANDBY`}
              </span>
            </div>
            <div className="fs-top-actions">
              <button
                type="button"
                className="icon-btn"
                onClick={handleFlipRecord}
                aria-label={`Flip to Side ${activeSide === 'A' ? 'B' : 'A'}`}
                title={`Flip to Side ${activeSide === 'A' ? 'B' : 'A'}`}
              >
                <RefreshCw size={15} />
              </button>
              <button
                type="button"
                className={`icon-btn ${analogEnabled ? 'is-active-soft' : ''}`}
                onClick={handleToggleAnalogSound}
                aria-label={analogEnabled ? 'Mute vinyl crackle' : 'Enable vinyl crackle'}
                title={analogEnabled ? 'Vinyl crackle: ON' : 'Vinyl crackle: OFF'}
              >
                {analogEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setIsFullScreen(false)}
                aria-label="Exit full-screen vinyl player"
                title="Exit full screen"
              >
                <Minimize2 size={16} />
              </button>
            </div>
          </header>

          <div className="fs-body">
            <div className="fs-turntable-stage">
              <button
                type="button"
                className={`fs-platter ${isFlippingDisc ? 'is-flipping' : ''}`}
                onClick={handleToggleSpin}
                aria-label={isSpinning ? 'Lift needle and pause' : 'Drop needle and play'}
                title={isSpinning ? 'Tap to lift needle & pause' : 'Tap to drop needle & play'}
              >
                <VinylDisc
                  record={record}
                  side={activeSide}
                  spinning={isSpinning}
                  size="lg"
                />
              </button>

              <div
                className={`fs-tonearm ${isSpinning ? 'is-playing' : ''}`}
                style={{ '--needle-angle': `${needleAngle.toFixed(2)}deg` }}
                aria-hidden="true"
              >
                <div className="fs-tonearm-base" />
                <div className="fs-tonearm-rod" />
                <div className="fs-tonearm-headshell" />
              </div>
            </div>

            <footer className="fs-footer">
              <div className="fs-track-info">
                {activeTrack ? (
                  <>
                    <div className="fs-track-kicker">
                      <span className="mono">{activeTrack.number || `Side ${activeSide}`}</span>
                      {activeTrack.duration && (
                        <>
                          <span>·</span>
                          <span className="mono">
                            {formatClock(elapsed)} / {activeTrack.duration}
                          </span>
                        </>
                      )}
                      <span>·</span>
                      <span>
                        Track {selectedTrackIndex + 1} of {tracks.length}
                      </span>
                    </div>
                    <h2 className="fs-title">{activeTrack.title}</h2>
                    <p className="fs-artist">
                      {record.artist} · {record.title}
                      {record.year ? ` (${record.year})` : ''}
                    </p>
                  </>
                ) : (
                  <>
                    <h2 className="fs-title">{record.title}</h2>
                    <p className="fs-artist">
                      {record.artist}
                      {record.year ? ` · ${record.year}` : ''}
                    </p>
                  </>
                )}
              </div>

              {tracks.length > 0 && (
                <div className="fs-track-nav">
                  <button
                    type="button"
                    className="icon-btn"
                    disabled={tracks.length <= 1}
                    onClick={() =>
                      handleSelectTrackIndex(
                        (selectedTrackIndex - 1 + tracks.length) % tracks.length,
                      )
                    }
                    aria-label="Previous track"
                  >
                    <SkipBack size={15} />
                  </button>
                  <select
                    aria-label="Select track"
                    className="fs-track-select"
                    value={selectedTrackIndex}
                    onChange={(e) => handleSelectTrackIndex(Number(e.target.value))}
                  >
                    {tracks.map((t, i) => (
                      <option key={i} value={i}>
                        {t.number ? `${t.number} · ` : `${i + 1}. `}
                        {t.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="icon-btn"
                    disabled={tracks.length <= 1}
                    onClick={() =>
                      handleSelectTrackIndex((selectedTrackIndex + 1) % tracks.length)
                    }
                    aria-label="Next track"
                  >
                    <SkipForward size={15} />
                  </button>
                </div>
              )}

              <div className="fs-actions">
                <button
                  type="button"
                  className={`btn ${isSpinning ? 'btn--secondary' : 'btn--primary'}`}
                  onClick={handleToggleSpin}
                >
                  {isSpinning ? <Pause size={15} /> : <Play size={15} />}
                  {isSpinning ? 'Lift Needle' : 'Drop Needle'}
                </button>
                <a
                  href={openHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn--ghost"
                >
                  <Music2 size={15} />
                  {streamEmbed ? streamEmbed.provider : 'Apple Music'}
                </a>
              </div>
            </footer>
          </div>
        </div>
      )}
      {/* 3D Flippable Front / Back Sleeve Viewer */}
      {sleeveViewerOpen && (
        <div
          className="modal-backdrop sleeve-viewer-backdrop"
          onClick={() => setSleeveViewerOpen(false)}
          role="presentation"
        >
          <div
            className="sleeve-viewer"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`${record.title} album sleeve`}
          >
            <div className="sleeve-viewer-head">
              <span className="mono-label">
                {sleeveFlipped ? 'BACK JACKET' : 'FRONT SLEEVE'}
              </span>
              <div className="sleeve-viewer-btns">
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => setSleeveFlipped((prev) => !prev)}
                >
                  <RefreshCw size={13} />
                  Flip Sleeve
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setSleeveViewerOpen(false)}
                  aria-label="Close sleeve viewer"
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            <button
              type="button"
              className={`sleeve-flip-card ${sleeveFlipped ? 'is-flipped' : ''}`}
              onClick={() => setSleeveFlipped((prev) => !prev)}
              aria-label="Flip album sleeve"
            >
              <div className="sleeve-flip-face sleeve-flip-front">
                <SleeveArtwork record={record} />
              </div>

              <div className="sleeve-flip-face sleeve-flip-back">
                {record.backCoverUrl ? (
                  <img
                    src={record.backCoverUrl}
                    alt={`${record.title} back cover`}
                    className="sleeve-back-photo"
                  />
                ) : (
                  <div className="sleeve-back-generated">
                    <div className="sleeve-back-top">
                      <span>{record.label || 'LP'}</span>
                      <span className="mono">{record.catalogNumber || record.year}</span>
                    </div>
                    <div className="sleeve-back-center">
                      <h3>{record.title}</h3>
                      <p className="sleeve-back-artist">{record.artist}</p>
                      {record.edition && <p className="sleeve-back-edition">{record.edition}</p>}
                      {sides.length > 0 && (
                        <div className="sleeve-back-tracks">
                          {sides.slice(0, 2).map((side) => (
                            <div key={side}>
                              <div className="side-heading">Side {side}</div>
                              {groupedTracks[side].slice(0, 6).map((t, i) => (
                                <div key={i} className="sleeve-back-track-line">
                                  <span>{t.title}</span>
                                  <span className="mono">{t.duration}</span>
                                </div>
                              ))}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="sleeve-back-foot">
                      {record.notes || 'Tap Edit to upload a back cover or gatefold photo.'}
                    </div>
                  </div>
                )}
              </div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
