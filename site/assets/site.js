import { dayRecord } from "/lib/calendar.js";
import {
  escapeHtml,
  passageText,
  resolveCitation,
  splitPsalms,
  splitReadings,
} from "/lib/citations.js";
import {
  canticleBucket,
  collectHtml,
  collectIdFor,
  complineSeason,
  dailyOfficeHolyDayViewFor,
  eveningOrderSeason,
  findReadings,
  indexBy,
  lectionaryHolyDayViewFor,
  lectionaryViewFor,
  officeViewFor,
  readingsBlocks,
} from "/lib/liturgy.js";

const PREFS_KEY = "bcp.prefs";
const WORD_HTML =
  "<p><em>Reader:</em> The Word of the Lord.<br /><em>People:</em> Thanks be to God.</p>";

function readPolicy() {
  const fallback = {
    readerDefault: "NRSV",
    embedded: "KJV",
    apocrypha: "RSV",
    apocryphaFromBook: 67,
    fontSize: 14,
  };
  const node = document.getElementById("bcp-policy");
  if (!node) return fallback;
  try {
    return { ...fallback, ...JSON.parse(node.textContent) };
  } catch {
    return fallback;
  }
}

const policy = readPolicy();

const defaults = {
  bibleVersion: policy.readerDefault,
  prayerRite: false,
  prayerAll: false,
  lectionaryType: false,
  lectionaryPrayerType: false,
  useBCPDO: false,
  useBCPLect: false,
  fontSize: policy.fontSize || 14,
};

function citationOptions(prefs, extra = {}) {
  return {
    version: prefs.bibleVersion || policy.embedded,
    apocryphaVersion: policy.apocrypha,
    apocryphaFromBook: policy.apocryphaFromBook,
    ...extra,
  };
}

function loadPrefs() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(PREFS_KEY) || "{}") };
  } catch {
    return { ...defaults };
  }
}

function savePrefs(prefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

function pad(value) {
  return String(value).padStart(2, "0");
}

function isoDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseIso(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || "").trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return `${String(year).padStart(4, "0")}-${pad(month)}-${pad(day)}`;
}

function requestedDate() {
  const params = new URLSearchParams(location.search);
  let raw = params.get("date");
  let bare = false;
  if (!raw) {
    for (const [key, value] of params) {
      if (value === "" && parseIso(key)) {
        raw = key;
        bare = true;
        break;
      }
    }
  }
  const valid = parseIso(raw);
  if (valid) return { iso: valid, explicit: true, query: bare ? `?${valid}` : `?date=${valid}` };
  return { iso: isoDate(new Date()), explicit: false, query: "" };
}

function upcomingSundayOfIso(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  utc.setUTCDate(utc.getUTCDate() + ((7 - utc.getUTCDay()) % 7));
  return `${utc.getUTCFullYear()}-${pad(utc.getUTCMonth() + 1)}-${pad(utc.getUTCDate())}`;
}

function officeService(date) {
  return date.getHours() < 12 ? "morning" : "evening";
}

const dataCache = new Map();

function loadData(name) {
  if (!dataCache.has(name)) {
    dataCache.set(
      name,
      fetch(`/data/${name}`).then((response) => {
        if (!response.ok) throw new Error(`Failed to load /data/${name}`);
        return response.json();
      }),
    );
  }
  return dataCache.get(name);
}

const chapterCache = new Map();

function loadChapter(version, bookId, chapter) {
  if (
    typeof version !== "string" ||
    !/^[A-Za-z0-9_-]+$/.test(version) ||
    !Number.isInteger(bookId) ||
    bookId <= 0 ||
    !Number.isInteger(chapter) ||
    chapter < 0
  ) {
    return Promise.resolve(null);
  }
  const key = `${version}/${bookId}/${chapter}`;
  if (!chapterCache.has(key)) {
    chapterCache.set(
      key,
      fetch(`/bible/${version}/${bookId}/${chapter}.json`)
        .then((response) => {
          if (!response.ok) return null;
          return response.json().then((data) => data.verses);
        })
        .catch(() => null),
    );
  }
  return chapterCache.get(key);
}

async function fillPassage(node, prefs, fallbackTried = false) {
  const isPsalm = node.dataset.psalm === "1";
  const useBcp =
    isPsalm && !!(node.dataset.psalmScope === "lectionary" ? prefs.useBCPLect : prefs.useBCPDO);
  const spec = resolveCitation(node.dataset.ref || "", citationOptions(prefs, { isPsalm, useBcp }));
  if (!spec.marks || spec.marks.length === 0 || spec.error) return;
  const loaded = new Map();
  await Promise.all(
    spec.marks.map(async (mark) => {
      const key = `${spec.version}/${spec.bookId}/${mark.chapter}`;
      if (!loaded.has(key))
        loaded.set(key, await loadChapter(spec.version, spec.bookId, mark.chapter));
    }),
  );
  let missing = false;
  const html = passageText(
    spec,
    (version, bookId, chapter) => {
      const verses = loaded.get(`${version}/${bookId}/${chapter}`);
      if (!verses) missing = true;
      return verses;
    },
    { latinTitles: node.dataset.latin === "1" },
  );
  const body = node.querySelector(".passage-body");
  if (!body) return;
  if (!missing) {
    body.innerHTML = html;
    return;
  }
  if (!fallbackTried && !body.innerHTML.trim() && spec.version !== policy.embedded) {
    await fillPassage(
      node,
      { ...prefs, bibleVersion: policy.embedded, useBCPDO: false, useBCPLect: false },
      true,
    );
  }
}

function fillAllPassages(prefs) {
  const passages = document.querySelectorAll(".passage");
  if (!passages.length) return Promise.resolve();
  const activeLect = prefs.lectionaryType ? "1979" : "rcl";
  const visible = [...passages].filter((node) => {
    const block = node.closest(".lectionary[data-lectionary]");
    return !block || block.dataset.lectionary === activeLect;
  });
  return Promise.all(visible.map((node) => fillPassage(node, prefs)));
}

function chooseOpeningSentence() {
  document.querySelectorAll("[data-opening]").forEach((block) => {
    const sentences = [...block.querySelectorAll("[data-sentence]")];
    if (sentences.length === 0) return;
    const pick = Math.floor(Math.random() * sentences.length);
    sentences.forEach((node, index) => {
      node.hidden = index !== pick;
    });
    block.querySelectorAll("[data-sentence-or]").forEach((node) => {
      node.hidden = true;
    });
  });
}

function applyPrefs(prefs) {
  const root = document.documentElement;
  const size = Number(prefs.fontSize);
  if (size >= 12 && size <= 28) {
    root.style.setProperty("--bcp-font-size", `${size}px`);
  } else {
    root.style.removeProperty("--bcp-font-size");
  }
  root.dataset.rite = prefs.prayerRite ? "i" : "ii";
  root.dataset.lectType = prefs.lectionaryType ? "1979" : "rcl";
  root.dataset.lectPrayer = prefs.lectionaryPrayerType ? "t" : "c";
  if (prefs.prayerAll) root.dataset.prayerAll = "1";
  else delete root.dataset.prayerAll;
  fillAllPassages(prefs);
}

