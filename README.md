# eyuPDF

Client-side, privacy-first PDF toolkit derived from [BentoPDF](https://github.com/alam00000/bentopdf) (`AGPL-3.0-only`), running 100% locally in the browser with WebAssembly.

## Modification Notice (AGPL-3.0 §5(a))

- **Modified in 2026-12** from **BentoPDF `v2.8.4`** (`https://github.com/alam00000/bentopdf`).
- Primary repository of the modified work: `https://github.com/meta-365/eyupdf`.

## Key Modifications from Upstream BentoPDF

- **Simplified Chinese as Default Root Language**: Pre-rendered Simplified Chinese pages served at `/`, with English available under `/en/` and via the topbar language switcher.
- **Minimalist Topbar & Runtime App Switcher**: Removed upstream promotional headers/footers and added optional runtime navigation loading from same-origin `/apps.json` (gracefully falls back to standalone mode when `/apps.json` is absent).
- **Per-Page AGPL-3.0 Attribution Footer**: Added the shared footer partial (`src/partials/footer.html`) across `index.html` and all 116 tool subpages linking to upstream BentoPDF, local `LICENSE`, and this public repository.
- **Self-Hosted WASM Defaults**: Supports zero-CDN local hosting for PyMuPDF, Ghostscript, CoherentPDF, LibreOffice WASM (`soffice.wasm.gz` / `soffice.data.gz`), PDFium, Tesseract, and Google Fonts assets.
- **Subpath Deployment Support**: Cleanly builds under arbitrary URL subpaths via `BASE_URL` (for example `BASE_URL=/s/eyupdf/`) without leaking host paths.

## Upstream Engines & Corresponding Source

This build uses the following upstream PDF and OCR WebAssembly engines:

### Self-Hosted WASM Engines (served under `<BASE_URL>wasm/`, excluded from git due to binary size)

- **PyMuPDF WASM** (`@bentopdf/pymupdf-wasm` `0.11.16`, bundling `pymupdf` `1.26.3`, `pymupdf4llm` `0.0.27`, `pdf2docx` `0.5.8`, and Pyodide) — `AGPL-3.0`
  - Upstream source: [pymupdf/PyMuPDF](https://github.com/pymupdf/PyMuPDF) & [alam00000/bentopdf](https://github.com/alam00000/bentopdf)
- **Ghostscript WASM** (`@bentopdf/gs-wasm` `0.1.1`) — `AGPL-3.0`
  - Upstream source: [ArtifexSoftware/ghostpdl](https://github.com/ArtifexSoftware/ghostpdl) & [alam00000/bentopdf](https://github.com/alam00000/bentopdf)
- **CoherentPDF (`cpdf`)** (`coherentpdf` `2.5.5`) — `AGPL-3.0-or-later`
  - Upstream source: [coherentgraphics/coherentpdf.js](https://github.com/coherentgraphics/coherentpdf.js) & [coherentgraphics/cpdf-source](https://github.com/coherentgraphics/cpdf-source)
- **Tesseract.js OCR** (`tesseract.js` `7.0.0`) — `Apache-2.0`
  - Upstream source: [naptha/tesseract.js](https://github.com/naptha/tesseract.js) & [tesseract-ocr/tesseract](https://github.com/tesseract-ocr/tesseract)

### Bundled WASM & PDF Engines (`package.json` / `public/`)

- **LibreOffice WASM** (`@matbee/libreoffice-converter` `2.5.0`) — `MPL-2.0`
  - Upstream source: [LibreOffice/core](https://github.com/LibreOffice/core)
- **QPDF WASM** (`@neslinesli93/qpdf-wasm` `0.3.0`) — `Apache-2.0`
  - Upstream source: [qpdf/qpdf](https://github.com/qpdf/qpdf)
- **PDFium / EmbedPDF** (`embedpdf-snippet` `2.9.1`) — `Apache-2.0` / `MIT`
  - Upstream source: [PDFium](https://pdfium.googlesource.com/pdfium/)

## Build & Configuration

```bash
npm install
SITE_URL=https://example.com BASE_URL=/ npm run build
npm run verify:dist
```

Relevant build-time environment variables:
- `SITE_URL`: Canonical base origin used for HTML `<link rel="canonical">` and sitemap generation (defaults to `https://example.com`).
- `BASE_URL`: Public subpath where the built static site is hosted (defaults to `/`).
- `VITE_WASM_PYMUPDF_URL`, `VITE_WASM_GS_URL`, `VITE_WASM_CPDF_URL`: Optional custom WASM base URLs (defaults to `<BASE_URL>wasm/...`).

## License

This project is licensed under the **GNU Affero General Public License v3.0 (`AGPL-3.0-only`)** — see [`LICENSE`](./LICENSE) for the full license text.
