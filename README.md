# GMO Résumé Manager

A resume and experience tracker: keep your roles, achievements, education, projects and
skills in one place, watch the resume build itself live, and export it as PDF, DOCX, TXT,
Markdown or JSON. Dark by default, with a greenish palette, yellow-orange headings and an
animated WebGL backdrop.

Live: https://drifter1987.github.io/gmo-resume-manager/

## What it does

- **One dock** — there is no top header. The section tabs, the brand, the saved status, the build
  number and the three quick actions (Save, Import, Export) share a single bar fixed at the bottom:
  one row on a desktop, two rows on a phone. The sections are Profile, Experience,
  Education &amp; certificates, Projects, Skills, Screening and Settings.
- **Profile** — name, headline, contact details and a short summary, plus the fields the selected
  market expects: a photo, nationality, visa or residency status, availability, date of birth and
  marital status appear only where that market wants them (required in the GCC, right-to-work in ANZ,
  optional in EMEA/APAC/LATAM, hidden for the US).
- **Guided mode** — an optional panel at the top of the builder that walks through the resume in the order
  the checks read it, with a progress bar, done/not-done per step and Back / Open section / Next.
- **App tour** — ten stops highlighting the dock, builder, preview, region button, issues toggle, Save,
  Import, Export, Screening and Settings. Runs once on a first visit, replayable from Settings → Guidance.
- **Experience** — roles with dates, a "still work here" toggle, one-line-per-bullet
  highlights and tags.
- **Education**, **Certifications**, **Projects**, **Skills** — repeatable, reorderable entries.
  Certifications carry issuer, issue date, expiry and a credential link, and render on the resume
  as a three-column table — certification, issuer, issued — under Education. The expiry date stays
  in the editor and on the record, so a lapsed certificate still warns; it is not printed.
- **Live preview** — updates on every keystroke and every settings change.
- **Export** — inside Settings, one panel where any combination of PDF, DOCX, PNG, TXT, Markdown
  and JSON can be ticked; Download produces the file (or a ZIP for several) and hands it to the
  system share sheet on a phone. PNG export draws one image per A4 page.
- **Settings** — dark/light theme, resume typeface, density, section visibility, storage usage,
  a data reset, the export panel, the saved-version history, and the release notes and changelog.
- **Readable and reachable** — a toast is announced as a live region, every note under a field is read
  out with that field, a section change moves focus to the panel and names it, a line the regulations
  check marks opens with Enter, the scoring guide keeps focus inside itself while it is open, Escape
  returns focus to the button that opened the region menu, and the small controls grow to a finger on a
  phone.
- **Saved state at a glance** — the dock's status line says what is saved; on a phone and a tablet, where
  that line is hidden, the Save button carries a dot instead: green once saved, amber while there are
  unsaved changes. The issues tally shortens to a count ("3 issues · 1 serious") on a small screen.
- **Install it, and back it up** — a one-press Install button in the preview header and in Settings →
  Keep it on this device. On Chrome, Edge and Android it raises the browser's own install dialog; when
  the browser has not offered it yet, it says so and gives a Reload now button, since the offer only
  appears once the page's offline worker is in charge. On iPhone and iPad it opens a guide with an
  arrow at Safari's own toolbar, because iOS gives a page no way to add itself and the system share
  sheet a page can open has no such entry — Share, then Add to Home Screen is the shortest path there.
  Installed, the app opens without a browser tab, the browser stops treating it as a page it may clear
  to free space, and a service worker keeps an offline copy, with page loads still network-first so a
  new build arrives at once. The button leaves the header once installed, and pressing it again says so
  rather than adding a second copy. The dialog is offered once, right after the app tour on a first
  visit. A new build does not swap itself in: when a worker takes over a page that already had one, a
  bar above the dock says a new version is ready and offers Reload. Settings → Data shows when the last
  backup was written ("3 days ago, 27 Nov 2026", or "never") and the app says so once a session when a
  backup is missing or a fortnight old.