function wireChrome() {
  document.querySelectorAll(".navbar-toggle").forEach((button) => {
    button.addEventListener("click", () => {
      const menu = document.querySelector(".navbar-collapse");
      if (menu) menu.classList.toggle("in");
    });
  });
  document.querySelectorAll(".dropdown-toggle").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      link.parentElement.classList.toggle("open");
    });
  });
  if (location.search) {
    document.querySelectorAll(".footer-top-link").forEach((link) => {
      link.setAttribute("href", `${location.pathname}${location.search}#theTop`);
    });
  }
}

function setSlotText(root, slot, text) {
  root.querySelectorAll(`[data-slot="${slot}"]`).forEach((el) => {
    el.textContent = text;
  });
}

function setSlotHtml(root, slot, html) {
  root.querySelectorAll(`[data-slot="${slot}"]`).forEach((el) => {
    el.innerHTML = html;
  });
}

function renderOfficeHeader(root, day, querySuffix) {
  const week = day.week?.name ? day.week.name : "Daily Office";
  const color = day.week?.color ? day.week.color : "";
  setSlotText(root, "title", day.title);
  setSlotHtml(
    root,
    "week",
    color
      ? `<h3 class="${escapeHtml(color)}">${escapeHtml(week)}</h3>`
      : `<p><strong>${escapeHtml(week)}</strong></p>`,
  );
  root.querySelectorAll("[data-office-link]").forEach((link) => {
    link.setAttribute("href", `/office/${link.dataset.officeLink}/${querySuffix}`);
  });
}

function setCondition(root, name, active) {
  root.querySelectorAll(`[data-cond="${name}"]`).forEach((node) => {
    node.hidden = !active;
  });
}

async function wireOfficePage(prefs) {
  const root = document.querySelector("[data-office-page]");
  if (!root) return;
  const which = root.dataset.officePage;
  const { iso, query } = requestedDate();
  const day = dayRecord(iso);
  renderOfficeHeader(root, day, query);

  const titles = {
    morning: "Morning Prayer",
    evening: "Evening Prayer",
    noonday: "Noonday Prayer",
    compline: "Compline",
    "order-for-evening": "An Order of Worship for the Evening",
    devotions: "Daily Devotions for Individuals and Families",
    readings: "Daily Office Readings",
  };
  document.title = `${day.title} — ${titles[which] || "Daily Office"}`;

  if (which === "order-for-evening") {
    const season = eveningOrderSeason(day);
    root.querySelectorAll("[data-greeting]").forEach((node) => {
      node.hidden = node.dataset.greeting !== season.greeting;
    });
    root.querySelectorAll("[data-light-season]").forEach((node) => {
      node.hidden = node.dataset.lightSeason !== season.prayerSeason;
    });
    setCondition(root, "easter", season.easter);
    setCondition(root, "not-easter", !season.easter);
    return;
  }

  if (which === "compline") {
    const season = complineSeason(day);
    setCondition(root, "not-lent", !season.lent);
    setCondition(root, "saturday", season.saturday);
    setCondition(root, "easter", season.easter);
    return;
  }

  if (which === "noonday") {
    const [dailyOffice, riteIRows, riteIiRows] = await Promise.all([
      loadData("daily_office.json"),
      loadData("collects.json"),
      loadData("collects_contemporary.json"),
    ]);
    const row = findReadings(dailyOffice, day.office.year, day.office.id, day.office.dow);
    const lent = canticleBucket(day) === "lent";
    setCondition(root, "not-lent", !lent);
    const missingEl = root.querySelector('[data-slot="collect-missing"]');
    if (!row) {
      if (missingEl) missingEl.hidden = false;
      setSlotHtml(root, "collect-ii", "");
      setSlotHtml(root, "collect-i", "");
      return;
    }
    if (missingEl) missingEl.hidden = true;
    const collectKey = collectIdFor(day);
    setSlotHtml(root, "collect-ii", collectHtml(indexBy(riteIiRows, "id").get(collectKey)));
    setSlotHtml(root, "collect-i", collectHtml(indexBy(riteIRows, "id").get(collectKey)));
    return;
  }

  if (which === "devotions") {
    root.querySelectorAll("[data-anchor]").forEach((link) => {
      link.setAttribute("href", `${location.pathname}${location.search}#${link.dataset.anchor}`);
    });
    const [booksRows, dailyOffice, riteIRows, riteIiRows] = await Promise.all([
      loadData("books.json"),
      loadData("daily_office.json"),
      loadData("collects.json"),
      loadData("collects_contemporary.json"),
    ]);
    const row = findReadings(dailyOffice, day.office.year, day.office.id, day.office.dow);
    if (!row) {
      root.querySelectorAll("[data-devotions-reading]").forEach((node) => {
        node.hidden = true;
      });
      const fallback = "<p><em>No collect of the day is stored for this date.</em></p>";
      setSlotHtml(root, "collect-ii", fallback);
      setSlotHtml(root, "collect-i", fallback);
      return;
    }
    const books = new Map(booksRows.map((book) => [book.id, book.name]));
    const blocks = readingsBlocks(row, books, citationOptions(prefs));
    setSlotHtml(root, "morning-psalms", blocks.morningPsalms || "<p><em>No reading.</em></p>");
    setSlotHtml(root, "evening-psalms", blocks.eveningPsalms || "<p><em>No reading.</em></p>");
    setSlotHtml(root, "ot", blocks.ot || "<p><em>No reading.</em></p>");
    setSlotHtml(root, "nt", blocks.nt || "<p><em>No reading.</em></p>");
    setSlotHtml(root, "gospel", blocks.gospel || "<p><em>No reading.</em></p>");
    const collectKey = collectIdFor(day);
    setSlotHtml(root, "collect-ii", collectHtml(indexBy(riteIiRows, "id").get(collectKey)));
    setSlotHtml(root, "collect-i", collectHtml(indexBy(riteIRows, "id").get(collectKey)));
    await fillAllPassages(prefs);
    return;
  }

  if (which === "readings") {
    root.querySelectorAll("[data-anchor]").forEach((link) => {
      link.setAttribute("href", `${location.pathname}${location.search}#${link.dataset.anchor}`);
    });
    const [booksRows, dailyOffice] = await Promise.all([
      loadData("books.json"),
      loadData("daily_office.json"),
    ]);
    const row = findReadings(dailyOffice, day.office.year, day.office.id, day.office.dow);
    const missingEl = root.querySelector('[data-slot="missing"]');
    const bodyEl = root.querySelector("[data-office-body]");
    if (!row) {
      if (missingEl) {
        const week = day.week?.name ? day.week.name : "Daily Office";
        missingEl.innerHTML = `<p>No daily office readings are stored for ${escapeHtml(week)} (year ${escapeHtml(day.office.year)}, id ${escapeHtml(day.office.id)}).</p>`;
        missingEl.hidden = false;
      }
      if (bodyEl) bodyEl.hidden = true;
      return;
    }
    const books = new Map(booksRows.map((book) => [book.id, book.name]));
    const blocks = readingsBlocks(row, books, citationOptions(prefs));
    setSlotHtml(root, "morning-psalms", blocks.morningPsalms || "<p><em>No reading.</em></p>");
    setSlotHtml(root, "evening-psalms", blocks.eveningPsalms || "<p><em>No reading.</em></p>");
    setSlotHtml(root, "ot", blocks.ot || "<p><em>No reading.</em></p>");
    setSlotHtml(root, "nt", blocks.nt || "<p><em>No reading.</em></p>");
    setSlotHtml(root, "gospel", blocks.gospel || "<p><em>No reading.</em></p>");
    await fillAllPassages(prefs);
    return;
  }

  const [booksRows, dailyOffice, riteIRows, riteIiRows, canticleRows] = await Promise.all([
    loadData("books.json"),
    loadData("daily_office.json"),
    loadData("collects.json"),
    loadData("collects_contemporary.json"),
    loadData("canticles.json"),
  ]);
  const office = officeViewFor(
    day,
    {
      books: new Map(booksRows.map((book) => [book.id, book.name])),
      dailyOffice,
      collects: {
        rite_i: indexBy(riteIRows, "id"),
        rite_ii: indexBy(riteIiRows, "id"),
      },
      canticles: new Map(canticleRows.map((row) => [String(row.id), row])),
    },
    { citeOpts: citationOptions(prefs) },
  );

  const missingEl = root.querySelector('[data-slot="missing"]');
  const bodyEl = root.querySelector("[data-office-body]");
  if (office.missing) {
    if (missingEl) {
      missingEl.innerHTML = `<p>No daily office readings are stored for ${escapeHtml(office.week)} (year ${escapeHtml(office.year)}, id ${escapeHtml(office.id)}).</p>`;
      missingEl.hidden = false;
    }
    if (bodyEl) bodyEl.hidden = true;
    return;
  }

  const section = office.sections.find((item) => item.id === which);
  if (!section) return;

  if (which === "morning") {
    root.querySelectorAll("[data-opening-season]").forEach((node) => {
      node.hidden = node.dataset.openingSeason !== section.opening;
    });
    root.querySelectorAll("[data-antiphon-season]").forEach((node) => {
      node.hidden = node.dataset.antiphonSeason !== section.antiphon;
    });
    setCondition(root, "not-lent", !section.lent);
  }

  setSlotHtml(root, "psalms", section.psalms || "<p><em>No psalms.</em></p>");
  setSlotHtml(root, "other-psalms", section.otherPsalms || "");
  setSlotHtml(root, "ot", section.ot ? `${section.ot}${WORD_HTML}` : "");
  setSlotHtml(root, "nt", section.nt ? `${section.nt}${WORD_HTML}` : "");
  if (which === "evening") {
    setSlotHtml(root, "gospel", section.gospel || "<p><em>No gospel.</em></p>");
  } else {
    setSlotHtml(root, "gospel", section.gospel ? `${section.gospel}${WORD_HTML}` : "");
  }
  setSlotHtml(root, "canticle-first", section.canticleFirst);
  setSlotHtml(root, "canticle-first-i", section.canticleFirstI);
  setSlotHtml(root, "canticle-second", section.canticleSecond);
  setSlotHtml(root, "canticle-second-i", section.canticleSecondI);
  setSlotHtml(root, "collect-ii", section.collectIi);
  setSlotHtml(root, "collect-i", section.collectI);

  const dowKey =
    section.dow === "0" || section.dow === "5" || section.dow === "6" ? section.dow : "weekday";
  root.querySelectorAll("[data-dow-collect]").forEach((node) => {
    node.hidden = node.dataset.dowCollect !== dowKey;
  });
  setCondition(root, "easter", section.easter);

  await fillAllPassages(prefs);
}

