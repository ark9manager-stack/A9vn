import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { getEnemyAvatarUrl } from "../data/enemies/enemies";
import { useScrollLock } from "../hooks/useScrollLock";
import { abilityRows, enemyStats, immunityFields, statGrade } from "../utils/enemyDetails";
import "./BossDetail.css";

const stats = [
  ["HP", "maxHp"], ["ATK", "atk"], ["DEF", "def"], ["RES", "magicResistance"],
  ["Effect Resistance", "epResistance"], ["Elemental RES", "epDamageResistance"],
  ["Khoảng cách tấn công", "baseAttackTime"], ["Phạm vi tấn công", "rangeRadius"],
  ["Tốc độ di chuyển", "moveSpeed"], ["Trọng lượng", "massLevel"],
  ["Mất điểm sinh lực", "lifePointReduce"], ["Hồi HP mỗi giây", "hpRecoveryPerSec"],
];

function statValue(key, values) {
  const value = values[key];
  if (value == null || (key === "rangeRadius" && value <= 0)) return "—";
  return key === "baseAttackTime" ? value + " giây" : value;
}

function DataGrid({ fields, values, immunity = false, levelInfoList }) {
  return (
    <dl className={"grid gap-px overflow-hidden rounded-md border border-white/10 text-center " +
      (immunity ? "enemy-immunities" : "grid-cols-3 bg-white/10 md:grid-cols-6")}>
      {fields.map(([label, key]) => {
        const grade = statGrade(levelInfoList, key, values[key]);
        return (
          <div key={key} className="grid grid-rows-[1fr_auto] bg-[#101215]">
            <dt className="grid place-items-center bg-white/10 px-1 py-1.5 text-xs font-semibold leading-4 text-gray-200">{label}</dt>
            <dd className="grid grid-cols-[1fr_auto_1fr] items-center py-1.5 text-sm font-semibold tabular-nums">
              {grade && (
                <span className="justify-self-start pl-1 text-[11px] font-bold text-gray-400 sm:pl-2 sm:text-xs">
                  <span className="sr-only">Hạng </span>{grade}
                </span>
              )}
              <span className="col-start-2">
                {immunity && typeof values[key] === "boolean"
                  ? <span className={values[key] ? "text-[#FF0000]" : "text-[#00FF00]"}>{values[key] ? "Kháng" : "Không"}</span>
                  : statValue(key, values)}
              </span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function RichText({ text }) {
  return text?.split(/(<[$@][^>]*>|<\/>|\[[^\]]+\]|<[^>]+>)/g).map((part, i) => {
    if (/^<[$@/]/.test(part)) return null;
    return part.startsWith("<") || part.startsWith("[") ? <span key={i} className="text-cyan-300">{part.replace(/^<|>$/g, "")}</span> : part;
  });
}

function Abilities({ rows }) {
  if (!rows.length) return null;
  return (
    <section className="overflow-hidden rounded-md border border-white/15 bg-black/30 text-sm">
      <div className="grid bg-white/10 py-2 text-center font-semibold sm:grid-cols-[1fr_150px_110px]">
        <h2>Kỹ năng</h2>
        <span className="hidden sm:block">Hồi chiêu khởi đầu</span>
        <span className="hidden sm:block">Hồi chiêu</span>
      </div>
      {rows.map((row, i) => row.title ? (
        <h3 key={i} className="bg-orange-700 py-1.5 text-center font-bold">{row.title}</h3>
      ) : (
        <div key={i} className="grid grid-cols-2 border-t border-white/15 sm:grid-cols-[1fr_150px_110px]">
          <div className="col-span-2 min-w-0 p-2.5 leading-relaxed text-gray-200 [overflow-wrap:anywhere] sm:col-span-1">
            {row.name && <h4 className="bg-white/10 px-2 py-1 font-semibold text-white"><RichText text={row.name} /></h4>}
            {row.silence && <span className="mr-2 text-cyan-300">Có thể làm câm lặng</span>}
            {row.text && <p className={row.name ? "mt-1 whitespace-pre-line" : "whitespace-pre-line"}><RichText text={row.text} /></p>}
            {row.note && <p className="mt-1 text-cyan-300">{row.note}</p>}
          </div>
          {[row.initial, row.cooldown].map((value, index) => (
            <div key={index} className={"flex-col items-center justify-center border-white/15 px-1 py-2 text-center text-xs tabular-nums sm:border-l sm:text-sm " +
              (value ? "flex text-lime-300" : "hidden text-gray-500 sm:flex")}>
              <span className="text-gray-400 sm:hidden">{index ? "Hồi chiêu" : "Hồi chiêu khởi đầu"}</span>
              {value || "—"}
              {index === 1 && row.cost && <span className="text-xs text-gray-400">{row.cost} SP</span>}
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}

function BossContent({ boss, onClose }) {
  const [index, setIndex] = useState(0);
  const database = useQuery({ queryKey: ["enemy-stats", boss.id], queryFn: () => enemyStats(boss.id), staleTime: Infinity, retry: false });
  const levels = database.data ?? [];
  const current = levels[index];
  return (
    <div className="relative max-h-[100dvh] w-full max-w-6xl overflow-y-auto overscroll-contain bg-[#0e1013] text-white shadow-2xl md:max-h-[92dvh] md:rounded-xl md:border md:border-white/15">
      <button type="button" onClick={onClose} aria-label="Đóng chi tiết địch"
        className="sticky top-2 z-10 float-right mr-2 mt-2 grid size-11 place-items-center rounded-md bg-black/70 text-gray-300 hover:text-white">
        <X size={22} />
      </button>
      <header className="border-b border-white/10 bg-white/[.035] p-4 sm:px-6">
        <div className="flex items-center gap-3 sm:gap-4">
          <img src={getEnemyAvatarUrl(boss.id)} alt="" className="size-14 shrink-0 object-contain sm:size-20" />
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-cyan-400">Mã số: {boss.enemyIndex || "—"}</p>
            <h1 id="boss-detail-title" className="text-xl font-bold sm:text-3xl">{boss.name}</h1>
          </div>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-gray-300"><RichText text={boss.description} /></p>
      </header>
      <div className="space-y-4 p-3 sm:p-6">
        {database.isPending && <p role="status" className="py-8 text-center motion-safe:animate-pulse">Đang tải chỉ số…</p>}
        {database.isError && <p role="alert">Không tải được chỉ số. <button className="text-cyan-300" onClick={() => database.refetch()}>Thử lại</button></p>}
        {current && <>
          <section>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <h2 className="mr-auto font-semibold">Chỉ số</h2>
              {levels.length > 1 && levels.map(({ level }, i) => (
                <button key={level} type="button" aria-pressed={index === i} onClick={() => setIndex(i)}
                  className="min-h-9 rounded-md border border-white/10 px-3 text-sm aria-pressed:border-blue-400 aria-pressed:bg-blue-500/30">Lv. {level}</button>
              ))}
            </div>
            <DataGrid fields={stats} values={current.values} levelInfoList={boss.levelInfoList} />
          </section>
          <section>
            <h2 className="mb-2 font-semibold">Kháng hiệu ứng</h2>
            <DataGrid fields={immunityFields(current.values)} values={current.values} immunity />
          </section>
        </>}
        <Abilities rows={abilityRows(boss, current ?? { skills: [] })} />
      </div>
    </div>
  );
}

export default function BossDetail({ boss, onClose }) {
  useScrollLock(Boolean(boss));
  useEffect(() => {
    if (!boss) return;
    const closeOnEscape = (event) => event.key === "Escape" && onClose?.();
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [boss, onClose]);
  if (!boss) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/80 backdrop-blur-sm md:items-center md:p-5" role="dialog" aria-modal="true" aria-labelledby="boss-detail-title">
      <button type="button" className="absolute inset-0 cursor-default" tabIndex={-1} onClick={onClose} aria-label="Đóng" />
      <BossContent key={boss.id} boss={boss} onClose={onClose} />
    </div>
  );
}
