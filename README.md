# Tahashib’s Developer Village — v1.0.0

A real-time, original miniature village and accessible HTML portfolio for Tahashibur Rahman, a web developer in Dhaka, Bangladesh. Eight buildings lead to eight parts of the portfolio. The buildings, terrain, water, character, vegetation, bridge, and props are procedural Three.js geometry; no external model-generation service, missing GLB, backend, or build process is required.

Explore with a mouse drag or touch drag, use the arrow keys to zoom on desktop or pinch on touchscreens, and scroll down for night or up for daylight. Layered mountain ridges, a gradient sky, and flapping birds enrich the landscape; a detailed 3D sun and cratered moon travel across the sky as the lighting transitions. The expanded mini-map labels the pine ridge, woodland, flower meadow, and river garden alongside every destination. Select a building, map destination, or navigation link to visit it. The miniature character follows the same visible path graph used by the map. **Skip walk** opens the selected content immediately. Night lighting, optional synthesized village ambience with daytime birds, nighttime crickets, and arrival chimes, camera reset, fullscreen, keyboard-accessible HTML panels, project search and filters, and a small memory game are included. **Standard portfolio** provides direct access to all content without the 3D world.

## Run locally

From this directory, use any static HTTP server:

```sh
python -m http.server 8000
```

Or use the included Node server, which has no dependencies:

```sh
node tools/serve.mjs
```

Open **http://localhost:8000**. ES modules require HTTP; opening `index.html` as a `file://` URL is not supported. The website itself does not need `npm install`.

## Files

```text
index.html          Semantic interface and complete HTML portfolio fallback
style.css           Responsive layout, typography, tokens, and transitions
main.js             Three.js world, camera, character, lighting, and interactions
navigation.js       Pathway graph and shortest-route navigation
ui.js               Portfolio panels, project search, form, and mini-map
content.js          Local, researched portfolio content snapshot
RESEARCH.md         Content sources and verification notes
assets/images/      Actual profile photo and available verified images
assets/fonts/       Locally served, licensed WOFF2 fonts
vendor/             Pinned runtime libraries and license notices
favicon.svg         Original village mark
404.html            Static error page
robots.txt          Search crawler instructions
sitemap.xml         Canonical page sitemap
tools/serve.mjs     Optional zero-dependency local server
tools/sync-content.mjs  Optional authoring helper for the HTML fallback
tests/              Optional development checks
```

The world uses procedural assets rather than external files under `assets/models/` or `assets/textures/`. Sound is synthesized locally after a visitor explicitly enables it; no audio downloads are needed.

## Runtime dependencies and credits

All runtime dependencies are served locally:

| Dependency | Pinned version | License |
| --- | --- | --- |
| Three.js and OrbitControls | 0.170.0 | MIT; `vendor/THREE-LICENSE.txt` |
| GSAP | 3.12.5 | GSAP Standard No Charge; original notice preserved and `vendor/GSAP-LICENSE.txt` |

OrbitControls has one packaging-only modification: its `three` import points at the adjacent local Three.js module.

Local fonts are downloaded from Google Fonts: Fraunces (Undercase Type), Inter (Rasmus Andersson), Manrope (Mikhail Sharanda), and JetBrains Mono (JetBrains). Their SIL Open Font License notices are included in `assets/fonts/`. Only fonts referenced by CSS are requested by the browser.

All village geometry, SVG icons, and illustrative project previews are original to this project. Illustrative previews are labeled and are not represented as project screenshots. Tahashibur’s photograph and professional facts are sourced from his public portfolio; their provenance is recorded in `RESEARCH.md`.

