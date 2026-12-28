/**
 * Runtime-agnostic Patent Figure Compliance Engine.
 * Works identically in Node.js (CI pipelines / batch validation) and browsers (Canvas ImageData).
 */

import { getOfficeSpec } from './specs.js';

/**
 * Audit a raw RGBA pixel buffer against an official patent office specification.
 *
 * @param {object} input
 * @param {Uint8ClampedArray|Uint8Array} input.data - Flat RGBA pixel array (length === width * height * 4)
 * @param {number} input.width - Analyzed buffer width in pixels
 * @param {number} input.height - Analyzed buffer height in pixels
 * @param {number} [input.naturalWidth] - Original unscaled source width in pixels for exact DPI math
 * @param {number} [input.naturalHeight] - Original unscaled source height in pixels for exact DPI math
 * @param {string|object} [input.office='uspto-letter'] - Office ID or custom OfficeSpec
 * @param {boolean} [input.checkAsFullSheet=true] - True when image represents a full filing sheet; false for sight-box artwork
 * @param {number} [input.numeralHeightMm] - Optional reference numeral height in mm to verify >= 3.2 mm rule
 * @param {Array<{label:string}>} [input.callouts] - Optional reference numeral callouts for duplicate detection
 * @param {boolean} [input.includeOverlay=false] - When true, returns an RGBA Uint8ClampedArray highlighting breaches & shading
 */
