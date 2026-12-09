// Pure liturgical lookup and HTML formatting shared by Node build scripts
// and browser office/lectionary pages. No Node built-in imports.

import {
  escapeHtml,
  passageText,
  resolveCitation,
  splitPsalms,
  splitReadings,
  visiblePieces,
} from "./citations.js";

// Same weekday table as BCP\CanticlesByPrayerType for Rite II.
// first/second are the canticles after the first and second lessons.
export const riteIiCanticles = {
  lent: {
    morning: {
      first: ["14", "9", "13", "14", "8", "14", "12"],
      second: ["16", "19", "18", "16", "19", "18", "19"],
    },
    evening: {
      first: ["3", "14", "10", "12", "11", "13", "9"],
      second: ["5", "5", "3", "5", "3", "5", "3"],
    },
  },
  advent: {
    morning: {
      first: ["11", "9", "13", "11", "8", "10", "12"],
      second: ["21", "19", "18", "16", "20", "18", "19"],
    },
    evening: {
      first: ["3", "8", "10", "12", "11", "13", "9"],
      second: ["5", "5", "3", "5", "3", "5", "3"],
    },
  },
  easter: {
    morning: {
      first: ["8", "9", "13", "11", "8", "10", "12"],
      second: ["21", "19", "18", "16", "20", "18", "19"],
    },
    evening: {
      first: ["3", "8", "10", "12", "11", "13", "9"],
      second: ["5", "5", "3", "5", "3", "5", "3"],
    },
  },
  ordinary: {
    morning: {
      first: ["16", "9", "13", "11", "8", "10", "12"],
      second: ["21", "19", "18", "16", "20", "18", "19"],
    },
    evening: {
      first: ["3", "8", "10", "12", "11", "13", "9"],
      second: ["5", "5", "3", "5", "3", "5", "3"],
    },
  },
};

// Same weekday table as BCP\CanticlesByPrayerType for Rite I.
export const riteICanticles = {
  lent: {
    morning: {
      first: ["14", "9", "2", "14", "8", "14", "1"],
      second: ["4", "19", "18", "4", "19", "18", "19"],
    },
    evening: {
      first: ["3", "14", "10", "1", "11", "2", "9"],
      second: ["5", "5", "3", "5", "3", "5", "3"],
    },
  },
  advent: {
    morning: {
      first: ["11", "9", "2", "11", "8", "14", "1"],
      second: ["4", "19", "18", "4", "19", "18", "19"],
    },
    evening: {
      first: ["3", "14", "10", "1", "11", "2", "9"],
      second: ["5", "5", "3", "5", "3", "5", "3"],
    },
  },
  easter: {
    morning: {
      first: ["8", "9", "2", "11", "8", "10", "1"],
      second: ["7", "19", "18", "4", "6", "18", "19"],
    },
    evening: {
      first: ["3", "8", "10", "1", "11", "2", "9"],
      second: ["5", "5", "3", "5", "3", "5", "3"],
    },
  },
  ordinary: {
    morning: {
      first: ["4", "9", "2", "11", "8", "10", "1"],
      second: ["7", "19", "18", "4", "6", "18", "19"],
    },
    evening: {
      first: ["3", "8", "10", "1", "11", "2", "9"],
      second: ["5", "5", "3", "5", "3", "5", "3"],
    },
  },
};

export function indexBy(rows, key) {
  const map = new Map();
  for (const row of rows) map.set(String(row[key]), row);
  return map;
}

export function formatLiturgical(text) {
  return String(text || "")
    .replaceAll("*or this*", "<p><em> - or this - </em></p>")
    .replaceAll("*or*", "<p><em> - or - </em></p>")
    .replaceAll("=Amen.=", "<em>Amen.</em>");
}

export function findReadings(dailyOffice, year, id, dow) {
  const matches = dailyOffice.filter(
    (row) => row.do_yearNo === String(year) && row.do_id === String(id),
  );
  if (dow === null || dow === undefined || dow === "" || dow === "null") {
    return matches[0] || null;
  }
  return (
    matches.find((row) => String(row.do_dow) === String(dow)) ||
    matches.find((row) => row.do_dow === "" || row.do_dow == null) ||
    null
  );
}

