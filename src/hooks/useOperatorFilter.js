import { useMemo } from "react";
import { getRarityTier, rarityRank, getIdWebNumber } from "../utils/operatorUtils";

export const emptyFilters = {
  class: [], subclasses: [], rarity: [], position: [], tags: [],
};

export function toggleFilter(value, field, item, operators) {
  const current = value[field];
  const next = current.includes(item)
    ? current.filter(x => x !== item)
    : [...current, item];
  const result = { ...value, [field]: next };
  if (field === "class") {
    result.subclasses = value.subclasses.filter(branch =>
      operators.some(op => next.includes(op.profession) && op.subProfession === branch),
    );
  }
  return result;
}

function normalize(value) {
  return String(value ?? "").toLowerCase().normalize("NFD")
    .replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/[^\p{L}\p{N}]/gu, "");
}

function matches(options, value) {
  return !options.length || options.includes(value);
}

export function filterOperators(operators, filter) {
  const query = normalize(filter.search);
  return operators.filter(op =>
    matches(filter.class, op.profession) &&
    matches(filter.subclasses, op.subProfession) &&
    matches(filter.position, op.position) &&
    matches(filter.rarity, getRarityTier(op.rarity)) &&
    (!filter.tags.length || filter.tags.some(tag => op.tagList.includes(tag))) &&
    (!query || [op.name, op.nameRaw, op.appellation, op.id, op.displayNumber]
      .some(text => normalize(text).includes(query)) || String(op.idweb ?? "") === query)
  );
}

export function useOperatorFilter(operators, filter) {
  return useMemo(() => {
    const query = normalize(filter.search);
    const exact = op => query && normalize(op.name) === query ? 1 : 0;
    return filterOperators(operators, filter).sort((a, b) =>
      exact(b) - exact(a) ||
      rarityRank(getRarityTier(a.rarity)) - rarityRank(getRarityTier(b.rarity)) ||
      (getIdWebNumber(b) ?? -1) - (getIdWebNumber(a) ?? -1) ||
      String(a.name).localeCompare(String(b.name))
    );
  }, [operators, filter]);
}
