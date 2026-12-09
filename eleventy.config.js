import { readFileSync, rmSync } from "node:fs";
import {
  renderCanticles,
  renderCollects,
  renderDailyOfficeHolyDays,
  renderHolyDays,
  renderLectionaryHolyDays,
  renderPrefaces,
  renderPsalter,
} from "./site/lib/render.js";

const psalterIndex = JSON.parse(
  readFileSync(new URL("./site/_data/psalter_index.json", import.meta.url), "utf8"),
);

export default function (eleventyConfig) {
  eleventyConfig.on("eleventy.before", ({ dir, runMode }) => {
    if (runMode === "build") {
      rmSync(dir.output, { recursive: true, force: true });
    }
  });
  eleventyConfig.ignores.add("site/bible/**");
  eleventyConfig.addPassthroughCopy({ "site/bible": "bible" });
  eleventyConfig.addPassthroughCopy({ "site/assets": "assets" });
  eleventyConfig.addPassthroughCopy({ "site/lib/books.js": "lib/books.js" });
  eleventyConfig.addPassthroughCopy({ "site/lib/calendar.js": "lib/calendar.js" });
  eleventyConfig.addPassthroughCopy({ "site/lib/citations.js": "lib/citations.js" });
  eleventyConfig.addPassthroughCopy({ "site/lib/liturgy.js": "lib/liturgy.js" });
  eleventyConfig.addPassthroughCopy({ "site/lib/psalm-titles.js": "lib/psalm-titles.js" });
  eleventyConfig.addPassthroughCopy({
    "site/_data/books.json": "data/books.json",
    "site/_data/canticles.json": "data/canticles.json",
    "site/_data/collects.json": "data/collects.json",
    "site/_data/collects_contemporary.json": "data/collects_contemporary.json",
    "site/_data/daily_office.json": "data/daily_office.json",
    "site/_data/holy_days_daily_office.json": "data/holy_days_daily_office.json",
    "site/_data/holy_days_lectionary.json": "data/holy_days_lectionary.json",
    "site/_data/prefaces.json": "data/prefaces.json",
    "site/_data/prefaces_contemporary.json": "data/prefaces_contemporary.json",
    "site/_data/psalter_index.json": "data/psalter_index.json",
    "site/_data/rcl_holy_days_lectionary.json": "data/rcl_holy_days_lectionary.json",
    "site/_data/rcl_sunday_lectionary.json": "data/rcl_sunday_lectionary.json",
    "site/_data/sunday_lectionary.json": "data/sunday_lectionary.json",
  });
  // CSS, fonts, and images linked from the layout. Rite sources live in rites/ and are not copied.
  eleventyConfig.addPassthroughCopy("public");
  eleventyConfig.addPassthroughCopy("favicon.ico");
  eleventyConfig.addPassthroughCopy("robots.txt");

  eleventyConfig.addFilter("buildYear", () => String(new Date().getFullYear()));
  eleventyConfig.addFilter("json", (value) => JSON.stringify(value));
  eleventyConfig.addFilter("collectsHtml", (which) => renderCollects(which));
  eleventyConfig.addFilter("canticlesHtml", () => renderCanticles());
  eleventyConfig.addFilter("prefacesHtml", (which) => renderPrefaces(which));
  eleventyConfig.addFilter("psalterHtml", () => renderPsalter(psalterIndex));
  eleventyConfig.addFilter("holyDaysHtml", () => renderHolyDays());
  eleventyConfig.addFilter("dailyOfficeHolyDaysHtml", () => renderDailyOfficeHolyDays());
  eleventyConfig.addFilter("lectionaryHolyDaysHtml", () => renderLectionaryHolyDays());

  return {
    dir: {
      input: "site",
      output: "_site",
      includes: "_includes",
      data: "_data",
    },
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
  };
}