export function findLectionary(table, year, id) {
  return table.find((row) => row.sl_year_no === year && row.sl_id === String(id)) || null;
}

// CollectOfTheDay, including the Christmas-week rule using the civil year of
// the office date.
export function collectIdFor(day) {
  let id = String(day.office.id);
  const dow =
    day.office.dow === null || day.office.dow === undefined ? null : Number(day.office.dow);
  if ((id === "R" || id === "PS") && dow > 0) id = `${id}-${dow}`;
  else if (id === "LE" && dow >= 3) id = "AW";
  else if (id === "12-24") id = "4A";
  else if (id === "STST") id = "12-26";
  else if (id === "STJE") id = "12-27";
  else if (id === "HI") id = "12-28";
  else if (id === "12-29" || id === "12-30" || id === "12-31") {
    id = day.sundayId === "1C" ? "1C" : "CM";
  } else if (id === "1-2" || id === "1-3" || id === "1-4" || id === "1-5") {
    const christmas = new Date(Date.UTC(Number(day.y), 11, 25));
    id = christmas.getUTCDay() === 6 ? "2C" : "1C";
  } else if (["1-7", "1-8", "1-9", "1-10", "1-11", "1-12"].includes(id)) id = "E";
  return id;
}

export function collectHtml(row) {
  if (!row) return "<p><em>No collect is stored for this day.</em></p>";
  return `<p><strong>${escapeHtml(row.name)}</strong><br>${formatLiturgical(row.text)}</p>`;
}

export function prefaceHtml(prefaceById, collectRow) {
  if (!prefaceById || !collectRow?.pref_id) return "";
  const ids = String(collectRow.pref_id)
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const parts = [];
  for (const id of ids) {
    const row = prefaceById.get(id);
    if (!row) continue;
    const instr = row.pref_instr ? `<br><em>${escapeHtml(row.pref_instr)}</em>` : "";
    parts.push(
      `<p><strong>${escapeHtml(row.pref_name || "")}</strong>${instr}<br>${formatLiturgical(row.pref_text || "")}</p>`,
    );
  }
  return parts.join("\n<p><em>-or this-</em></p>\n");
}

export function canticleHtml(canticleById, id) {
  const row = canticleById.get(String(id));
  if (!row) return "";
  const ref = row.ref ? `<br><em>${escapeHtml(row.ref)}</em>` : "";
  const instr = row.instr ? `<br><em>${escapeHtml(row.instr)}</em>` : "";
  return `<p><strong>${escapeHtml(row.title)}</strong> <em>${escapeHtml(row.latin || "")}</em>${ref}${instr}</p><pre>${escapeHtml(row.cont || "")}</pre>`;
}

export function canticleBucket(day) {
  const id = String(day.office.id || "");
  const season = day.season || "";
  if (season === "Lent" || season === "Holy_Week" || /^(LE|PS|[1-5]L)$/.test(id)) return "lent";
  if (/^[1-4]A$/.test(id)) return "advent";
  if (season === "Easter" || /^(R|[2-7]R)$/.test(id)) return "easter";
  return "ordinary";
}

// Alleluia is omitted from Ash Wednesday through Holy Saturday. The days of
// the Last Sunday after the Epiphany share office id LE and still say it.
// The Easter antiphon runs through the Day of Pentecost, not the weekdays after.
export function complineSeason(day) {
  const id = String(day.office?.id || "");
  const season = day.season || "";
  const dow = Number(day.dow);
  const lent =
    season === "Lent" ||
    season === "Holy_Week" ||
    /^(PS|[1-5]L)$/.test(id) ||
    (id === "LE" && dow >= 3);
  const easter =
    season === "Easter" || /^(R|[2-7]R)$/.test(id) || (season === "Pentecost" && dow === 0);
  return { lent, easter, saturday: dow === 6 };
}

