import { revision } from "./gameDataRevision.js";

const shared = [
  "battle_equip_table",
  "building_data",
  "char_patch_table",
  "character_table",
  "charword_table",
  "enemy_handbook_table",
  "gamedata_const",
  "handbook_info_table",
  "item_table",
  "skill_table",
  "skin_table",
  "uniequip_table"
];
export const tables = { cn: [...shared, "range_table", "enemy_database"], en: shared };
const cache = new Map();

async function download(file) {
  const cdn = file.replace(
    /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\//,
    "https://cdn.jsdelivr.net/gh/$1/$2@$3/",
  );
  const urls = [file, cdn];
  const errors = [];
  for (const url of urls) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(45000) });
      if (!response.ok) throw new Error(url + " HTTP " + response.status);
      const table = await response.json();
      if (!table || typeof table !== "object" || Array.isArray(table) || !Object.keys(table).length)
        throw new Error("Invalid table " + file);
      return table;
    } catch (error) {
      errors.push(error);
    }
  }
  throw new globalThis.AggregateError(errors, "Không tải được " + file);
}

export function gameTable(region, name, version = revision) {
  if (!Object.hasOwn(tables, region) || !tables[region].includes(name))
    throw new Error("Unknown game table " + region + "/" + name);
  const folder = name === "enemy_database" ? "levels/enemydata" : "excel";
  const file = "https://raw.githubusercontent.com/ArknightsAssets/ArknightsGamedata/" +
    version + "/" + region + "/gamedata/" + folder + "/" + name + ".json";
  if (!cache.has(file)) {
    cache.set(file, download(file).catch(error => {
      cache.delete(file);
      throw error;
    }));
  }
  return cache.get(file);
}
