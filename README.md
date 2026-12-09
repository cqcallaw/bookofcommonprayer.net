# bookofcommonprayer.net

This tree is the Eleventy source for the static site. `npm run build` writes ordinary HTML, CSS, and JSON into `_site/`. The published files do not need PHP, Node, or MariaDB.

## License

The program is under the GNU General Public License, version 3 or any later version. The license text is `LICENSE`. This is the same grant as the 2013 header on the old site.

Copyright (C) 2013 Mike Seiler
Copyright (C) 2026 Caleb Callaway

The license covers the templates, scripts, styling, and markup written for this site.

These parts are outside that grant:

- The English text of the 1979 Book of Common Prayer is in the public domain.
- Bible translations. The King James Version and the 1979 BCP Psalter are in the public domain. RSV, NRSV, and NKJV are not in this repository and are not covered.
- Spanish liturgical texts (*El Libro de Oración Común*, 1989 Church Pension Fund copyright) are not in this repository (`site/_data/*_es.json` is gitignored).
- Bootstrap 3.1.1 (including normalize.css) is under the MIT license. Font Awesome 4.6.2 is MIT for the CSS and the SIL Open Font License 1.1 for the fonts. Open Sans (`public/fonts/open-sans/`) is under the SIL Open Font License 1.1.

## Build

```sh
npm install
npm run build
npm run serve
```

`npm run serve` listens on http://127.0.0.1:8091/.

## Checks

`npm` scripts are the task runner for this project.

```sh
npm run check
npm run format
```

`npm run check` runs Biome 2.6.7. It checks formatting and the recommended lint rules for `eleventy.config.js`, the JavaScript under `site/`, and `site/assets/site.css`. `npm run format` writes the fixes Biome can apply.

Biome does not read the Nunjucks templates, the rite sources, the JSON data, or the built HTML. Those files hold the liturgy, and a formatter would rewrap it.

`.editorconfig` tells an editor to use UTF-8, LF, and two-space indents. It does not rewrite files by itself.

The `[hidden]` rule in `site/assets/site.css` keeps `!important`. Bootstrap would otherwise display those blocks. That one Biome rule is turned off in `biome.json`.

## What is generated

- Rite pages from `rites/`, with the shared header baked in.
- Static shells for each Daily Office: `/office/` (date chooser), `/office/morning/`, `/office/evening/`, `/office/noonday/`, `/office/compline/`, `/office/order-for-evening/` (An Order of Worship for the Evening), `/office/devotions/` (Daily Devotions for Individuals and Families), and `/office/readings/`. Each defaults to the visitor's local date and accepts `?date=YYYY-MM-DD` or `?YYYY-MM-DD` for any date. Legacy `/office/today/*` and `/compline/` paths redirect to the matching office.
- A Sunday lectionary page at `/lectionary/sunday/` (defaulting to the upcoming Sunday, or `?date=YYYY-MM-DD` / `?YYYY-MM-DD`) showing the Collect of the Day, readings (Revised Common Lectionary or 1979 Lectionary per preferences), and Proper Preface, plus `/lectionary/` to browse Sundays for any year.
- Collects, prefaces, canticles, the thirty-day psalter (`/psalter/` and `/psalter/schedule/`), Daily Office reference tables (`/office/references/`), and Holy Day reading pages (`/office/holy-days/` for the Daily Office and `/lectionary/holy-days/` for the Lectionary, with `/holy-days/` linking both).
- Liturgical JSON data under `_site/data/` and shared browser modules under `_site/lib/` (`calendar.js`, `liturgy.js`, `citations.js`, `books.js`).

`site/lib/calendar.js` is the church-year calendar: Easter, the Sunday table, and the daily-office id for a civil date. It follows the old `ChurchCalendar` and `DailyOffice` rules and runs directly in the browser, so there is no pre-generated date window or rolling rebuild job.

