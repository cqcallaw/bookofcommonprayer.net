// Church year for one civil date. Port of ChurchCalendar, DailyOffice, and the
// Sunday-name table, including Lichtenberg's Easter calculation. Resolves each
// civil date against itself so results do not depend on the wall clock.

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = [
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

const PROPER_ANCHORS = {
  1: "5-11",
  2: "5-18",
  3: "5-25",
  4: "6-1",
  5: "6-8",
  6: "6-15",
  7: "6-22",
  8: "6-29",
  9: "7-6",
  10: "7-13",
  11: "7-20",
  12: "7-27",
  13: "8-3",
  14: "8-10",
  15: "8-17",
  16: "8-24",
  17: "8-31",
  18: "9-7",
  19: "9-14",
  20: "9-21",
  21: "9-28",
  22: "10-5",
  23: "10-12",
  24: "10-19",
  25: "10-26",
  26: "11-2",
  27: "11-9",
  28: "11-16",
  29: "11-23",
};

function trunc(value) {
  return Math.trunc(Number(value));
}

function mktime(month, day, year) {
  return Date.UTC(Number(year), Number(month) - 1, Number(day));
}

function civil(ms) {
  const date = new Date(ms);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  const start = Date.UTC(year, 0, 1);
  return {
    Y: year,
    m: month + 1,
    d: day,
    j: day,
    n: month + 1,
    w: date.getUTCDay(),
    z: Math.floor((ms - start) / 86400000),
    l: WEEKDAYS[date.getUTCDay()],
    F: MONTHS[month],
  };
}

function sundayKey(ms) {
  const part = civil(ms);
  return `${part.l}, ${part.F}-${String(part.d).padStart(2, "0")}-${part.Y}`;
}

function keyOn(month, day, year) {
  return sundayKey(mktime(month, day, year));
}

function asNumber(value) {
  if (value == null || value === "") return 0;
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function isNumeric(value) {
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value !== "string" || value.trim() === "") return false;
  return Number.isFinite(Number(value));
}

// March day-of-month of Easter Sunday, overflowing into April the way mktime does.
// Dr. Heiner Lichtenberg's integer algorithm.
function easterOs(year) {
  const k = trunc(year / 100);
  const m = 15 + trunc((3 * k + 3) / 4) - trunc((8 * k + 13) / 25);
  const s = 2 - trunc((3 * k + 3) / 4);
  const a = year % 19;
  const d = (19 * a + m) % 30;
  const r = trunc(d / 29) + (trunc(d / 28) - trunc(d / 29)) * trunc(a / 11);
  const og = 21 + d - r;
  const sz = 7 - ((year + trunc(year / 4) + s) % 7);
  const oe = 7 - ((og - sz) % 7);
  return og + oe;
}

function ordinaryDetails(language) {
  const name = language === "EN" ? "Sunday in Ordinary Time" : "Domingo Ordinario";
  const rows = {};
  for (let i = 1; i <= 28; i += 1) {
    rows[String(i)] = { color: "green", name, id: String(i) };
  }
  rows["29"] = {
    color: "white",
    name: language === "EN" ? "The Feast of Christ the King" : "Fiesta de Cristo Rey",
    id: "29",
  };
  // The table the API shipped has these four ids crossed.
  rows["6"].id = "5";
  rows["5"].id = "6";
  rows["22"].id = "21";
  rows["21"].id = "22";
  return rows;
}

function feastDetails(language) {
  const en = language === "EN";
  return {
    "1A": {
      color: "blue",
      name: en ? "First Sunday of Advent" : "Primer Domingo de Adviento",
      id: "1A",
    },
    "2A": {
      color: "blue",
      name: en ? "Second Sunday of Advent" : "Segundo Domingo de Adviento",
      id: "2A",
    },
    "3A": {
      color: "rose",
      name: en ? "Third Sunday of Advent" : "Tercer Domingo de Adviento",
      id: "3A",
    },
    "4A": {
      color: "blue",
      name: en ? "Fourth Sunday of Advent" : "Cuarto Domingo de Adviento",
      id: "4A",
    },
    "12-24": { color: "white", name: en ? "Christmas Eve" : "Víspera de Navidad", id: "12-24" },
    CM: { color: "white", name: en ? "Christmas Day" : "Natividad de Nuestro Señor", id: "CM" },
    CMII: { color: "white", name: en ? "Christmas Day" : "Natividad de Nuestro Señor", id: "CMII" },
    CMIII: {
      color: "white",
      name: en ? "Christmas Day" : "Natividad de Nuestro Señor",
      id: "CMIII",
    },
    STST: { color: "red", name: en ? "Saint Stephen" : "San Esteban", id: "STST" },
    STJE: { color: "white", name: en ? "Saint John" : "San Juan", id: "STJE" },
    HI: { color: "red", name: en ? "The Holy Innocents" : "Los Santos Inocentes", id: "HI" },
    "12-29": { color: "white", name: en ? "December 29" : "29 de diciembre", id: "12-29" },
    "12-30": { color: "white", name: en ? "December 30" : "30 de diciembre", id: "12-30" },
    "12-31": { color: "white", name: en ? "December 31" : "31 de diciembre", id: "12-31" },
    "1C": {
      color: "white",
      name: en ? "First Sunday after Christmas" : "Primer Domingo después del Día de Navidad",
      id: "1C",
    },
    "2C": {
      color: "white",
      name: en ? "Second Sunday after Christmas" : "Segundo Domingo después del Día de Navidad",
      id: "2C",
    },
    HN: {
      color: "white",
      name: en ? "The Holy Name of Jesus" : "El Santo Nombre de Jesús",
      id: "HN",
    },
    "1-2": { color: "white", name: en ? "January 2" : "2 de enero", id: "1-2" },
    "1-3": { color: "white", name: en ? "January 3" : "3 de enero", id: "1-3" },
    "1-4": { color: "white", name: en ? "January 4" : "4 de enero", id: "1-4" },
    "1-5": { color: "white", name: en ? "January 5" : "5 de enero", id: "1-5" },
    E: { color: "white", name: en ? "The Epiphany of Christ" : "La Epifanía", id: "E" },
    "1-7": { color: "white", name: en ? "January 7th" : "Enero 7th", id: "1-7" },
    "1-8": { color: "white", name: en ? "January 8th" : "Enero 8th", id: "1-8" },
    "1-9": { color: "white", name: en ? "January 9th" : "Enero 9th", id: "1-9" },
    "1-10": { color: "white", name: en ? "January 10th" : "Enero 10th", id: "1-10" },
    "1-11": { color: "white", name: en ? "January 11th" : "Enero 11th", id: "1-11" },
    "1-12": { color: "white", name: en ? "January 12th" : "Enero 12th", id: "1-12" },
    "1E": {
      color: "green",
      name: en
        ? "First Sunday after the Epiphany: The Baptism of Christ"
        : "Primer Domingo después de la Epifanía:\nBautismo de Nuestro Señor",
      id: "1E",
    },
    "2E": {
      color: "green",
      name: en ? "Second Sunday after the Epiphany" : "Segundo Domingo después de la Epifanía",
      id: "2E",
    },
    "3E": {
      color: "green",
      name: en ? "Third Sunday after the Epiphany" : "Tercer Domingo después de la Epifanía",
      id: "3E",
    },
    "4E": {
      color: "green",
      name: en ? "Fourth Sunday after the Epiphany" : "Cuarto Domingo después de la Epifanía",
      id: "4E",
    },
    "5E": {
      color: "green",
      name: en ? "Fifth Sunday after the Epiphany" : "Quinto Domingo después de la Epifanía",
      id: "5E",
    },
    "6E": {
      color: "green",
      name: en ? "Sixth Sunday after the Epiphany" : "Sexto Domingo después de la Epifanía",
      id: "6E",
    },
    "7E": {
      color: "green",
      name: en ? "Seventh Sunday after the Epiphany" : "Séptimo Domingo después de la Epifanía",
      id: "7E",
    },
    "8E": {
      color: "green",
      name: en ? "Eighth Sunday after the Epiphany" : "Octavo Domingo después de la Epifanía",
      id: "8E",
    },
    LE: {
      color: "green",
      name: en ? "Last Sunday after the Epiphany" : "Ultimo Domingo después de la Epifanía",
      id: "LE",
    },
    AW: { color: "purple", name: en ? "Ash Wednesday" : "Miércoles de Ceniza", id: "AW" },
    "1L": {
      color: "purple",
      name: en ? "First Sunday in Lent" : "Primer Domingo en Cuaresmat",
      id: "1L",
    },
    "2L": {
      color: "purple",
      name: en ? "Second Sunday in Lent" : "Segundo Domingo en Cuaresma",
      id: "2L",
    },
    "3L": {
      color: "purple",
      name: en ? "Third Sunday in Lent" : "Tercer Domingo en Cuaresma",
      id: "3L",
    },
    "4L": {
      color: "rose",
      name: en ? "Fourth Sunday in Lent: Laetare Sunday" : "Cuarto Domingo en Cuaresma: Laetare",
      id: "4L",
    },
    "5L": {
      color: "purple",
      name: en ? "Fifth Sunday in Lent" : "Quinto Domingo en Cuaresma",
      id: "5L",
    },
    PS: {
      color: "passion",
      name: en ? "Palm Sunday: The Passion of Christ" : "Domingo de Pasión: Domingo de Ramos",
      id: "PS",
    },
    "PS-1": { color: "passion", name: en ? "Monday in Passion Week" : "Lunes Santo", id: "PS-1" },
    "PS-2": { color: "passion", name: en ? "Tuesday in Passion Week" : "Martes Santo", id: "PS-2" },
    "PS-3": {
      color: "passion",
      name: en ? "Wednesday in Passion Week" : "Miércoles Santo",
      id: "PS-3",
    },
    "PS-4": {
      color: "passion",
      name: en ? "Thursday in Passion Week" : "Jueves Santo",
      id: "PS-4",
    },
    "PS-5": { color: "passion", name: en ? "Good Friday" : "Viernes Santo", id: "PS-5" },
    "PS-6": { color: "passion", name: en ? "Holy Saturday" : "Sábado Santo", id: "PS-6" },
    R: {
      color: "white",
      name: en ? "Easter Day: The Resurrection of Christ" : "Día de Pascua",
      id: "R",
    },
    "R-1": { color: "white", name: en ? "Monday in Easter Week" : "Lunes de Pascua", id: "R-1" },
    "R-2": { color: "white", name: en ? "Tuesday in Easter Week" : "Martes de Pascua", id: "R-2" },
    "R-3": {
      color: "white",
      name: en ? "Wednesday in Easter Week" : "Miércoles de Pascua",
      id: "R-3",
    },
    "R-4": { color: "white", name: en ? "Thursday in Easter Week" : "Jueves de Pascua", id: "R-4" },
    "R-5": { color: "white", name: en ? "Friday in Easter Week" : "Viernes de Pascua", id: "R-5" },
    "R-6": { color: "white", name: en ? "Saturday in Easter Week" : "Sábado de Pascua", id: "R-6" },
    "2R": {
      color: "white",
      name: en ? "Second Sunday in Easter" : "Segundo Domingo de Pascua",
      id: "2R",
    },
    "3R": {
      color: "white",
      name: en ? "Third Sunday in Easter" : "Tercer Domingo de Pascua",
      id: "3R",
    },
    "4R": {
      color: "white",
      name: en ? "Fourth Sunday in Easter" : "Cuarto Domingo de Pascua",
      id: "4R",
    },
    "5R": {
      color: "white",
      name: en ? "Fifth Sunday in Easter" : "Quinto Domingo de Pascua",
      id: "5R",
    },
    "6R": {
      color: "white",
      name: en ? "Sixth Sunday in Easter" : "Sexto Domingo de Pascua",
      id: "6R",
    },
    AD: { color: "white", name: en ? "The Ascension of Christ" : "Día de la Ascensión", id: "AD" },
    "7R": {
      color: "white",
      name: en ? "Seventh Sunday in Easter" : "Séptimo Domingo de Pascua",
      id: "7R",
    },
    P: { color: "red", name: en ? "The Day of Pentecost" : "Día de Pentecostés", id: "P" },
    T: { color: "white", name: en ? "Trinity Sunday" : "Domingo de Trinidad", id: "T" },
  };
}

let detailsEn;
let detailsEs;

function sundayDetails(language) {
  if (language === "EN") {
    if (!detailsEn) detailsEn = { ...feastDetails("EN"), ...ordinaryDetails("EN") };
    return detailsEn;
  }
  if (!detailsEs) detailsEs = { ...feastDetails("ES"), ...ordinaryDetails("ES") };
  return detailsEs;
}

function copyDetail(row) {
  if (!row) return null;
  return { color: row.color, name: row.name, id: row.id };
}

class ChurchCalendar {
  constructor(kind, year, timezoneOffset, zday, nowMs) {
    this.sundays = {};
    this.current_season = null;
    this.current_sunday = null;
    this.monday_before_one_advent_zday = null;
    this.one_advent_next_zday = null;
    this.one_advent_zday = null;
    this.pentecost_proper = null;
    this.trinity_proper = null;
    this.lectionary_year = null;
    this.cs_1_day = null;
    this.cs_1_year = null;
    this.cs_2_day = null;
    this.cs_2_dow = null;
    this.hn_year = null;
    this.four_advent = null;
    this.today_dow = null;
    this.pentecost = null;
    this.trinity_sun = null;
    this._now = nowMs;
    this._construct(kind, year, timezoneOffset, zday);
  }

  // A second entry does not put the property defaults back. monday_before and
  // one_advent_next stay at the values the first pass stored until this pass
  // reaches the point where it computes them again.
  _construct(kind, year, timezoneOffset, zday) {
    this.isLectionary = kind === "lectionary";
    this.timezone_offset = timezoneOffset;
    this.time_adjust = this._now + trunc(timezoneOffset ?? 0) * 3600 * 1000;
    const clock = civil(this.time_adjust);
    this.year = year != null ? Number(year) : clock.Y;
    this.today_zday = zday != null ? Number(zday) : clock.z;
    this.findEaster();
  }

  put(month, day, year, id) {
    if (this.sundays == null) this.sundays = {};
    this.sundays[keyOn(month, day, year)] = id;
  }

  findEaster() {
    const clock = civil(this.time_adjust);
    const todayYear = clock.Y;
    this.today_dow = clock.w;
    this.advent_year = this.year - 1;
    const mod = this.advent_year % 3;
    if (mod === 0) this.lectionary_year = "A";
    else if (mod === 1) this.lectionary_year = "B";
    else if (mod === 2) this.lectionary_year = "C";
    this.next_year = this.year + 1;

    const os = easterOs(this.year);
    this.hn_year = civil(mktime(1, 1, this.year)).Y;
    this.put(3, os, this.year, "R");
    this.put(3, os - 49, this.year, "LE");
    this.put(3, os - 46, this.year, "AW");
    this.put(3, os - 42, this.year, "1L");
    this.put(3, os + 39, this.year, "AD");
    this.pentecost = keyOn(3, os + 49, this.year);
    this.sundays[this.pentecost] = "P";
    const pentecost = civil(mktime(3, os + 49, this.year));
    const pentecostMonth = pentecost.n;
    const pentecostDay = pentecost.j;
    this.trinity_sun = keyOn(3, os + 56, this.year);
    this.sundays[this.trinity_sun] = "T";

    const christmasDow = civil(mktime(12, 25, this.advent_year)).w;
    const epiphanyDow = civil(mktime(1, 6, this.year)).w;
    this.put(1, 6, this.year, "E");
    const eDiff = trunc(7 - epiphanyDow);
    let epiphanySun = false;
    if (eDiff === 7) {
      this.put(1, 6, this.year, "E");
      epiphanySun = true;
    }
    const daysTilSun = trunc(7 - christmasDow);
    if (daysTilSun > 0 && daysTilSun < 7) {
      this.put(12, 25, this.advent_year, "CM");
      const christmasSun1 = mktime(12, 25 + daysTilSun, this.advent_year);
      this.put(1, 1, this.year, "HN");
      this.sundays[sundayKey(christmasSun1)] = "1C";
      this.cs_1_day = civil(christmasSun1).j;
      this.cs_1_year = civil(christmasSun1).Y;
      if (!epiphanySun) {
        const christmasSun2 = mktime(12, 25 + daysTilSun + 7, this.advent_year);
        this.sundays[sundayKey(christmasSun2)] = "2C";
        this.cs_2_day = civil(christmasSun2).j;
        this.cs_2_dow = civil(christmasSun2).w;
      }
    } else if (daysTilSun === 7) {
      this.put(12, 25, this.advent_year, "CM");
      const christmasSun1 = mktime(12, 25 + daysTilSun, this.advent_year);
      this.sundays[sundayKey(christmasSun1)] = "HN";
      this.cs_1_year = civil(christmasSun1).Y;
      if (!epiphanySun) {
        const christmasSun2 = mktime(12, 25 + daysTilSun + 7, this.advent_year);
        this.sundays[sundayKey(christmasSun2)] = "2C";
      }
    }

    let diff = Math.abs(0 - christmasDow);
    if (diff === 0) diff = 7;
    this.four_advent = civil(mktime(12, 25 - diff, this.advent_year)).d;
    this.put(12, 25 - diff, this.advent_year, "4A");
    this.put(12, 25 - diff - 7, this.advent_year, "3A");
    this.put(12, 25 - diff - 14, this.advent_year, "2A");
    this.put(12, 25 - diff - 21, this.advent_year, "1A");

    let diff3 = 25 - diff - 21;
    let oneAdvMonth = 12;
    if (diff3 <= 0) {
      diff3 = 30 + diff3;
      oneAdvMonth = 11;
    }
    this.one_advent_zday = civil(mktime(oneAdvMonth, diff3, this.advent_year)).z;

    const monday = this.monday_before_one_advent_zday;
    const nextZ = this.one_advent_next_zday;
    let sundayYear = this.year;
    if (this.today_zday > 358) {
      sundayYear = this.advent_year;
    } else if (
      asNumber(this.today_zday) >= asNumber(monday) &&
      asNumber(this.today_zday) < asNumber(nextZ)
    ) {
      sundayYear = this.advent_year;
    } else if (asNumber(this.today_zday) >= asNumber(nextZ) && nextZ != null) {
      sundayYear = this.advent_year;
    }
    this.current_sunday = keyOn(clock.n, clock.j - this.today_dow, sundayYear);

    const christmasDowNext = civil(mktime(12, 25, this.year)).w;
    let diffNext = -trunc(0 - christmasDowNext);
    if (diffNext === 0) diffNext = 7;
    const fourAdventNext = civil(mktime(12, 25 - diffNext, this.year)).d;
    let diff3Next = fourAdventNext - 21;
    let oneAdvMonthNext = 12;
    if (diff3Next <= 0) {
      diff3Next = 30 + diff3Next;
      oneAdvMonthNext = 11;
    }
    const oneAdventNextZ = civil(mktime(oneAdvMonthNext, diff3Next, this.year)).z;
    this.one_advent_next_zday = oneAdventNextZ;
    this.monday_before_one_advent_zday = civil(mktime(oneAdvMonthNext, diff3Next - 6, this.year)).z;

    if (this.isLectionary) {
      if (this.today_zday >= this.monday_before_one_advent_zday && todayYear === this.year) {
        this.sundays = null;
        this._construct("lectionary", this.next_year, this.timezone_offset, null);
        return;
      }
    } else if (this.today_zday >= oneAdventNextZ && todayYear === this.year) {
      this.sundays = null;
      this._construct("daily_office", this.next_year, this.timezone_offset, null);
      return;
    }

    let stillEpiph = true;
    const lastEpiphany = keyOn(3, os - 49, this.year);
    this.put(1, 6 + eDiff, this.year, "1E");
    this.put(1, 6 + eDiff + 7, this.year, "2E");
    this.put(1, 6 + eDiff + 14, this.year, "3E");
    const fourEpiphany = keyOn(1, 6 + eDiff + 21, this.year);
    this.sundays[fourEpiphany] = "4E";
    if (fourEpiphany === lastEpiphany) stillEpiph = false;
    if (fourEpiphany !== lastEpiphany && stillEpiph) {
      this.sundays[fourEpiphany] = "4E";
    } else if (fourEpiphany === lastEpiphany) {
      this.sundays[lastEpiphany] = "LE";
      stillEpiph = false;
    }
    stillEpiph = this.keepEpiphany(
      keyOn(1, 6 + eDiff + 28, this.year),
      lastEpiphany,
      "5E",
      stillEpiph,
    );
    stillEpiph = this.keepEpiphany(
      keyOn(1, 6 + eDiff + 35, this.year),
      lastEpiphany,
      "6E",
      stillEpiph,
    );
    stillEpiph = this.keepEpiphany(
      keyOn(1, 6 + eDiff + 42, this.year),
      lastEpiphany,
      "7E",
      stillEpiph,
    );
    const eightEpiphany = keyOn(1, 6 + eDiff + 49, this.year);
    if (eightEpiphany !== lastEpiphany && stillEpiph) this.sundays[eightEpiphany] = "8E";
    if (eightEpiphany === lastEpiphany) this.sundays[lastEpiphany] = "LE";

    this.put(3, os - 35, this.year, "2L");
    this.put(3, os - 28, this.year, "3L");
    this.put(3, os - 21, this.year, "4L");
    this.put(3, os - 14, this.year, "5L");
    this.put(3, os - 7, this.year, "PS");
    this.put(3, os + 7, this.year, "2R");
    this.put(3, os + 14, this.year, "3R");
    this.put(3, os + 21, this.year, "4R");
    this.put(3, os + 28, this.year, "5R");
    this.put(3, os + 35, this.year, "6R");
    this.put(3, os + 42, this.year, "7R");

    let pentecostProper;
    let trinityProper;
    let startProper;
    let dateBuffer;
    const pentecostUtc = Date.UTC(this.year, pentecostMonth - 1, pentecostDay);
    for (const [key, properTest] of Object.entries(PROPER_ANCHORS)) {
      const [monthText, dayText] = properTest.split("-");
      const anchorUtc = Date.UTC(this.year, Number(monthText) - 1, Number(dayText));
      const startDay = Math.abs((pentecostUtc - anchorUtc) / 86400000);
      if (startDay <= 3) {
        pentecostProper = Number(key);
        this.pentecost_proper = pentecostProper;
        trinityProper = pentecostProper + 1;
        this.trinity_proper = trinityProper;
        if (this.current_sunday === this.pentecost && this.today_dow !== 0) {
          startProper = pentecostProper;
          dateBuffer = 49;
        } else if (this.current_sunday === this.trinity_sun && this.today_dow !== 0) {
          startProper = trinityProper;
          dateBuffer = 56;
        } else {
          startProper = trinityProper + 1;
          dateBuffer = 63;
        }
      }
    }

    if (startProper != null) {
      let x = dateBuffer;
      for (let i = startProper; i <= 29; i += 1) {
        const loopSunday = keyOn(3, os + x, this.year);
        if (i === pentecostProper) this.sundays[loopSunday] = "P";
        else if (i === trinityProper) this.sundays[loopSunday] = "T";
        else this.sundays[loopSunday] = String(i);
        x += 7;
      }
    }
    this.findCurrentSeason(this.current_sunday);
  }

  keepEpiphany(candidate, lastEpiphany, id, stillEpiph) {
    if (candidate !== lastEpiphany && stillEpiph) {
      this.sundays[candidate] = id;
      return stillEpiph;
    }
    if (candidate === lastEpiphany) {
      this.sundays[lastEpiphany] = "LE";
      return false;
    }
    return stillEpiph;
  }

  // Numbered propers set Regular, and 29 then replaces that with CTK.
  findCurrentSeason(currentSunday) {
    const currentId = this.sundays == null ? null : (this.sundays[currentSunday] ?? null);
    this.current_id = currentId;
    this.current_season = null;
    if (currentId === "4A" || currentId === "3A" || currentId === "2A" || currentId === "1A") {
      this.current_season = "Advent";
    }
    if (
      currentId === "CM" ||
      currentId === "CM1" ||
      currentId === "CM2" ||
      currentId === "1C" ||
      currentId === "2C" ||
      currentId === "HN" ||
      currentId === "HI" ||
      currentId === "STST" ||
      currentId === "STJE" ||
      currentId === "12-24"
    ) {
      this.current_season = "Christmas";
    }
    if (
      currentId === "E" ||
      currentId === "1E" ||
      currentId === "2E" ||
      currentId === "3E" ||
      currentId === "4E" ||
      currentId === "5E" ||
      currentId === "6E" ||
      currentId === "7E" ||
      currentId === "8E" ||
      currentId === "LE"
    ) {
      this.current_season = "Epiphany";
    }
    if (
      currentId === "1L" ||
      currentId === "2L" ||
      currentId === "3L" ||
      currentId === "4L" ||
      currentId === "5L" ||
      currentId === "6L" ||
      currentId === "7L" ||
      currentId === "8L" ||
      currentId === "9L" ||
      currentId === "PS" ||
      currentId === "PS-1" ||
      currentId === "PS-2" ||
      currentId === "PS-3" ||
      currentId === "PS-4" ||
      currentId === "PS-5" ||
      currentId === "PS-6"
    ) {
      if (
        currentId === "PS" ||
        currentId === "PS-1" ||
        currentId === "PS-2" ||
        currentId === "PS-3" ||
        currentId === "PS-4" ||
        currentId === "PS-5" ||
        currentId === "PS-6"
      ) {
        this.current_season = "Holy_Week";
      } else {
        this.current_season = "Lent";
      }
    }
    if (
      currentId === "R" ||
      currentId === "1R" ||
      currentId === "2R" ||
      currentId === "3R" ||
      currentId === "4R" ||
      currentId === "5R" ||
      currentId === "6R" ||
      currentId === "7R" ||
      currentId === "AD" ||
      currentId === "R-1" ||
      currentId === "R-2" ||
      currentId === "R-3" ||
      currentId === "R-4" ||
      currentId === "R-5" ||
      currentId === "R-6"
    ) {
      if (
        currentId === "R-1" ||
        currentId === "R-2" ||
        currentId === "R-3" ||
        currentId === "R-4" ||
        currentId === "R-5" ||
        currentId === "R-6"
      ) {
        this.current_season = "Easter_Week";
      } else {
        this.current_season = "Easter";
      }
    }
    if (currentId === "P") this.current_season = "Pentecost";
    if (currentId === "T") this.current_season = "Trinity";
    if (isNumeric(currentId)) this.current_season = "Regular";
    if (currentId === "29") this.current_season = "CTK";
  }
}

const ADVENT_DAYS = {
  18: { 0: null, 1: null, 2: null, 3: null, 4: null, 5: null, 6: "12-24" },
  19: { 0: null, 1: null, 2: null, 3: null, 4: null, 5: "12-24", 6: "CM" },
  20: { 0: null, 1: null, 2: null, 3: null, 4: "12-24", 5: "CM", 6: "STST" },
  21: { 0: null, 1: null, 2: null, 3: "12-24", 4: "CM", 5: "STST", 6: "STJE" },
  22: { 0: null, 1: null, 2: "12-24", 3: "CM", 4: "STST", 5: "STJE", 6: "HI" },
  23: { 0: null, 1: "12-24", 2: "CM", 3: "STST", 4: "STJE", 5: "HI", 6: "12-29" },
  24: { 0: "12-24", 1: "CM", 2: "STST", 3: "STJE", 4: "HI", 5: "12-29", 6: "12-30" },
};

const CHRISTMAS_DAYS = {
  0: null,
  1: "STST",
  2: "STJE",
  3: "HI",
  4: "12-29",
  5: "12-30",
  6: "12-31",
};
const HOLY_NAME_DAYS = { 0: null, 1: "1-2", 2: "1-3", 3: "1-4", 4: "1-5", 5: "E", 6: "1-7" };
const EPIPHANY_WEEK = { 0: null, 1: "1-7", 2: "1-8", 3: "1-9", 4: "1-10", 5: "1-11", 6: "1-12" };

const FIRST_CHRISTMAS = {
  26: { 0: null, 1: "STJE", 2: "HI", 3: "12-29", 4: "12-30", 5: "12-31", 6: "HN" },
  27: { 0: null, 1: "HI", 2: "12-29", 3: "12-30", 4: "12-31", 5: "HN", 6: "1-2" },
  28: { 0: null, 1: "12-29", 2: "12-30", 3: "12-31", 4: "HN", 5: "1-2", 6: "1-3" },
  29: { 0: null, 1: "12-30", 2: "12-31", 3: "HN", 4: "1-2", 5: "1-3", 6: "1-4" },
  30: { 0: null, 1: "12-31", 2: "HN", 3: "1-2", 4: "1-3", 5: "1-4", 6: "1-5" },
  31: { 0: null, 1: "HN", 2: "1-2", 3: "1-3", 4: "1-4", 5: "1-5", 6: "E" },
};

const SECOND_CHRISTMAS = {
  2: { 0: null, 1: "1-3", 2: "1-4", 3: "1-5", 4: "E", 5: "1-7", 6: "1-8" },
  3: { 0: null, 1: "1-4", 2: "1-5", 3: "E", 4: "1-7", 5: "1-8", 6: "1-9" },
  4: { 0: null, 1: "1-5", 2: "E", 3: "1-7", 4: "1-8", 5: "1-9", 6: "1-10" },
  5: { 0: null, 1: "E", 2: "1-7", 3: "1-8", 4: "1-9", 5: "1-10", 6: "1-11" },
};

function cell(table, rowKey, dow) {
  const row = table[rowKey];
  if (!row || row[dow] === undefined) return null;
  return row[dow];
}

class DailyOffice {
  constructor(calendar) {
    this.do_yearNo = null;
    this.do_id = null;
    this.do_dow = null;
    this.winter_collect = null;
    this.findDailyOffice(calendar);
  }

  findDailyOffice(calendar) {
    const mod = calendar.year % 2;
    if (mod === 0) this.do_yearNo = "2";
    else if (mod === 1) this.do_yearNo = "1";

    for (const [key, value] of Object.entries(calendar.sundays)) {
      if (calendar.current_sunday !== key) continue;
      const previousSunday = value;
      if (
        value === "CM" ||
        value === "HN" ||
        value === "4A" ||
        value === "1C" ||
        value === "2C" ||
        value === "E"
      ) {
        if (value === "4A") {
          this.do_id = cell(ADVENT_DAYS, calendar.four_advent, calendar.today_dow);
          if (this.do_id != null) this.do_dow = "null";
        }
        if (value === "CM") {
          this.do_id = CHRISTMAS_DAYS[calendar.today_dow] ?? null;
          if (this.do_id != null) this.do_dow = "null";
        }
        if (value === "HN") {
          this.do_id = HOLY_NAME_DAYS[calendar.today_dow] ?? null;
          this.do_dow = "null";
        }
        if (value === "1C") {
          this.do_id = firstSunday(calendar);
          this.do_dow = "null";
        }
        if (value === "2C") {
          this.do_id = secondSunday(calendar);
          this.do_dow = "null";
        }
        if (value === "E") {
          this.do_id = EPIPHANY_WEEK[calendar.today_dow] ?? null;
          if (this.do_id == null || this.do_id === "") this.do_id = value;
        }
      }
      if (this.do_id != null) {
        this.do_dow = "null";
      } else {
        this.do_id = value;
        this.do_dow = calendar.today_dow;
      }
      if (
        this.do_id === "12-29" ||
        this.do_id === "12-30" ||
        this.do_id === "12-31" ||
        this.do_id === "1-2" ||
        this.do_id === "1-3" ||
        this.do_id === "1-4" ||
        this.do_id === "1-5" ||
        this.do_id === "1-7" ||
        this.do_id === "1-8" ||
        this.do_id === "1-9" ||
        this.do_id === "1-10" ||
        this.do_id === "1-11" ||
        this.do_id === "1-12"
      ) {
        this.winter_collect = previousSunday;
      }
    }
  }
}

function firstSunday(calendar) {
  if (Number(calendar.cs_1_year) < Number(calendar.hn_year)) {
    return cell(FIRST_CHRISTMAS, calendar.cs_1_day, calendar.today_dow);
  }
  return null;
}

function secondSunday(calendar) {
  // An unset day compares as less than 6, then the lookup misses and returns null.
  if (asNumber(calendar.cs_2_day) < 6) {
    return cell(SECOND_CHRISTMAS, calendar.cs_2_day, calendar.today_dow);
  }
  return null;
}

function weekAfterRules(office, calendar) {
  const id = office.do_id != null ? String(office.do_id) : "";
  const sundayId = calendar.sundays?.[calendar.current_sunday] ?? "";
  let week = copyDetail(sundayDetails("EN")[id] || sundayDetails("EN")[sundayId]);
  const weekEs = copyDetail(sundayDetails("ES")[id] || sundayDetails("ES")[sundayId]);
  if (office.do_id === "LE") {
    if (Number(office.do_dow) === 3) {
      week = { color: "purple", name: "Ash Wednesday", id: "AW" };
    }
    if (Number(office.do_dow) > 3) {
      week = { color: "purple", name: "Season of Lent", id: "L" };
    }
  } else if ((office.do_id === "P" || office.do_id === "T") && Number(office.do_dow) > 0) {
    if (office.do_id === "P") office.do_id = calendar.pentecost_proper;
    if (office.do_id === "T") office.do_id = calendar.trinity_proper;
  }
  office.do_id = office.do_id != null ? String(office.do_id) : "";
  let dow = office.do_dow;
  if (dow === "null" || dow == null || dow === "" || !isNumeric(dow)) dow = null;
  else dow = String(dow);
  return { week, weekEs, dow };
}

function parseIso(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

// Resolve a civil date against its own timestamp so results are deterministic
// and independent of the wall clock.
export function resolveDay(kind, iso) {
  const stamp = parseIso(iso);
  const part = civil(stamp);
  let calendar = new ChurchCalendar(kind, part.Y, 0, null, stamp);
  if (calendar.one_advent_zday > part.z && calendar.year > part.Y) {
    calendar = new ChurchCalendar(kind, calendar.advent_year, 0, part.z, stamp);
  }
  const currentSunday = keyOn(part.n, part.j - part.w, part.Y);
  if (!Object.hasOwn(calendar.sundays, currentSunday)) {
    const nextCalendar = new ChurchCalendar(kind, part.Y + 1, 0, null, stamp);
    if (Object.hasOwn(nextCalendar.sundays, currentSunday)) {
      calendar = nextCalendar;
    }
  }
  calendar.current_sunday = currentSunday;
  calendar.today_dow = part.w;
  calendar.findCurrentSeason(currentSunday);
  const office = kind === "daily_office" ? new DailyOffice(calendar) : null;
  return { calendar, office, currentSunday, dow: part.w };
}

export function dayRecord(iso) {
  const officeDay = resolveDay("daily_office", iso);
  const ruled = weekAfterRules(officeDay.office, officeDay.calendar);
  const lectDay = resolveDay("lectionary", iso);
  const lectMap = lectDay.calendar.sundays;
  const officeMap = officeDay.calendar.sundays;
  const part = civil(parseIso(iso));
  return {
    date: iso,
    y: String(part.Y),
    m: String(part.m).padStart(2, "0"),
    d: String(part.d).padStart(2, "0"),
    dow: officeDay.dow,
    title: `${part.l}, ${part.F} ${part.j}, ${part.Y}`,
    sunday: officeDay.currentSunday,
    sundayId: Object.hasOwn(officeMap, officeDay.currentSunday)
      ? String(officeMap[officeDay.currentSunday])
      : null,
    season: officeDay.calendar.current_season,
    lectionaryYear: officeDay.calendar.lectionary_year,
    lectionaryId: Object.hasOwn(lectMap, lectDay.currentSunday)
      ? String(lectMap[lectDay.currentSunday])
      : null,
    office: {
      year: officeDay.office.do_yearNo == null ? "" : String(officeDay.office.do_yearNo),
      id: String(officeDay.office.do_id),
      dow: ruled.dow,
    },
    week: ruled.week,
    weekEs: ruled.weekEs,
  };
}
