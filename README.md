# eyuPDF

Client-side, privacy-first PDF toolkit derived from [BentoPDF](https://github.com/alam00000/bentopdf) (`AGPL-3.0-only`), running 100% locally in the browser with WebAssembly.

## Key Modifications from Upstream BentoPDF
- **Simplified Chinese as Default Root Language**: Pre-rendered Simplified Chinese pages served at `/`, with English available under `/en/` and via the topbar language switcher.
- **Minimalist Topbar & Runtime App Switcher**: Removed upstream promotional headers/footers and added optional runtime navigation loading from same-origin `/apps.json` (gracefully falls back to standalone mode when `/apps.json` is absent).
- **Self-Hosted WASM Defaults**: Supports zero-CDN local hosting for PyMuPDF, Ghostscript, CoherentPDF, LibreOffice WASM (`soffice.wasm.gz` / `soffice.data.gz`), PDFium, Tesseract, and Google Fonts assets.
- **Subpath Deployment Support**: Cleanly builds under arbitrary URL subpaths via `BASE_URL` (for example `BASE_URL=/s/eyupdf/`) without leaking host paths.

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
