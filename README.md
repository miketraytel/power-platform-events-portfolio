# Power Platform Events Portfolio

An interactive, single-file simulation of a production-style Microsoft Power Platform solution: a Dataverse model-driven app that manages the full lifecycle of corporate events - intake, budgeting, team assignment, a two-stage approval workflow, and post-event measurement.

**Live demo:** [power-platform-events-portfolio.pages.dev](https://power-platform-events-portfolio.pages.dev)

Everything runs in one self-contained HTML file. No backend, no login, no build step for the viewer - open it and click.

## What to try

1. **Pre-Submit Check** (Events -> open an event -> Approval Process). A cross-entity validation gate: 20+ rules over the form and 7 child tables, tri-state results, a jsPDF gap-analysis export, and Fix buttons that navigate to the offending tab and control. Compare "Contoso Innovation Summit 2026" (all green - submit it) with "FinTech Leaders Roundtable" (gaps).
2. **Event Summary** (same command bar). Client-side Word document generation: docxtemplater + PizZip fill a real .docx template in the browser, including a custom docxtemplater module that injects real OOXML hyperlinks.
3. **Event Investment tab.** Budget rollup: one OData query aggregated client-side into three funding buckets with a sponsorship breakout and variance arrows.
4. **Event Team tab.** The leadership strip resolves three roles in one OR-filtered query with a directory-user expand; the "i" icon toggles a sibling web resource on the host form.
5. **Quick Create** (+ New on any subgrid). A slide-in panel that writes through the Web API mock with production payload shapes (`navprop@odata.bind` lookups) and simulates the Power Automate flow that promotes team-member role flags onto the event.
6. **Roles & Permissions** (bottom of the left nav). A plain-language explainer over the app's 6-role permission topology with a full comparison matrix.
7. **All Events Calendar** (view selector). A real month grid: event bars span their actual date ranges, stack on collisions, and the Today / Back / Next buttons genuinely page months.

## How it works

- **`src/`** - modular source: shell (top bar, sitemap, grids, form), panels (validation, budget, leadership, docgen, help matrix), Quick Create, calendar, and a mock `Xrm` layer.
- **`src/js/xrm-mock.js`** - a small Xrm.WebApi implementation (OData `$select` / `$filter` / `$expand`, aggregate FetchXML, formatted-value annotations, `@odata.bind` lookup writes) over an in-browser demo dataset. The panels run the same code shapes they run in production; swap the mock for the real platform and they are back home.
- **`build.mjs`** - bundles `src/` into `dist/index.html` (one file, all CSS/JS/data/libraries inlined) and runs content gates (banned-term scan, typography rules).
- **`verify.mjs`** - Playwright end-to-end suite: 32 checks that click through every screen, exercise both ribbon dialogs on a failing and a passing record, download and size-check the PDF and DOCX exports, and fail on any console error. Screenshots land in `verify-output/` (untracked).

```bash
npm install
npx playwright install chromium   # first run only
npm test                          # build + 32 Playwright checks
```

## Integrity note

Nothing here is copied. My production work belongs to my employers and their clients and is covered by confidentiality obligations, so every feature in this demo was rebuilt from scratch against a fictional "Contoso" tenant with invented data. The patterns, UX, and architecture mirror what runs in production; all names, people, companies, and numbers are fictional. The demo was built with an AI-assisted workflow that I designed, directed, and reviewed. Not affiliated with Microsoft; the styling is Fluent-inspired.

## Author

**Mikhail Traitel** - Senior Power Platform Developer / Solution Architect, 15 years in business process automation. Remote (UTC+4).

[LinkedIn](https://www.linkedin.com/in/mikhail-traitel) | [GitHub](https://github.com/mikhail-traitel) | traytel.mike@gmail.com

## License

[MIT](LICENSE)
