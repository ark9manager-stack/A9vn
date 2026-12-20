// src/hooks/useOperators.js
import { useState } from "react";
import nameVN from "../data/operators/name_vn.json";
import { gameTable } from "../config/gameData.js";
import { useQuery } from "@tanstack/react-query";
import tagData from "../data/operators/tag_vn.json";

const labels = new Map(tagData.tagList.map(t => [t.tagList, t.tagList_vn]));
const empty = [];

async function loadOperators() {
  const [operators, charPatchTable] = await Promise.all([
    gameTable("cn", "character_table"),
    gameTable("cn", "char_patch_table"),
  ]);
  return Object.entries({ ...operators, ...charPatchTable?.patchChars })
    .filter(([id]) => id !== "char_512_aprot")
    .filter(([, op]) => !["TOKEN", "TRAP"].includes(op.profession))
    .map(([id, op]) => ({
      id,
      name: nameVN?.[id]?.name_vn || op.name,
      nameRaw: op.name,
      appellation: op.appellation,
      idweb: nameVN?.[id]?.idweb ?? null,
      sortIndex: op.sortIndex ?? 0,
      displayNumber: op.displayNumber ?? "",
      rarity: op.rarity,
      profession: op.profession,
      subProfessionId: op.subProfessionId,
      subProfession: op.subProfessionId,
      position: op.position,
      tagList: (op.tagList ?? [])
        .filter(tag => typeof tag === "string" && tag.trim())
        .map(tag => labels.get(tag) ?? tag),
      description: op.description,
      phases: op.phases,
      skills: op.skills,
      talents: op.talents,
      stats: op.phases?.[0]?.attributesKeyFrames?.[0]?.data,
    }));
}

export function useOperators() {
  const [selected, setSelected] = useState(null);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["operator-list"],
    queryFn: loadOperators,
    staleTime: Infinity,
    retry: false,
  });

  return {
    operators: data ?? empty,
    loading: isPending,
    error: isError,
    retry: refetch,
    selectedOperator: selected,
    setSelectedOperator: setSelected,
  };
}
