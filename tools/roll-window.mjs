#!/usr/bin/env node
// Rebuild site/_data/days.json for a rolling window.
//
//   node tools/roll-window.mjs
//   node tools/roll-window.mjs --check
//   node tools/roll-window.mjs --build
//
// The calendar is site/lib/calendar.js. A date already in the index is kept.
// The calendar reads the clock while it builds a year, so computing the same
// civil date on a later day can store a different season. Keeping the stored
// row leaves a published office where it is. Only a date that is not in the
// index yet is computed.
//
// Twice a year is enough. The far edge is still nine and a half years out
// the day before the next run. Example, 06:00 UTC on 1 January and 1 July,
// from the repository root:
//
//   0 6 1 1,7 * cd /path/to/bookofcommonprayer.net && node tools/roll-window.mjs --build
//
// This does not commit and does not deploy. Copy _site with deletion, or
// years that have fallen out of the window stay on the server.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { dayRecord } from "../site/lib/calendar.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const daysPath = join(root, "site/_data/days.json");
const DAY = 86400000;

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(2);
}

let check = false;
let build = false;
let years = 10;
let from = null;
let through = null;
for (const arg of process.argv.slice(2)) {
  if (arg === "--check") check = true;
  else if (arg === "--build") build = true;
  else if (/^--years=\d+$/.test(arg)) years = Number(arg.slice("--years=".length));
  else if (/^--from=\d{4}-\d{2}-\d{2}$/.test(arg)) from = arg.slice("--from=".length);
  else if (/^--through=\d{4}-\d{2}-\d{2}$/.test(arg)) through = arg.slice("--through=".length);
  else fail(`Unknown argument: ${arg}`);
}

if ((from == null) !== (through == null)) fail("Pass both --from and --through, or neither.");

function midnight(ms) {
  const date = new Date(ms);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function addYears(ms, count) {
  const date = new Date(ms);
  return Date.UTC(date.getUTCFullYear() + count, date.getUTCMonth(), date.getUTCDate());
}

function iso(ms) {
  const date = new Date(ms);
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${date.getUTCFullYear()}-${month}-${day}`;
}

function parseIso(text) {
  const [year, month, day] = text.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

const now = Date.now();
let start;
let end;
if (from != null) {
  start = parseIso(from);
  end = parseIso(through);
} else {
  const today = midnight(now);
  start = addYears(today, -years);
  end = addYears(today, years);
  start -= new Date(start).getUTCDay() * DAY;
  end += (6 - new Date(end).getUTCDay()) * DAY;
}
if (start > end) fail("The window starts after it ends.");

const days = [];
for (let cursor = start; cursor <= end; cursor += DAY) {
  days.push(dayRecord(iso(cursor), now));
}

const byDate = new Map();
if (existsSync(daysPath)) {
  const existing = JSON.parse(readFileSync(daysPath, "utf8"));
  if (!Array.isArray(existing)) {
    process.stderr.write("The current index is not a JSON list.\n");
    process.exit(1);
  }
  for (const row of existing) byDate.set(row.date, row);
}

let kept = 0;
let differ = 0;
const merged = [];
for (const row of days) {
  const stored = byDate.get(row.date);
  if (stored) {
    kept += 1;
    if (JSON.stringify(stored) !== JSON.stringify(row)) differ += 1;
    merged.push(stored);
  } else {
    merged.push(row);
  }
}

const drop = byDate.size - kept;
const add = merged.length - kept;
process.stdout.write(
  `${iso(start)} through ${iso(end)} (${merged.length} days, keep ${kept}, add ${add}, drop ${drop})\n`,
);
if (differ > 0) {
  process.stdout.write(
    `${differ} kept days would differ if recomputed. They are left as stored.\n`,
  );
}

if (check) process.exit(0);

writeFileSync(daysPath, `${JSON.stringify(merged)}\n`);
process.stdout.write(`wrote ${daysPath}\n`);

if (build) {
  const result = spawnSync("npm", ["run", "build"], { cwd: root, stdio: "inherit" });
  process.exit(result.status ?? 1);
}
