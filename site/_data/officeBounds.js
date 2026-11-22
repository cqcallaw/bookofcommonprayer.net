import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const days = JSON.parse(
  readFileSync(fileURLToPath(new URL("./days.json", import.meta.url)), "utf8"),
);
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

function label(iso) {
  const [year, month, day] = iso.split("-");
  return `${Number(day)} ${months[Number(month) - 1]} ${year}`;
}

let start = days[0].date;
let end = days[0].date;
for (const day of days) {
  if (day.date < start) start = day.date;
  if (day.date > end) end = day.date;
}

export default {
  start,
  end,
  startLabel: label(start),
  endLabel: label(end),
};
