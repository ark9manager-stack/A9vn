import ArtworkViewer from "./ArtworkViewer";
import { Maximize } from "lucide-react";
import ArtworkDownload from "./ArtworkDownload";
import React, { useEffect, useMemo, useRef, useState } from "react";
import bgInform from "../../../../assets/bg_inform.webp";
import {
  isPatchFormId,
  skinIdBelongsToChar,
} from "../../../../utils/operatorPatchResolver";

import {
  ICON_MODEL_URL,
  ICON_DRAWER_URL,
  buildEliteArtUrl as buildEliteUrl,
  buildSkinArtUrl as buildSkinUrl,
  withSpSuffix,
} from "../../../../utils/IconArtUrl";
import { gameTable } from "../../../../config/gameData.js";
const [skinTable, skinTableEn] = await Promise.all([
  gameTable("cn", "skin_table"),
  gameTable("en", "skin_table"),
]);


const SP_DYN_SKINS = skinTable?.spDynSkins || {};
const SKIN_BG_URL = bgInform;
const artButton = "grid size-11 place-items-center rounded-sm border border-white/50 bg-black/70 text-white transition-colors hover:border-white hover:bg-black/90 md:size-[38px]";

function pickDisplaySkin(obj) {
  return obj?.displaySkin || obj?.skin || obj || null;
}

