import { passageText, resolveCitation, splitReadings } from "/lib/citations.js";

const PREFS_KEY = "bcp.prefs";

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
  prayerDayTime: true,
  prayerAll: false,
  lectionaryType: false,
  useBCPDO: false,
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

function readBounds() {
  const node = document.getElementById("office-bounds");
  if (!node) return null;
  try {
    const bounds = JSON.parse(node.textContent);
    if (!bounds.start || !bounds.end) return null;
    return bounds;
  } catch {
    return null;
  }
}

function isoDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function inWindow(date) {
  const bounds = readBounds();
  if (!bounds) return false;
  const iso = isoDate(date);
  return iso >= bounds.start && iso <= bounds.end;
}

function outsideMessage(which) {
  const bounds = readBounds();
  const span = bounds ? `, ${bounds.startLabel} through ${bounds.endLabel}` : "";
  return `${which} is outside the prepared dates${span}.`;
}

function officePage(date) {
  if (!inWindow(date)) return null;
  return `/office/${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())}/`;
}

function officeService(date, prefs) {
  const morning = prefs.prayerAll ? !!prefs.prayerDayTime : date.getHours() < 12;
  return morning ? "morning" : "evening";
}

const chapterCache = new Map();

function loadChapter(version, bookId, chapter) {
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

async function fillPassage(node, prefs) {
  const isPsalm = node.dataset.psalm === "1";
  const useBcp = isPsalm && !!prefs.useBCPDO;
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
  const html = passageText(spec, (version, bookId, chapter) => {
    const verses = loaded.get(`${version}/${bookId}/${chapter}`);
    if (!verses) missing = true;
    return verses;
  });
  if (!missing) {
    const body = node.querySelector(".passage-body");
    if (body) body.innerHTML = html;
  }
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
  const container = document.getElementById("maincontainer");
  if (container && prefs.fontSize) container.style.fontSize = `${prefs.fontSize}px`;
  const rite = prefs.prayerRite ? "i" : "ii";
  document.querySelectorAll("[data-rite]").forEach((node) => {
    node.hidden = node.dataset.rite !== rite;
  });
  if (prefs.lectionaryType) {
    const older = document.querySelector('.lectionary[data-lectionary="1979"]');
    const parent = older?.parentElement;
    if (older && parent) parent.insertBefore(older, parent.firstChild);
  }
  document.querySelectorAll("[data-when='all']").forEach((node) => {
    node.hidden = !prefs.prayerAll;
  });
  document.querySelectorAll("[data-when='time']").forEach((node) => {
    node.hidden = !!prefs.prayerAll;
  });
  const passages = document.querySelectorAll(".passage");
  if (passages.length) {
    Promise.all([...passages].map((node) => fillPassage(node, prefs)));
  }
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
}

function wireToday(prefs) {
  const path = location.pathname.replace(/\/$/, "");
  const status = document.getElementById("today-status");
  if (
    path === "/office/today" ||
    path === "/office/today/readings" ||
    path === "/office/today/noonday" ||
    path === "/office/today/morning" ||
    path === "/office/today/evening" ||
    path === "/office/today/compline" ||
    path === "/compline"
  ) {
    const page = officePage(new Date());
    if (page) {
      const service =
        path === "/office/today"
          ? officeService(new Date(), prefs)
          : path === "/compline"
            ? "compline"
            : path.slice("/office/today/".length);
      location.replace(`${page}${service}/`);
    } else if (status) status.textContent = outsideMessage("Today");
  }
  if (path === "/lectionary/today") {
    const now = new Date();
    const sunday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    if (!inWindow(sunday)) {
      if (status) status.textContent = outsideMessage("This Sunday");
      return;
    }
    location.replace(
      `/lectionary/${sunday.getFullYear()}/${pad(sunday.getMonth() + 1)}/${pad(sunday.getDate())}/`,
    );
  }
}

function wireDateForm(prefs) {
  const form = document.getElementById("date-form");
  if (!form) return;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = new FormData(form).get("date");
    if (!value) return;
    const [year, month, day] = String(value).split("-").map(Number);
    const chosen = new Date(year, month - 1, day, new Date().getHours(), 0, 0);
    const page = `/office/${year}/${pad(month)}/${pad(day)}/`;
    const target = form.dataset.target;
    const service =
      target === "readings" ||
      target === "noonday" ||
      target === "morning" ||
      target === "evening" ||
      target === "compline"
        ? target
        : officeService(chosen, prefs);
    location.href = `${page}${service}/`;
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
      html.push(`<h2>${piece.text.replace(/\*/g, "")}</h2>`);
      html.push(
        missing
          ? "<p><em>That passage is not in the selected translation on this server.</em></p>"
          : body,
      );
      if (piece.join) html.push(`<p class="join"><strong><em>—${piece.join}—</em></strong></p>`);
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

function wirePreferences(prefs) {
  const form = document.getElementById("prefs-form");
  if (!form) return;
  const set = (id, value) => {
    const field = document.getElementById(id);
    if (!field) return;
    if (field.type === "checkbox") field.checked = !!value;
    else field.value = String(value);
  };
  set("bibleVersion", prefs.bibleVersion);
  set("useBCPDO", prefs.useBCPDO);
  set("prayerRite", prefs.prayerRite);
  set("prayerDayTime", prefs.prayerDayTime);
  set("prayerAll", prefs.prayerAll);
  set("lectionaryType", prefs.lectionaryType);
  set("fontSize", prefs.fontSize);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const next = {
      ...prefs,
      bibleVersion: document.getElementById("bibleVersion").value,
      useBCPDO: document.getElementById("useBCPDO").value === "true",
      prayerRite: document.getElementById("prayerRite").value === "true",
      prayerDayTime: document.getElementById("prayerDayTime").value === "true",
      prayerAll: document.getElementById("prayerAll").checked,
      lectionaryType: document.getElementById("lectionaryType").value === "true",
      fontSize: Number(document.getElementById("fontSize").value) || 14,
    };
    savePrefs(next);
    form.insertAdjacentHTML("beforeend", '<p id="prefs-saved">Saved in this browser.</p>');
  });
}

const prefs = loadPrefs();
wireChrome();
chooseOpeningSentence();
applyPrefs(prefs);
wireToday(prefs);
wireDateForm(prefs);
wireSearch(prefs);
wirePreferences(prefs);

// The back button restores this page without running the module again.
// Apply the rite saved in the meantime, and keep the sentence already chosen.
window.addEventListener("pageshow", (event) => {
  if (event.persisted) applyPrefs(loadPrefs());
});
