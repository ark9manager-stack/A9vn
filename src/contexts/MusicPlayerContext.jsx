import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { MusicPlayerContext } from "./MusicPlayerStore";
import { makeMusicTrackId, sameMusicTrack } from "../utils/musicTrackIds";
import { fetchWithRawGithub429Fallback, getRawGithubFallbackUrl } from "../utils/githubCdnFallback";

import { readMusicSession, clearMusicSession, saveHiddenPlayer, useMusicSession } from "../hooks/useMusicSession";
import { useMusicMediaSession } from "../hooks/useMusicMediaSession";

const MUTED_KEY = "a9vn_music_muted";
const VOLUME_KEY = "a9vn_music_volume";
const SHUFFLE_KEY = "a9vn_music_shuffle";
const PLAYBACK_SCOPE_KEY = "a9vn_music_playback_scope";
const DEFAULT_VOLUME = 80;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getInitialVolume() {
  if (typeof window === "undefined") return DEFAULT_VOLUME;

  const stored = Number(window.localStorage.getItem(VOLUME_KEY));
  return Number.isFinite(stored) && stored > 0
    ? clamp(stored, 1, 100)
    : DEFAULT_VOLUME;
}

function getInitialShuffle() {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(SHUFFLE_KEY) === "1";
}

function getInitialPlaybackScope() {
  if (typeof window === "undefined") return "album";
  return window.localStorage.getItem(PLAYBACK_SCOPE_KEY) === "all"
    ? "all"
    : "album";
}

function findTrackIndex(tracks, track) {
  if (!track || !Array.isArray(tracks)) return -1;
  return tracks.findIndex((item) => sameMusicTrack(item, track));
}

function getAdjacentIndex(index, length, shuffle) {
  if (length <= 0) return -1;
  if (!shuffle || length === 1) return index < 0 ? 0 : (index + 1) % length;

  let nextIndex = index;
  while (nextIndex === index) {
    nextIndex = Math.floor(Math.random() * length);
  }

  return nextIndex;
}

function normalizeTrack(track, index, album) {
  const idList = track?.id_list ?? track?.idList ?? index + 1;
  const albumId = track?.albumId ?? track?.album_id ?? album?.id ?? null;
  const id = makeMusicTrackId(albumId, idList, track?.id);

  return {
    id,
    id_list: idList,
    title: track?.title ?? track?.name ?? track?.song_name ?? "UNKNOWN TRACK",
    artist: track?.artist ?? track?.albumName ?? album?.name ?? "Monster Siren",
    albumName: track?.albumName ?? album?.name ?? "",
    audio: track?.audio ?? track?.url_song ?? track?.urlSong ?? "",
    lyrics: track?.lyrics ?? track?.url_lyric ?? track?.urlLyric ?? null,
    cover: track?.cover ?? track?.image ?? album?.cover ?? album?.url ?? "",
    albumId,
  };
}