export default function SkinsSection({ operator, className = "" }) {
  const charId = operator?.id || operator?.charId || operator?.char_id || "";

  const skinsDict = useMemo(
    () => skinTable?.charSkins || skinTable?.skins || {},
    [],
  );

  const skinsDictEn = useMemo(
    () => skinTableEn?.charSkins || skinTableEn?.skins || {},
    [],
  );

  // Elite metadata
  const eliteMeta = useMemo(() => {
    const e0Key = `${charId}#1`;
    const e1Key = `${charId}#1+`;
    const e2Key = `${charId}#2`;

    const e0 = skinsDict?.[e0Key];
    const e1 = skinsDict?.[e1Key];
    const e2 = skinsDict?.[e2Key];

    const e0En = skinsDictEn?.[e0Key];
    const e1En = skinsDictEn?.[e1Key];
    const e2En = skinsDictEn?.[e2Key];

    const d0 = pickDisplaySkin(e0);
    const d1 = pickDisplaySkin(e1);
    const d2 = pickDisplaySkin(e2);

    const d0En = pickDisplaySkin(e0En);
    const d1En = pickDisplaySkin(e1En);
    const d2En = pickDisplaySkin(e2En);

    return {
      e0: d0
        ? { ...d0, skinName: d0En?.skinName ?? d0?.skinName ?? null }
        : null,
      e1: d1
        ? { ...d1, skinName: d1En?.skinName ?? d1?.skinName ?? null }
        : null,
      e2: d2
        ? { ...d2, skinName: d2En?.skinName ?? d2?.skinName ?? null }
        : null,
      hasE1: !!e1,
      hasE2: !!e2,
    };
  }, [charId, skinsDict, skinsDictEn]);

  const skinsForChar = useMemo(() => {
    const dict = skinsDict || {};
    const all = Object.values(dict);

    const matched = all.filter(
      (s) => s?.charId === charId || skinIdBelongsToChar(s?.skinId, charId),
    );

    const extra = matched.filter((s) => {
      const sid = s?.skinId;
      if (!sid) return false;
      if (sid === `${charId}#1`) return false;
      if (sid === `${charId}#2`) return false;
      if (sid === `${charId}#1+`) return false;
      return sid.startsWith(`${charId}@`);
    });

    return extra
      .map((s) => {
        const display = pickDisplaySkin(s);
        const enEntry = skinsDictEn?.[s.skinId];
        const displayEn = pickDisplaySkin(enEntry);
        const lowerSkinId = String(s.skinId || "").toLowerCase();
        const shouldForceLowerTheme =
          lowerSkinId.includes("@ambiencesynesthesia#") ||
          lowerSkinId.includes("@littlepony#");
        const primaryUrl = buildSkinUrl(charId, s.skinId, {
          forceLowerTheme: shouldForceLowerTheme,
        });
        const fallbackUrl = shouldForceLowerTheme
          ? null
          : buildSkinUrl(charId, s.skinId, {
              forceLowerTheme: true,
            });

        return {
          key: s.skinId,
          kind: "skin",
          skinId: s.skinId,
          skinName: displayEn?.skinName ?? display?.skinName ?? null,
          drawerList: display?.drawerList ?? [],
          designerList: display?.designerList ?? null,
          url: primaryUrl,
          fallbackUrl: fallbackUrl !== primaryUrl ? fallbackUrl : null,
        };
      })
      .filter((x) => !!x.url);
  }, [charId, skinsDict, skinsDictEn]);

  const options = useMemo(() => {
    if (!charId) return [];

    const out = [];

    const shouldShowE0 = !isPatchFormId(charId) || !!eliteMeta?.e0;

    if (shouldShowE0) {
      out.push({
        key: "E0",
        kind: "elite",
        label: "Elite 0",
        url: buildEliteUrl(charId, "E0"),
        fallbackUrl: null,
        skinName: eliteMeta?.e0?.skinName ?? null,
        drawerList: eliteMeta?.e0?.drawerList ?? [],
        designerList: eliteMeta?.e0?.designerList ?? null,
        hasSp: false,
        skinId: null,
        order: 0,
      });
    }

    if (eliteMeta?.hasE1) {
      out.push({
        key: "E1",
        kind: "elite",
        label: "Elite 1",
        url: buildEliteUrl(charId, "E1"),
        fallbackUrl: null,
        skinName: eliteMeta?.e1?.skinName ?? null,
        drawerList: eliteMeta?.e1?.drawerList ?? [],
        designerList: eliteMeta?.e1?.designerList ?? null,
        hasSp: false,
        skinId: null,
        order: 1,
      });
    }

    if (eliteMeta?.hasE2) {
      out.push({
        key: "E2",
        kind: "elite",
        label: "Elite 2",
        url: buildEliteUrl(charId, "E2"),
        fallbackUrl: null,
        skinName: eliteMeta?.e2?.skinName ?? null,
        drawerList: eliteMeta?.e2?.drawerList ?? [],
        designerList: eliteMeta?.e2?.designerList ?? null,
        hasSp: false,
        skinId: null,
        order: 2,
      });
    }

    const skins = skinsForChar
      .slice()
      .sort((a, b) => String(a.skinId).localeCompare(String(b.skinId)))
      .map((s, idx) => ({
        key: s.key,
        kind: "skin",
        label: s.skinName || s.skinId,
        url: s.url,
        fallbackUrl: s.fallbackUrl || null,
        skinName: s.skinName,
        drawerList: s.drawerList || [],
        designerList: s.designerList ?? null,
        skinId: s.skinId,
        hasSp: !!SP_DYN_SKINS?.[s.skinId],
        order: 100 + idx,
      }));

    return [...out, ...skins].sort((a, b) => a.order - b.order);
  }, [charId, eliteMeta, skinsForChar]);

  const [selectedKey, setSelectedKey] = useState(options?.[0]?.key || "E0");
  const [spMode, setSpMode] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [isLoadingImg, setIsLoadingImg] = useState(false);
  const [displaySrc, setDisplaySrc] = useState(null);
  const [viewerScale, setViewerScale] = useState(null);
  const artwork = useRef(null);
  const skipSpResetRef = useRef(false);

  useEffect(() => {
    if (!options.length) return;
    const exists = options.some((o) => o.key === selectedKey);
    if (!exists) setSelectedKey(options[0].key);
  }, [charId, options, selectedKey]);

  useEffect(() => {
    if (skipSpResetRef.current) {
      skipSpResetRef.current = false;
      return;
    }
    setSpMode(false);
  }, [selectedKey, charId]);

  const selectedOption = useMemo(() => {
    return options.find((x) => x.key === selectedKey) || options[0];
  }, [options, selectedKey]);

  const selectedHasSp = useMemo(() => {
    if (!selectedOption) return false;
    if (selectedOption.kind !== "skin") return false;
    const sid = selectedOption.skinId || selectedOption.key;
    return !!SP_DYN_SKINS?.[sid];
  }, [selectedOption]);

  const effectiveUrl = useMemo(() => {
    const u = selectedOption?.url || null;
    return selectedHasSp && spMode ? withSpSuffix(u) : u;
  }, [selectedOption, selectedHasSp, spMode]);

  const effectiveFallbackUrl = useMemo(() => {
    const u = selectedOption?.fallbackUrl || null;
    return selectedHasSp && spMode ? withSpSuffix(u) : u;
  }, [selectedOption, selectedHasSp, spMode]);

  useEffect(() => {
    const primary = effectiveUrl || null;

    setImgError(false);

    if (!primary) {
      setIsLoadingImg(false);
      setDisplaySrc(null);
      return;
    }

    setViewerScale(null);
    setDisplaySrc(primary);
    setIsLoadingImg(true);
  }, [effectiveUrl]);

  const displaySkinName = useMemo(() => {
    if (!selectedOption) return "";
    if (!selectedOption.skinName) return selectedOption.label;
    return selectedOption.skinName;
  }, [selectedOption]);

  const displayDrawer = useMemo(() => {
    const list = selectedOption?.drawerList || [];
    const arr = Array.isArray(list) ? list.filter(Boolean) : [];
    return arr.length ? arr.join(", ") : "-";
  }, [selectedOption]);

  const displayDesigner = useMemo(() => {
    const list = selectedOption?.designerList;
    const arr = Array.isArray(list) ? list.filter(Boolean) : [];
    return arr.length ? arr.join(", ") : "";
  }, [selectedOption]);

  if (!operator) return null;

  return (
    <div
      className={`relative w-full h-full min-h-[520px] rounded-2xl overflow-hidden bg-[#050709] ${className}`}
    >
      <div className="relative h-full w-full">
        {/* Background image behind avatar/art */}
        <div className="absolute inset-0 z-0 pointer-events-none">
          <img
            src={SKIN_BG_URL}
            alt=""
            className="h-full w-full object-cover opacity-[0.42] select-none"
            draggable={false}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/18 via-black/10 to-black/45" />
        </div>

        {/* Art */}
        <div className="absolute inset-0 z-10 flex items-center justify-center">
          {!isLoadingImg && imgError && (
            <div className="rounded-lg bg-black/70 px-3 py-2 text-white/90 text-sm backdrop-blur">
              Không tải được ảnh
            </div>
          )}

          {isLoadingImg && <span role="status" className="absolute rounded bg-black/60 px-4 py-2 text-sm text-white motion-safe:animate-pulse">Đang tải ảnh...</span>}
          {displaySrc && !imgError && (
            <img ref={artwork} key={displaySrc} src={displaySrc} alt={operator.name || charId}
              className="max-h-full max-w-full cursor-zoom-in object-contain drop-shadow-2xl"
              onClick={e => {
                if (!isLoadingImg) setViewerScale(e.detail && window.matchMedia("(hover: hover)").matches ? 1.6 : 1);
              }}
              fetchPriority="high" decoding="async" draggable={false}
              onLoad={() => setIsLoadingImg(false)}
              onError={() => {
                if (effectiveFallbackUrl && displaySrc !== effectiveFallbackUrl) {
                  setDisplaySrc(effectiveFallbackUrl);
                  return;
                }
                setIsLoadingImg(false);
                setImgError(true);
              }}
            />
          )}
        </div>
        {displaySrc && !isLoadingImg && !imgError && (
          <div className="absolute left-3 top-3 z-20 flex flex-col gap-1 text-white">
            <ArtworkDownload key={displaySrc} src={displaySrc} className={artButton} />
            <button onClick={() => setViewerScale(1)} aria-label="Toàn màn hình"
              className={artButton}>
              <Maximize size={21} strokeWidth={2.6} />
            </button>
          </div>
        )}
        {viewerScale && <ArtworkViewer source={artwork.current} src={displaySrc} name={displaySkinName} initialScale={viewerScale} close={() => setViewerScale(null)} />}

        {/* Bottom-left: Skin name + drawer */}
        <div className="absolute bottom-3 left-3 z-20 w-[180px] max-w-[calc(50%-16px)] rounded-xl bg-black/55 p-3 text-white backdrop-blur">
          <div className="grid grid-cols-[24px_1fr] gap-x-2 gap-y-1">
            {/* Row 1: skin */}
            <img
              src={ICON_MODEL_URL}
              alt="skin"
              className="h-4 w-6 object-contain opacity-90 mt-[2px] shrink-0"
              draggable={false}
            />
            <div className="min-w-0 text-sm font-semibold leading-snug whitespace-normal break-words">
              {displaySkinName || "—"}
            </div>

            {/* Row 2: drawer */}
            <img
              src={ICON_DRAWER_URL}
              alt="drawer"
              className="h-4 w-6 object-contain opacity-90 mt-[1px] shrink-0"
              draggable={false}
            />
            <div className="min-w-0 text-xs text-white/85 leading-snug whitespace-normal break-words">
              <span className="whitespace-nowrap">Họa sĩ:</span> {displayDrawer}
            </div>

            {/* Row 3: designer */}
            {displayDesigner ? (
              <>
                <div className="h-4 w-6" />
                <div className="min-w-0 text-xs text-white/85 leading-snug whitespace-normal break-words">
                  <span className="whitespace-nowrap">Thiết kế:</span>{" "}
                  {displayDesigner}
                </div>
              </>
            ) : null}
          </div>
        </div>

        {/* Bottom-right: options */}
        {options.length > 1 && (
          <div className="absolute right-3 bottom-3 z-20 w-[160px] max-w-[calc(50%-16px)] max-h-[65%] overflow-y-auto rounded-xl bg-black/55 p-2 text-white backdrop-blur">
            <div className="flex flex-col gap-1">
              {options.map((opt) => {
                const active = selectedKey === opt.key;
                const canToggleSp = !!opt.hasSp;

                return (
                  <div key={opt.key} className="relative">
                    <button
                      type="button"
                      onClick={() => setSelectedKey(opt.key)}
                      className={`w-full text-left rounded-lg min-h-10 md:min-h-0 pl-2 ${canToggleSp ? "pr-10" : "pr-2"} py-1.5 text-xs font-semibold transition
                        ${
                          active
                            ? "ak-steel-btn-active border-[#d7e0e8]/55"
                            : "ak-steel-btn-idle"
                        }`}
                    >
                      <div className="break-words">{opt.label}</div>
                    </button>

                    {canToggleSp ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();

                          if (selectedKey !== opt.key) {
                            skipSpResetRef.current = true;
                            setSelectedKey(opt.key);
                            setSpMode(true);
                            return;
                          }

                          setSpMode((v) => !v);
                        }}
                        className={`absolute right-1 top-1/2 -translate-y-1/2 z-10 rounded-md px-2 py-1 text-[10px] font-bold transition
                          bg-black/80 hover:bg-black/90 text-white
                          ${active && spMode ? "ring-2 ring-amber-400 text-amber-200" : "ring-1 ring-white/15"}
                        `}
                        aria-label="Art 2"
                      >
                        SP
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