The [Lanternwick reference](https://lanternwick.framer.website/) and its [official template description](https://www.framer.com/marketplace/templates/lanternwick/) informed the walking-village interaction concept. Its proprietary assets and source are not included.

## Edit the portfolio

`content.js` is the local content snapshot. Edit personal details, social links, skills, services, experience, education, projects, and experiments there. The page does not call GitHub at runtime. Keep career dates and descriptions tied to current evidence; `RESEARCH.md` records what was checked.

After editing `content.js`, refresh the complete JavaScript-free HTML snapshot:

```sh
npm run sync:content
```

This authoring helper uses only Node built-ins and the local content renderer; it does not require `npm install`. It preserves the surrounding interface and throws if the semantic main element cannot be found. `node tools/sync-content.mjs --check` verifies that both versions match. This synchronization is needed only when content changes, never when running or deploying the site.

Update the title, description, canonical address, Open Graph tags, JSON-LD, `robots.txt`, and `sitemap.xml` for your deployment domain. The included `assets/images/social-preview.png` is an actual screenshot of the finished village.

To add a project, follow an existing entry in `CONTENT.projects` with a unique `id`, title, category, description, stack, implemented features, and verified repository URL. Include a demo only after checking it. Do not add placeholder image URLs or unverified outcomes.

To add a destination, add its building definition and architecture in `main.js`, a safe entrance and connections in `navigation.js`, and the matching panel/navigation entry in `ui.js` and `index.html`. Path edges must follow visible walkable paths and cross the river only on the bridge.

## Contact form

The endpoint is configured in `CONTENT.contactEndpoint`. The form must only display a submission-success state after a successful server response. The original portfolio’s Formspree endpoint may be reused only when the local research snapshot confirms it; ownership and inbox delivery remain the account owner’s responsibility.

To use another provider, set a compatible HTTPS endpoint that accepts the form’s name, email, subject, and message fields and supports requests from your deployment origin. An empty endpoint uses the email-composer fallback. Opening an email composer is not reported as a delivered message.

The form uses native validation, a hidden honeypot, an explicit submitting state, and error recovery. Do not add secrets to this static site. Automated tests intercept form requests and never send test mail to the owner.

## Deploy

### GitHub Pages

1. Upload the website files to a new repository or a separate branch/directory of your choice. Do not overwrite an existing portfolio without approval.
2. In the repository’s **Settings → Pages**, select **Deploy from a branch** and select the directory that contains `index.html`.
3. Set the canonical and social metadata to the resulting public URL.

All application imports, assets, and links use relative paths so project pages such as `https://username.github.io/repository/` work. No framework build or workflow is needed. Include `vendor/` and `assets/`; omit `node_modules/`, `test-results/`, and development tooling if desired.

For Netlify or Vercel, deploy this directory as a static site with no build command and the root directory as the publish output. A standard web server can serve the same files unchanged. Configure your host to serve `404.html` for unknown pages when supported.

## Optional verification tools

Node 20+ is recommended for optional tooling:

```sh
npm install
npm test
npm run test:static
npm run test:browser
npm run test:input
```

The website remains buildless. `playwright` 1.58.2 and `@axe-core/playwright` 4.11.1 are development dependencies only. Browser checks use an installed Chrome browser. Reports and screenshots are written under ignored `test-results/`.

To repeat the GitHub Pages-style subdirectory check, run a second server with a prefix. In PowerShell:

```powershell
$env:SITE_BASE_PATH='/developer-village/'
node tools/serve.mjs 8001
```

In another terminal, run `node tests/deployment-smoke.mjs`. This verifies real module and asset loading plus navigation beneath `/developer-village/`.

## Verification status and limits

Version 1 was verified on Windows on **3 December 2026**, using the installed Chrome browser with software WebGL available:

| Check | Actual result |
| --- | --- |
| Navigation unit tests | **5/5 passed**: graph reachability, shortest routes against an independent oracle, moving reroutes, river/bridge clearance, invalid destinations |
| Browser acceptance | **27/27 passed**: loading, eight panels, walking/rerouting, filters/search/cases, real lighting changes and persistence, audio controls, drag/zoom/reset, map navigation, fullscreen, keyboard behavior, contact UI, fragments, standard mode, and failure recovery |
| Real input and graphics lifecycle | **5/5 passed**: canvas raycast selection, lost/restored WebGL context, strict reroute continuity, touch drag, two-finger pinch without accidental visits |
| Responsive checks | Passed at **360×800, 390×844, 768×1024, 1366×768, and 1920×1080**; mobile project panels and standard mode checked for horizontal overflow |
| Automated accessibility | **Zero axe WCAG 2.2 AA findings** in the standard portfolio and contact dialog; automated audits do not establish complete manual accessibility conformance |
| Static hosting prefix | Passed actual module/asset loading and navigation under **`/developer-village/`** |
| No-JavaScript, reduced motion, blocked WebGL, missing dependencies/image, denied storage | Passed the corresponding browser checks, including a live reduced-motion change |
| Content parity and local assets | HTML snapshot matches `content.js`; static link scan passes |

Reports are in `test-results/browser-report.json`, `input-lifecycle-report.json`, `deployment-smoke.json`, `accessibility-standard.json`, `accessibility-dialog.json`, and `static-assets.json`. Screenshots include desktop day/night, all requested responsive widths, mobile project panels, and the full standard portfolio. All runtime assets together are approximately **2 MiB**, including the resume and social preview; this is not an initial-network or compressed-transfer measurement.

Contact success and failure responses were **intercepted locally** during tests; no test email was sent and inbox delivery has not been verified. No Lighthouse or hardware frame-rate score is claimed. CDP touch emulation and software-rendered desktop checks do not establish physical mobile GPU performance or replace a device check.

Professional facts are a dated local snapshot, not a promise that the public sources remain current. Formspree delivery, an email application, external social profiles, and repository links depend on their respective providers. Native fullscreen may be unavailable in some browsers; the interface handles a rejected request.
