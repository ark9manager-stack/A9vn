import { useEffect, useRef } from "react";
import { useMatch } from "react-router-dom";
import { useMusicPlayer } from "../contexts/useMusicPlayer";

export function useMusicShortcuts({ expanded, view, setExpanded, setView }) {
  const tabNavigation = useRef(false);
  const musicPage = Boolean(useMatch("/music/*"));
  const {
    currentTrack, currentTime, duration, volume, isMuted, toggleMute, togglePlay,
    nextTrack, currentIndex, queue, selectTrack, cyclePlaybackMode, setVolume, seekToTime,
  } = useMusicPlayer();

  useEffect(() => {
    if (!musicPage || !currentTrack) return;

    const resetFocus = () => { tabNavigation.current = false; };
    function onKeyDown(event) {
      if (event.key === "Tab") tabNavigation.current = true;
      const target = event.target;
      if (
        event.defaultPrevented || event.isComposing || event.ctrlKey ||
        event.altKey || event.metaKey || target.isContentEditable ||
        target.closest("input, textarea, select, [role=textbox], [role=combobox]") ||
        document.querySelector('[aria-modal="true"], dialog[open]')
      ) return;

      const key = event.key.toLowerCase();
      if (event.shiftKey && !["arrowleft", "arrowright"].includes(key)) return;
      if (key === " " && target.closest("button, a, [role=button]") &&
          (!target.closest("[data-music-player]") || tabNavigation.current)) return;
      if (key.startsWith("arrow") && target.closest("[role=slider]")) return;

      let action;
      switch (key) {
        case " ": action = togglePlay; break;
        case "m": action = toggleMute; break;
        case "r": action = cyclePlaybackMode; break;
        case "arrowleft":
        case "arrowright": {
          const forward = key === "arrowright";
          if (event.shiftKey) action = forward ? nextTrack : () => selectTrack(currentIndex > 0 ? currentIndex - 1 : queue.length - 1);
          else if (duration) action = () => seekToTime(currentTime + (forward ? 5 : -5));
          break;
        }
        case "arrowup":
        case "arrowdown":
          action = () => setVolume((isMuted ? 0 : volume) + (key === "arrowup" ? 5 : -5));
          break;
        case "escape":
          if (expanded) action = () => setExpanded(false);
          else if (view !== "hidden") action = () => setView(view === "normal" ? "mini" : "hidden");
          break;
        default: return;
      }
      if (!action) return;
      event.preventDefault();
      if (event.repeat && (event.shiftKey || !key.startsWith("arrow"))) return;
      action();
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", resetFocus);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", resetFocus);
    };
  }, [
    musicPage, currentTrack, currentTime, duration, volume, isMuted, toggleMute,
    togglePlay, nextTrack, currentIndex, queue, selectTrack, cyclePlaybackMode, setVolume, seekToTime,
    expanded, view, setExpanded, setView,
  ]);
}
