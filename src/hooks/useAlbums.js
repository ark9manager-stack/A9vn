import { useEffect, useState } from "react";

export function useAlbums(retry) {
  const [albums, setAlbums] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (albums.length > 0) return;
    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch("/api/albums");
        if (!res.ok) throw new Error(`Fetch albums failed: ${res.status}`);

        const json = await res.json();
        if (!cancelled) setAlbums(json?.albums ?? []);
      } catch (e) {
        if (!cancelled) setError(e?.message || "Unknown error");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [retry, albums.length]);

  return { albums, loading, error };
}
