import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { gameTable, tables } from "../src/config/gameData.js";
import { revision } from "../src/config/gameDataRevision.js";

const link = "src/data/ArknightsGamedata";
const pin = "src/config/gameDataRevision.js";
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const update = process.argv.includes("--update");
const current = git("ls-files", "--stage", "--", link).split(" ");
if (current[0] !== "160000" || current[1] !== revision)
  throw new Error("Submodule and gameDataRevision.js disagree");
const source = git("config", "-f", ".gitmodules", "submodule." + link + ".url");
if (source !== "https://github.com/ArknightsAssets/ArknightsGamedata.git")
  throw new Error("Unexpected data source");
const next = update ? git("ls-remote", source, "refs/heads/master").split("\t")[0] : revision;
if (!/^[a-f0-9]{40}$/.test(next)) throw new Error("Invalid revision");
for (const region of ["cn", "en"]) {
  const names = tables[region];
  await Promise.all(names.map(name => gameTable(region, name, next)));
  console.log(region, names.length, next);
}
if (next !== revision) {
  git("diff", "--exit-code", "HEAD", "--", pin, link);
  const previous = fs.readFileSync(pin, "utf8");
  fs.writeFileSync(pin, previous.replace(revision, next));
  try {
    git("update-index", "--cacheinfo", "160000," + next + "," + link);
  } catch (error) {
    fs.writeFileSync(pin, previous);
    throw error;
  }
  git("add", "--", pin);
  console.log("Review both staged changes and commit together.");
}