export function analyzeRgbaBuffer(input) {
  if (!input || !input.data) {
    throw new Error('analyzeRgbaBuffer requires { data, width, height }.');
  }
  const {
    data,
    width: w,
    height: h,
    office = 'uspto-letter',
    checkAsFullSheet = true,
    numeralHeightMm,
    callouts,
    includeOverlay = false,
  } = input;

  if (!Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0) {
    throw new Error(`Invalid buffer dimensions: ${w}x${h}`);
  }
  if (data.length < w * h * 4) {
    throw new Error(`RGBA buffer too short: expected ${w * h * 4}, got ${data.length}`);
  }

  const natW = input.naturalWidth ?? w;
  const natH = input.naturalHeight ?? h;
  const spec = getOfficeSpec(office);

  const topPx = Math.round((spec.marginsMm.top / spec.heightMm) * h);
  const bottomPx = h - Math.round((spec.marginsMm.bottom / spec.heightMm) * h);
  const leftPx = Math.round((spec.marginsMm.left / spec.widthMm) * w);
  const rightPx = w - Math.round((spec.marginsMm.right / spec.widthMm) * w);

  const totalPixels = w * h;
  const overlay = includeOverlay ? new Uint8ClampedArray(totalPixels * 4) : null;
  const tintedBgMask = includeOverlay ? new Uint8Array(totalPixels) : null;

  let colorPixels = 0;
  let grayPixels = 0;
  let nonWhiteBgPixels = 0;
  let inkPixels = 0;

  let breachTop = 0;
  let breachBottom = 0;
  let breachLeft = 0;
  let breachRight = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const pIdx = y * w + x;
      const idx = pIdx * 4;
      const alpha = data[idx + 3];
      // Composite transparent pixels over pure white patent paper (#FFFFFF)
      const aNorm = alpha / 255;
      const r = Math.round(data[idx] * aNorm + 255 * (1 - aNorm));
      const g = Math.round(data[idx + 1] * aNorm + 255 * (1 - aNorm));
      const b = Math.round(data[idx + 2] * aNorm + 255 * (1 - aNorm));

      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const chroma = maxC - minC;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;

      const isInk = luma < 200;
      if (isInk) inkPixels++;

      const isColor = chroma > 24 && luma < 240;
      const isGray = !isColor && luma >= 65 && luma <= 215;
      const isTintedBg = !isColor && luma > 215 && luma < 245;

      if (isColor) {
        colorPixels++;
        if (overlay) {
          overlay[idx] = 220;
          overlay[idx + 1] = 38;
          overlay[idx + 2] = 38;
          overlay[idx + 3] = 135;
        }
      } else if (isGray) {
        grayPixels++;
        if (overlay) {
          overlay[idx] = 217;
          overlay[idx + 1] = 119;
          overlay[idx + 2] = 6;
          overlay[idx + 3] = 110;
        }
      } else if (isTintedBg) {
        nonWhiteBgPixels++;
        if (tintedBgMask) tintedBgMask[pIdx] = 1;
      }

      if (checkAsFullSheet && isInk) {
        let breached = false;
        if (y < topPx) {
          breachTop++;
          breached = true;
        }
        if (y >= bottomPx) {
          breachBottom++;
          breached = true;
        }
        if (x < leftPx) {
          breachLeft++;
          breached = true;
        }
        if (x >= rightPx) {
          breachRight++;
          breached = true;
        }
        if (breached && overlay) {
          overlay[idx] = 220;
          overlay[idx + 1] = 38;
          overlay[idx + 2] = 38;
          overlay[idx + 3] = 210;
        }
      }
    }
  }

  const colorPixelPct = Number(((colorPixels / totalPixels) * 100).toFixed(3));
  const grayPixelPct = Number(((grayPixels / totalPixels) * 100).toFixed(3));
  const nonWhiteBgPct = Number(((nonWhiteBgPixels / totalPixels) * 100).toFixed(3));
  const inkCoveragePct = Number(((inkPixels / totalPixels) * 100).toFixed(3));

  if (overlay && tintedBgMask && nonWhiteBgPct > 25.0) {
    for (let i = 0; i < totalPixels; i++) {
      if (tintedBgMask[i] && overlay[i * 4 + 3] === 0) {
        const idx = i * 4;
        overlay[idx] = 217;
        overlay[idx + 1] = 119;
        overlay[idx + 2] = 6;
        overlay[idx + 3] = 36;
      }
    }
  }

  const targetWidthIn = checkAsFullSheet
    ? spec.widthMm / 25.4
    : (spec.widthMm - spec.marginsMm.left - spec.marginsMm.right) / 25.4;
  const targetHeightIn = checkAsFullSheet
    ? spec.heightMm / 25.4
    : (spec.heightMm - spec.marginsMm.top - spec.marginsMm.bottom) / 25.4;

  const effectiveDpiX = Math.round(natW / targetWidthIn);
  const effectiveDpiY = Math.round(natH / targetHeightIn);
  const minEffectiveDpi = Math.min(effectiveDpiX, effectiveDpiY);

  const breachThreshold = Math.max(12, Math.round(totalPixels * 0.00004));
  const marginViolations = {
    top: checkAsFullSheet && breachTop > breachThreshold,
    left: checkAsFullSheet && breachLeft > breachThreshold,
    right: checkAsFullSheet && breachRight > breachThreshold,
    bottom: checkAsFullSheet && breachBottom > breachThreshold,
  };
  const breachedSides = Object.entries(marginViolations)
    .filter(([, v]) => v)
    .map(([k]) => k);

  const items = [];

  // 1. Color mode
  if (colorPixelPct > 0.35) {
    items.push({
      id: 'color',
      title: 'Pure black & white ink (no color)',
      status: 'fail',
      summary: `${colorPixelPct.toFixed(1)}% color pixels detected`,
      detail: `Utility patent drawings must be pure black ink on white paper (${spec.ruleCitation}). Color requires a special petition and fee.`,
    });
  } else {
    items.push({
      id: 'color',
      title: 'Pure black & white ink (no color)',
      status: 'pass',
      summary: 'No color pixels detected',
      detail: 'Passes black-and-white ink rule with zero chromatic content.',
    });
  }

  // 2. Grayscale / shading / off-white viewport background
  if (grayPixelPct > 6.0) {
    items.push({
      id: 'grayscale',
      title: 'No grayscale / shaded background',
      status: 'fail',
      summary: `${grayPixelPct.toFixed(1)}% mid-gray shading pixels`,
      detail: 'Shaded 3D CAD renders and photos trigger USPTO 37 CFR § 1.84(l) rejections. Convert to pure binary black lines on white paper.',
    });
  } else if (nonWhiteBgPct > 25.0) {
    items.push({
      id: 'grayscale',
      title: 'No grayscale / shaded background',
      status: 'fail',
      summary: `Light-gray background detected (${nonWhiteBgPct.toFixed(0)}% off-white canvas)`,
      detail: 'Off-white CAD viewport backgrounds fail strict black-on-white contrast requirements (37 CFR § 1.84(l)). Snap canvas background to pure #FFFFFF.',
    });
  } else if (grayPixelPct > 2.2 || nonWhiteBgPct > 10.0) {
    items.push({
      id: 'grayscale',
      title: 'No grayscale / shaded background',
      status: 'warn',
      summary: `${grayPixelPct.toFixed(1)}% soft gray · ${nonWhiteBgPct.toFixed(0)}% off-white background`,
      detail: 'Mild gray tones detected. Binarizing to solid #000000 on #FFFFFF ensures crisp formal printing.',
    });
  } else {
    items.push({
      id: 'grayscale',
      title: 'No grayscale / shaded background',
      status: 'pass',
      summary: `Clean binary ink on pure white (${grayPixelPct.toFixed(1)}% edge gray)`,
      detail: 'Lines read as solid black on pure #FFFFFF white background.',
    });
  }

  // 3. Resolution / DPI
  if (minEffectiveDpi >= spec.minDpi) {
    items.push({
      id: 'dpi',
      title: `Print resolution (≥ ${spec.minDpi} DPI)`,
      status: 'pass',
      summary: `${effectiveDpiX} × ${effectiveDpiY} DPI (${natW} × ${natH} px)`,
      detail: `Meets or exceeds the ${spec.minDpi} DPI formal filing requirement on ${spec.paperName}.`,
    });
  } else if (minEffectiveDpi >= 180) {
    items.push({
      id: 'dpi',
      title: `Print resolution (≥ ${spec.minDpi} DPI)`,
      status: 'warn',
      summary: `${minEffectiveDpi} DPI at full ${spec.paperName} (${natW} × ${natH} px)`,
      detail: 'Acceptable for provisional drafts or smaller sub-figures; export at 300 DPI or vector SVG for formal filing.',
    });
  } else {
    items.push({
      id: 'dpi',
      title: `Print resolution (≥ ${spec.minDpi} DPI)`,
      status: 'fail',
      summary: `${minEffectiveDpi} DPI — too low for formal filing`,
      detail: `Source image (${natW} × ${natH} px) will pixelate on ${spec.paperName}. Re-export at ≥ ${spec.minDpi} DPI or vector format.`,
    });
  }

  // 4. Margins
  if (!checkAsFullSheet) {
    items.push({
      id: 'margins',
      title: `Margins (T ${spec.marginsMm.top} · L ${spec.marginsMm.left} · R ${spec.marginsMm.right} · B ${spec.marginsMm.bottom} mm)`,
      status: 'pass',
      summary: 'Evaluated as cropped sight-box artwork',
      detail: `Place strictly inside the ${spec.shortLabel} safe sight area when laying out the final filing sheet.`,
    });
  } else if (breachedSides.length > 0) {
    items.push({
      id: 'margins',
      title: `Margins (T ${spec.marginsMm.top} · L ${spec.marginsMm.left} · R ${spec.marginsMm.right} · B ${spec.marginsMm.bottom} mm)`,
      status: 'fail',
      summary: `Ink crosses ${breachedSides.join(', ')} margin`,
      detail: `Dark pixels detected inside the forbidden margin band for ${spec.shortLabel} (${spec.ruleCitation}).`,
    });
  } else {
    items.push({
      id: 'margins',
      title: `Margins (T ${spec.marginsMm.top} · L ${spec.marginsMm.left} · R ${spec.marginsMm.right} · B ${spec.marginsMm.bottom} mm)`,
      status: 'pass',
      summary: 'All ink stays inside official sight area',
      detail: `Complies with ${spec.ruleCitation} with no outer framing border.`,
    });
  }

  // 5. Optional reference numeral height & duplicates
  if (numeralHeightMm !== undefined) {
    const dupMap = new Map();
    for (const c of callouts || []) {
      const k = String(c.label ?? '').trim();
      if (k) dupMap.set(k, (dupMap.get(k) || 0) + 1);
    }
    const dups = [...dupMap.entries()]
      .filter(([, count]) => count > 1)
      .map(([k, count]) => `${k} (${count}×)`);

    if (numeralHeightMm < spec.minNumeralHeightMm) {
      items.push({
        id: 'numerals',
        title: `Reference numerals (≥ ${spec.minNumeralHeightMm} mm)`,
        status: 'fail',
        summary: `Current height ${numeralHeightMm.toFixed(1)} mm is below ${spec.minNumeralHeightMm} mm`,
        detail: 'USPTO 37 CFR § 1.84(p)(3) and PCT Rule 11.11 mandate a minimum 3.2 mm (1/8 in) numeral height.',
      });
    } else if (dups.length > 0) {
      items.push({
        id: 'numerals',
        title: `Reference numerals (≥ ${spec.minNumeralHeightMm} mm)`,
        status: 'warn',
        summary: `${numeralHeightMm.toFixed(1)} mm OK · Repeated: ${dups.join(', ')}`,
        detail: 'Height passes the 3.2 mm rule. Repeated numerals are valid only when pointing to the same part across views.',
      });
    } else {
      items.push({
        id: 'numerals',
        title: `Reference numerals (≥ ${spec.minNumeralHeightMm} mm)`,
        status: 'pass',
        summary: `${numeralHeightMm.toFixed(1)} mm vector text · ${(callouts || []).length} callouts`,
        detail: 'All reference numerals meet the 3.2 mm minimum height and are unique.',
      });
    }
  }

  const failCount = items.filter((i) => i.status === 'fail').length;
  const warnCount = items.filter((i) => i.status === 'warn').length;
  const overall = failCount > 0 ? 'fail' : warnCount > 0 ? 'warn' : 'pass';
  const score = Math.max(
    0,
    Math.round(((items.length - failCount - warnCount * 0.35) / Math.max(1, items.length)) * 100),
  );

  return {
    office: spec.id,
    ruleCitation: spec.ruleCitation,
    overall,
    score,
    effectiveDpiX,
    effectiveDpiY,
    colorPixelPct,
    grayPixelPct,
    nonWhiteBgPct,
    inkCoveragePct,
    marginBoundsPx: { top: topPx, left: leftPx, right: rightPx, bottom: bottomPx },
    marginViolations,
    items,
    overlayRgba: overlay,
    analyzedWidth: w,
    analyzedHeight: h,
  };
}

