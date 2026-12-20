import { gameTable } from "../config/gameData.js";

const immunityLabels = {
  stunImmune: "Choáng",
  silenceImmune: "Câm lặng",
  sleepImmune: "Ngủ",
  frozenImmune: "Đóng băng",
  levitateImmune: "Lơ lửng",
  disarmedCombatImmune: "Giải giới",
  fearedImmune: "Hoảng sợ",
  palsyImmune: "Tê liệt",
  attractImmune: "Dẫn dụ",
  teleportImmune: "Dịch chuyển",
  groundBoundImmune: "Sa lầy",
};

export function immunityFields(values) {
  const keys = new Set([...Object.keys(immunityLabels), ...Object.keys(values)]);
  return [...keys]
    .filter(key => key.endsWith("Immune") && typeof values[key] === "boolean")
    .map(key => [immunityLabels[key] ?? key[0].toUpperCase() + key.slice(1, -6), key]);
}

export async function enemyList() {
  const [cnTable, enTable] = await Promise.all(["cn", "en"].map(region =>
    gameTable(region, "enemy_handbook_table").catch(() => null)
  ));
  const cn = cnTable?.enemyData;
  const en = enTable?.enemyData;
  if (!cn && !en) throw new Error("Missing enemy handbook");

  // CN is the complete roster. EN sort IDs can differ for the same enemy.
  const enemies = Object.entries(cn ?? en).map(([id, source]) => {
    const translated = en?.[id];
    return {
      ...source,
      id,
      levelInfoList: cnTable?.levelInfoList ?? enTable?.levelInfoList,
      name: translated?.name || source.name,
      description: translated?.description || source.description,
      abilityList: Array.isArray(translated?.abilityList) ? translated.abilityList : source.abilityList,
    };
  });
  enemies.sort((a, b) => a.sortId - b.sortId);
  return { enemies, missingRegion: !cn ? "CN" : !en ? "EN" : null };
}

const gradeFields = {
  maxHp: "maxHP", atk: "attack", def: "def", magicResistance: "magicRes",
  epResistance: "enemyRes", epDamageResistance: "enemyDamageRes",
  moveSpeed: "moveSpeed", baseAttackTime: "attackSpeed",
};

export function statGrade(levelInfoList, key, value) {
  const field = gradeFields[key];
  if (!field || !Number.isFinite(value) || !Array.isArray(levelInfoList)) return null;
  return levelInfoList.find(row => {
    const range = row[field];
    return range && value >= range.min && (range.max === -1 || value < range.max);
  })?.classLevel;
}

// Higher levels only specify changes. Level zero also contains default values.
export function enemyLevels(records) {
  let values = {};
  let skills = [];
  let spData;
  return records.map(({ level, enemyData }) => {
    values = { ...values };
    for (const [key, field] of Object.entries({ ...enemyData, ...enemyData.attributes })) {
      if (field?.m_defined || (field?.m_value != null && !(key in values))) {
        values[key] = field.m_value;
      }
    }
    if (enemyData.skills?.length) skills = enemyData.skills;
    spData = enemyData.spData ?? spData;
    return { level, values, skills, spData };
  });
}

export async function enemyStats(id) {
  const table = await gameTable("cn", "enemy_database");
  if (!table[id]?.length) throw new Error("Missing enemy levels");
  return enemyLevels(table[id]);
}

function seconds(value) {
  return Number.isFinite(value) && value >= 0 && value < 99999 ? Number(value.toFixed(2)) + " giây" : "—";
}

function timing(skill, sp) {
  if (!skill) return {};
  if (skill.spCost > 0) {
    const cost = skill.spCost;
    if (sp?.spType === "INCREASE_WITH_TIME" && sp.increment > 0) {
      return {
        initial: seconds(Math.max(0, cost - (sp.initSp ?? 0)) / sp.increment),
        cooldown: seconds(cost / sp.increment),
        cost,
      };
    }
    return { cooldown: cost + " SP" };
  }
  return { initial: seconds(skill.initCooldown), cooldown: seconds(skill.cooldown) };
}

// Handbook entries have no prefab IDs. Never zip the two arrays by position.
// https://prts.wiki/w/阿米娅，炉芯终曲
function amiyaRows(rows, { skills, spData }) {
  const find = key => skills.find(skill => skill.prefabKey === key);
  const result = [];
  for (const row of rows) {
    if (["Premonition of Continuation", "存续先兆"].includes(row.name)) {
      Object.assign(row, timing(find("DeepBreathS1"), spData));
      row.note = "Khi tư duy hỗn loạn, chi phí giảm còn 100 SP.";
    }
    if (["Second Form", "第二形态"].includes(row.title)) {
      result.push(row);
      const second = timing(find("DeepBreathS4"), spData);
      result.push({
        name: "Premonition of Continuation",
        text: "Giữ tiến độ tích SP từ giai đoạn trước. Chi phí giảm còn 200 SP khi tư duy hỗn loạn hoặc 120 SP khi có Reality of The End.",
        cooldown: second.cooldown, cost: second.cost,
      });
      continue;
    }
    if (["Wordless Expectation", "无言的期盼"].includes(row.name)) {
      Object.assign(row, timing(find("SummonBallS4")));
    }
    // Doom is a phase trigger, not a repeating attack (raw cooldown 99999).
    if (["Eternal Existence", "永恒存续"].includes(row.name)) {
      if (!result.some(item => item.title === "Final Form")) result.push({ title: "Final Form" });
      row.initial = "0 giây";
      row.cooldown = "Một lần";
    }
    result.push(row);
  }
  return result;
}

export function abilityRows(boss, level) {
  const list = Array.isArray(boss.abilityList) ? boss.abilityList : [];
  const rows = list.filter(item => item.text && item.text !== "-").map(({ text, textFormat }) => {
    if (textFormat === "TITLE") return { title: text };
    const match = text.match(/^\s*[[【]([^\]】]+)[\]】]\s*/);
    return { name: match?.[1], text: text.slice(match?.[0].length ?? 0), silence: textFormat === "SILENCE" };
  });
  if (boss.id === "enemy_2092_skzamy") return amiyaRows(rows, level);
  const timed = level.skills.filter(s => s.spCost > 0 || s.initCooldown > 0 || s.cooldown > 0);
  if (timed.length) {
    rows.push({ title: "Chi tiết khác" });
    for (const skill of timed) rows.push({ name: skill.prefabKey, ...timing(skill, level.spData) });
  }
  return rows;
}
