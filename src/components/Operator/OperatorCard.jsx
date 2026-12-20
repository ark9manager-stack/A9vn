import React, { useEffect, useMemo, useState } from "react";
import {
  buildCnAvatarUrl,
  getOperatorCharId,
} from "../../utils/operatorAvatar";
import {
  getRarityTier,
  professionLabel,
  subProfIconUrl,
  subProfLabel,
} from "../../utils/operatorUtils";

const rarityBorderMap = {
  5: "border-orange-500 shadow-orange-500/40", // 6★
  4: "border-yellow-400 shadow-yellow-400/40", // 5★
  3: "border-purple-400",
  2: "border-blue-400",
  1: "border-green-400",
  0: "border-gray-400",
};

const OperatorCard = ({ operator, onClick }) => {
  const tier = getRarityTier(operator.rarity);
  const rarityIdx = tier - 1;
  const [loaded, setLoaded] = useState("");
  const rarityClass = rarityBorderMap[rarityIdx] || "border-gray-400";

  const charId = useMemo(() => getOperatorCharId(operator), [operator]);

  // ✅ candidates theo thứ tự ưu tiên: CN avatar -> operator.avatar -> operator.image
  const avatarCandidates = useMemo(() => {
    const arr = [
      buildCnAvatarUrl(charId),
      operator?.avatar,
      operator?.image,
    ].filter(Boolean);

    // dedupe
    return Array.from(new Set(arr));
  }, [charId, operator?.avatar, operator?.image]);

  const [avatarIdx, setAvatarIdx] = useState(0);

  const avatarCandidatesKey = avatarCandidates.join("|");

  // reset khi operator / candidates đổi
  useEffect(() => {
    setAvatarIdx(0);
  }, [avatarCandidatesKey]);

  const nameRef = React.useRef(null);
  const [showName, setShowName] = useState(false);
  const revealName = () => {
    const el = nameRef.current;
    setShowName(el && el.scrollWidth > el.clientWidth);
  };

  const imgSrc = avatarCandidates[avatarIdx] || "";

  const handleImgError = () => {
    const next = avatarIdx + 1;
    if (next < avatarCandidates.length) {
      setAvatarIdx(next);
    } else {
      setAvatarIdx(avatarCandidates.length); // -> imgSrc rỗng => placeholder
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={operator.name + ", " + tier + "★, " + professionLabel(operator.profession)}
      onFocus={revealName}
      onBlur={() => setShowName(false)}
      onMouseEnter={revealName}
      onMouseLeave={() => setShowName(false)}
      onKeyDown={event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick?.(operator);
        }
      }}
      onClick={() => onClick?.(operator)}
      className="group min-w-0 cursor-pointer p-1 sm:p-2 transition hover:scale-[1.05]"
    >
      {/* ===== CARD ===== */}
      <div className="ark-card relative p-2 text-center">
        {/* ===== AVATAR ===== */}
        <div
          className={`relative mx-auto mb-2 rounded-md overflow-hidden border ${rarityClass} aspect-square w-full max-w-20`}
        >
          {imgSrc && loaded !== imgSrc && <div aria-hidden="true" className="absolute inset-0 bg-white/10 motion-safe:animate-pulse" />}
          {imgSrc ? (
            <img
              src={imgSrc}
              onLoad={() => setLoaded(imgSrc)}
              alt={operator?.name || ""}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
              loading="lazy"
              onError={handleImgError}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-[10px] text-gray-400 bg-black/30">
              Thiếu ảnh
            </div>
          )}

          {/* Subclass icon overlay + main class text */}
          <div className="absolute bottom-0 right-0 flex items-center gap-1 bg-black/70 px-1 py-0.5 rounded-tl">
            {operator?.subProfession ? (
              <img
                src={subProfIconUrl(operator.subProfession)}
                alt={subProfLabel(operator.subProfession)}
                className="w-4 h-4 object-contain"
                loading="lazy"
              />
            ) : (
              <span className="w-4 h-4 text-[10px] text-gray-300">?</span>
            )}
          </div>
        </div>

        {/* ===== NAME ===== */}
        <h3 ref={nameRef} className={`truncate text-xs font-semibold text-white ${showName ? "invisible" : ""}`}>
          {operator?.name}
        </h3>
        {showName && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 [background:inherit] px-1 pt-1 pb-[38px] text-xs font-semibold leading-4 text-white [overflow-wrap:anywhere]">
            {operator.name}
          </span>
        )}

        {/* ===== RARITY ===== */}
        <p className="relative text-[10px] text-yellow-400">{"★".repeat(tier)}</p>

        {/* ===== CLASS TEXT ===== */}
        <p className="relative text-[10px] text-gray-400">
          {professionLabel(operator?.profession)}
        </p>
      </div>
    </div>
  );
};

export default React.memo(OperatorCard);
