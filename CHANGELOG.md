# Changelog

All notable changes to `@particle-academy/fancy-git-gitlab` are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

> **Pre-1.0:** breaking changes land in MINOR releases. Until 1.0 the minor
> number is not a compatibility promise — read the entry, not the version.

> This file starts here. Earlier releases predate it and were never written up;
> `git log` is the record for those. It is not backfilled rather than
> guessed-at, because a changelog that invents its own history is worse than one
> that admits where it begins.

## [Unreleased]

## [0.3.5] - 2026-12-26

### Fixed

- **`limit` is the default when it is not a number.** Text was sent as 1. It is now 30, as
  in every fancy-git adapter. A number is still held to 1 to 100.

  **What you must do:** nothing, unless you pass text as a limit.

## [0.3.4] - 2026-12-23

### Fixed

- **The LICENSE file carries the full MIT text.** It was shortened before. The licence itself is unchanged, so there is nothing to do.

## [0.3.3] - 2026-12-22

### Security

- **The token no longer appears in error messages.** An error built from
  GitLab's response body, its `Content-Type`, or a network failure carried
  whatever the server or a proxy in front of it echoed, so a server that echoed
  the request's credential put it in the `GitError` message, and from there
  into logs. fancy-git's own redaction catches `glpat-` tokens but not OAuth,
  CI job or other token shapes. The client's exact token is now scrubbed
  (`[REDACTED]`) from all of these, before the 500-character cut so no prefix
  of it survives. The same fix as the PHP twin.

  **What you must do:** upgrade. If your logs may hold such messages, rotate
  the token.
- Patch the Vite development dependency tree for GHSA-p4f5-76q4-ffq7; dev-server only; the published package is unchanged.

## 0.3.2 — 2026-11-19

### Fixed

- **A GET that answers 5xx is retried, at most twice** (`GitLabClient.GET_RETRIES`,
  100 ms then 200 ms apart), and each page of a `getAll` walk on its own. A
  single 502 from a load balancer used to fail the whole call. A POST is never
  replayed, because GitLab may already hold what the first attempt created, and
  4xx answers (including a 429) are reported at once as before. Found by the
  fancy-labs git-adapter test. Nothing to do on upgrade; a persistent 5xx still
  throws the same `GitError` with code `unknown`, just after three attempts.

### Security

- **The keyset-pagination `Link` header is parsed in linear time.** 0.3.0 and
  0.3.1 (both released) matched it with a backtracking regex that took 5.5 s on
  a 100,000-character header of `<`, and the header comes from whatever server
  `baseUrl` points at. It is now parsed with indexOf / slice, and a `Link`
  header over 8 KB (`GitLabClient.MAX_LINK_HEADER_LENGTH`) is refused with a
  `GitError` instead of parsed: refused rather than ignored, because ignoring
  it would end `getAll` early with a list that reads as complete. GitLab's own
  headers are a few hundred bytes.
- **Checking where a pagination link points is linear too.** The same releases
  split the link with `([^/?#]*)([^?#]*)`, which backtracks on a long slash-free
  host ending in `#` (115 ms at 8 KB, unbounded before the cap). Replaced with
  indexOf / slice; which links are followed is unchanged.
- Consumers just upgrade; no API changed. Regression tests time the hostile
  inputs (under 50 ms) and pin the parsing behaviour.

### Changed

- **CI: the lab-certificate gate verifies against the lab's rotated key list.**
  The lab's first signing key is retired: certificates it already issued still
  verify, and nothing new it signs ever can. Consumers do nothing.

- **Releases need a lab-run certificate.** `publish.yml` gains a read-only
  `lab-certificate` job that every publishing job needs: a tag is published only
  when the fancy-labs lab has certified that exact version and commit. Consumers
  do nothing; this changes how releases are cut, not what the package does.
- Rebranded the display name to Fancy Dev Kit (README and package description). Package names, the npm scope, URLs and the `fancy-ui` MCP id are unchanged.
- **Docs:** `AGENTS.md` added: the guide to using this package (install, its entries on the Fancy MCP catalog server, API essentials, traps), and it ships in the package. `CONTRIBUTING.md` added for the contributor notes, with `CLAUDE.md` as a symlink to it. The README points to the MCP server and to `AGENTS.md`. No code changed; nothing to do.
- CI: re-pin org third-party allowlist to 2614224

### Security

- Update Vitest to 4.1.12 for security fixes; dev toolchain only, nothing to do.