/**
 * Lightweight dimension-only DPI check without requiring raw pixels.
 */
export function checkDimensionsOnly({ widthPx, heightPx, office = 'uspto-letter', checkAsFullSheet = true }) {
  const spec = getOfficeSpec(office);
  const targetWidthIn = checkAsFullSheet
    ? spec.widthMm / 25.4
    : (spec.widthMm - spec.marginsMm.left - spec.marginsMm.right) / 25.4;
  const targetHeightIn = checkAsFullSheet
    ? spec.heightMm / 25.4
    : (spec.heightMm - spec.marginsMm.top - spec.marginsMm.bottom) / 25.4;
  const dpiX = Math.round(widthPx / targetWidthIn);
  const dpiY = Math.round(heightPx / targetHeightIn);
  const minDpi = Math.min(dpiX, dpiY);
  return {
    office: spec.id,
    dpiX,
    dpiY,
    minDpi,
    requiredDpi: spec.minDpi,
    status: minDpi >= spec.minDpi ? 'pass' : minDpi >= 180 ? 'warn' : 'fail',
  };
}

/**
 * Browser convenience helper: inspects an HTMLImageElement or HTMLCanvasElement
 * using an offscreen Canvas 2D context with nearest-neighbor scaling (imageSmoothingEnabled = false)
 * so binary B&W linework is never polluted by bilinear anti-aliasing gray pixels.
 */
