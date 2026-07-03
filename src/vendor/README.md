# Vendored third-party libraries

These minified builds are inlined into `dist/index.html` by `build.mjs` so the demo stays a single self-contained file. All four are MIT-licensed; upstream sources:

| File | Library | License |
|------|---------|---------|
| `jspdf.umd.min.js` | [jsPDF](https://github.com/parallax/jsPDF) 2.5.1 | MIT |
| `docxtemplater.min.js` | [docxtemplater](https://github.com/open-xml-templating/docxtemplater) (open-source core) | MIT |
| `pizzip.min.js` | [PizZip](https://github.com/open-xml-templating/pizzip) | MIT |
| `FileSaver.min.js` | [FileSaver.js](https://github.com/eligrey/FileSaver.js) | MIT |

jsPDF is pinned at 2.5.1: the demo feeds it only its own fictional dataset (no user input reaches it), and 2.5.1 is the stable UMD build this bundle was verified against.