const INCARNATION_IDS = new Set([
  "CM",
  "CMII",
  "CMIII",
  "1C",
  "2C",
  "HN",
  "STST",
  "STJE",
  "HI",
  "12-24",
  "12-29",
  "12-30",
  "12-31",
  "1-2",
  "1-3",
  "1-4",
  "1-5",
  "E",
  "1-7",
  "1-8",
  "1-9",
  "1-10",
  "1-11",
  "1-12",
]);

export function eveningOrderSeason(day) {
  const id = String(day.office?.id || "");
  const { lent, easter } = complineSeason(day);
  if (lent) return { greeting: "lent", prayerSeason: "lent", easter: false };
  if (easter) return { greeting: "easter", prayerSeason: "easter", easter: true };
  if (INCARNATION_IDS.has(id) || /^[1-8]E$/.test(id) || id === "LE") {
    return { greeting: "ordinary", prayerSeason: "incarnation", easter: false };
  }
  if (/^[1-4]A$/.test(id) || day.season === "Advent") {
    return { greeting: "ordinary", prayerSeason: "advent", easter: false };
  }
  return { greeting: "ordinary", prayerSeason: null, easter: false };
}

export function weekdayNumber(day) {
  const raw = day.office?.dow;
  if (raw !== null && raw !== undefined && raw !== "" && raw !== "null") return String(raw);
  if (day.dow !== null && day.dow !== undefined && day.dow !== "" && day.dow !== "null")
    return String(day.dow);
  const [year, month, date] = String(day.date || "")
    .split("-")
    .map(Number);
  if (!year || !month || !date) return "0";
  return String(new Date(Date.UTC(year, month - 1, date)).getUTCDay());
}

// Morning Prayer invitatory antiphon (1979 BCP pp. 43-44, 80-82).
const CHRISTMAS_ANTIPHON_IDS = new Set([
  "CM",
  "CMII",
  "CMIII",
  "1C",
  "2C",
  "HN",
  "STST",
  "STJE",
  "HI",
  "12-29",
  "12-30",
  "12-31",
  "1-2",
  "1-3",
  "1-4",
  "1-5",
]);

const EPIPHANY_ANTIPHON_IDS = new Set(["E", "1-7", "1-8", "1-9", "1-10", "1-11", "1-12"]);

export function antiphonKey(day) {
  const id = String(day.office?.id || "");
  const season = day.season || "";
  const sundayId = String(day.sundayId || "");
  const dow = Number(weekdayNumber(day));
  if ((season === "Pentecost" || sundayId === "P") && dow === 0) return "pentecost";
  if ((season === "Trinity" || sundayId === "T") && dow === 0) return "trinity";
  if (
    season === "Lent" ||
    season === "Holy_Week" ||
    /^(PS|[1-5]L)$/.test(id) ||
    (id === "LE" && dow >= 3)
  ) {
    return "lent";
  }
  if (id === "AD" || id === "7R" || (id === "6R" && dow >= 4)) return "ascension";
  if (season === "Easter" || /^(R|[2-6]R)$/.test(id)) return "easter";
  if (CHRISTMAS_ANTIPHON_IDS.has(id)) return "incarnation";
  if (EPIPHANY_ANTIPHON_IDS.has(id) || /^[1-8]E$/.test(id) || id === "LE") return "epiphany";
  if (/^[1-4]A$/.test(id) || id === "12-24" || season === "Advent") return "advent";
  return "ordinary";
}

// Same groups as api/daily_office_comfortable_words.php for Rite II morning.
// Evening uses one set on every day. Christmas week (1C, 2C) and Epiphany
// Day (E) are blank in that script; they take the seasonal sentences here.
export function openingKey(day) {
  let id = String(day.office.id || "");
  const dow = Number(weekdayNumber(day));
  if (id === "LE" && dow >= 3) id = "1L";
  if (
    [
      "STST",
      "STJE",
      "HI",
      "12-29",
      "12-30",
      "12-31",
      "1-2",
      "1-3",
      "1-4",
      "1-5",
      "1-7",
      "1-8",
      "1-9",
      "1-10",
      "1-11",
      "1-12",
      "HN",
    ].includes(id)
  )
    return "ordinary";
  if (/^[1-4]A$/.test(id)) return "advent";
  if (id === "CM" || id === "CMII" || id === "CMIII" || id === "1C" || id === "2C")
    return "christmas";
  if (/^[1-8]E$/.test(id) || id === "E" || id === "LE") return "epiphany";
  if (/^[1-5]L$/.test(id)) return "lent";
  if (id === "PS") return "holyweek";
  if (id === "R" || /^[2-7]R$/.test(id) || id === "P" || id === "AD") return "easter";
  if (id === "T") return "trinity";
  return "ordinary";
}