- **History** — a Save button (or Cmd/Ctrl+S) snapshots the whole resume into the browser:
  up to 40 versions, each with restore, download and delete. A version keeps the display copy of the
  portrait rather than the upload, and History is capped by bytes as well as by count, dropping its oldest
  versions before a save can fail — the resume on screen never stops saving because History filled the
  browser's storage quota. The full-size portrait lives in the full backup.
- **Screening** — a tab that scores the resume against the methods recruiters actually use: ATS
  parsing, the recruiter skim, a rubric against the advert's keywords, achievements, timeline
  gaps, STAR readiness, skills, verifiable certifications, working portfolio links, a
  blind-screening view, and length. The LLM section builds a ready-to-send prompt to paste into
  any chat model next to the exported .md file. It also carries a **conversion prompt**: paste it
  into a model with any resume — a PDF, a Word file — and the answer is the JSON this app imports,
  with a `notes` array listing every field the model could not fill instead of inventing one.
  Tapping a finding scrolls the live preview to
  the exact role, entry or line it concerns and keeps it highlighted until the tab is left.
- **Hiring regions** — a region button in the preview header (EMEA, US, GCC, APAC, LATAM, ANZ) sets the
  rules the resume is judged by: the page ceiling, whether nationality, visa status or a photo belong on
  the page, the language levels that market notices, and how references are handled. The Regional fit
  check is scored against that market, and the AI prompt is rewritten with the market's checklist. The
  same choice is also in Screening. Every finding on the Regional fit card carries a link to the field it
  is about, and another market's unfinished text is stated quietly rather than as a fault in the CV on
  screen.
- **A headline weighted by market** — the score at the top of Screening is one number, a weighted
  average: each check counts by a multiplier set for the selected region, the market's own rules carry
  the largest share (×4), and the rest are tuned to what that market screens hardest. The guide lists
  every multiplier, so the headline can be recomputed by hand.
- **Folding checks** — every check card collapses to its score, name and verdict; anything with a
  warning or a failure opens itself, and Expand all / Collapse all sit above the list.
- **Published standards** — every check names the source behind it ("Based on: …"), from Jobscan's 75%
  match target and its 2025 survey of 384 recruiters, EDLIGO's rejection analysis, the Ladders
  eye-tracking study, Sackett et al. 2022 on structured-interview validity, NACE Job Outlook 2026 on
  skills-based hiring, the ResumeGo length study, NYC Local Law 144, Illinois HB 3773, Colorado
  SB 26-189 and the EU AI Act, Germany's AGG on photos, UAE Labour Law Article 4 and the UK
  right-to-work rules. The scoring guide lists
  them all with what each says, an evidence label — peer-reviewed, government guidance, industry study,
  vendor guidance, vendor data or regulation — and the rule it set. Their claims were re-checked against
  the sources in 2.15.0: NACE's figures were corrected, the EU AI Act date is now settled law (the AI
  Omnibus entered into force on 27 July 2026), and the Ladders and ResumeGo studies are described with
  the limits of their samples. In 2.18.0 they were re-checked against primary sources again: the
  Jobscan survey is cited directly, the unsourced "2024 replication" of the Ladders study is gone, and
  the US, German, UAE and UK legal rules above were added. The guide also states what the research does not support: the "75% of
  resumes are rejected by an ATS" claim traces to a vendor that shut down in 2013 and is used nowhere in
  the app.
- **Profiles** — separate resumes for different career directions (an automotive CV and a building-services
  CV, say), each with its own six regions, settings and photo. Switch from the preview header; manage, back
  up or restore them in Settings → Profiles. Each profile's full backup, and the one file for all profiles,
  import back byte for byte.
- **Region scoring guide** — "How each region is scored", opened from Screening and from Settings, is one
  window with a collapsible section per market: the live score for this resume, an introduction to what
  that market reads for, then each scoring criterion as a subtitle with what it expects, how the app
  measures it, what passes and the points it carries, followed by the expectations the other checks
  already cover and the recruiter's checklist for that market.