function isProbablyWavUrl(url) {
  return /\.wav(?:[?#]|$)/i.test(String(url || ""));
}

function isFiniteDuration(value) {
  return Number.isFinite(value) && value > 0;
}

function getMediaDuration(audio, fallback = 0) {
  if (audio && isFiniteDuration(audio.duration)) return audio.duration;
  return isFiniteDuration(fallback) ? fallback : 0;
}

function rangeContainsTime(ranges, time) {
  if (!ranges || !Number.isFinite(time) || time < 0) return false;
  try {
    for (let i = 0; i < ranges.length; i += 1) {
      if (time >= ranges.start(i) && time <= ranges.end(i)) return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function MusicPlayerProvider({ children }) {
  const [saved] = useState(readMusicSession);
  const [selection, setSelection] = useState(0);
  const audioRef = useRef(null);
  const playRequestIdRef = useRef(0);
  const queueRequest = useRef(null);
  const allQueueRef = useRef([]);
  const queueRef = useRef([]);
  const currentTrackAudioRef = useRef("");
  const currentTimeRef = useRef(0);
  const durationRef = useRef(0);
  const isPlayingRef = useRef(false);
  const volumeRef = useRef(getInitialVolume());
  const pendingSeekRef = useRef(saved?.time ?? null);
  const seekRecovery = useRef(null);
  const fallbackUrl = useRef(null);

  const [queue, setQueue] = useState(saved?.queue ?? []);
  const [currentIndex, setCurrentIndex] = useState(saved?.index ?? -1);
  const [currentAlbum, setCurrentAlbum] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);
  const [currentTime, setCurrentTime] = useState(saved?.time ?? 0);
  const [duration, setDuration] = useState(saved?.duration ?? 0);
  const [volume, setVolumeState] = useState(() => volumeRef.current);
  const [isMuted, setIsMuted] = useState(
    () => typeof window !== "undefined" && localStorage.getItem(MUTED_KEY) === "1",
  );
  const [shuffle, setShuffle] = useState(getInitialShuffle);
  const [playbackScope, setPlaybackScopeState] = useState(
    getInitialPlaybackScope,
  );
  const [allQueue, setAllQueue] = useState([]);
  const [allQueueLoading, setAllQueueLoading] = useState(false);
  const [allQueueError, setAllQueueError] = useState(null);

  const currentTrack = queue[currentIndex] ?? null;
  const currentTrackAudio = currentTrack?.audio;
  const playbackMode = shuffle ? "shuffle" : playbackScope;

  useEffect(() => {
    allQueueRef.current = allQueue;
  }, [allQueue]);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  useEffect(() => {
    currentTrackAudioRef.current = currentTrackAudio || "";
  }, [currentTrackAudio]);

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(VOLUME_KEY, String(volumeRef.current));
    }
  }, []);

  const releaseFallback = useCallback(() => {
    seekRecovery.current?.abort();
    seekRecovery.current = null;
    if (fallbackUrl.current) URL.revokeObjectURL(fallbackUrl.current);
    fallbackUrl.current = null;
  }, []);

  useEffect(() => () => {
    queueRequest.current?.abort();
    releaseFallback();
  }, [releaseFallback]);

  const setSource = useCallback((audio, original, src = original) => {
    playRequestIdRef.current += 1;
    audio.pause();
    audio.dataset.originalSrc = original;
    // GitHub serves WAV as octet-stream. CORS lets Chromium read non-zero
    // ranges without blocking them as opaque cross-origin responses.
    if (src.startsWith("https://raw.githubusercontent.com/") || src.startsWith("https://cdn.jsdelivr.net/")) {
      audio.crossOrigin = "anonymous";
    } else {
      audio.removeAttribute("crossorigin");
    }
    if (src) audio.src = src;
    else audio.removeAttribute("src");
    audio.load();
  }, []);

  const requestAudioPlay = useCallback((audio) => {
    if (!audio || !audio.paused || !isPlayingRef.current) return;
    const requestId = ++playRequestIdRef.current;
    audio.play().catch(() => {
      if (playRequestIdRef.current !== requestId || seekRecovery.current || audio.error) return;
      isPlayingRef.current = false;
      setIsPlaying(false);
      setPlaybackError(true);
    });
  }, []);

  // Let the media engine request byte ranges. A full WAV is only a last
  // resort when a requested position is not accessible in the stream.
  const recoverAudioForSeek = useCallback(async (target) => {
    const audio = audioRef.current;
    const source = currentTrackAudioRef.current;
    if (!audio || !source || seekRecovery.current || fallbackUrl.current) return;
    const controller = new AbortController();
    seekRecovery.current = controller;
    pendingSeekRef.current = target;
    setBuffering(true);
    setCurrentTime(target);
    setSource(audio, source, "");
    try {
      const response = await fetchWithRawGithub429Fallback(source, {
        signal: controller.signal,
        credentials: "omit",
      });
      if (!response.ok || response.status === 206) throw new Error("Incomplete WAV");
      const blob = await response.blob();
      if (controller.signal.aborted || currentTrackAudioRef.current !== source) return;
      fallbackUrl.current = URL.createObjectURL(blob);
      setSource(audio, source, fallbackUrl.current);
      // A paused player still needs metadata to apply the pending seek.
      requestAudioPlay(audio);
    } catch {
      if (controller.signal.aborted || currentTrackAudioRef.current !== source) return;
      isPlayingRef.current = false;
      setIsPlaying(false);
      setPlaybackError(true);
      audio.dataset.originalSrc = "";
    } finally {
      if (seekRecovery.current === controller) seekRecovery.current = null;
    }
  }, [requestAudioPlay, setSource]);

  const loadAudioSource = useCallback((audioUrl, { force = false } = {}) => {
    const audio = audioRef.current;
    const key = String(audioUrl || "").trim();
    if (!audio || !key) return;
    setPlaybackError(false);
    if (!force && audio.dataset.originalSrc === key && !audio.error) {
      if (!seekRecovery.current) requestAudioPlay(audio);
      return;
    }
    releaseFallback();
    setBuffering(true);
    setSource(audio, key);
    requestAudioPlay(audio);
  }, [releaseFallback, requestAudioPlay, setSource]);

  const setVolume = useCallback((nextVolume) => {
    const safeVolume = clamp(Number(nextVolume) || 0, 0, 100);
    const storedVolume = safeVolume > 0 ? safeVolume : DEFAULT_VOLUME;

    setVolumeState(safeVolume);
    setIsMuted(safeVolume === 0);
    volumeRef.current = safeVolume;

    if (typeof window !== "undefined") {
      window.localStorage.setItem(VOLUME_KEY, String(storedVolume));
    }
  }, []);

  const playQueue = useCallback(
    (tracks, startIndex = 0, album = null) => {
      const safeTracks = Array.isArray(tracks)
        ? tracks.filter((track) => track?.audio)
        : [];

      if (safeTracks.length === 0) return;

      const safeIndex = clamp(startIndex, 0, safeTracks.length - 1);
      const normalizedAlbum = album
        ? {
            id: album.id,
            name: album.name ?? "PLAYLIST",
            cover: album.cover ?? album.url ?? "",
          }
        : null;
      const normalizedTracks = safeTracks.map((track, index) =>
        normalizeTrack(track, index, normalizedAlbum),
      );
      const selectedTrack = normalizedTracks[safeIndex];

      saveHiddenPlayer(false);
      setSelection((value) => value + 1);
      setQueue(normalizedTracks);
      setCurrentAlbum(normalizedAlbum);
      setCurrentIndex(safeIndex);
      setCurrentTime(0);
      setDuration(0);
      pendingSeekRef.current = null;
      isPlayingRef.current = true;
      setIsPlaying(true);

      if (selectedTrack?.audio && selectedTrack.audio === currentTrackAudio) {
        loadAudioSource(selectedTrack.audio, { force: true });
      }
    },
    [currentTrackAudio, loadAudioSource],
  );

  const loadAllQueue = useCallback(async () => {
    if (allQueueRef.current.length > 0) return allQueueRef.current;

    queueRequest.current?.abort();
    const controller = new AbortController();
    queueRequest.current = controller;
    try {
      setAllQueueLoading(true);
      setAllQueueError(null);

      const response = await fetch("/api/songs?scope=all", { signal: controller.signal });
      if (!response.ok) {
        throw new Error(`Fetch all songs failed: ${response.status}`);
      }

      const json = await response.json();
      const tracks = (json?.songs ?? [])
        .filter((track) => track?.audio)
        .map((track, index) => normalizeTrack(track, index, null));

      if (controller.signal.aborted) return [];
      allQueueRef.current = tracks;
      setAllQueue(tracks);
      return tracks;
    } catch (error) {
      if (controller.signal.aborted) return [];
      setAllQueueError(error?.message ?? "Fetch all songs failed");
      return [];
    } finally {
      if (queueRequest.current === controller) setAllQueueLoading(false);
    }
  }, []);

  const activateScopeQueue = useCallback(
    async (nextScope) => {
      if (!currentTrack) return;

      if (nextScope === "all") {
        const tracks = await loadAllQueue();
        if (currentTrackAudioRef.current !== currentTrack.audio ||
            window.localStorage.getItem(PLAYBACK_SCOPE_KEY) !== "all") return;
        const nextIndex = findTrackIndex(tracks, currentTrack);
        if (tracks.length === 0 || nextIndex < 0) return;

        setQueue(tracks);
        setCurrentAlbum(null);
        setCurrentIndex(nextIndex);
        return;
      }

      const sourceQueue =
        allQueueRef.current.length > 0 ? allQueueRef.current : queueRef.current;
      const albumTracks = sourceQueue.filter(
        (track) => String(track.albumId) === String(currentTrack.albumId),
      );
      const nextIndex = findTrackIndex(albumTracks, currentTrack);

      if (albumTracks.length === 0 || nextIndex < 0) return;

      setQueue(albumTracks);
      setCurrentAlbum({
        id: currentTrack.albumId,
        name: currentTrack.albumName || currentTrack.artist || "PLAYLIST",
        cover: currentTrack.cover || "",
      });
      setCurrentIndex(nextIndex);
    },
    [currentTrack, loadAllQueue],
  );

  const togglePlaybackScope = useCallback(() => {
    const nextScope = playbackScope === "album" ? "all" : "album";
    if (typeof window !== "undefined") {
      window.localStorage.setItem(PLAYBACK_SCOPE_KEY, nextScope);
    }

    setPlaybackScopeState(nextScope);
    if (nextScope === "album") {
      activateScopeQueue(nextScope);
    }
  }, [activateScopeQueue, playbackScope]);

  const toggleShuffle = useCallback(() => {
    setShuffle((value) => {
      const nextValue = !value;
      if (typeof window !== "undefined") {
        window.localStorage.setItem(SHUFFLE_KEY, nextValue ? "1" : "0");
      }
      return nextValue;
    });
  }, []);

  const cyclePlaybackMode = useCallback(() => {
    const nextMode =
      playbackMode === "album"
        ? "all"
        : playbackMode === "all"
          ? "shuffle"
          : "album";
    const nextScope = nextMode === "album" ? "album" : "all";
    const nextShuffle = nextMode === "shuffle";

    if (typeof window !== "undefined") {
      window.localStorage.setItem(PLAYBACK_SCOPE_KEY, nextScope);
      window.localStorage.setItem(SHUFFLE_KEY, nextShuffle ? "1" : "0");
    }

    setShuffle(nextShuffle);
    setPlaybackScopeState(nextScope);

    if (nextScope === "album") {
      activateScopeQueue("album");
    }
  }, [activateScopeQueue, playbackMode]);

  useEffect(() => {
    if (!currentTrackAudio || playbackScope !== "all") return;
    activateScopeQueue("all");
  }, [currentTrackAudio, playbackScope, activateScopeQueue]);

  const selectTrack = useCallback(
    (index, play = true) => {
      if (queue.length === 0) return;

      const safeIndex = clamp(index, 0, queue.length - 1);
      const track = queue[safeIndex];

      setCurrentIndex(safeIndex);
      setCurrentTime(0);
      setDuration(0);
      pendingSeekRef.current = null;
      isPlayingRef.current = !!play;
      setIsPlaying(play);

      if (play && track?.audio && currentTrackAudio === track.audio) {
        loadAudioSource(track.audio, { force: true });
      } else if (!play) {
        audioRef.current?.pause();
      }
    },
    [currentTrackAudio, loadAudioSource, queue],
  );

  const nextTrack = useCallback(() => {
    if (!queue.length) return;
    selectTrack(getAdjacentIndex(currentIndex, queue.length, shuffle));
  }, [currentIndex, queue.length, selectTrack, shuffle]);

  const prevTrack = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.dataset.originalSrc === currentTrackAudio && audio.currentTime > 4) {
      audio.currentTime = 0;
      setCurrentTime(0);
      pendingSeekRef.current = null;
      return;
    }

    if (!queue.length) return;
    selectTrack(currentIndex <= 0 ? queue.length - 1 : currentIndex - 1);
  }, [currentIndex, currentTrackAudio, queue.length, selectTrack]);

  const togglePlay = useCallback(() => {
    if (!currentTrack?.audio) return;

    if (isPlaying) {
      playRequestIdRef.current += 1;
      isPlayingRef.current = false;
      audioRef.current?.pause();
      setIsPlaying(false);
      return;
    }

    if (playbackError) {
      pendingSeekRef.current = currentTimeRef.current;
    }
    isPlayingRef.current = true;
    setIsPlaying(true);
  }, [currentTrack, isPlaying, playbackError]);

  const seekToTime = useCallback((time) => {
    const audio = audioRef.current;
    if (!audio) return;
    const duration = getMediaDuration(audio, durationRef.current);
    if (!duration) return;
    const target = clamp(Number(time) || 0, 0, Math.max(0, duration - 0.05));
    pendingSeekRef.current = target;
    setCurrentTime(target);
    if (audio.dataset.originalSrc !== currentTrackAudioRef.current ||
        seekRecovery.current || !audio.readyState) return;
    // At loadedmetadata, some engines have not populated seekable yet.
    if (target > 0 && audio.readyState === 1 && !audio.seekable.length) return;

    const canFallback = target > 0 && !fallbackUrl.current &&
      isProbablyWavUrl(currentTrackAudioRef.current);
    if (canFallback && audio.readyState >= 2 && !rangeContainsTime(audio.seekable, target) &&
        !rangeContainsTime(audio.buffered, target)) {
      recoverAudioForSeek(target);
      return;
    }
    try {
      audio.currentTime = target;
      pendingSeekRef.current = null;
      if (isPlayingRef.current && audio.paused) requestAudioPlay(audio);
    } catch {
      if (canFallback) recoverAudioForSeek(target);
      else pendingSeekRef.current = null;
    }
  }, [recoverAudioForSeek, requestAudioPlay]);

  const seekTo = useCallback(
    (percent) => {
      const audio = audioRef.current;
      const mediaDuration = getMediaDuration(audio, durationRef.current);
      if (!mediaDuration) return;

      const nextTime = (clamp(percent, 0, 100) / 100) * mediaDuration;
      seekToTime(nextTime);
    },
    [seekToTime],
  );

  const toggleMute = useCallback(() => {
    if (isMuted || volume === 0) {
      const restoredVolume = volume === 0 ? DEFAULT_VOLUME : volume;
      setVolumeState(restoredVolume);
      volumeRef.current = restoredVolume;
      setIsMuted(false);

      if (typeof window !== "undefined") {
        window.localStorage.setItem(VOLUME_KEY, String(restoredVolume));
      }
      return;
    }

    setIsMuted(true);
  }, [isMuted, volume]);

  const closePlayer = useCallback(() => {
    clearMusicSession();
    playRequestIdRef.current += 1;
    currentTrackAudioRef.current = "";
    isPlayingRef.current = false;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.dataset.originalSrc = "";
      audio.load();
    }

    queueRequest.current?.abort();
    releaseFallback();
    setAllQueueLoading(false);
    setAllQueueError(null);
    setAllQueue([]);
    allQueueRef.current = [];
    setPlaybackError(false);
    setBuffering(false);
    setQueue([]);
    setCurrentIndex(-1);
    setCurrentAlbum(null);
    isPlayingRef.current = false;
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    pendingSeekRef.current = null;
  }, [releaseFallback]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.muted = isMuted || volume === 0;
    audio.volume = isMuted ? 0 : clamp(volume, 0, 100) / 100;
  }, [volume, isMuted]);

  useEffect(() => {
    try {
      localStorage.setItem(MUTED_KEY, isMuted ? "1" : "0");
    } catch {
      // Keep mute working even when browser storage is full.
    }
  }, [isMuted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const applyPendingSeek = () => {
      const pending = pendingSeekRef.current;
      if (pending == null || !isFiniteDuration(audio.duration)) return;

      seekToTime(pending);
    };

    const isCurrent = () => Boolean(currentTrackAudioRef.current) &&
      audio.dataset.originalSrc === currentTrackAudioRef.current;
    const onWaiting = () => {
      if (isCurrent()) setBuffering(true);
    };
    const onPlaying = () => {
      if (isCurrent()) setBuffering(false);
    };
    const onTimeUpdate = () => {
      if (isCurrent() && pendingSeekRef.current == null) setCurrentTime(audio.currentTime || 0);
    };
    const onLoadedMetadata = () => {
      if (!isCurrent()) return;
      setDuration(isFiniteDuration(audio.duration) ? audio.duration : 0);
      setCurrentTime(audio.currentTime || 0);
      applyPendingSeek();
    };
    const onCanPlay = () => {
      if (!isCurrent()) return;
      applyPendingSeek();
      if (!seekRecovery.current && isPlayingRef.current && audio.paused) requestAudioPlay(audio);
    };
    const onEnded = () => {
      if (!isCurrent()) return;
      if (queue.length > 1) {
        nextTrack();
      } else {
        isPlayingRef.current = false;
        setIsPlaying(false);
      }
    };
    const onError = () => {
      if (!isCurrent()) return;
      if (seekRecovery.current || !currentTrackAudioRef.current) return;
      // Try the existing CDN mirror once, with the same range-capable player.
      const source = currentTrackAudioRef.current;
      const mirror = getRawGithubFallbackUrl(source);
      if (navigator.onLine && mirror && audio.getAttribute("src") === source) {
        pendingSeekRef.current ??= audio.currentTime || currentTimeRef.current;
        setSource(audio, source, mirror);
        requestAudioPlay(audio);
        return;
      }
      if (audio.seeking && navigator.onLine && !fallbackUrl.current &&
          isProbablyWavUrl(currentTrackAudioRef.current) && audio.currentTime > 0) {
        recoverAudioForSeek(audio.currentTime);
        return;
      }
      isPlayingRef.current = false;
      setIsPlaying(false);
      setPlaybackError(true);
    };

    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("canplay", onCanPlay);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);

    return () => {
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("canplay", onCanPlay);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
    };
  }, [nextTrack, queue.length, seekToTime, requestAudioPlay, recoverAudioForSeek, setSource]);

  useEffect(() => {
    if (!currentTrackAudio) {
      const audio = audioRef.current;
      if (audio?.hasAttribute("src")) setSource(audio, "");
      return;
    }

    if (!isPlaying) {
      playRequestIdRef.current += 1;
      isPlayingRef.current = false;
      audioRef.current?.pause();
      return;
    }

    isPlayingRef.current = true;
    loadAudioSource(currentTrackAudio);
  }, [currentTrackAudio, isPlaying, loadAudioSource, setSource]);

  useEffect(() => {
    if (!playbackError || !currentTrackAudio || navigator.onLine) return;
    const retry = () => {
      if (currentTrackAudioRef.current === currentTrackAudio && !isPlayingRef.current) {
        togglePlay();
      }
    };
    window.addEventListener("online", retry, { once: true });
    return () => window.removeEventListener("online", retry);
  }, [currentTrackAudio, playbackError, togglePlay]);

  const isBuffering = isPlaying && (buffering || !duration);
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  useMusicSession(queue, currentTrack, currentTime, duration, isPlaying);
  useMusicMediaSession({
    currentTrack, isPlaying, currentTime, duration, togglePlay, nextTrack,
    prevTrack, seekToTime, audioRef,
  });

  const value = useMemo(
    () => ({
      audioRef,
      queue,
      selection,
      currentIndex,
      currentTrack,
      currentAlbum,
      isPlaying,
      isBuffering,
      playbackError,
      currentTime,
      duration,
      progress,
      volume,
      isMuted,
      shuffle,
      playbackScope,
      playbackMode,
      allQueueLoading,
      allQueueError,
      playQueue,
      selectTrack,
      nextTrack,
      prevTrack,
      togglePlay,
      toggleShuffle,
      togglePlaybackScope,
      cyclePlaybackMode,
      setVolume,
      toggleMute,
      closePlayer,
      seekTo,
      seekToTime,
    }),
    [
      queue,
      selection,
      currentIndex,
      currentTrack,
      currentAlbum,
      isPlaying,
      isBuffering,
      playbackError,
      currentTime,
      duration,
      progress,
      volume,
      isMuted,
      shuffle,
      playbackScope,
      playbackMode,
      allQueueLoading,
      allQueueError,
      playQueue,
      selectTrack,
      nextTrack,
      prevTrack,
      togglePlay,
      toggleShuffle,
      togglePlaybackScope,
      cyclePlaybackMode,
      setVolume,
      toggleMute,
      closePlayer,
      seekTo,
      seekToTime,
    ],
  );

  return (
    <MusicPlayerContext.Provider value={value}>
      {children}
      <audio ref={audioRef} preload="metadata" playsInline data-music-stream />
    </MusicPlayerContext.Provider>
  );
}