function wireOfficeChooser() {
  const chooser = document.getElementById("office-chooser");
  if (!chooser) return;
  const input = document.getElementById("office-date");
  const showDate = (iso, query) => {
    const day = dayRecord(iso);
    if (input && input.value !== iso) input.value = iso;
    renderOfficeHeader(chooser, day, query);
    chooser.hidden = false;
  };
  const { iso, query } = requestedDate();
  showDate(iso, query);
  const form = document.getElementById("date-form");
  if (!form) return;
  const applyDate = (raw) => {
    const chosen = parseIso(raw);
    if (!chosen) return;
    const year = Number(chosen.slice(0, 4));
    if (year < 1583 || year > 4099) return;
    history.replaceState(null, "", `/office/?date=${chosen}`);
    showDate(chosen, `?date=${chosen}`);
  };
  input?.addEventListener("change", () => applyDate(input.value));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    applyDate(new FormData(form).get("date"));
  });
}

async function wireLectionaryPage(prefs) {
  const root = document.querySelector("[data-lectionary-page]");
  if (!root) return;
  const { iso } = requestedDate();
  const sundayIso = upcomingSundayOfIso(iso);
  const day = dayRecord(sundayIso);
  const [booksRows, rcl, bcp, riteIRows, riteIiRows, prefaceIRows, prefaceIiRows] =
    await Promise.all([
      loadData("books.json"),
      loadData("rcl_sunday_lectionary.json"),
      loadData("sunday_lectionary.json"),
      loadData("collects.json"),
      loadData("collects_contemporary.json"),
      loadData("prefaces.json"),
      loadData("prefaces_contemporary.json"),
    ]);
  const indexPrefaces = (rows) =>
    new Map(rows.map((row) => [String(row.pref_id || "").trim(), row]));
  const view = lectionaryViewFor(
    day,
    {
      books: new Map(booksRows.map((book) => [book.id, book.name])),
      lectionaries: { rcl, bcp },
      collects: {
        rite_i: indexBy(riteIRows, "id"),
        rite_ii: indexBy(riteIiRows, "id"),
      },
      prefaces: {
        rite_i: indexPrefaces(prefaceIRows),
        rite_ii: indexPrefaces(prefaceIiRows),
      },
    },
    { citeOpts: citationOptions(prefs) },
  );
  document.title = `${view.title} — Lectionary`;
  setSlotText(root, "title", view.title);
  const weekLabel = view.year ? `${view.week} — Year ${view.year}` : view.week;
  setSlotHtml(
    root,
    "week",
    view.color
      ? `<h3 class="${escapeHtml(view.color)}">${escapeHtml(weekLabel)}</h3>`
      : `<p><strong>${escapeHtml(weekLabel)}</strong></p>`,
  );
  setSlotHtml(root, "collect-c", view.collectC);
  setSlotHtml(root, "collect-t", view.collectT);
  const prefaceWrap = document.getElementById("lectionary-preface");
  if (view.prefaceC || view.prefaceT) {
    setSlotHtml(root, "preface-c", view.prefaceC);
    setSlotHtml(root, "preface-t", view.prefaceT);
    if (prefaceWrap) prefaceWrap.hidden = false;
  } else if (prefaceWrap) {
    prefaceWrap.hidden = true;
  }
  const container = document.getElementById("lectionary-blocks");
  if (!container) return;
  container.innerHTML = view.blocks
    .map((block) => {
      if (block.empty) {
        return `<div class="lectionary" data-lectionary="${escapeHtml(block.id)}"><p><em>No readings for this Sunday in this lectionary.</em></p></div>`;
      }
      const note =
        block.name && block.name.toLowerCase() !== view.week.toLowerCase()
          ? `<p><strong>${escapeHtml(block.name)}</strong></p>`
          : "";
      return (
        `<div class="lectionary" data-lectionary="${escapeHtml(block.id)}">` +
        `${note}` +
        `<h3>The First Lesson</h3>${block.ot}` +
        `<h3>The Psalm(s)</h3>${block.psalm}` +
        `<h3>The Second Lesson</h3>${block.nt}` +
        `<h3>The Gospel</h3>${block.gospel}` +
        `</div>`
      );
    })
    .join("\n");
  await fillAllPassages(prefs);
}

