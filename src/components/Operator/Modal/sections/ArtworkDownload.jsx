import { useState } from "react";
import { Download, LoaderCircle } from "lucide-react";

export default function ArtworkDownload({ src, className = "ak-steel-btn-idle grid size-11 place-items-center rounded-lg md:size-9" }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch(src, { signal: AbortSignal.timeout(45000) });
      if (!response.ok) throw new Error("Image unavailable");
      const blob = await response.blob();
      if (!blob.size || !blob.type.startsWith("image/")) throw new Error("Invalid image");
      const link = document.createElement("a");
      link.download = decodeURIComponent(new URL(src, document.baseURI).pathname.split("/").pop());
      link.href = URL.createObjectURL(blob);
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" aria-label="Tải ảnh gốc"
        disabled={busy} onClick={download}
        className={className}>
        {busy ? <LoaderCircle size={20} className="animate-spin" /> : <Download size={20} />}
      </button>
      {failed && <span role="alert" className="absolute left-0 top-full mt-2 w-56 rounded bg-black/90 p-2 text-sm">
        Không tải được ảnh. <a target="_blank" rel="noreferrer" className="text-white underline" href={src}>Mở ảnh gốc</a>
      </span>}
    </>
  );
}