- **Dev toolchain only — no runtime change, nothing for consumers to do.** The
  lockfile now resolves `vite` 8.3.5 (was 8.2.2), whose bundled
  `launch-editor` fixes GHSA-587h-7wmj-h5pm (HIGH, `fs.existsSync()` check
  bypassable on Windows), GHSA-698v-4r3x-3vcv (`escapeCmdArgs()` omits `%`
  escaping on Windows) and GHSA-r825-w8mm-5pxw (editor CLI flag
  misinterpretation). `vite` is only reached through the test/dev toolchain
  and the published package does not ship our lockfile, so the exposure was
  this repo's own dev server.

## 0.3.1 — 2026-10-09

### Fixed

- **`CHANGELOG.md` is now in the published tarball.** `files` did not whitelist it, so npm never shipped it — and this package puts breaking changes in MINOR releases and tells you in the README to read the entry before taking one. The instruction existed for the author, who has the file, and not for the consumer, who is the only one being instructed. Nothing for you to do; the file simply arrives from this release on.

### Security

- **A hostile instance URL could burn CPU before being rejected (ReDoS).**
  `normalizeBaseUrl()` stripped the trailing slash with `replace(/\/+$/, "")`,
  which is polynomial: the run of slashes is retried from every position and
  each attempt scans to the end. A URL whose path holds many slashes followed by
  anything else cost quadratic time -- **measured on 0.3.0: 20k slashes 288ms,
  60k 2.2s, 120k 9.4s** -- and the strip runs BEFORE the path is validated, so
  the time was spent on the way in and the URL was rejected afterwards anyway.
  Now a character scan: the same 120k case takes **3ms**.

  **Nothing for a consumer to do, and no behaviour changed** -- every URL that
  was accepted is still accepted, and every one that was rejected is still
  rejected, including an interior `//`. It matters if your host takes its
  GitLab URL from a database, an env var or a form rather than a literal, since
  that is attacker-influenced input reaching a library. CodeQL
  `js/polynomial-redos`, alert #1, HIGH, open since 2026-09-14.

  The two sibling adapters were checked and are NOT affected: `fancy-git-github`
  and `fancy-git-bitbucket` strip with `/\/$/` -- one slash, no `+`, which
  cannot backtrack. The leading-slash strip in this package's `index.ts` is
  anchored with `^` and is linear.

- `source-map-js` is pinned forward to `^1.2.2` via `overrides`. Versions up to
  1.2.1 allow an event-loop denial of service through indexed source-map section
  offsets, and it arrives here transitively through the build toolchain.
  **Nothing for a consumer to do, and no runtime change**: an npm package does
  not ship a lockfile, so this governs builds OF this repo, not anything
  installed FROM it. Recorded rather than left silent because the override it
  sits beside — `shell-quote` `^1.9.0`, added for an earlier advisory — was
  carried with no note of why, and had drifted back inside the vulnerable range
  before anyone looked.

## 0.3.0 — 2026-09-13

### Fixed

- **Every GitLab call now works. In 0.1.0–0.2.0 none of them did.** The project
  path was encoded twice — once by the adapter and again by `@gitbeaker/rest` —
  so `repository()`, `listReviews()`, `getReview()`, `createReview()`, `compare()`
  and `checks()` all asked for `projects/group%252Fapp`, which GitLab answers with
  a 404 (checked against gitlab.com). Only `identify()` ever worked.

  **What you must do:** nothing, unless you worked around it.

- **Anonymous requests work.** Without a token, 0.2.0 sent `PRIVATE-TOKEN: undefined`,
  which GitLab answers with a 401 even for a public project. No credential header
  is sent now.
- **`createReview({ draft: true })` opens a draft.** GitLab's create endpoint has
  no `draft` attribute, so it was ignored and the merge request opened ready to
  merge. The title is now prefixed with `Draft: ` (unless it already carries
  `Draft:`, `[Draft]` or `(Draft)`), which is how GitLab marks drafts.
- **`listReviews()` reports the next page from GitLab's `X-Next-Page`** instead of
  guessing from the page length, and returns `total` from `X-Total` when GitLab
  sends it. `limit` is kept within GitLab's 1–100: a `limit` above 100 used to
  make the next page undiscoverable, because GitLab serves 100 and 100 never
  equalled the limit.
- **A self-managed instance under a relative URL root** (`https://example.com/gitlab`)
  is identified correctly: `identify()` strips the root from https remotes, so the
  owner is the namespace rather than `gitlab/group`, and a same-host remote outside
  the root is not claimed.
- `checks()` reads every page of pipelines for the revision, up to 10 pages of 100,
  and fails rather than returning a list that reads as complete past that.

### Changed

