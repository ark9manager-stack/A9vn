import cn from "../data/cn/tables.json" with { type: "json" };
import en from "../data/en/tables.json" with { type: "json" };

const tables = { cn, en };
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
  throw new AggregateError(errors, "Không tải được " + file);
}

export function gameTable(region, name) {
  const file = tables[region]?.[name];
  if (typeof file !== "string") throw new Error("Unknown game table " + region + "/" + name);
  if (!cache.has(file)) {
    cache.set(file, download(file).catch(error => {
      cache.delete(file);
      throw error;
    }));
  }
  return cache.get(file);
}
