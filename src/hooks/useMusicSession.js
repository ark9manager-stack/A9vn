import { useEffect, useRef } from "react";

const HIDDEN = "a9vn_music_hidden";

export function readHiddenPlayer() {
  try {
    return localStorage.getItem(HIDDEN) === "1";
  } catch {
    return false;
  }
}

export function saveHiddenPlayer(hidden) {
  try {
    if (hidden) localStorage.setItem(HIDDEN, "1");
    else localStorage.removeItem(HIDDEN);
  } catch {
    // The current tab can still hide the player.
  }
}

const SESSION = "a9vn_music_session_v1";
const POSITION = "a9vn_music_position_v1";

export function readMusicSession() {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION));
    const position = JSON.parse(localStorage.getItem(POSITION));
    const queue = session?.queue;
    if (!Array.isArray(queue) || !queue.length || !queue.every(
      (track) => typeof track?.audio === "string" && track.audio &&
        typeof track.title === "string" && typeof track.id === "string",
    )) return null;
    const index = queue.findIndex((track) => track.id === session.trackId);
    if (index < 0) return null;
    const time = position?.id === session.trackId && Number.isFinite(position.time)
      ? Math.max(0, position.time) : 0;
    const duration = position?.id === session.trackId && Number.isFinite(position.duration)
      ? Math.max(0, position.duration) : 0;
    return { queue, index, time, duration };
  } catch {
    return null;
  }
}

export function clearMusicSession() {
  saveHiddenPlayer(false);
  try {
    localStorage.removeItem(SESSION);
    localStorage.removeItem(POSITION);
  } catch {
    // Playback remains available when storage is disabled.
  }
}

export function useMusicSession(queue, track, time, duration, playing) {
  useEffect(() => {
    if (!track) return;
    // Save just this album. The full library is fetched by the existing scope logic.
    const album = queue.filter((item) => item.albumId === track.albumId);
    try {
      localStorage.setItem(SESSION, JSON.stringify({ queue: album, trackId: track.id }));
    } catch {
      // Storage may be full.
    }
  }, [queue, track]);

  const latest = useRef(null);
  const interval = Math.floor(time / 5);
  useEffect(() => {
    latest.current = { time, duration };
  }, [time, duration]);

  const pausedAt = playing ? null : time;
  useEffect(() => {
    if (!track) return;
    const save = () => {
      const { time, duration } = latest.current;
      try {
        localStorage.setItem(POSITION, JSON.stringify({
          id: track.id, time: duration && time >= duration ? 0 : time, duration,
        }));
      } catch {
        // Storage may be full.
      }
    };
    const onVisibility = () => {
      if (document.hidden) save();
    };
    save();
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [track, interval, pausedAt, duration]);
}