export function piecesHtml(pieces, options, booksMap, getVerses = null) {
  const visible = options.office ? visiblePieces(pieces, options.office) : pieces;
  if (visible.length === 0) return "";
  const blocks = [];
  visible.forEach((piece, index) => {
    const cleaned = piece.text.replace(/\*/g, "").trim();
    if (!cleaned || cleaned === "None") {
      blocks.push("<p><em>No reading.</em></p>");
      return;
    }
    const spec = resolveCitation(piece.text, {
      isPsalm: options.isPsalm,
      version: options.version || "KJV",
      apocryphaVersion: options.apocryphaVersion || "RSV",
      apocryphaFromBook: options.apocryphaFromBook ?? 67,
      useBcp: false,
    });
    if (spec.bookId)
      spec.display =
        spec.isPsalm && !/^psalm/i.test(spec.display) ? `Psalm ${spec.display}` : spec.display;
    const body = getVerses ? passageText(spec, getVerses) : "";
    const bookName = booksMap.get(spec.bookId) || "";
    let heading;
    if (options.kind === "gospel" && spec.bookId) {
      heading = `A Reading from the Gospel according to <strong>St. ${escapeHtml(bookName)}</strong> (${escapeHtml(spec.display)})`;
    } else if (options.isPsalm) {
      heading = `A Reading (Lesson) from Psalm: <strong>${escapeHtml(cleaned)}</strong>`;
    } else {
      heading = `A Reading (Lesson) from: ${escapeHtml(spec.display || cleaned)}`;
    }
    const scopeAttr = options.psalmScope
      ? ` data-psalm-scope="${escapeHtml(options.psalmScope)}"`
      : "";
    blocks.push(
      `<div class="passage" data-ref="${escapeHtml(piece.text.trim())}" data-psalm="${options.isPsalm ? "1" : "0"}" data-kind="${options.kind || "lesson"}"${scopeAttr}>` +
        `<p><em>Reader:</em> ${heading}</p>` +
        `<div class="passage-body">${body}</div>` +
        `</div>`,
    );
    if (piece.join && index < visible.length - 1) {
      blocks.push(`<p class="join"><strong><em>—${piece.join}—</em></strong></p>`);
    }
  });
  return blocks.join("\n");
}

function lessonPieces(reference, office, kind, booksMap, citeOpts, getVerses) {
  const pieces = splitReadings(reference).pieces;
  return piecesHtml(
    office ? visiblePieces(pieces, office) : pieces,
    { ...citeOpts, kind },
    booksMap,
    getVerses,
  );
}

function sectionReadings(row, office, appointed, booksMap, citeOpts, getVerses) {
  const psalms = splitPsalms(row.do_psalms);
  const side = office === "morning" ? psalms.morning : psalms.evening;
  const other = office === "morning" ? psalms.evening : psalms.morning;
  return {
    id: office,
    title: office === "morning" ? "Morning Prayer" : "Evening Prayer",
    psalms: piecesHtml(side, { ...citeOpts, isPsalm: true, kind: "psalm" }, booksMap, getVerses),
    otherPsalms: piecesHtml(
      other,
      { ...citeOpts, isPsalm: true, kind: "psalm" },
      booksMap,
      getVerses,
    ),
    ot: lessonPieces(row.do_ot, office, "lesson", booksMap, citeOpts, getVerses),
    nt: lessonPieces(row.do_nt, office, "lesson", booksMap, citeOpts, getVerses),
    gospel: lessonPieces(row.do_gospel, office, "gospel", booksMap, citeOpts, getVerses),
    canticleFirst: appointed.first,
    canticleSecond: appointed.second,
    canticleFirstI: appointed.firstI,
    canticleSecondI: appointed.secondI,
  };
}