- **Expired certificates warn, they do not score** — published guidance (Rezi, ResumeMate,
  Resumly, the Jobscan date rules) treats a lapsed certificate as an accuracy problem with three
  fixes: renew it, remove it, or label it expired or renewal in progress. The Certifications
  check therefore warns without removing points, and the regulations toggle marks it amber, not
  red.
- **Regulations check** — a toggle in the preview header marks every field that breaks a resume
  convention: missing name, contact line or summary, a missing or reversed date, a bullet over 40
  words, an expired certificate, a malformed link, a duplicated skill. The mark is as narrow as the
  problem: a nationality stated in a summary lights the words "German citizen" rather than the
  paragraph, a reversed date lights the dates line rather than the whole role, and only a block-level
  fault (an empty summary, a role with no title) marks the block. Missing header fields show as dashed
  placeholders, and tapping a marked line opens that field in the editor.
- **Load a resume from JSON** — Settings → Data takes a pasted resume JSON and replaces every field
  at once, with the replaced version kept in History. Handy on a phone, where a file would otherwise
  have to go through the share sheet first.
- **Full backup with photo** — one .json with every field, every setting and the profile portrait at full
  quality: the small display copy for the paper, plus the upload kept whole. Import it on another device
  and the resume returns as it was, picture included. Markdown and TXT exports carry the same snapshot.
- **Sync across regions** — a switch in the Hiring region block in Screening and in the region menu of the
  preview header, so it is in reach while filling Profile. On, every edit reaches all six markets at once.
  Off, each market keeps its own text: the one you leave is saved, the one you open is loaded, and every
  field in the builder then says what the other markets hold there — quoting them, naming the market, and
  offering to open it — so a difference is answered at the field it is about rather than by a general
  warning. Factual fields (name, contact details, employers, dates, certificates) are marked when another
  market says something else; wording that may legitimately differ is a quiet note. Turning sync back on
  keeps the other markets' texts instead of deleting them, says it keeps them, and brings them back when
  sync goes off again. The region menu shows a dot per market — editing here, its own text, the same text,
  or not started — and carries one action at a time: while sync is off, copy this text to every region,
  which asks first because it replaces the text those markets are working from; while sync is on, discard
  the copies it kept, which loses nothing on screen. Per-region texts travel inside every export and the
  full backup.
- **Context-aware checks** — free text is read for what it states, not for words that appear in it:
  "open to relocation" is not a nationality, "citizen developer" is not a passport, "single-page
  application" is not a marital status, "Chinese wall" is not a Chinese passport. The nationality list runs
  worldwide — territories and diaspora groups included — and reads country names too, so "nationality:
  Germany" and "citizen of Lebanon" count. Findings quote the phrase that triggered them, and the structured
  region fields always take priority over anything read from the summary.
- **Timeline and study years** — a gap between roles that falls inside a degree, a language course
  or a preparation year counts as covered time, and a bare year as an end date reads as December.

## Exports and round trips

| Format | What it is | Imports back |
| --- | --- | --- |
| PDF | Real PDF built with jsPDF, A4, selectable text | yes (snapshot in the keywords) |
| DOCX | Word document built in the browser, no server | yes (snapshot in the properties) |
| PNG | One image per A4 page, drawn on canvas | yes (snapshot in a text chunk) |
| TXT | Plain-text resume plus a hidden data block | yes |
| MD | Markdown resume plus a hidden data block | yes |
| JSON | Full backup: data, order and settings | yes |
| ZIP | Bundle of several of the above | yes (the first importable file inside) |

The profile portrait is drawn into the PDF, the PNG and the DOCX header in the markets that expect one
(GCC, APAC, LATAM and EMEA), at its own proportions; the DOCX carries it as `word/media/portrait.png`
with its relationship. Settings → **Resume colour** switches the preview and the PDF, PNG and DOCX exports
between colour and strict black on white.

