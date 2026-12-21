import { useEffect } from "react";

export function useMusicMediaSession({
  currentTrack, isPlaying, currentTime, duration, togglePlay, nextTrack,
  prevTrack, seekToTime, audioRef,
}) {
  useEffect(() => {
    const session = navigator.mediaSession;
    if (!session || !currentTrack || !window.MediaMetadata) return;
    const metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.albumName,
    });
    if (currentTrack.cover) {
      try {
        metadata.artwork = [{ src: currentTrack.cover }];
      } catch {
        // Invalid cover URLs should not disable transport controls.
      }
    }
    session.metadata = metadata;
    return () => { session.metadata = null; };
  }, [currentTrack]);

  useEffect(() => {
    const session = navigator.mediaSession;
    if (!session || !currentTrack) return;
    session.playbackState = isPlaying ? "playing" : "paused";
    const skip = (seconds) => {
      const audio = audioRef.current;
      if (audio) seekToTime(audio.currentTime + seconds);
    };
    const actions = {
      play: () => { if (!isPlaying) togglePlay(); },
      pause: () => { if (isPlaying) togglePlay(); },
      nexttrack: nextTrack,
      previoustrack: prevTrack,
      seekto: ({ seekTime }) => seekToTime(seekTime),
      seekbackward: ({ seekOffset }) => skip(-(seekOffset ?? 5)),
      seekforward: ({ seekOffset }) => skip(seekOffset ?? 5),
    };
    const registered = [];
    for (const [name, handler] of Object.entries(actions)) {
      try {
        session.setActionHandler(name, handler);
        registered.push(name);
      } catch {
        // Some mobile browsers support only a subset of media actions.
      }
    }
    return () => {
      for (const name of registered) session.setActionHandler(name, null);
      session.playbackState = "none";
    };
  }, [currentTrack, isPlaying, togglePlay, nextTrack, prevTrack, seekToTime, audioRef]);

  const seconds = Math.floor(currentTime);
  useEffect(() => {
    const session = navigator.mediaSession;
    if (!session?.setPositionState) return;
    if (!duration || !currentTrack) session.setPositionState();
    else session.setPositionState({
      duration, position: Math.min(seconds, duration), playbackRate: 1,
    });
  }, [currentTrack, duration, seconds, isPlaying]);
}
