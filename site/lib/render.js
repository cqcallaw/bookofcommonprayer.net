// Build-time static pages: collects, canticles, prefaces, psalter, and holy
// days. Dated offices and Sunday lectionary are rendered in the browser using
// site/lib/calendar.js and site/lib/liturgy.js.

import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { countVerses, escapeHtml, resolveCitation, splitReadings } from "./citations.js";
import { formatLiturgical, indexBy } from "./liturgy.js";

const dataDir = fileURLToPath(new URL("../_data/", import.meta.url));
const bibleDir = fileURLToPath(new URL("../bible/", import.meta.url));

function loadJson(name) {
  return JSON.parse(readFileSync(dataDir + name, "utf8"));
}

const collects = {
  rite_i: indexBy(loadJson("collects.json"), "id"),
  rite_ii: indexBy(loadJson("collects_contemporary.json"), "id"),
};

const chapterCache = new Map();

export function getVerses(version, bookId, chapter) {
  const key = `${version}/${bookId}/${chapter}`;
  if (chapterCache.has(key)) return chapterCache.get(key);
  const path = `${bibleDir}${version}/${bookId}/${chapter}.json`;
  if (!existsSync(path)) {
    chapterCache.set(key, null);
    return null;
  }
  const verses = JSON.parse(readFileSync(path, "utf8")).verses;
  chapterCache.set(key, verses);
  return verses;
}

const COLLECT_ORDER = [
  "1A",
  "2A",
  "3A",
  "4A",
  "CM",
  "1C",
  "HN",
  "2C",
  "E",
  "1E",
  "2E",
  "3E",
  "4E",
  "5E",
  "6E",
  "7E",
  "8E",
  "LE",
  "AW",
  "1L",
  "2L",
  "3L",
  "4L",
  "5L",
  "PS",
  "PS-1",
  "PS-2",
  "PS-3",
  "PS-4",
  "PS-5",
  "PS-6",
  "R",
  "R-1",
  "R-2",
  "R-3",
  "R-4",
  "R-5",
  "R-6",
  "2R",
  "3R",
  "4R",
  "5R",
  "6R",
  "AD",
  "7R",
  "P",
  "T",
  "CC",
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "11",
  "12",
  "13",
  "14",
  "15",
  "16",
  "17",
  "18",
  "19",
  "20",
  "21",
  "22",
  "23",
  "24",
  "25",
  "26",
  "27",
  "28",
  "29",
  "11-30",
  "12-21",
  "12-26",
  "12-27",
  "12-28",
  "1-18",
  "1-25",
  "2-2",
  "2-24",
  "3-19",
  "3-25",
  "4-25",
  "5-1",
  "5-31",
  "6-11",
  "6-24",
  "6-29",
  "7-4",
  "7-22",
  "7-25",
  "8-6",
  "8-15",
  "8-24",
  "9-14",
  "9-21",
  "9-29",
  "10-18",
  "10-23",
  "10-28",
  "THK",
  "11-1",
  "SL",
  "mart",
  "miss",
  "past",
  "tchr",
  "monk",
  "snt",
  "vo1",
  "vo2",
  "vo3",
  "vo4",
  "vo5",
  "vo6",
  "vo7",
  "vo8",
  "vo9",
  "vo10",
  "vo11",
  "vo12",
  "vo13",
  "vo14",
  "vo15-1",
  "vo15-2",
  "vo15-3",
  "vo16",
  "vo17",
  "vo18",
  "vo19-1",
  "vo19-2",
  "vo19-3",
  "vo20",
  "vo21",
  "vo22",
  "vo23",
  "vo24",
  "vo25",
];

export function renderCollects(which) {
  const table = which === "C" ? collects.rite_ii : collects.rite_i;
  const slug = which === "C" ? "contemporary" : "traditional";
  const here = `/collects/${slug}/`;
  const head = `<p><a href="/collects/traditional/">Traditional</a> &nbsp;|&nbsp; <a href="/collects/contemporary/">Contemporary</a></p>`;
  let inHolyDays = false;
  const parts = [
    head,
    `<div id="top"><strong>Index</strong></div>`,
    `<p><a href="${here}#season">The Season</a><br><a href="${here}#holy_days">Holy Days</a><br><a href="${here}#saints">The Common of Saints</a><br><a href="${here}#various">Various Occasions</a></p>`,
    `<div id="season"><h2>${which === "C" ? "Contemporary Collects" : "Traditional Collects"}</h2></div>`,
  ];
  for (const id of COLLECT_ORDER) {
    const row = table.get(id);
    if (!row) continue;
    if (id === "11-30") {
      inHolyDays = true;
      parts.push(`<div id="holy_days"><h2>Holy Days</h2></div>`);
    }
    if (id === "mart") parts.push(`<div id="saints"><h2>The Common of Saints</h2></div>`);
    if (id === "vo1") parts.push(`<div id="various"><h2>Various Occasions</h2></div>`);
    const showId = inHolyDays && id !== "SL" && id !== "THK";
    const label = showId ? `${escapeHtml(row.name)} (${escapeHtml(id)})` : escapeHtml(row.name);
    parts.push(
      `<p><strong>${label}</strong><br>${formatLiturgical(row.text)}${row.preface ? `<br><em>${formatLiturgical(row.preface)}</em>` : ""}</p>`,
    );
  }
  return parts.join("\n");
}

export function renderCanticles() {
  const rows = loadJson("canticles.json");
  const parts = [`<h1>Canticles</h1>`];
  for (const row of rows) {
    parts.push(`<div id="${escapeHtml(row.id)}"><h2>${escapeHtml(row.id)} ${escapeHtml(row.title || "")}</h2>
${row.latin ? `<p><em>${row.latin}</em></p>` : ""}
${row.ref ? `<p>${row.ref}</p>` : ""}
${row.instr ? `<p><em>${row.instr}</em></p>` : ""}
${row.cont || ""}
</div>`);
  }
  return parts.join("\n");
}

