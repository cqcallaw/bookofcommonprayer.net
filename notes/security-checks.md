# Security checks for the finished site

Written 2026-11-11 from the review of the current PHP app. Check these against the site that actually goes live, including a replacement that no longer uses this code. "Fixed" includes "this piece no longer exists."

Do not put the production database password, Bible dumps, or exploit material in this file.

## Runtime

- The live host runs a PHP release that still receives security fixes, at or above the patch level that fixes CVE-2026-109618 and CVE-2026-109619. As of this note that means PHP 8.4.27, 8.3.36, or 8.2.35, with 8.4 preferred. PHP 8.2 security support ends 2026-12-31.
- The production `.htaccess` handler is not `application/x-httpd-ea-php74`. The handler and the host PHP change in the same deploy. This tree uses `#[\AllowDynamicProperties]` and will not parse on PHP 7.4.
- If the finished site is static files, PHP is absent and this group is satisfied.

## Errors and headers

- A normal page, a missing page, and a bad API request show no PHP warning, stack trace, filesystem path, SQL text, or database name.
- Production does not set `display_errors` from `E_ALL`. `index.php` today does `ini_set("display_errors", ERROR_SET)`, and the downloaded config sets `ERROR_SET` to `E_ALL`, which turns display on.
- If PHP remains, PDO uses `PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION`. The current code sets `PDO::ATTR_ERRMODE => true` (warnings) and uses `PDO::ERRMODE_EXCEPTION` as an attribute name, which does not enable exceptions. Exception text is not returned in the response. `Preface.php` catches the wrong class and returns `$e->getMessage()`.
- Responses include `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, a frame policy (`X-Frame-Options` or CSP `frame-ancestors`), and a Content-Security-Policy that matches how the pages actually load scripts.
- Check with a browser and with a request that sends no `Accept` header. On the local PHP 8.4 app, a missing `Accept` header prints a deprecation and the path to `Request.php`.

## HTTPS

- `https://bookofcommonprayer.net/...` redirects once to `https://www.bookofcommonprayer.net/...` and never to `http://www...`. The current apex rule hardcodes `http://www.bookofcommonprayer.net`.
- The HTTPS rule does not copy the request `Host` header into the redirect target.
- An HTTP request ends on HTTPS before any page or cookie is set.

## Files the web server must not serve

Request each of these. The response must not be the file's contents, a stack trace, or a directory listing.

- `system/cfg/config.php` and `system/cfg/config.example.php`
- `vendor/` (including `vendor/composer/installed.json` and `vendor/BCP/Parser.php`)
- `controllers/`
- any `.phtml` under `public/views/`
- `docker/`, `orig/`, `.git/`
- `api/*.php` entered as real files, such as `api/search.php` and `api/daily_office.php`. Today those run outside the front controller. `api/search.php` prints a fatal error and an absolute path when display_errors is on. Routed POSTs to `/api/daily_office` may still exist until the API is removed.
- `bugsnag/` (PHP files, `composer.json`, and `ARCHITECTURE.md` are readable on the local app today)
- backup names such as `.htaccess_old`, editor swaps, and `config.php~`

The production database password stays only in the untracked config. RSV, NRSV, and NKJV texts stay off any public repository.

## Cookies and sessions

- If a session cookie remains, it is `Secure`, `HttpOnly`, and `SameSite=Lax` (or stricter). Today `session_start()` sets `PHPSESSID` with only `path=/`.
- No session cookie is also a pass, once nothing reads `$_SESSION`. Nothing sets `$_SESSION["isAuthenticated"]` today. The login link in `vendor/nav_bar/nav_bar.php` never renders.
- Preference cookies hold rite, office, lectionary, translation, language, and timezone. They must not hold secrets. They are set from JavaScript today, so they cannot be `HttpOnly`.

## Data access

There is no `INSERT`, `UPDATE`, or `DELETE` in the PHP. Confirm the finished site still has no visitor-writable store and no admin login hidden in the tree.

If the PHP query code remains:

- `Collects.php` and `Prefaces.php` may append `_contemporary` only for an exact `C`.
- Lectionary table names stay an exact choice between the 1979 and RCL tables.
- Verse queries keep bound parameters for version, book, chapter, and verse.
- `Preface.php` stops pasting `collects.pref_id` into `IN (...)`. Bind each id.
- `DailyOfficeReferences.php` stops pasting `yearNo`, `p_prop`, and `t_prop` into SQL. Those values are computed today (`1`/`2` and a proper number, and only for ids `P` and `T`), not taken from the request body.
- `PsalmParser::parseCanticle` is deleted or rewritten. It calls `mysql_query`, which PHP 7 removed, and nothing constructs `PsalmParser` or `BCPPsalmParser`.

`Request.php` must not print the request path into HTML. A quote in the query string is echoed today. Browsers percent-encode `<` and `"` and the current code does not decode them.

## Front-end copies

These versions are loaded by `public/themes/bcp/header.php`: AngularJS 1.5.5, jQuery 2.2.3, Bootstrap 3.1.1. Guzzle 6.3.0, psr7 1.4.2, and Bugsnag 3.8.1 are in `vendor/`. Bugsnag is commented out in `index.php` and the key there is the placeholder `BUGSNAG_API_KEY`.