function wireLectionaryIndex() {
  const list = document.getElementById("lectionary-list");
  if (!list) return;
  const input = document.getElementById("lectionary-year");
  const form = document.getElementById("lectionary-year-form");
  const prevBtn = document.getElementById("lectionary-prev-year");
  const nextBtn = document.getElementById("lectionary-next-year");

  const renderYear = (year) => {
    const safeYear = Math.max(1583, Math.min(4099, Number(year) || new Date().getFullYear()));
    if (input && input.value !== String(safeYear)) input.value = String(safeYear);
    const items = [];
    let lastYear = "";
    const cursor = new Date(Date.UTC(safeYear, 0, 1));
    cursor.setUTCDate(cursor.getUTCDate() + ((7 - cursor.getUTCDay()) % 7));
    while (cursor.getUTCFullYear() === safeYear) {
      const iso = `${safeYear}-${pad(cursor.getUTCMonth() + 1)}-${pad(cursor.getUTCDate())}`;
      const day = dayRecord(iso);
      const week = day.week?.name ? ` — ${escapeHtml(day.week.name)}` : "";
      const lectYear =
        day.lectionaryYear && day.lectionaryYear !== lastYear
          ? ` (Year ${escapeHtml(day.lectionaryYear)})`
          : "";
      if (day.lectionaryYear) lastYear = day.lectionaryYear;
      items.push(
        `<li><a href="/lectionary/sunday/?date=${iso}">${escapeHtml(day.title)}</a>${week}${lectYear}</li>`,
      );
      cursor.setUTCDate(cursor.getUTCDate() + 7);
    }
    list.innerHTML = `<h2>${safeYear}</h2><ul>${items.join("")}</ul>`;
  };

  const paramYear = Number(new URLSearchParams(location.search).get("year"));
  const initialYear = paramYear >= 1583 && paramYear <= 4099 ? paramYear : new Date().getFullYear();
  renderYear(initialYear);

  let currentYear = initialYear;
  const navigateYear = (nextYear) => {
    const clamped = Math.max(1583, Math.min(4099, Math.trunc(nextYear)));
    currentYear = clamped;
    history.replaceState(null, "", `/lectionary/?year=${clamped}`);
    renderYear(clamped);
  };

  input?.addEventListener("input", () => {
    const raw = input.value.trim();
    if (!/^\d{4}$/.test(raw)) return;
    const year = Number(raw);
    if (year < 1583 || year > 4099 || year === currentYear) return;
    navigateYear(year);
  });
  input?.addEventListener("change", () => {
    const year = Number(input.value);
    if (Number.isFinite(year) && year > 0) navigateYear(year);
  });
  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    const year = Number(input?.value);
    if (Number.isFinite(year) && year > 0) navigateYear(year);
  });
  prevBtn?.addEventListener("click", () => navigateYear(currentYear - 1));
  nextBtn?.addEventListener("click", () => navigateYear(currentYear + 1));
}