export function renderPrefaces(which) {
  const name = which === "C" ? "prefaces_contemporary.json" : "prefaces.json";
  const rows = loadJson(name);
  const links = `<p><a href="/prefaces/traditional/">Traditional</a> &nbsp;|&nbsp; <a href="/prefaces/contemporary/">Contemporary</a></p>`;
  const parts = [links, `<h1>Prefaces</h1>`];
  for (const row of rows) {
    parts.push(`<div id="${escapeHtml(row.pref_id || "")}"><h2>${escapeHtml(row.pref_name || "")}</h2>
${row.pref_instr ? `<p><em>${row.pref_instr}</em></p>` : ""}
${formatLiturgical(row.pref_text || "")}
</div>`);
  }
  return parts.join("\n");
}

export function renderPsalter(index) {
  const linkEntry = (day, time, entry) => {
    const ref = String(entry);
    if (/^\d+$/.test(ref)) {
      return `<a href="/psalter/?psalm=${ref}">${ref}</a>`;
    }
    return `<a href="/psalter/?day=${day}&amp;time=${time}">${escapeHtml(ref)}</a>`;
  };
  const rows = index.map((day) => {
    const morning = day.morning.map((entry) => linkEntry(day.day, "morning", entry)).join(", ");
    const evening = day.evening.map((entry) => linkEntry(day.day, "evening", entry)).join(", ");
    return `<tr><td><a href="/psalter/?day=${day.day}">Day ${day.day}</a></td><td>${morning}</td><td>${evening}</td></tr>`;
  });
  return `<div class="table-responsive"><table class="table table-striped table-hover"><thead><tr><th>Day</th><th>Morning</th><th>Evening</th></tr></thead><tbody>${rows.join("\n")}</tbody></table></div>`;
}

function formatHolyDayDate(id) {
  if (id === "THK") return "Thanksgiving Day";
  const match = /^(\d{1,2})-(\d{1,2})$/.exec(String(id || ""));
  if (!match) return String(id || "");
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const month = months[Number(match[1]) - 1];
  return month ? `${month} ${Number(match[2])}` : String(id);
}

function dailyOfficeHolyDayListHtml() {
  const rows = loadJson("holy_days_daily_office.json");
  const grouped = new Map();
  for (const row of rows) {
    const id = String(row.hd_do_id || "").trim();
    if (!grouped.has(id)) {
      grouped.set(id, { id, name: String(row.hd_do_name || id).trim(), times: [] });
    }
    const time = String(row.hd_do_time || "").toUpperCase();
    if (time && !grouped.get(id).times.includes(time)) grouped.get(id).times.push(time);
  }
  const items = [];
  for (const entry of grouped.values()) {
    const encoded = encodeURIComponent(entry.id);
    const dateLabel = formatHolyDayDate(entry.id);
    const links = entry.times
      .map((time) => {
        const label = time === "M" ? "Morning" : time === "E" ? "Evening" : time;
        return `<a href="/office/holy-days/reading/?id=${encoded}&time=${time}">${label}</a>`;
      })
      .join(" &nbsp;|&nbsp; ");
    items.push(
      `<li><strong>${escapeHtml(entry.name)}</strong> (${escapeHtml(dateLabel)}) — ${links}</li>`,
    );
  }
  return `<ul>\n${items.join("\n")}\n</ul>`;
}

function lectionaryHolyDayListHtml() {
  const rows = loadJson("holy_days_lectionary.json");
  const seen = new Set();
  const items = [];
  for (const row of rows) {
    const id = String(row.hd_id || "").trim();
    if (seen.has(id)) continue;
    seen.add(id);
    const encoded = encodeURIComponent(id);
    const dateLabel = formatHolyDayDate(id);
    items.push(
      `<li><a href="/lectionary/holy-days/reading/?id=${encoded}"><strong>${escapeHtml(String(row.hd_name || id).trim())}</strong></a> (${escapeHtml(dateLabel)})</li>`,
    );
  }
  return `<ul>\n${items.join("\n")}\n</ul>`;
}

export function renderDailyOfficeHolyDays() {
  return [
    `<h1>Daily Office Holy Day Readings</h1>`,
    `<p>Appointed psalms and lessons for Major Feasts and Eves in the Daily Office. See also the <a href="/lectionary/holy-days/">Holy Day Lectionary</a>.</p>`,
    dailyOfficeHolyDayListHtml(),
  ].join("\n");
}

export function renderLectionaryHolyDays() {
  return [
    `<h1>Holy Day Lectionary</h1>`,
    `<p>Eucharistic readings, collects, and proper prefaces for Holy Days, shown in the Revised Common Lectionary or 1979 Lectionary according to your <a href="/preferences/">preferences</a>. See also <a href="/office/holy-days/">Daily Office Holy Day Readings</a>.</p>`,
    lectionaryHolyDayListHtml(),
  ].join("\n");
}

export function renderHolyDays() {
  return [
    `<h1>Holy Day Readings</h1>`,
    `<p><a href="/office/holy-days/">Daily Office Holy Day Readings</a> &nbsp;|&nbsp; <a href="/lectionary/holy-days/">Holy Day Lectionary</a></p>`,
    `<h2>Daily Office Holy Days</h2>`,
    dailyOfficeHolyDayListHtml(),
    `<h2>Holy Day Lectionary</h2>`,
    lectionaryHolyDayListHtml(),
  ].join("\n");
}

export { countVerses, formatLiturgical, resolveCitation, splitReadings };