export function readingsBlocks(row, booksMap, citeOpts = {}, getVerses = null) {
  const psalms = splitPsalms(row.do_psalms);
  return {
    morningPsalms: piecesHtml(
      psalms.morning,
      { ...citeOpts, isPsalm: true, kind: "psalm" },
      booksMap,
      getVerses,
    ),
    eveningPsalms: piecesHtml(
      psalms.evening,
      { ...citeOpts, isPsalm: true, kind: "psalm" },
      booksMap,
      getVerses,
    ),
    ot: lessonPieces(row.do_ot, null, "lesson", booksMap, citeOpts, getVerses),
    nt: lessonPieces(row.do_nt, null, "lesson", booksMap, citeOpts, getVerses),
    gospel: lessonPieces(row.do_gospel, null, "gospel", booksMap, citeOpts, getVerses),
  };
}

export function officeViewFor(day, data, options = {}) {
  const week = day.week?.name ? day.week.name : "Daily Office";
  const color = day.week?.color ? day.week.color : "";
  const row = findReadings(data.dailyOffice, day.office.year, day.office.id, day.office.dow);
  const compline = complineSeason(day);
  if (!row) {
    return {
      missing: true,
      title: day.title,
      week,
      color,
      sunday: day.sunday,
      year: day.office.year,
      lectionaryYear: day.lectionaryYear || "",
      id: day.office.id,
      compline,
    };
  }
  const collectKey = collectIdFor(day);
  const collectIi = collectHtml(data.collects.rite_ii.get(collectKey));
  const collectI = collectHtml(data.collects.rite_i.get(collectKey));
  const bucket = canticleBucket(day);
  const dow = weekdayNumber(day);
  const table = riteIiCanticles[bucket];
  const tableI = riteICanticles[bucket];
  const dayIndex = Number(dow);
  const citeOpts = options.citeOpts || {};
  const getVerses = options.getVerses || null;
  const sections = ["morning", "evening"].map((office) => ({
    ...sectionReadings(
      row,
      office,
      {
        first: canticleHtml(data.canticles, table[office].first[dayIndex]),
        second: canticleHtml(data.canticles, table[office].second[dayIndex]),
        firstI: canticleHtml(data.canticles, tableI[office].first[dayIndex]),
        secondI: canticleHtml(data.canticles, tableI[office].second[dayIndex]),
      },
      data.books,
      citeOpts,
      getVerses,
    ),
    collectIi,
    collectI,
    dow,
    opening: office === "evening" ? "evening" : openingKey(day),
    antiphon: office === "morning" ? antiphonKey(day) : null,
    proper: /^[0-9]{1,2}$/.test(String(day.office.id || "")),
    lent: bucket === "lent",
    easter: bucket === "easter",
  }));
  return {
    missing: false,
    title: day.title,
    week,
    color,
    sunday: day.sunday,
    year: day.office.year,
    lectionaryYear: day.lectionaryYear || "",
    readings: readingsBlocks(row, data.books, citeOpts, getVerses),
    sections,
    compline,
  };
}

function lectionaryBlock(row, booksMap, citeOpts, getVerses) {
  if (!row) return { empty: true };
  const psalm = splitReadings(row.sl_psalm).pieces.map((piece) => ({
    ...piece,
    intention: "both",
  }));
  return {
    empty: false,
    name: row.sl_name || "",
    psalm: piecesHtml(
      psalm,
      { ...citeOpts, isPsalm: true, kind: "psalm", psalmScope: "lectionary" },
      booksMap,
      getVerses,
    ),
    ot: piecesHtml(
      splitReadings(row.sl_ot).pieces,
      { ...citeOpts, kind: "lesson" },
      booksMap,
      getVerses,
    ),
    nt: piecesHtml(
      splitReadings(row.sl_nt).pieces,
      { ...citeOpts, kind: "lesson" },
      booksMap,
      getVerses,
    ),
    gospel: piecesHtml(
      splitReadings(row.sl_gospel).pieces,
      { ...citeOpts, kind: "gospel" },
      booksMap,
      getVerses,
    ),
  };
}

