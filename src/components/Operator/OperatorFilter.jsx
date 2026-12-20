import { useMemo, useRef, useState } from "react";
import { FaFilter } from "react-icons/fa";
import { X } from "lucide-react";
import { CLASSES, RARITY_ORDER } from "../../config/operatorConfig";
import { emptyFilters, filterOperators, toggleFilter } from "../../hooks/useOperatorFilter";
import { professionIconUrl, subProfIconUrl, subProfLabel } from "../../utils/operatorUtils";
import { useScrollLock } from "../../hooks/useScrollLock";

function FilterPanel({ value, operators, onFilterChange, close }) {
  const [draft, setDraft] = useState(value);
  useScrollLock(true);
  const count = filterOperators(operators, draft).length;
  const tags = useMemo(() => [...new Set(operators.flatMap(op => op.tagList).filter(Boolean))].sort(), [operators]);
  const branches = [...new Set(operators
    .filter(op => draft.class.includes(op.profession))
    .map(op => op.subProfession).filter(Boolean))]
    .sort((a, b) => subProfLabel(a).localeCompare(subProfLabel(b)));

  function group(title, field, choices, format = x => x, icon) {
    return (
      <fieldset>
        <legend className="mb-2 text-xs font-semibold tracking-wider text-gray-300">{title}</legend>
        <div className="flex flex-wrap gap-1.5">
          {choices.map(item => (
            <button key={item} aria-pressed={draft[field].includes(item)}
              onClick={() => setDraft(toggleFilter(draft, field, item, operators))}
              className={`flex min-h-10 items-center gap-1 rounded-md px-2.5 text-xs transition sm:min-h-9 ${draft[field].includes(item) ? "ak-steel-btn-active" : "ak-steel-btn-idle"}`}>
              {icon && <img src={icon(item)} alt="" className="size-5 object-contain" />}
              {format(item)}
            </button>
          ))}
        </div>
      </fieldset>
    );
  }

  return (
    <div className="flex max-h-[90dvh] flex-col sm:max-h-[calc(100dvh-165px)]">
      <div className="relative flex min-h-[53px] items-center justify-center border-b border-white/10 px-14 py-2">
        <h2 className="font-semibold">Bộ lọc</h2>
        <button aria-label="Đóng bộ lọc" className="absolute right-4 p-2" onClick={close}><X size={20} /></button>
      </div>
      <div className="space-y-5 overflow-y-auto overscroll-contain p-4">
        {group("Rarity", "rarity", RARITY_ORDER, n => <>{n} <span className="text-amber-300">★</span></>)}
        {group("Class", "class", CLASSES.map(c => c.value), id => CLASSES.find(c => c.value === id).label, professionIconUrl)}
        {branches.length > 0 && group("Branch", "subclasses", branches, id => subProfLabel(id), subProfIconUrl)}
        {group("Position", "position", ["MELEE", "RANGED"], id => id === "MELEE" ? "Cận chiến" : "Tầm xa")}
        {group("Tags", "tags", tags)}
      </div>
      <div className="flex items-center justify-end gap-2 border-t border-white/10 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-sm">
        <button className="min-h-10 rounded bg-blue-500/80 px-3 py-1 hover:bg-blue-500 sm:min-h-7"
          onClick={() => { onFilterChange(draft); close(); }}>Áp dụng ({count})</button>
        <button className="min-h-10 rounded border border-white/10 bg-black/70 px-2 py-1 text-xs hover:bg-white/10 sm:min-h-7"
          onClick={() => setDraft({ ...draft, ...emptyFilters })}>Xóa bộ lọc</button>
      </div>
    </div>
  );
}

export default function OperatorFilter({ operators, value, onFilterChange }) {
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);
  const active = Object.keys(emptyFilters).reduce((n, key) => n + value[key].length, 0);
  return (
    <div className="flex min-w-0 items-center gap-2 lg:w-60 xl:w-[332px]">
      <div className="relative min-w-0 flex-1">
        <input aria-label="Tìm Operator" value={value.search}
          onChange={e => onFilterChange({ ...value, search: e.target.value })}
          placeholder="Search operators..."
          className="h-11 w-full rounded-md border border-white/10 bg-black/50 pl-3 pr-9 text-base text-white placeholder:text-gray-100 focus:border-blue-400 focus:outline-none sm:h-[38px] sm:text-sm" />
        {value.search && <button aria-label="Xóa tìm kiếm" onClick={() => onFilterChange({ ...value, search: "" })}
          className="absolute right-0 top-1/2 -translate-y-1/2 p-2"><X size={18} /></button>}
      </div>
      <button aria-label="Bộ lọc" aria-haspopup="dialog" aria-expanded={open}
        onClick={() => { setOpen(true); dialog.current.showModal(); }}
        className="relative grid size-11 shrink-0 place-items-center rounded-md border border-white/10 bg-black/50 hover:bg-white/10 sm:size-9">
        <FaFilter size={14} />
        {active > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full ak-steel-btn-active text-xs font-bold leading-5">{active}</span>}
      </button>
      <dialog ref={dialog} aria-label="Bộ lọc" onClose={() => setOpen(false)}
        onClick={e => { if (e.target === e.currentTarget) dialog.current.close(); }}
        className="m-auto mb-0 max-h-none w-full max-w-none rounded-t-xl border border-white/10 bg-black/[0.85] p-0 text-white shadow-2xl backdrop-blur-md backdrop:bg-black/50 sm:mb-auto sm:mt-[148px] sm:w-[calc(100%-4rem)] sm:max-w-6xl sm:rounded-lg sm:backdrop:bg-transparent">
        {open && <FilterPanel value={value} operators={operators} onFilterChange={onFilterChange} close={() => dialog.current.close()} />}
      </dialog>
    </div>
  );
}
