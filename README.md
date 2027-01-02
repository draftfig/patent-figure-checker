# patent-figure-checker

Zero-dependency JavaScript / TypeScript compliance engine for auditing utility and design patent drawings against **6 official patent office specifications**: **USPTO (37 CFR § 1.84)**, **EPO / PCT (Rule 11)**, **CNIPA**, **JPO**, and **KIPO**.

Extracted from the 100% browser-local patent drawing workstation at **[DraftFig — Patent Figure Compliance Checker](https://draftfig.com/figure-checker)**.

- **Interactive Browser Demo (100% local, zero uploads)**: [https://draftfig.github.io/patent-figure-checker/](https://draftfig.github.io/patent-figure-checker/)

## Why Local-First Automated Checking?

Confidential patent disclosures cannot be uploaded to random online converters, yet formal office actions frequently reject CAD screenshots and scanned sketches over preventable geometric defects:

- **Forbidden Margin Breaches**: Dark ink crossing top/left/right/bottom margin bands (e.g. USPTO 25/25/15/10 mm vs. KIPO 37.5/22.5/22.5/37.5 mm)
- **Grayscale Shading & Off-White CAD Viewports**: 3D CAD renders or light-gray viewport backgrounds (`#ECEEF2`) failing strict pure black-on-white contrast (`37 CFR § 1.84(l)`)
- **Chromatic Color Pixels**: Accidental RGB axes, dimension lines, or colored callouts requiring a special color petition
- **Sub-300 DPI Resolution**: Low-resolution exports that pixelate when printed at US Letter or A4 filing dimensions
- **Reference Numeral Height**: Callouts smaller than the mandatory `3.2 mm` (`1/8 in`) floor (`37 CFR § 1.84(p)(3)`, `PCT Rule 11.11`)

`patent-figure-checker` runs deterministically in **Node.js >= 18** (for CI/batch checks on raw RGBA buffers) and **all modern browsers** (using Canvas `ImageData` with `imageSmoothingEnabled = false` so nearest-neighbor scaling never introduces false anti-aliasing gray pixels).

## Install

```bash
# Install directly from GitHub (npm public registry release pending)
npm install github:draftfig/patent-figure-checker
```

> Note: The package is not yet published to the public npm registry (`npmjs.com`), so install via GitHub above. Once installed, import it under its package name `'patent-figure-checker'` as shown below.

## Quick Start

### 1. Official 6-Office Geometry & DPI Checks (Node.js or Browser)

```ts
import {
  getSightBoxMm,
  getSightBoxPx,
  checkDimensionsOnly,
  OFFICE_SPECS,
} from 'patent-figure-checker';

console.log(getSightBoxMm('uspto-letter'));
// { x: 25, y: 25, width: 175.9, height: 244.4 }

console.log(getSightBoxPx('epo-pct', 300));
// { sheetWidthPx: 2480, sheetHeightPx: 3508, x: 295, y: 295, width: 2008, height: 3094 }

console.log(checkDimensionsOnly({ widthPx: 2550, heightPx: 3300, office: 'uspto-letter' }));
// { office: 'uspto-letter', dpiX: 300, dpiY: 300, minDpi: 300, requiredDpi: 300, status: 'pass' }
```

### 2. Full Pixel & Margin Audit in Browser

```ts
import { analyzeBrowserImage } from 'patent-figure-checker';

const img = document.querySelector<HTMLImageElement>('#sheet');
const report = analyzeBrowserImage(img, {
  office: 'uspto-letter',
  checkAsFullSheet: true,
  // Optional: omit for raw raster uploads (skips numeral check); pass only when known from vector metadata
  numeralHeightMm: 3.5,
  callouts: [{ label: '100' }, { label: '102' }],
});

console.log(report.overall, report.score, report.marginViolations);
// Overlay PNG highlights margin breaches (red) and gray/color pixels (amber):
document.querySelector<HTMLImageElement>('#overlay')!.src = report.overlayDataUrl;
```

### 3. Headless RGBA Buffer Audit in Node.js CI

```ts
import { analyzeRgbaBuffer } from 'patent-figure-checker';

const report = analyzeRgbaBuffer({
  data: rgbaUint8ClampedArray,
  width: 600,
  height: 776,
  naturalWidth: 2550,
  naturalHeight: 3300,
  office: 'epo-pct',
  includeOverlay: false,
});

if (report.overall === 'fail') {
  console.error(report.items.filter((item) => item.status === 'fail'));
  process.exit(1);
}
```

## Official 6-Office Margin Specifications Included

| Office ID | Paper Size | Margins (T / L / R / B mm) | Safe Sight Area (mm) | Min DPI | Rule Citation |
|---|---|---|---|---:|---|
| `uspto-letter` | US Letter (215.9 × 279.4 mm) | `25 / 25 / 15 / 10` | `175.9 × 244.4` | `300` | 37 CFR § 1.84(f)(g)(p)(t) |
| `uspto-a4` | A4 (210 × 297 mm) | `25 / 25 / 15 / 10` | `170.0 × 262.0` | `300` | 37 CFR § 1.84(f)(g) |
| `epo-pct` | A4 (210 × 297 mm) | `25 / 25 / 15 / 10` | `170.0 × 262.0` | `300` | PCT Rule 11.5–11.13 / EPO A-IX |
| `cnipa` | A4 (210 × 297 mm) | `25 / 25 / 15 / 15` | `170.0 × 257.0` | `300` | CNIPA Guidelines Part I Ch. 1 § 4.3 |
| `jpo` | A4 (210 × 297 mm) | `25 / 20 / 20 / 17` | `170.0 × 255.0` | `300` | JPO Formal Drawing Format |
| `kipo` | A4 (210 × 297 mm) | `37.5 / 22.5 / 22.5 / 37.5` | `165.0 × 222.0` | `300` | KIPO Formal Drawing Format |

## Live Demo & Full Local-First Patent Drawing Tools

- **Interactive Browser Demo (GitHub Pages)**: [https://draftfig.github.io/patent-figure-checker/](https://draftfig.github.io/patent-figure-checker/)
- **Full Online 6-Office Compliance Checker & B&W Cleaner**: [https://draftfig.com/figure-checker](https://draftfig.com/figure-checker)
- **Local-First 3D STEP/STL CAD to 6-View Vector Patent Drawings**: [https://draftfig.com/cad-to-patent-drawing](https://draftfig.com/cad-to-patent-drawing)
- **Patent Diagram & Block Flowchart Generator**: [https://draftfig.com/patent-diagram](https://draftfig.com/patent-diagram)
- **USPTO / EPO / PCT Drawing Requirements & Examples**: [https://draftfig.com/patent-drawing-requirements](https://draftfig.com/patent-drawing-requirements) · [https://draftfig.com/examples](https://draftfig.com/examples)

## Technical Guides & Community Profiles

- **Engineering Deep Dive (DEV.to)**: [Client-Side 3D STEP to USPTO Patent Drawings in 600ms with OpenCascade WASM](https://dev.to/nico_yong_ee3106c5c3d8f35/client-side-3d-step-to-uspto-patent-drawings-in-600ms-with-opencascade-wasm-three-mesh-bvh-56f9)
- **3D STEP CAD to USPTO Patent Drawings Guide (Blog)**: [https://draftfig.blogspot.com/2026/12/convert-3d-step-cad-to-uspto-patent-drawings.html](https://draftfig.blogspot.com/2026/12/convert-3d-step-cad-to-uspto-patent-drawings.html)
- **Product Profiles**: [SaaSHub](https://www.saashub.com/draftfig) · [Indie Hackers](https://www.indiehackers.com/product/draftfig)

## License

MIT © [DraftFig](https://draftfig.com/)