Files are named `Name_dd.mmm.yyyy-hh.mm.ext` at the moment of export, with `-1`, `-2` suffixes when
PNG runs to several pages. On iPhone and iPad Download opens the system share sheet — Files, Mail,
Messages, WhatsApp, contacts and the rest — with the finished file attached. Where sharing is not
available, a sheet offers **Save to Files**, **Copy text** and a Share button that retries.

JSON carries the state as-is. Markdown and TXT carry the same snapshot base64-encoded in a
comment (HTML comment in Markdown, a marked block at the end of the TXT). Importing any of
the three rebuilds the identical preview — same order, same sections, same settings — on
another device. If the hidden block is stripped, a best-effort text parser takes over.

## Persistence

Everything is written to `localStorage` as you type. The active tab and its scroll position
are stored too, so switching sections or reloading never loses a field or your place.
Saved versions live in a separate `localStorage` key, so the repository and the deployed site
never hold anyone's resume — the data exists only in the browser that entered it.

A browser may clear that storage, so the app offers two ways out. Settings → Keep it on this
device installs it — `manifest.webmanifest` plus a small service worker in `src/public/` — and an
installed copy is no longer treated as a page a browser may evict, and opens with no network. And
Settings → Data records when the last backup file was written and reminds you once a session when
there is none or it is a fortnight old.

## Stack

- TypeScript: `main.ts`, `background.ts`, `version.ts`, `releases.ts`, `format.ts`,
  `parse.ts`, `pdf.ts`, `docx.ts`, `zip.ts`, `data.ts`, `util.ts`, `types.ts`.
- three.js / WebGL for the animated background; it degrades to the CSS gradient where WebGL
  is unavailable and renders one still frame under reduced motion.
- The editor and preview renderer are plain JavaScript (`src/app.js`), styled by
  `src/styles.css`. HTML, CSS and JavaScript only — no Python anywhere.
- jsPDF 4.2.1 for PDF output — the version floor, because every reviewed advisory against the
  library is fixed only in the 4.x line; the DOCX writer builds an OOXML package with a small
  stored-mode ZIP writer, so there is no server involved.

## Running and deploying

```
npm install
npm run dev        # dev server
npm run icons      # write the PNG icons the build and the install need
npm run build      # icons, then the production build into dist/, then a build check
npm run preview    # serve the build on 127.0.0.1:4173
npm run typecheck  # tsc --noEmit
npm run test:e2e   # Playwright against the built app
```

`npm run icons` writes `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` and `favicon-32.png`
into `src/public/`, from the shapes in `scripts/make-icons.mjs` — no design tool, and the binaries are
not committed. Chromium will not install a page without a PNG icon of at least 144px, which is why they
exist. `npm run build` ends with `scripts/check-build.mjs`, which fails the build if the built page has
no manifest link, if that link is absolute (which breaks under `/gmo-resume-manager/`), if it points at
a file that is not in the build, or if the icons or the service worker are missing: each of those fails
silently in a browser.

`npm run test:e2e` builds the app, serves it and drives it in **Chromium and WebKit** — WebKit is
Safari's engine, the one on an iPhone, and it behaves differently: a first load with no console
error, importing a full backup, the per-market note under the summary, the export and import suite, a
PDF taken out and read back, the JSON export keeping every market text, a market keeping the text you
leave it and getting it back, the region menu's one action for each state of the switch, the count on
the region button, copying one text across asking first, Escape returning to the button that opened the
menu, a regulation mark lighting the words that break the rule and not the paragraph around them, a
link on every Regional fit finding, another market's unfinished text staying quiet, the last-backup
line moving off "never", a saved version holding the display photo only, and a new version
waiting to be reloaded until Reload is pressed. CI runs the type check and
the suite in both engines before it builds and deploys, so a broken editor or a lost export stops the
deploy.

In Chromium the finished file arrives as a download. WebKit has no blob download and no File System
Access picker, so the app shows its export sheet there and the suite reads the file from the blob its
Save to Files link points at — the same assertions either way. That is the one place the app's three
export paths are proven, not just described.