function formatHolyDayId(id) {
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

async function wireDailyOfficeHolyDay(prefs) {
  const root = document.querySelector("[data-office-holy-day-page]");
  if (!root) return;
  const params = new URLSearchParams(location.search);
  const id = params.get("id") || "";
  const time = params.get("time") || "";
  const [booksRows, dailyOfficeHolyDays, riteIRows, riteIiRows] = await Promise.all([
    loadData("books.json"),
    loadData("holy_days_daily_office.json"),
    loadData("collects.json"),
    loadData("collects_contemporary.json"),
  ]);
  const view = dailyOfficeHolyDayViewFor(
    id,
    time,
    {
      books: new Map(booksRows.map((book) => [book.id, book.name])),
      dailyOfficeHolyDays,
      collects: {
        rite_i: indexBy(riteIRows, "id"),
        rite_ii: indexBy(riteIiRows, "id"),
      },
    },
    { citeOpts: citationOptions(prefs) },
  );
  const missingEl = root.querySelector('[data-slot="missing"]');
  const bodyEl = root.querySelector("[data-holy-day-body]");
  if (view.missing) {
    if (missingEl) {
      missingEl.innerHTML =
        '<p>Holy day not found. Choose one from <a href="/office/holy-days/">Daily Office Holy Day Readings</a>.</p>';
      missingEl.hidden = false;
    }
    if (bodyEl) bodyEl.hidden = true;
    return;
  }
  const suffix =
    view.selectedTime === "M"
      ? " — Morning Prayer"
      : view.selectedTime === "E"
        ? " — Evening Prayer"
        : "";
  document.title = `${view.name}${suffix} — Daily Office Holy Days`;
  setSlotText(root, "title", view.name);
  const dateLabel = formatHolyDayId(view.id);
  setSlotHtml(
    root,
    "week",
    view.color
      ? `<h3 class="${escapeHtml(view.color)}">${escapeHtml(dateLabel)}</h3>`
      : `<p><strong>${escapeHtml(dateLabel)}</strong></p>`,
  );
  const navParts = ['<a href="/office/holy-days/">All Daily Office Holy Days</a>'];
  if (view.hasMorning && view.hasEvening) {
    const encoded = encodeURIComponent(view.id);
    navParts.push(
      view.selectedTime === "M"
        ? "<strong>Morning Prayer</strong>"
        : `<a href="/office/holy-days/reading/?id=${encoded}&time=M">Morning Prayer</a>`,
    );
    navParts.push(
      view.selectedTime === "E"
        ? "<strong>Evening Prayer</strong>"
        : `<a href="/office/holy-days/reading/?id=${encoded}&time=E">Evening Prayer</a>`,
    );
  }
  setSlotHtml(root, "nav", navParts.join(" &nbsp;|&nbsp; "));

  const collectWrap = document.getElementById("office-hd-collect");
  if (view.collectIi || view.collectI) {
    setSlotHtml(root, "collect-ii", view.collectIi);
    setSlotHtml(root, "collect-i", view.collectI);
    if (collectWrap) collectWrap.hidden = false;
  }

  const container = document.getElementById("office-hd-sections");
  if (!container) return;
  container.innerHTML = view.sections
    .map(
      (section) =>
        `<section>` +
        (section.label ? `<h2>${escapeHtml(section.label)}</h2>` : "") +
        `<h3>The First Lesson</h3>${section.first}` +
        `<h3>The Psalm(s)</h3>${section.psalm}` +
        `<h3>The Second Lesson</h3>${section.second}` +
        `</section>`,
    )
    .join("\n");
  await fillAllPassages(prefs);
}

async function wireLectionaryHolyDay(prefs) {
  const root = document.querySelector("[data-lectionary-holy-day-page]");
  if (!root) return;
  const params = new URLSearchParams(location.search);
  const id = params.get("id") || "";
  const defaultYear = dayRecord(isoDate(new Date())).lectionaryYear || "A";
  const year = params.get("year") || defaultYear;
  const [booksRows, rcl, bcp, riteIRows, riteIiRows, prefaceIRows, prefaceIiRows] =
    await Promise.all([
      loadData("books.json"),
      loadData("rcl_holy_days_lectionary.json"),
      loadData("holy_days_lectionary.json"),
      loadData("collects.json"),
      loadData("collects_contemporary.json"),
      loadData("prefaces.json"),
      loadData("prefaces_contemporary.json"),
    ]);
  const indexPrefaces = (rows) =>
    new Map(rows.map((row) => [String(row.pref_id || "").trim(), row]));
  const view = lectionaryHolyDayViewFor(
    id,
    year,
    {
      books: new Map(booksRows.map((book) => [book.id, book.name])),
      holyDayLectionaries: { rcl, bcp },
      collects: {
        rite_i: indexBy(riteIRows, "id"),
        rite_ii: indexBy(riteIiRows, "id"),
      },
      prefaces: {
        rite_i: indexPrefaces(prefaceIRows),
        rite_ii: indexPrefaces(prefaceIiRows),
      },
    },
    { citeOpts: citationOptions(prefs) },
  );
  const missingEl = root.querySelector('[data-slot="missing"]');
  const bodyEl = root.querySelector("[data-holy-day-body]");
  if (view.missing) {
    if (missingEl) {
      missingEl.innerHTML =
        '<p>Holy day not found. Choose one from <a href="/lectionary/holy-days/">Holy Day Lectionary</a>.</p>';
      missingEl.hidden = false;
    }
    if (bodyEl) bodyEl.hidden = true;
    return;
  }
  document.title = `${view.name} — Holy Day Lectionary`;
  setSlotText(root, "title", view.name);
  const dateLabel = formatHolyDayId(view.id);
  setSlotHtml(
    root,
    "week",
    view.color
      ? `<h3 class="${escapeHtml(view.color)}">${escapeHtml(dateLabel)}</h3>`
      : `<p><strong>${escapeHtml(dateLabel)}</strong></p>`,
  );
  setSlotHtml(root, "nav", '<a href="/lectionary/holy-days/">All Lectionary Holy Days</a>');

  const yearsEl = root.querySelector('[data-slot="years"]');
  if (yearsEl && view.years.length > 1) {
    const encoded = encodeURIComponent(view.id);
    const links = view.years.map((yr) =>
      yr === view.selectedYear
        ? `<strong>Year ${escapeHtml(yr)}</strong>`
        : `<a href="/lectionary/holy-days/reading/?id=${encoded}&year=${escapeHtml(yr)}">Year ${escapeHtml(yr)}</a>`,
    );
    yearsEl.innerHTML = `1979 Lectionary year: ${links.join(" &nbsp;|&nbsp; ")}`;
    yearsEl.hidden = false;
  }

  setSlotHtml(root, "collect-c", view.collectC);
  setSlotHtml(root, "collect-t", view.collectT);
  const prefaceWrap = document.getElementById("lectionary-hd-preface");
  if (view.prefaceC || view.prefaceT) {
    setSlotHtml(root, "preface-c", view.prefaceC);
    setSlotHtml(root, "preface-t", view.prefaceT);
    if (prefaceWrap) prefaceWrap.hidden = false;
  } else if (prefaceWrap) {
    prefaceWrap.hidden = true;
  }

  const container = document.getElementById("lectionary-hd-blocks");
  if (!container) return;
  container.innerHTML = view.blocks
    .map((block) => {
      if (block.empty) {
        return `<div class="lectionary" data-lectionary="${escapeHtml(block.id)}"><p><em>No readings stored for this holy day in this lectionary.</em></p></div>`;
      }
      return (
        `<div class="lectionary" data-lectionary="${escapeHtml(block.id)}">` +
        `<h3>The First Lesson</h3>${block.ot}` +
        `<h3>The Psalm(s)</h3>${block.psalm}` +
        `<h3>The Second Lesson</h3>${block.nt}` +
        `<h3>The Gospel</h3>${block.gospel}` +
        `</div>`
      );
    })
    .join("\n");
  await fillAllPassages(prefs);
}

function wireToday() {
  const path = location.pathname.replace(/\/$/, "");
  const redirects = {
    "/office/today": () => `/office/${officeService(new Date())}/`,
    "/office/today/morning": () => "/office/morning/",
    "/office/today/evening": () => "/office/evening/",
    "/office/today/noonday": () => "/office/noonday/",
    "/office/today/compline": () => "/office/compline/",
    "/office/today/readings": () => "/office/readings/",
    "/compline": () => "/office/compline/",
    "/lectionary/today": () => "/lectionary/sunday/",
  };
  if (redirects[path]) {
    location.replace(redirects[path]());
  }
}

function wireDateForm() {
  if (document.getElementById("office-chooser")) return;
  const form = document.getElementById("date-form");
  if (!form) return;
  const input = document.getElementById("office-date");
  const openDate = (raw) => {
    const iso = parseIso(raw);
    if (!iso) return;
    const [year, month, day] = iso.split("-").map(Number);
    if (year < 1583 || year > 4099) return;
    const chosen = new Date(year, month - 1, day, new Date().getHours(), 0, 0);
    const target = form.dataset.target;
    const service =
      target === "readings" ||
      target === "noonday" ||
      target === "morning" ||
      target === "evening" ||
      target === "compline" ||
      target === "devotions"
        ? target
        : officeService(chosen);
    location.href = `/office/${service}/?date=${iso}`;
  };
  input?.addEventListener("change", () => openDate(input.value));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    openDate(new FormData(form).get("date"));
  });
}