export function analyzeBrowserImage(source, options = {}) {
  if (typeof document === 'undefined') {
    throw new Error('analyzeBrowserImage requires a browser DOM environment; use analyzeRgbaBuffer in Node.js.');
  }
  const natW = source.naturalWidth ?? source.width;
  const natH = source.naturalHeight ?? source.height;
  const maxDim = options.maxDim ?? 900;
  const scale = Math.min(1, maxDim / Math.max(natW, natH, 1));
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(source, 0, 0, w, h);

  const { data } = ctx.getImageData(0, 0, w, h);
  const report = analyzeRgbaBuffer({
    data,
    width: w,
    height: h,
    naturalWidth: natW,
    naturalHeight: natH,
    office: options.office ?? 'uspto-letter',
    checkAsFullSheet: options.checkAsFullSheet ?? true,
    numeralHeightMm: options.numeralHeightMm,
    callouts: options.callouts,
    includeOverlay: true,
  });

  const overlayCanvas = document.createElement('canvas');
  overlayCanvas.width = w;
  overlayCanvas.height = h;
  const octx = overlayCanvas.getContext('2d');
  const imgData = octx.createImageData(w, h);
  imgData.data.set(report.overlayRgba);
  octx.putImageData(imgData, 0, 0);

  if (options.checkAsFullSheet ?? true) {
    const { left, top, right, bottom } = report.marginBoundsPx;
    octx.strokeStyle = 'rgba(220, 38, 38, 0.9)';
    octx.lineWidth = Math.max(1.5, w / 450);
    octx.setLineDash([6, 4]);
    octx.strokeRect(left, top, right - left, bottom - top);
    octx.setLineDash([]);
  }

  return {
    ...report,
    overlayDataUrl: overlayCanvas.toDataURL('image/png'),
  };
}
