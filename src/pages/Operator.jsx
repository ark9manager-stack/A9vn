import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import OperatorCard from "../components/Operator/OperatorCard";
import OperatorModal from "../components/Operator/OperatorModal";
import { useOperators } from "../hooks/useOperators";
import { emptyFilters, toggleFilter, useOperatorFilter } from "../hooks/useOperatorFilter";
import OperatorFilter from "../components/Operator/OperatorFilter";
import { resetScrollLock } from "../hooks/useScrollLock";
import { CLASSES } from "../config/operatorConfig";
import { professionIconUrl } from "../utils/operatorUtils";

function decodeRouteId(value) {
  if (!value) return "";
  try {
    return decodeURIComponent(String(value));
  } catch {
    return String(value);
  }
}

function isOperatorRouteMatch(operator, routeId) {
  if (!operator || !routeId) return false;
  return operator.id === routeId || String(operator.idweb ?? "") === routeId;
}

const Operator = () => {
  const navigate = useNavigate();
  const [appliedFilter, setAppliedFilter] = useState({
    ...emptyFilters, search: "",
  });
  const { operators, loading, error, retry, selectedOperator, setSelectedOperator } = useOperators();
  const listScrollRef = useRef(null);
  const savedScrollRef = useRef({ windowY: 0, listY: 0 });

  const saveCurrentScrollPosition = () => {
    if (typeof window === "undefined") return;
    savedScrollRef.current = {
      windowY: window.scrollY || window.pageYOffset || 0,
      listY: listScrollRef.current?.scrollTop || 0,
    };
  };

  const restoreSavedScrollPosition = () => {
    if (typeof window === "undefined") return;
    const saved = savedScrollRef.current || { windowY: 0, listY: 0 };
    window.requestAnimationFrame(() => {
      if (listScrollRef.current) listScrollRef.current.scrollTop = saved.listY || 0;
      window.scrollTo({ top: saved.windowY || 0, left: 0, behavior: "auto" });
    });
  };

  const { id: operatorIdFromUrl } = useParams();
  const routeOperatorKey = useMemo(
    () => decodeRouteId(operatorIdFromUrl),
    [operatorIdFromUrl],
  );

  const filteredOperators = useOperatorFilter(operators, appliedFilter);
  const hasFilters = Object.keys(emptyFilters).some(key => appliedFilter[key].length);

  const modalOperator = useMemo(() => {
    if (!routeOperatorKey) return null;
    return isOperatorRouteMatch(selectedOperator, routeOperatorKey)
      ? selectedOperator
      : null;
  }, [routeOperatorKey, selectedOperator]);

  useLayoutEffect(() => {
    if (!routeOperatorKey) {
      setSelectedOperator(null);
      resetScrollLock({ restorePosition: false });
      return;
    }

    if (!operators?.length) return;

    const found = operators.find((op) => isOperatorRouteMatch(op, routeOperatorKey));
    setSelectedOperator(found || null);
  }, [operators, routeOperatorKey, setSelectedOperator]);

  useLayoutEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return undefined;
    }

    const repairOperatorRoute = () => {
      const path = window.location.pathname.toLowerCase();
      const isOperatorIndex = path === "/operator" || path === "/operator/";

      if (isOperatorIndex) {
        setSelectedOperator(null);
        resetScrollLock({ restorePosition: false });
      }
    };

    window.addEventListener("pageshow", repairOperatorRoute);
    window.addEventListener("popstate", repairOperatorRoute);
    document.addEventListener("visibilitychange", repairOperatorRoute);

    return () => {
      window.removeEventListener("pageshow", repairOperatorRoute);
      window.removeEventListener("popstate", repairOperatorRoute);
      document.removeEventListener("visibilitychange", repairOperatorRoute);
    };
  }, [setSelectedOperator]);

  const openOperator = (op) => {
    saveCurrentScrollPosition();
    setSelectedOperator(op);
    navigate(`/operator/${encodeURIComponent(op.id)}`);
  };

  const closeOperatorModal = () => {
    setSelectedOperator(null);
    resetScrollLock({ restorePosition: false });
    navigate("/operator", { replace: true });
    restoreSavedScrollPosition();
  };

  return (
    <div id="operator" className="flex min-h-[calc(100vh-104px)] flex-col">
      <div className="w-full">
        <div className="mx-auto flex w-full max-w-7xl flex-col px-4 md:px-8 xl:px-16">
          <div className="mb-3 grid w-full grid-cols-1 sm:grid-cols-[auto_minmax(0,1fr)] items-center gap-3 lg:grid-cols-[auto_minmax(0,1fr)_auto]">
            <h1 className="font-bold text-3xl md:text-4xl lg:text-1xl bg-gradient-to-r from-white to-blue-400 bg-clip-text text-transparent">
              Operator
            </h1>

            <div className="hidden min-w-0 items-center justify-center gap-1 lg:flex xl:gap-1.5">
              {CLASSES.map((cls) => {
                const isActive = appliedFilter.class.includes(cls.value);
                return (
                  <button
                    key={cls.value}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setAppliedFilter(toggleFilter(appliedFilter, "class", cls.value, operators))}
                    className={`flex w-[58px] flex-col items-center justify-center rounded-md border px-1 py-1.5 text-[10px] leading-tight transition ${
                      isActive
                        ? "border-blue-400 bg-blue-500/30 text-white"
                        : "border-white/10 bg-black/35 text-gray-300 hover:bg-white/10"
                    }`}
                    title={cls.label}
                  >
                    <img
                      src={professionIconUrl(cls.value)}
                      alt=""
                      className="h-7 w-7 object-contain"
                      loading="lazy"
                      draggable={false}
                    />
                    <span className="mt-0.5 max-w-full truncate">{cls.label}</span>
                  </button>
                );
              })}
            </div>

            <OperatorFilter
              operators={operators}
              value={appliedFilter}
              onFilterChange={setAppliedFilter}
            />
          </div>

          {!loading && !error && (
            <div className="flex min-h-6 items-center gap-3 border-t border-gray-600 pt-1 text-xs text-gray-400">
              <span role="status"><strong className="text-gray-200">{filteredOperators.length}</strong> / {operators.length} Operator</span>
              {hasFilters && <button className="ml-auto text-gray-200 hover:underline" onClick={() => setAppliedFilter({ ...appliedFilter, ...emptyFilters })}>Xóa bộ lọc</button>}
            </div>
          )}

          <div className="fullpage-section">
            <div ref={listScrollRef} className="w-full flex-1 overflow-y-auto overflow-x-hidden p-2">
              {loading ? (
                <div role="status" className="py-20 text-center motion-safe:animate-pulse">Đang tải danh sách...</div>
              ) : error ? (
                <div role="alert" className="py-20 text-center">
                  Không tải được danh sách Operator.
                  <button className="mx-auto mt-4 block ak-steel-btn-idle rounded-md px-5 py-3" onClick={() => retry()}>Thử lại</button>
                </div>
              ) : filteredOperators.length === 0 ? (
                <div className="py-16 text-center">
                  <h2 className="text-xl font-bold">Không tìm thấy Operator phù hợp</h2>
                  <p className="mt-2 text-sm text-gray-400">Thử một tên khác hoặc bớt điều kiện lọc.</p>
                  <button className="mt-5 ak-steel-btn-idle rounded-md px-5 py-3"
                    onClick={() => setAppliedFilter({ ...emptyFilters, search: "" })}>Đặt lại tất cả</button>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-9 gap-0">
                  {filteredOperators.map((op) => (
                    <OperatorCard
                      key={op.id}
                      operator={op}
                      onClick={() => openOperator(op)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {modalOperator && (
        <OperatorModal operator={modalOperator} onClose={closeOperatorModal} />
      )}
    </div>
  );
};

export default Operator;