export function lectionaryViewFor(day, data, options = {}) {
  const year = day.lectionaryYear || "";
  const id = String(day.lectionaryId || "");
  const citeOpts = options.citeOpts || {};
  const getVerses = options.getVerses || null;
  const collectRowC = data.collects?.rite_ii?.get(id) || null;
  const collectRowT = data.collects?.rite_i?.get(id) || null;
  return {
    week: day.week?.name ? day.week.name : day.title,
    color: day.week?.color ? day.week.color : "",
    title: day.title,
    year,
    collectC: data.collects ? collectHtml(collectRowC) : "",
    collectT: data.collects ? collectHtml(collectRowT) : "",
    prefaceC: data.prefaces ? prefaceHtml(data.prefaces.rite_ii, collectRowC || collectRowT) : "",
    prefaceT: data.prefaces ? prefaceHtml(data.prefaces.rite_i, collectRowT || collectRowC) : "",
    blocks: [
      {
        id: "rcl",
        heading: `Revised Common Lectionary, Year ${year}`,
        ...lectionaryBlock(
          findLectionary(data.lectionaries.rcl, year, id),
          data.books,
          citeOpts,
          getVerses,
        ),
      },
      {
        id: "1979",
        heading: `1979 Lectionary, Year ${year}`,
        ...lectionaryBlock(
          findLectionary(data.lectionaries.bcp, year, id),
          data.books,
          citeOpts,
          getVerses,
        ),
      },
    ],
  };
}

export const HOLY_DAY_COLORS = {
  "1-18": "red",
  "1-25": "red",
  "2-2": "white",
  "2-24": "red",
  "3-19": "white",
  "3-25": "white",
  "4-25": "red",
  "5-1": "red",
  "5-31": "white",
  "6-11": "red",
  "6-24": "red",
  "6-29": "red",
  "7-4": "red",
  "7-22": "red",
  "7-25": "red",
  "8-6": "white",
  "8-15": "blue",
  "8-24": "red",
  "9-14": "red",
  "9-21": "red",
  "9-29": "red",
  "10-18": "red",
  "10-23": "red",
  "10-28": "red",
  "11-1": "white",
  THK: "blue",
  "11-30": "red",
  "12-21": "red",
  "12-26": "red",
  "12-27": "red",
  "12-28": "red",
};

export function dailyOfficeHolyDayViewFor(id, time, data, options = {}) {
  const key = String(id || "").trim();
  const rows = (data.dailyOfficeHolyDays || []).filter((row) => String(row.hd_do_id) === key);
  if (rows.length === 0) return { missing: true, id: key };
  const citeOpts = options.citeOpts || {};
  const getVerses = options.getVerses || null;
  const normalizedTime = String(time || "").toUpperCase();
  const selected =
    normalizedTime === "M" || normalizedTime === "E"
      ? rows.filter((row) => String(row.hd_do_time).toUpperCase() === normalizedTime)
      : rows;
  const activeRows = selected.length > 0 ? selected : rows;
  const hasMorning = rows.some((row) => String(row.hd_do_time).toUpperCase() === "M");
  const hasEvening = rows.some((row) => String(row.hd_do_time).toUpperCase() === "E");
  const collectRowIi = data.collects?.rite_ii?.get(key) || null;
  const collectRowI = data.collects?.rite_i?.get(key) || null;
  const sections = activeRows.map((row) => {
    const t = String(row.hd_do_time || "").toUpperCase();
    const psalmPieces = splitReadings(row.hd_do_psalm).pieces.map((piece) => ({
      ...piece,
      intention: "both",
    }));
    return {
      time: t,
      label: t === "M" ? "Morning Prayer" : t === "E" ? "Evening Prayer" : "",
      psalm: piecesHtml(
        psalmPieces,
        { ...citeOpts, isPsalm: true, kind: "psalm" },
        data.books,
        getVerses,
      ),
      first: piecesHtml(
        splitReadings(row.hd_do_first).pieces,
        { ...citeOpts, kind: "lesson" },
        data.books,
        getVerses,
      ),
      second: piecesHtml(
        splitReadings(row.hd_do_second).pieces,
        { ...citeOpts, kind: "lesson" },
        data.books,
        getVerses,
      ),
    };
  });
  return {
    missing: false,
    id: key,
    name: String(rows[0].hd_do_name || key).trim(),
    color: HOLY_DAY_COLORS[key] || "",
    hasMorning,
    hasEvening,
    selectedTime:
      normalizedTime === "M" || normalizedTime === "E"
        ? normalizedTime
        : activeRows.length === 1
          ? activeRows[0].hd_do_time
          : "",
    collectIi: collectRowIi ? collectHtml(collectRowIi) : "",
    collectI: collectRowI ? collectHtml(collectRowI) : "",
    sections,
  };
}