function wireSearch(prefs) {
  const form = document.getElementById("search-form");
  const result = document.getElementById("search-result");
  if (!form || !result) return;
  const input = document.getElementById("q");
  const params = new URLSearchParams(location.search);
  if (params.get("q") && input) input.value = params.get("q");
  const draw = async (query) => {
    const trimmed = query.trim();
    if (!trimmed) {
      result.innerHTML = "";
      return;
    }
    const pieces = splitReadings(trimmed).pieces;
    const html = [];
    for (const piece of pieces) {
      const spec = resolveCitation(
        piece.text,
        citationOptions(prefs, { isPsalm: /psalm/i.test(piece.text) }),
      );
      const loaded = new Map();
      if (spec.marks) {
        await Promise.all(
          spec.marks.map(async (mark) => {
            const key = `${spec.version}/${spec.bookId}/${mark.chapter}`;
            if (!loaded.has(key))
              loaded.set(key, await loadChapter(spec.version, spec.bookId, mark.chapter));
          }),
        );
      }
      let missing = false;
      const body = passageText(spec, (version, bookId, chapter) => {
        const verses = loaded.get(`${version}/${bookId}/${chapter}`);
        if (!verses) missing = true;
        return verses;
      });
      html.push(`<h2>${escapeHtml(piece.text.replace(/\*/g, ""))}</h2>`);
      html.push(
        missing
          ? "<p><em>That passage is not in the selected translation on this server.</em></p>"
          : body,
      );
      if (piece.join) {
        html.push(`<p class="join"><strong><em>—${escapeHtml(piece.join)}—</em></strong></p>`);
      }
    }
    result.innerHTML = html.join("");
  };
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const query = input.value;
    history.replaceState(null, "", `/search/?q=${encodeURIComponent(query)}`);
    draw(query);
  });
  if (params.get("q")) draw(params.get("q"));
}

async function wirePsalter(prefs) {
  const view = document.querySelector("[data-psalter-page]");
  if (!view) return;
  const schedule = await loadData("psalter_index.json");
  const byDay = new Map(schedule.map((row) => [row.day, row]));
  const slotByPsalm = new Map();
  for (const row of schedule) {
    for (const ref of row.morning) {
      const ch = Number(String(ref).split(":")[0]);
      if (!slotByPsalm.has(ch)) slotByPsalm.set(ch, { day: row.day, time: "morning" });
    }
    for (const ref of row.evening) {
      const ch = Number(String(ref).split(":")[0]);
      if (!slotByPsalm.has(ch)) slotByPsalm.set(ch, { day: row.day, time: "evening" });
    }
  }

  const dayForm = document.getElementById("psalter-day-form");
  const dayInput = document.getElementById("psalter-day-input");
  const prevBtn = document.getElementById("psalter-prev-day");
  const todayBtn = document.getElementById("psalter-today-btn");
  const nextBtn = document.getElementById("psalter-next-day");
  const numForm = document.getElementById("psalter-num-form");
  const numInput = document.getElementById("psalter-num-input");
  const filterWrap = document.getElementById("psalter-time-filter");
  const filterButtons = [...document.querySelectorAll("[data-psalter-time]")];
  const controls = document.getElementById("psalter-controls");

  const todayInfo = () => {
    const dom = new Date().getDate();
    return { day: Math.min(dom, 30), repeated31: dom === 31 };
  };

  const normalizeTime = (value) => (value === "morning" || value === "evening" ? value : "both");

  const parseState = () => {
    const params = new URLSearchParams(location.search);
    const rawPsalm = Number(params.get("psalm"));
    if (Number.isInteger(rawPsalm) && rawPsalm >= 1 && rawPsalm <= 150) {
      return { mode: "psalm", psalm: rawPsalm };
    }
    const time = normalizeTime(params.get("time"));
    const rawDay = Number(params.get("day"));
    if (Number.isInteger(rawDay) && rawDay >= 1 && rawDay <= 30) {
      return { mode: "day", day: rawDay, time, isToday: false, repeated31: false };
    }
    const today = todayInfo();
    return { mode: "day", day: today.day, time, isToday: true, repeated31: today.repeated31 };
  };

  const urlForState = (state) => {
    if (state.mode === "psalm") return `/psalter/?psalm=${state.psalm}`;
    const params = new URLSearchParams();
    if (!state.isToday) params.set("day", String(state.day));
    if (state.time && state.time !== "both") params.set("time", state.time);
    const qs = params.toString();
    return qs ? `/psalter/?${qs}` : "/psalter/";
  };

  let current = parseState();

  const applyTimeFilter = (time) => {
    current.time = time;
    filterButtons.forEach((btn) => {
      const active = btn.dataset.psalterTime === time;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    const morning = view.querySelector('[data-psalter-section="morning"]');
    const evening = view.querySelector('[data-psalter-section="evening"]');
    if (morning) morning.hidden = time === "evening";
    if (evening) evening.hidden = time === "morning";
  };

  const renderSection = (entries) =>
    entries
      .map((entry) => {
        const ref = String(entry);
        return (
          `<h4>Psalm ${escapeHtml(ref)}</h4>` +
          `<div class="passage" data-ref="${escapeHtml(ref)}" data-psalm="1" data-latin="1" data-kind="psalm">` +
          `<div class="passage-body"></div></div>`
        );
      })
      .join("\n");

  const renderState = async (state) => {
    current = state;
    if (state.mode === "psalm") {
      if (numInput) numInput.value = String(state.psalm);
      if (dayInput) dayInput.value = "";
      if (filterWrap) filterWrap.hidden = true;
      const slot = slotByPsalm.get(state.psalm);
      const navBits = [];
      if (state.psalm > 1) {
        navBits.push(
          `<a href="/psalter/?psalm=${state.psalm - 1}" data-psalter-psalm="${state.psalm - 1}">&laquo; Psalm ${state.psalm - 1}</a>`,
        );
      }
      if (state.psalm === 119) {
        navBits.push(
          `<a href="/psalter/?day=24&amp;time=evening" data-psalter-day="24" data-psalter-time-link="evening">Days 24–26</a>`,
        );
      } else if (slot) {
        const label = slot.time === "morning" ? "Morning" : "Evening";
        navBits.push(
          `<a href="/psalter/?day=${slot.day}&amp;time=${slot.time}" data-psalter-day="${slot.day}" data-psalter-time-link="${slot.time}">Day ${slot.day}, ${label}</a>`,
        );
      }
      if (state.psalm < 150) {
        navBits.push(
          `<a href="/psalter/?psalm=${state.psalm + 1}" data-psalter-psalm="${state.psalm + 1}">Psalm ${state.psalm + 1} &raquo;</a>`,
        );
      }
      document.title = `Psalm ${state.psalm} — The Daily Psalms`;
      view.innerHTML =
        `<h2>Psalm ${state.psalm}</h2>` +
        (navBits.length ? `<p>${navBits.join(" &nbsp;|&nbsp; ")}</p>` : "") +
        `<div class="passage" data-ref="${state.psalm}" data-psalm="1" data-latin="1" data-kind="psalm">` +
        `<div class="passage-body"></div></div>`;
      await fillAllPassages(prefs);
      return;
    }

    const row = byDay.get(state.day);
    if (!row) return;
    if (dayInput) dayInput.value = String(state.day);
    if (numInput) numInput.value = "";
    if (filterWrap) filterWrap.hidden = false;
    document.title = `Day ${state.day} — The Daily Psalms`;
    const todayNote = state.repeated31
      ? "<p><em>31st of the month — Day 30 psalms repeated per Book of Common Prayer usage.</em></p>"
      : "";
    view.innerHTML =
      `<h2>Day ${state.day}${state.isToday ? " (Today)" : ""}</h2>` +
      todayNote +
      `<div data-psalter-section="morning"><h3>Morning</h3>${renderSection(row.morning)}</div>` +
      `<div data-psalter-section="evening"><h3>Evening</h3>${renderSection(row.evening)}</div>`;
    applyTimeFilter(state.time || "both");
    await fillAllPassages(prefs);
  };

  const navigate = (next, { replace = false, scroll = false } = {}) => {
    const url = urlForState(next);
    if (replace) history.replaceState(null, "", url);
    else history.pushState(null, "", url);
    renderState(next);
    if (scroll && controls) controls.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const openSelectedDay = () => {
    const day = Number(dayInput?.value);
    if (!Number.isInteger(day) || day < 1 || day > 30) return;
    navigate({
      mode: "day",
      day,
      time: current.mode === "day" ? current.time : "both",
      isToday: false,
      repeated31: false,
    });
  };

  dayInput?.addEventListener("change", openSelectedDay);
  dayForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    openSelectedDay();
  });

  prevBtn?.addEventListener("click", () => {
    const base = current.mode === "day" ? current.day : todayInfo().day;
    const day = base <= 1 ? 30 : base - 1;
    navigate({
      mode: "day",
      day,
      time: current.mode === "day" ? current.time : "both",
      isToday: false,
      repeated31: false,
    });
  });

  nextBtn?.addEventListener("click", () => {
    const base = current.mode === "day" ? current.day : todayInfo().day;
    const day = base >= 30 ? 1 : base + 1;
    navigate({
      mode: "day",
      day,
      time: current.mode === "day" ? current.time : "both",
      isToday: false,
      repeated31: false,
    });
  });

  todayBtn?.addEventListener("click", () => {
    const today = todayInfo();
    navigate({
      mode: "day",
      day: today.day,
      time: "both",
      isToday: true,
      repeated31: today.repeated31,
    });
  });

  const openSelectedPsalm = () => {
    const psalm = Number(numInput?.value);
    if (!Number.isInteger(psalm) || psalm < 1 || psalm > 150) return;
    navigate({ mode: "psalm", psalm });
  };

  numInput?.addEventListener("change", openSelectedPsalm);
  numForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    openSelectedPsalm();
  });

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (current.mode !== "day") return;
      const time = normalizeTime(btn.dataset.psalterTime);
      applyTimeFilter(time);
      history.replaceState(null, "", urlForState(current));
    });
  });

  const handleLinkClick = (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    const link = event.target.closest("a[data-psalter-psalm], a[data-psalter-day]");
    if (!link) return;
    event.preventDefault();
    if (link.dataset.psalterPsalm) {
      const psalm = Number(link.dataset.psalterPsalm);
      if (Number.isInteger(psalm) && psalm >= 1 && psalm <= 150) {
        navigate({ mode: "psalm", psalm }, { scroll: true });
      }
      return;
    }
    const day = Number(link.dataset.psalterDay);
    if (Number.isInteger(day) && day >= 1 && day <= 30) {
      const time = normalizeTime(link.dataset.psalterTimeLink);
      navigate({ mode: "day", day, time, isToday: false, repeated31: false }, { scroll: true });
    }
  };

  view.addEventListener("click", handleLinkClick);
  window.addEventListener("popstate", () => renderState(parseState()));

  await renderState(current);
}

