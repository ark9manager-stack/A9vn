import { useEffect, useState } from "react";

export function useMusic(albumId, retry) {
  const [result, setResult] = useState(null);

  const loaded = result?.albumId === albumId && Boolean(result?.songs);
  useEffect(() => {
    if (!albumId || loaded) return;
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
        if (!signal.aborted) setResult({ albumId, retry, error: error.message });
      }
    })();

    return () => controller.abort();
  }, [albumId, retry, loaded]);

  const current = loaded || (result?.albumId === albumId && result?.retry === retry) ? result : null;
  return {
    songs: current?.songs ?? [],
    loading: Boolean(albumId && !current),
    error: current?.error ?? null,
  };
}