function holyDayLectionaryBlock(row, booksMap, citeOpts, getVerses) {
  if (!row) return { empty: true };
  const psalm = splitReadings(row.hd_psalm).pieces.map((piece) => ({
    ...piece,
    intention: "both",
  }));
  return {
    empty: false,
    name: String(row.hd_name || "").trim(),
    psalm: piecesHtml(
      psalm,
      { ...citeOpts, isPsalm: true, kind: "psalm", psalmScope: "lectionary" },
      booksMap,
      getVerses,
    ),
    ot: piecesHtml(
      splitReadings(row.hd_ot).pieces,
      { ...citeOpts, kind: "lesson" },
      booksMap,
      getVerses,
    ),
    nt: piecesHtml(
      splitReadings(row.hd_nt).pieces,
      { ...citeOpts, kind: "lesson" },
      booksMap,
      getVerses,
    ),
    gospel: piecesHtml(
      splitReadings(row.hd_gospel).pieces,
      { ...citeOpts, kind: "gospel" },
      booksMap,
      getVerses,
    ),
  };
}

export function lectionaryHolyDayViewFor(id, year, data, options = {}) {
  const key = String(id || "").trim();
  const rclRow = (data.holyDayLectionaries?.rcl || []).find((row) => String(row.hd_id) === key);
  const bcpRows = (data.holyDayLectionaries?.bcp || []).filter((row) => String(row.hd_id) === key);
  if (!rclRow && bcpRows.length === 0) return { missing: true, id: key };
  const years = [
    ...new Set(bcpRows.map((row) => String(row.hd_year || "").trim()).filter(Boolean)),
  ].sort();
  const selectedYear = years.includes(String(year || "").toUpperCase())
    ? String(year).toUpperCase()
    : years[0] || "";
  const bcpRow =
    (selectedYear &&
      bcpRows.find((row) => String(row.hd_year || "").toUpperCase() === selectedYear)) ||
    bcpRows[0] ||
    null;
  const citeOpts = options.citeOpts || {};
  const getVerses = options.getVerses || null;
  const collectRowC = data.collects?.rite_ii?.get(key) || null;
  const collectRowT = data.collects?.rite_i?.get(key) || null;
  return {
    missing: false,
    id: key,
    name: String(rclRow?.hd_name || bcpRow?.hd_name || key).trim(),
    color: HOLY_DAY_COLORS[key] || "",
    years,
    selectedYear,
    collectC: data.collects ? collectHtml(collectRowC) : "",
    collectT: data.collects ? collectHtml(collectRowT) : "",
    prefaceC: data.prefaces ? prefaceHtml(data.prefaces.rite_ii, collectRowC || collectRowT) : "",
    prefaceT: data.prefaces ? prefaceHtml(data.prefaces.rite_i, collectRowT || collectRowC) : "",
    blocks: [
      {
        id: "rcl",
        ...holyDayLectionaryBlock(rclRow, data.books, citeOpts, getVerses),
      },
      {
        id: "1979",
        ...holyDayLectionaryBlock(bcpRow, data.books, citeOpts, getVerses),
      },
    ],
  };
}