- **BREAKING — `@gitbeaker/rest` is gone**, replaced by `GitLabClient`, a small
  first-party REST v4 client over `fetch` (exported). Its request layer could not
  be configured to stop following redirects (see Security), re-sent a 429 ten
  times within a few hundred milliseconds while ignoring `Retry-After`, and put
  the request — token header included — on its errors' `cause`.

  **What you must do:** if you construct the provider with
  `new GitLabProvider({ token, baseUrl })`, nothing. If you passed a Gitbeaker
  instance as `client`, pass `{ token, baseUrl }` instead, or
  `client: new GitLabClient({ token, baseUrl, tokenType, fetch })` — the
  constructor now throws `invalid_argument` on anything else, rather than failing
  on first use. Because no network method worked before, the only code this can
  break is code that used `identify()` on a hand-built client.

- **BREAKING — failures are `GitError` from `@particle-academy/fancy-git`**, not
  Gitbeaker's errors: 401/403 → `auth`, 404 → `not_found`, 405 → `unsupported`,
  409 → `conflict`, 400/422 → `invalid_argument` (with GitLab's field messages),
  429 → `rate_limited` with "Retry after N seconds", anything else → `unknown`.
  `exitCode` is the HTTP status. Invalid inputs (an empty owner, a merge request
  number below 1, a cursor that is not a page number, an empty branch or title)
  are `invalid_argument` before any request is sent.

  **What you must do:** if you caught `GitbeakerRequestError`, catch `GitError`
  and branch on `code`.

- **BREAKING — the base URL and token are validated at construction.** The base
  URL must be an `https` instance URL with no credentials, query, fragment or dot
  segments, and not the `/api/v4` URL. A token must be visible ASCII: an empty
  string (a blank env var) or one containing whitespace or CR/LF throws
  `invalid_argument` without being echoed.

  **What you must do:** if you pass `http://…`, move the instance to https. If
  you pass `…/api/v4`, drop that suffix. If you pass `token: ""` for anonymous
  access, omit `token`.

- `@particle-academy/fancy-git` peer floor raised from `>=0.1` to `>=0.1.2 <2.0`:
  `invalid_argument` is not in 0.1.0/0.1.1's `GitErrorCode`, and both lack
  0.1.2's security fix. **No action needed** unless you pinned fancy-git below
  0.1.2.

### Added

- `tokenType: "oauth" | "ci_job"` for OAuth access tokens (`Authorization: Bearer`)
  and CI/CD job tokens (`JOB-TOKEN`); the default stays `PRIVATE-TOKEN`.
- `fetch` and `timeoutMs` options, for a proxy agent, a private CA or
  instrumentation.

### Security

- **Redirects are never followed.** `fetch` strips `Authorization` on a
  cross-origin redirect but forwards GitLab's `PRIVATE-TOKEN` (verified on Node
  22), so a redirect from the instance — an SSO proxy in front of it, say — sent
  the token to wherever it pointed. A 3xx is now an error.
- **A pagination link is followed only inside the instance's `/api/v4/`**, on
  the same scheme, host and port.
- **A ref from another instance is refused before any request.** A ref whose
  `baseUrl` differs from the provider's would otherwise have sent this instance's
  token to whatever project has the same path here, and `createReview()` would
  have opened a merge request on it. Refs without a `baseUrl` are unaffected.
- **The token stays out of messages, `inspect` and JSON.** It is held in a
  private field, errors are built from GitLab's response, and nothing holding the
  request is attached as a `cause`.

### Removed

- The `@gitbeaker/rest` dependency, and with it `@gitbeaker/core`,
  `@gitbeaker/requester-utils` and their transitive packages. **No action needed.**

## 0.2.0 — 2026-08-07

### Changed

- **BREAKING — Node 20 is no longer supported.** `engines.node` moves from `>=20` to `>=22`.

  **What you must do:** on Node 22 or newer, nothing. Note npm only *warns* on an `engines` mismatch while **pnpm fails the install**, so this surfaces differently depending on your package manager. Node 18 is end-of-life and 20 is maintenance-only.

### Why

These are the kit 0.5 platform floors, applied across every package at once so a consumer never has to resolve a mix. **No API changed, nothing was removed, nothing was renamed** — only what the package requires.

## 0.1.1 — 2026-07-17

- Maintenance only (2 internal commits).

## 0.1.0 — 2026-07-17

### Fixed

- install core package in isolated builds

### Changed

- Add first-publish workflow
- Resolve esbuild security advisory
- Build GitLab provider adapter

### Changed

- Widened the `@particle-academy/fancy-git` requirement from `^0.1.0` to `>=0.1 <2.0`, so a
  sibling minor release is an upgrade and not a resolver conflict. **No action
  needed** — widening a range only adds candidates; the version you have today
  still resolves.

  A caret on a `0.x` range locks the MINOR, so this pinned a sibling at
  whatever it happened to be on the day it was written, and each sibling
  release then read as a conflict to the resolver rather than an upgrade.
  Nothing here was using an API the newer minors removed — the range was the
  whole problem.