The preview server is pinned to `127.0.0.1:4173` on both sides, in `package.json` and in
`playwright.config.ts`. Not for a network reason: Vite's preview listens on `localhost`, which a runner
resolves to `::1` first, while the suite polls the IPv4 address, so it once waited out its whole timeout
for a server that was already running. One literal address on both sides leaves nothing to guess.

The suite also takes `window.showSaveFilePicker` away before the app loads, the way Safari and Firefox
lack it: Playwright's Chromium has the picker, but a headless browser has no dialog behind it, so
Download would stop at the picker instead of handing over a file. CI builds on Node 22.

`index.html` at the root is the app's entry page, and the app's own page is `src/index.html`. Vite
builds `src/` into `dist/`, and the `build` job uploads that build to GitHub Pages as the artifact
Pages serves — `dist/` is not committed, so every push no longer adds a rebuilt bundle to `.git`. That
is also why the site needs Pages set to *GitHub Actions* as its source: a branch deploy would serve the
repository files, where the build is not.

Vite is configured with `base: './'`, so the build works from any sub-path, including
`/gmo-resume-manager/`. The build number comes from `vite.config.ts` (`__BUILD_NUMBER__`,
overridable with the `BUILD_NUMBER` environment variable).

`src/public/` is copied to the root of the build: `manifest.webmanifest`, `icon.svg`, and `sw.js`, the
service worker that makes the app installable and lets an installed copy open offline. The PNG icons the
manifest and iOS need are written into that folder by `npm run icons`. Bump the cache name inside
`sw.js` when a change must not mix with an older offline copy.

## Files

- `index.html` — the forwarder the repository root serves, which sends a browser to `dist/`.
- `src/index.html` — page shell: backdrop, editor, preview header with the install button, the region
  menu and the regulations toggle, and the single dock holding the section tabs and the quick actions.
- `src/main.ts` — entry point: build badge, background, install links, service worker registration.
- `src/app.js` — state, persistence, editor, preview, History, backups, install flow and export wiring.
- `src/background.ts` — the three.js backdrop, with its reduced-motion and no-WebGL fallbacks.
- `src/screening.ts` — the screening checks (ATS parse, skim, rubric, achievements, timeline,
  interview, skills, certifications, links, blind view, length), the regional fit rules and the two
  LLM prompts.
- `src/compliance.ts` — the resume regulations the toggle checks, field by field.
- `src/fields.ts` — the fields each market expects, and which of them are required.
- `src/context.ts` — reads free text for what it states (nationality, availability, references).
- `src/format.ts` — Markdown and TXT builders with the embedded data block.
- `src/parse.ts` — import detection and the best-effort text parsers.
- `src/pdf.ts` / `src/docx.ts` / `src/png.ts` / `src/pngmeta.ts` / `src/zip.ts` — the file writers
  (PNG draws one canvas per A4 page), the PNG text chunk that carries the snapshot, and the small ZIP
  writer DOCX is packed with.
- `src/palette.ts` — the colour tokens the preview and the writers share.
- `src/releases.ts` — release notes and changelog content.
- `src/data.ts` — the snapshot envelope carried inside every export.
- `src/selftest.ts` — the export/import suite behind Settings → Data → Verify export / import.
- `src/util.ts` — the small shared helpers (dates, plural text, clipboard-free file delivery).
- `src/types.ts` — the shape of a resume.
- `src/version.ts` — the app version and the build stamp.
- `src/styles.css` — theme, layout, editor, resume paper, tour, install dialog.
- `src/public/` — `manifest.webmanifest`, `icon.svg` and `sw.js`, copied to the build root; the PNG
  icons land here too, generated by `npm run icons`.
- `scripts/make-icons.mjs` — draws the PNG icons; `scripts/check-build.mjs` — fails a build that could
  not be installed.
- `tests/app.spec.ts` and `tests/fixtures/full-backup.json` — the browser suite and its fixture;
  `playwright.config.ts` builds and serves the app for it.

Printing from the browser's own menu prints the page, builder included; the resume on its own is the
PDF export, which is what the app is for.