async function wireOfficeReferences() {
  const list = document.querySelector("[data-office-refs-page]");
  if (!list) return;
  const form = document.getElementById("office-refs-year-form");
  const input = document.getElementById("office-refs-year");
  const prevBtn = document.getElementById("office-refs-prev-year");
  const nextBtn = document.getElementById("office-refs-next-year");
  const rows = await loadData("daily_office.json");

  const shortDayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const shortMonths = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const fullMonths = [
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

  const formatPsalmList = (pieces) => {
    if (!pieces.length) return "—";
    let out = "";
    pieces.forEach((piece, idx) => {
      if (idx > 0) out += pieces[idx - 1].join === "OR" ? " or " : ", ";
      out += piece.text;
    });
    return out;
  };

  const formatLessonRef = (raw) => {
    const trimmed = String(raw || "").trim();
    if (!trimmed || /^\*none\*$/i.test(trimmed)) return "—";
    return trimmed
      .replace(/\s*&&\s*/g, "; ")
      .replace(/\*\*\*/g, " (Evening)")
      .replace(/\*\*/g, " (Morning)");
  };

  const renderYear = (year) => {
    const safeYear = Math.max(1583, Math.min(4099, Number(year) || new Date().getFullYear()));
    if (input && input.value !== String(safeYear)) input.value = String(safeYear);
    document.title = `Daily Office References — ${safeYear}`;

    const weeks = [];
    let currentWeek = null;
    const cursor = new Date(Date.UTC(safeYear, 0, 1));
    while (cursor.getUTCFullYear() === safeYear) {
      const m = cursor.getUTCMonth();
      const d = cursor.getUTCDate();
      const dow = cursor.getUTCDay();
      const iso = `${safeYear}-${pad(m + 1)}-${pad(d)}`;
      const day = dayRecord(iso);
      const reading = findReadings(rows, day.office.year, day.office.id, day.office.dow);
      if (!currentWeek || dow === 0) {
        currentWeek = {
          startLabel: `${fullMonths[m]} ${d}`,
          weekName: day.week?.name || reading?.do_name || "Daily Office",
          yearNo: day.office?.year || "",
          showSpecificNote: false,
          days: [],
        };
        weeks.push(currentWeek);
      }
      if (
        ["4A", "CM", "HN", "E"].includes(day.week?.id) ||
        ["4A", "CM", "HN", "E"].includes(day.office?.id)
      ) {
        currentWeek.showSpecificNote = true;
      }
      const psalms = reading ? splitPsalms(reading.do_psalms) : { morning: [], evening: [] };
      currentWeek.days.push({
        iso,
        dayLabel: `${shortDayNames[dow]}, ${shortMonths[m]} ${d}`,
        amPsalms: formatPsalmList(psalms.morning),
        pmPsalms: formatPsalmList(psalms.evening),
        ot: reading ? formatLessonRef(reading.do_ot) : "—",
        nt: reading ? formatLessonRef(reading.do_nt) : "—",
        gospel: reading ? formatLessonRef(reading.do_gospel) : "—",
      });
      cursor.setUTCDate(d + 1);
    }

    let lastYearNo = null;
    const sections = weeks.map((week) => {
      const yearTag =
        week.yearNo && week.yearNo !== lastYearNo
          ? ` (Daily Office Year ${escapeHtml(week.yearNo)})`
          : "";
      if (week.yearNo) lastYearNo = week.yearNo;
      const note = week.showSpecificNote
        ? '<p><a href="/specific_days/">Instructions for readings between 4 Advent and 1 Epiphany</a></p>'
        : "";
      const trs = week.days
        .map(
          (item) =>
            `<tr>` +
            `<td><a href="/office/readings/?date=${item.iso}">${escapeHtml(item.dayLabel)}</a></td>` +
            `<td>${escapeHtml(item.amPsalms)}</td>` +
            `<td>${escapeHtml(item.pmPsalms)}</td>` +
            `<td>${escapeHtml(item.ot)}</td>` +
            `<td>${escapeHtml(item.nt)}</td>` +
            `<td>${escapeHtml(item.gospel)}</td>` +
            `</tr>`,
        )
        .join("");
      return (
        `<h3>${escapeHtml(week.startLabel)} — ${escapeHtml(week.weekName)}${yearTag}</h3>` +
        note +
        `<div class="table-responsive"><table class="table table-striped table-hover">` +
        `<thead><tr><th>Day</th><th>Morning Psalms</th><th>Evening Psalms</th><th>Old Testament</th><th>New Testament</th><th>Gospel</th></tr></thead>` +
        `<tbody>${trs}</tbody></table></div>`
      );
    });
    list.innerHTML = `<h2>${safeYear}</h2>${sections.join("\n")}`;
  };

  const paramYear = Number(new URLSearchParams(location.search).get("year"));
  const initialYear = paramYear >= 1583 && paramYear <= 4099 ? paramYear : new Date().getFullYear();
  renderYear(initialYear);

  let currentYear = initialYear;
  const navigateYear = (nextYear) => {
    const clamped = Math.max(1583, Math.min(4099, Math.trunc(nextYear)));
    currentYear = clamped;
    history.replaceState(null, "", `/office/references/?year=${clamped}`);
    renderYear(clamped);
  };

  input?.addEventListener("input", () => {
    const raw = input.value.trim();
    if (!/^\d{4}$/.test(raw)) return;
    const year = Number(raw);
    if (year < 1583 || year > 4099 || year === currentYear) return;
    navigateYear(year);
  });
  input?.addEventListener("change", () => {
    const year = Number(input.value);
    if (Number.isFinite(year) && year > 0) navigateYear(year);
  });
  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    const year = Number(input?.value);
    if (Number.isFinite(year) && year > 0) navigateYear(year);
  });
  prevBtn?.addEventListener("click", () => navigateYear(currentYear - 1));
  nextBtn?.addEventListener("click", () => navigateYear(currentYear + 1));
}

