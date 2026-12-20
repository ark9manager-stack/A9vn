import { useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { enemyList } from "../utils/enemyDetails";
import { getEnemyAvatarUrl } from "../data/enemies/enemies";
import CardBase from "../components/CardBase";
import FilterBar from "../components/UI/FilterBar";
import BossDetail from "./BossDetail";
import { resetScrollLock } from "../hooks/useScrollLock";

const emptyList = [];
const damageLabels = { PHYSIC: "Physical", MAGIC: "Arts", NO_DAMAGE: "No damage", HEAL: "Heal" };

function decodeRouteId(value) {
  if (!value) return "";
  try { return decodeURIComponent(String(value)); } catch { return String(value); }
}

export default function BossesPage() {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({});
  const savedScrollRef = useRef(0);
  const navigate = useNavigate();
  const { id } = useParams();

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["enemy-list"],
    queryFn: enemyList,
    staleTime: Infinity,
    retry: false,
  });
  const enemies = data?.enemies ?? emptyList;
  const damageTypes = useMemo(() => [...new Set(enemies.flatMap((boss) => boss.damageType))], [enemies]);
  const filtered = useMemo(() => enemies.filter((boss) => {
    if (search && !boss.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (filters["Damage Type"] && !boss.damageType.includes(filters["Damage Type"])) return false;
    return true;
  }), [enemies, search, filters]);
  const selectedBoss = useMemo(() => {
    const routeId = decodeRouteId(id);
    return routeId ? enemies.find((boss) => boss.id === routeId) || null : null;
  }, [id, enemies]);

  const openBoss = (boss) => {
    savedScrollRef.current = window.scrollY || 0;
    navigate(`/database/bosses/${encodeURIComponent(boss.id)}`);
  };
  const closeBoss = () => {
    resetScrollLock();
    navigate("/database/bosses", { replace: true });
    window.requestAnimationFrame(() => window.scrollTo({ top: savedScrollRef.current, left: 0, behavior: "auto" }));
  };

  return (
    <div className="mx-auto min-h-[calc(100vh-104px)] w-full max-w-7xl px-4 md:px-8 xl:px-16">
      <div className="mb-3 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <h1 className="w-fit bg-gradient-to-r from-white to-blue-400 bg-clip-text text-3xl font-bold text-transparent md:text-4xl">
          Enemy/Địch
        </h1>
        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search enemies..."
          filters={[{ label: "Damage Type", options: damageTypes, labels: damageLabels }]}
          activeFilters={filters}
          onFilterChange={(key, value) => setFilters((prev) => ({ ...prev, [key]: value }))}
        />
      </div>
      <div className="flex min-h-6 items-center gap-3 border-t border-gray-600 pt-1 text-xs text-gray-400">
        <span role="status">
          {isPending ? "Đang tải danh sách địch…" : data && <><strong className="text-gray-200">{filtered.length}</strong> Enemy</>}
        </span>
        {filters["Damage Type"] && (
          <button type="button" className="ml-auto text-gray-200 hover:underline" onClick={() => setFilters({})}>
            Xóa bộ lọc
          </button>
        )}
      </div>

      {(isError || data?.missingRegion) && (
        <p role="alert" className="py-3 text-sm text-gray-300">
          {isError ? "Không tải được danh sách địch." : "Chưa tải được sổ tay " + data.missingRegion + "."}
          <button type="button" className="ml-2 text-cyan-300" onClick={() => refetch()}>Thử lại</button>
        </p>
      )}
      {data && filtered.length === 0 && (
        <div className="py-16 text-center">
          <h2 className="text-xl font-bold">Không tìm thấy địch phù hợp</h2>
          <button type="button" className="ak-steel-btn-idle mt-5 rounded-md px-5 py-3"
            onClick={() => { setSearch(""); setFilters({}); }}>
            Đặt lại tất cả
          </button>
        </div>
      )}
      <div className="grid grid-cols-3 p-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-9">
        {filtered.map((boss) => (
          <button key={boss.id} type="button" onClick={() => openBoss(boss)}
            className="group min-w-0 [content-visibility:auto] [contain-intrinsic-size:auto_150px] rounded-lg p-1 transition motion-safe:hover:scale-105 focus-visible:outline-blue-400 sm:p-2">
            <CardBase className="relative h-full p-2 text-center">
              <div className="mx-auto mb-2 aspect-square w-full max-w-20 overflow-hidden rounded-md border border-white/10 bg-black/30">
                <img src={getEnemyAvatarUrl(boss.id)} alt="" loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-110" />
              </div>
              <span className="block truncate text-xs font-semibold text-white">{boss.name}</span>
              <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 hidden px-1 pb-7 pt-1 text-xs font-semibold leading-4 text-white [background:inherit] [overflow-wrap:anywhere] group-hover:block group-focus-visible:block">
                {boss.name}
              </span>
              <div className="relative mt-1 flex justify-center gap-1 text-[10px] leading-4">
                {boss.damageType.map((type) => (
                  <span key={type} className={type === "PHYSIC" ? "text-amber-400" : "text-blue-300"}>
                    {damageLabels[type] ?? type}
                  </span>
                ))}
              </div>
            </CardBase>
          </button>
        ))}
      </div>

      {id && data && !data.missingRegion && !selectedBoss && <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4"><div className="rounded-xl border border-white/10 bg-[#151a20] p-8 text-center shadow-2xl"><p className="mb-4 text-muted-foreground">Không tìm thấy địch.</p><button type="button" onClick={closeBoss} className="text-cyan-400 hover:text-cyan-300">Quay lại danh sách</button></div></div>}
      <BossDetail boss={selectedBoss} onClose={closeBoss} />
    </div>
  );
}
