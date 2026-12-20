import { useEffect, useState } from "react";

export function useMusic(albumId) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!albumId) return;
    const controller = new AbortController();
    const { signal } = controller;

    (async () => {
      try {
        const res = await fetch(
          `/api/songs?albumId=${encodeURIComponent(albumId)}`,
          { signal },
        );
        if (!res.ok) throw new Error(`Fetch songs failed: ${res.status}`);
        const json = await res.json();
        if (!signal.aborted) setResult({ albumId, songs: json?.songs ?? [] });
      } catch (error) {
        if (!signal.aborted) setResult({ albumId, error: error.message });
      }
    })();

    return () => controller.abort();
  }, [albumId]);

  const current = result?.albumId === albumId ? result : null;
  return {
    songs: current?.songs ?? [],
    loading: Boolean(albumId && !current),
    error: current?.error ?? null,
  };
}