Dated office, lectionary, and psalter pages load chapter JSON files from `/bible/` in the translation saved in preferences (NRSV by default, falling back to KJV when a chapter file is absent). Book id 67 and above is read from the RSV chapter files when they are present.

`site/bible/` and `_site/` are gitignored. RSV, NRSV, and NKJV must not be committed.

## Deployment

Publish the files in `_site/`. Copy that directory to the server and point the document root at the copy. The host serves files only. It does not run PHP, Node, or MariaDB. Do not point the document root at this git checkout. The checkout is the Eleventy project (templates, rite sources, and data). The pages to publish are `_site/`.

`npm run build` writes `_site/`.

Each URL is a folder with `index.html` inside it. Apache needs `DirectoryIndex index.html`. nginx needs `try_files`. Sample vhosts are `deploy/apache.conf` and `deploy/nginx.conf`. There is no PHP and no rewrite map on the published site.

`npm run serve` is only for reading the build on this machine. It listens on http://127.0.0.1:8091/.

## Change the site

### A Bible translation

Pages embed the translation named `embedded` in `site/_data/policy.json`. The reader's default is `readerDefault` in that same file. Apocrypha (book id 67 and up) is read from `apocrypha`.

Add a display name to `site/_data/version-names.json` when a translation already has chapter files. The preferences menu is that list, plus any code that already has a directory under `site/bible/`.

A translation that is not already on disk is a row in `site/_data/extra-translations.json` and one JSON file per chapter at `site/bible/CODE/bookId/chapter.json`:

```json
{"verses":[{"verse":1,"text":"..."}]}
```

Codes listed under `copyrighted` in `policy.json` stay out of git. `site/bible/` is gitignored as a whole.

### The look of a page

The header, footer, and menu are `site/_includes/layout.njk`. Menu entries come from `site/_data/catalog.json`. Site styling is `site/assets/site.css` on top of Bootstrap 3.1.1 and Font Awesome 4.6.2. Each page ends with a link back to the top.

Morning and evening wording is `site/_includes/office.njk`, `site/_includes/rite-ii.njk`, and `site/_includes/rite-i.njk`. Each office is its own page. Sunday headings are `site/_includes/lectionary.njk`. Lesson lookup and the canticle tables for both rites live in `site/lib/liturgy.js`.

### Offices and other languages

`site/_data/catalog.json` lists the offices and menu structure. An office entry with an `href` appears in the Daily Offices menu. Noonday is `/office/noonday/` (accepting `?date=YYYY-MM-DD`), from `site/_includes/noonday.njk`. The page keeps the three scripture sentences and, when scripts run, shows one of them. The four collects stay printed, with "or this" between them. The Collect of the Day follows, in the rite selected in preferences.

Compline is `/office/compline/` (accepting `?date=YYYY-MM-DD`), from `site/_includes/compline.njk`; `/compline/` redirects there. The page keeps the four scripture sentences and, when scripts run, shows one of them. The four night collects stay printed, and both added prayers stay printed. The Saturday collect is added on Saturday. Alleluia after the Gloria is omitted from Ash Wednesday through Holy Saturday. From Easter Day through the Day of Pentecost, the Song of Simeon antiphon adds "Alleluia, alleluia, alleluia."

## Not in this build

Spanish liturgical texts (*El Libro de Oración Común*) are omitted from this repository pending copyright permission. Morning and Evening Prayer are separate pages. Each is Rite II unless the preference is Rite I. Both rites are in the same page. Each keeps every opening sentence, weekday collect, prayer for mission, closing sentence, and ordinary-time invitatory antiphon, and, when scripts run, shows one of each, chosen on each load. Seasonal and feast invitatory antiphons follow the liturgical date. Sunday, Friday, and Saturday keep their single appointed collect. Canticle rotation follows that rite's table when all readings are shown; the evening default is the Song of Mary or the Song of Simeon. Church-year dates are computed live in the browser by `site/lib/calendar.js`.
