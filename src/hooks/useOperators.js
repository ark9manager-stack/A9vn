// src/hooks/useOperators.js
import { useEffect, useState } from "react";
import nameVN from "../data/operators/name_vn.json";
import { gameTable } from "../config/gameData.js";
const [operators, charPatchTable] = await Promise.all([
  gameTable("cn", "character_table"),
  gameTable("cn", "char_patch_table"),
]);


const characterPatchChars = charPatchTable?.patchChars || {};
const operatorsWithPatch = { ...operators, ...characterPatchChars };
export function useOperators() {
  const [list, setList] = useState([]);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const parsed = Object.entries(operatorsWithPatch)
      .filter(([id]) => id !== "char_512_aprot")
      .filter(([, op]) => op.profession !== "TOKEN")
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
        description: op.description,
        phases: op.phases,
        skills: op.skills,
        talents: op.talents,
        stats: op.phases?.[0]?.attributesKeyFrames?.[0]?.data,
      }));

    setList(parsed);
  }, []);

  return {
    operators: list,
    selectedOperator: selected,
    setSelectedOperator: setSelected,
  };
}