The finished site either no longer ships these or runs maintained releases. Prayer text goes through `ng-bind-html` today. The filters do not mark HTML as trusted, and the text comes from the database. Confirm a replacement does not treat visitor input as HTML.

## Done when

A dated pass through this list is written under a `## Checks` heading below, with the host, the revision, and any item left open.

## Checks

### 2026-12-08 — Pre-cutover audit (local static build, branch `static-rewrite`)

- **Host**: Local Eleventy build (`_site/`, not yet deployed to production).
- **Revision**: `static-rewrite` (initial static release).
- **Runtime**: Pass — static HTML/CSS/JS/JSON only; PHP, MariaDB, Composer, and `vendor/` are absent from `_site/`. Zero `<?php` tags in built HTML.
- **Errors and headers**:
  - PHP warnings/traces and `display_errors`: Pass (no PHP; custom `/404.html` wired into `deploy/apache.conf` and `deploy/nginx.conf`).
  - CSP and third-party scripts: Pass — pre-paint preference loader moved to external `/assets/prefs-init.js`, Google Analytics removed (optional empty hook in `site/_includes/analytics.njk`), zero inline executable `<script>` blocks, zero inline event handlers, zero inline `<style>` tags.
  - Security headers (`Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, strict first-party `Content-Security-Policy` with `frame-ancestors 'none'`): Added to `deploy/apache.conf` and `deploy/nginx.conf`. **Open for cutover**: verify headers and missing-`Accept` request against the live server.
- **HTTPS**: Hardcoded single-hop `http://` and apex `https://bookofcommonprayer.net` → `https://www.bookofcommonprayer.net` 301 redirects added to `deploy/apache.conf` and `deploy/nginx.conf` (never echoing `Host`). **Open for cutover**: verify live TLS certs and redirects against `bookofcommonprayer.net` and `www.bookofcommonprayer.net`.
- **Files the web server must not serve**: Pass in `_site/` — none of `system/`, `vendor/`, `controllers/`, `public/views/*.phtml`, `docker/`, `orig/`, `.git/`, `api/*.php`, `bugsnag/`, or backup files are emitted; `site/bible/` and `orig/` stay gitignored; dotfiles blocked in both deploy configs. **Open for cutover**: confirm the live document root contains only `_site/` with no legacy PHP files left behind.
- **Cookies and sessions**: Pass — no server sessions or `PHPSESSID` cookies. Preferences live in `localStorage` (`bcp.prefs`) and hold no secrets.
- **Data access & client DOM sinks**: Pass — read-only static site with no database or admin login. All dynamic `innerHTML` paths escape untrusted strings via `escapeHtml()`, `loadChapter()` validates `version` (`/^[A-Za-z0-9_-]+$/`) and integer `bookId`/`chapter`, and external `target="_blank"` links carry `rel="noopener"`.
- **Front-end copies**: Pass — AngularJS 1.5.5, jQuery 2.2.3, Bootstrap JS, Guzzle, Bugsnag, and proprietary Z-Theme CSS are removed. Ships only Bootstrap 3.1.1 CSS (MIT), Font Awesome 4.6.2 (MIT/OFL-1.1), self-hosted Open Sans (OFL-1.1), and first-party ES modules. `npm audit --omit=dev` reports 0 vulnerabilities.

### 2026-12-10 — Production cutover verification (`https://www.bookofcommonprayer.net`)

- **Host**: `https://www.bookofcommonprayer.net` (DigitalOcean Droplet, Ubuntu 26.04.1 LTS, `165.232.158.28` / `2604:a880:4:1d0:0:4:283:3000`, Nginx 1.28.3, UFW allowing only 22/80/443, SSH key-only with `PermitRootLogin prohibit-password`, `unattended-upgrades` active).
- **Revision**: `master` (`a5db285`).
- **Runtime**: Pass — pure static files served from `/var/www/bookofcommonprayer.net` (synced from `_site/` only); PHP, MariaDB, Node, and legacy webroot files are absent.
- **Errors and headers**: Pass — verified via `curl` against live production:
  - HTTP/2, `Server: nginx` (version hidden), `gzip` compression, and `Cache-Control: max-age=2592000` on `/bible/`.
  - All five security headers present on HTML and asset responses: `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and strict first-party `Content-Security-Policy` (`frame-ancestors 'none'`).
  - Missing pages return `404` with custom `/404.html`; requests omitting the `Accept` header return `200 OK` with no warnings or paths.
- **HTTPS**: Pass — ECDSA Let's Encrypt cert valid through `2027-03-10` covering `bookofcommonprayer.net` and `www.bookofcommonprayer.net`; `certbot renew --dry-run` passed with `systemctl reload nginx` deploy hook and `certbot.timer` enabled. Single-hop `301` redirects verified from `http://bookofcommonprayer.net/`, `http://www.bookofcommonprayer.net/...`, and `https://bookofcommonprayer.net/...` (with HSTS) to `https://www.bookofcommonprayer.net/...`; spoofed `Host: evil.example` is never echoed.
- **Files the web server must not serve**: Pass — verified `404` on `/system/cfg/config.php`, `/vendor/composer/installed.json`, `/controllers/`, `/api/search.php`, and `/bugsnag/`; `403` on `/.git/config` and `/.htaccess_old`.
- **Cookies, sessions, data access, front-end copies**: Pass (unchanged from 2026-12-08 audit).
- **Open items**: None.