function wirePreferences(prefs) {
  const form = document.getElementById("prefs-form");
  if (!form) return;
  const set = (id, value) => {
    const field = document.getElementById(id);
    if (!field) return;
    if (field.type === "checkbox") field.checked = !!value;
    else field.value = String(value);
  };
  const sizeInput = document.getElementById("fontSize");
  const sizeValue = document.getElementById("fontSize-value");
  const sizePreview = document.getElementById("fontSize-preview");
  const resetBtn = document.getElementById("prefs-reset");
  const savedStatus = document.getElementById("prefs-saved");

  const updateSizePreview = (rawSize) => {
    const clamped = Math.max(12, Math.min(28, Number(rawSize) || 14));
    if (sizeValue) sizeValue.textContent = `${clamped} px`;
    if (sizePreview) sizePreview.style.fontSize = `${clamped}px`;
  };

  const populate = (values) => {
    set("bibleVersion", values.bibleVersion);
    set("useBCPDO", values.useBCPDO);
    set("prayerRite", values.prayerRite);
    set("prayerAll", values.prayerAll);
    set("lectionaryType", values.lectionaryType);
    set("lectionaryPrayerType", values.lectionaryPrayerType);
    set("useBCPLect", values.useBCPLect);
    set("fontSize", values.fontSize);
    updateSizePreview(values.fontSize);
  };

  let current = { ...prefs };
  const readAndSave = (message = "Saved automatically.") => {
    current = {
      ...current,
      bibleVersion: document.getElementById("bibleVersion").value,
      useBCPDO: document.getElementById("useBCPDO").value === "true",
      prayerRite: document.getElementById("prayerRite").value === "true",
      prayerAll: document.getElementById("prayerAll").checked,
      lectionaryType: document.getElementById("lectionaryType").value === "true",
      lectionaryPrayerType: document.getElementById("lectionaryPrayerType").value === "true",
      useBCPLect: document.getElementById("useBCPLect").value === "true",
      fontSize: Math.max(12, Math.min(28, Number(sizeInput?.value) || 14)),
    };
    savePrefs(current);
    applyPrefs(current);
    if (savedStatus) savedStatus.textContent = message;
  };

  populate(current);

  sizeInput?.addEventListener("input", () => {
    updateSizePreview(sizeInput.value);
    readAndSave();
  });

  form.addEventListener("change", () => readAndSave());
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    readAndSave();
  });

  resetBtn?.addEventListener("click", () => {
    current = { ...defaults };
    populate(current);
    savePrefs(current);
    applyPrefs(current);
    if (savedStatus) savedStatus.textContent = "Reset to defaults.";
  });
}

const prefs = loadPrefs();
wireChrome();
chooseOpeningSentence();
applyPrefs(prefs);
wireToday();
wireOfficePage(prefs);
wireOfficeChooser();
wireDailyOfficeHolyDay(prefs);
wireLectionaryPage(prefs);
wireLectionaryIndex();
wireLectionaryHolyDay(prefs);
wirePsalter(prefs);
wireOfficeReferences();
wireDateForm();
wireSearch(prefs);
wirePreferences(prefs);

// The back button restores this page without running the module again.
// Apply the rite saved in the meantime, and keep the sentence already chosen.
window.addEventListener("pageshow", (event) => {
  if (event.persisted) applyPrefs(loadPrefs());
});
