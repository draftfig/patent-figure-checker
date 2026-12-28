import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OFFICE_SPECS,
  OFFICE_LIST,
  getOfficeSpec,
  getSightBoxMm,
  getSightBoxPx,
  mmToPt,
  ptToMm,
  mmToPx,
  analyzeRgbaBuffer,
  checkDimensionsOnly,
} from '../src/index.js';

function makeCanvas(w, h, fillRgba = [255, 255, 255, 255]) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = fillRgba[0];
    data[i * 4 + 1] = fillRgba[1];
    data[i * 4 + 2] = fillRgba[2];
    data[i * 4 + 3] = fillRgba[3];
  }
  return data;
}

function drawRect(data, w, h, x0, y0, rw, rh, rgba = [0, 0, 0, 255]) {
  for (let y = Math.max(0, y0); y < Math.min(h, y0 + rh); y++) {
    for (let x = Math.max(0, x0); x < Math.min(w, x0 + rw); x++) {
      const idx = (y * w + x) * 4;
      data[idx] = rgba[0];
      data[idx + 1] = rgba[1];
      data[idx + 2] = rgba[2];
      data[idx + 3] = rgba[3];
    }
  }
}

test('contains all 6 official patent office specifications with accurate sight-box geometry', () => {
  assert.equal(OFFICE_LIST.length, 6);
  const uspto = getSightBoxMm('uspto-letter');
  assert.equal(uspto.x, 25);
  assert.equal(uspto.y, 25);
  assert.equal(uspto.width, 175.9);
  assert.equal(uspto.height, 244.4);

  const epo = getSightBoxMm('epo-pct');
  assert.equal(epo.width, 170);
  assert.equal(epo.height, 262);

  const jpo = getSightBoxMm('jpo');
  assert.equal(jpo.width, 170);
  assert.equal(jpo.height, 255);

  const kipo = getSightBoxMm('kipo');
  assert.equal(kipo.width, 165);
  assert.equal(kipo.height, 222);

  const cnipa = getSightBoxMm('cnipa');
  assert.equal(cnipa.height, 257);
  assert.throws(() => getOfficeSpec('invalid-office'), /Unknown patent office/);
});

test('unit conversions (mm <-> pt, mm -> px at 300 DPI) are accurate', () => {
  assert.equal(Math.round(mmToPt(25.4)), 72);
  assert.equal(Number(ptToMm(72).toFixed(1)), 25.4);
  assert.equal(mmToPx(215.9, 300), 2550);
  assert.equal(mmToPx(279.4, 300), 3300);

  const pxBox = getSightBoxPx('uspto-letter', 300);
  assert.equal(pxBox.sheetWidthPx, 2550);
  assert.equal(pxBox.sheetHeightPx, 3300);
});

test('clean 300 DPI black-on-white sheet strictly inside USPTO margins passes 100/100', () => {
  const w = 300;
  const h = 388;
  const data = makeCanvas(w, h, [255, 255, 255, 255]);
  // Draw pure black schematic box well inside safe margins
  drawRect(data, w, h, 80, 90, 140, 2, [0, 0, 0, 255]);
  drawRect(data, w, h, 80, 260, 140, 2, [0, 0, 0, 255]);
  drawRect(data, w, h, 80, 90, 2, 172, [0, 0, 0, 255]);
  drawRect(data, w, h, 218, 90, 2, 172, [0, 0, 0, 255]);

  const report = analyzeRgbaBuffer({
    data,
    width: w,
    height: h,
    naturalWidth: 2550,
    naturalHeight: 3300,
    office: 'uspto-letter',
    numeralHeightMm: 3.5,
    callouts: [{ label: '100' }, { label: '102' }, { label: '104' }],
    includeOverlay: true,
  });

  assert.equal(report.overall, 'pass');
  assert.equal(report.score, 100);
  assert.equal(report.effectiveDpiX, 300);
  assert.equal(report.effectiveDpiY, 300);
  assert.deepEqual(report.marginViolations, { top: false, left: false, right: false, bottom: false });
  assert.ok(report.overlayRgba instanceof Uint8ClampedArray);
  assert.equal(report.overlayRgba.length, w * h * 4);
});

test('detects chromatic color pixels as fail', () => {
  const w = 200;
  const h = 260;
  const data = makeCanvas(w, h);
  drawRect(data, w, h, 60, 60, 40, 40, [30, 100, 230, 255]);

  const report = analyzeRgbaBuffer({
    data,
    width: w,
    height: h,
    naturalWidth: 2550,
    naturalHeight: 3300,
    office: 'uspto-letter',
  });

  assert.equal(report.overall, 'fail');
  assert.equal(report.items.find((i) => i.id === 'color')?.status, 'fail');
  assert.ok(report.colorPixelPct > 0.35);
});

test('detects shaded 3D grayscale renders and light-gray CAD viewport backgrounds', () => {
  const w = 200;
  const h = 260;
  // Mid-gray shading block (>6%)
  const shaded = makeCanvas(w, h);
  drawRect(shaded, w, h, 50, 60, 80, 80, [145, 145, 145, 255]);
  const r1 = analyzeRgbaBuffer({
    data: shaded,
    width: w,
    height: h,
    naturalWidth: 2550,
    naturalHeight: 3300,
  });
  assert.equal(r1.items.find((i) => i.id === 'grayscale')?.status, 'fail');

  // Light-gray CAD viewport background (#ECEEF2 -> luma ~238)
  const viewport = makeCanvas(w, h, [236, 236, 236, 255]);
  drawRect(viewport, w, h, 60, 80, 80, 2, [0, 0, 0, 255]);
  const r2 = analyzeRgbaBuffer({
    data: viewport,
    width: w,
    height: h,
    naturalWidth: 2550,
    naturalHeight: 3300,
  });
  assert.equal(r2.items.find((i) => i.id === 'grayscale')?.status, 'fail');
  assert.ok(r2.nonWhiteBgPct > 25);
});

test('detects top, left, right, and bottom margin violations precisely', () => {
  const w = 300;
  const h = 400;
  const data = makeCanvas(w, h);
  // Breach top margin (y = 5..15) and right margin (x = 285..295)
  drawRect(data, w, h, 100, 5, 40, 10, [0, 0, 0, 255]);
  drawRect(data, w, h, 285, 150, 10, 40, [0, 0, 0, 255]);

  const report = analyzeRgbaBuffer({
    data,
    width: w,
    height: h,
    naturalWidth: 2550,
    naturalHeight: 3300,
    office: 'uspto-letter',
  });

  assert.equal(report.marginViolations.top, true);
  assert.equal(report.marginViolations.right, true);
  assert.equal(report.marginViolations.left, false);
  assert.equal(report.marginViolations.bottom, false);
  assert.equal(report.items.find((i) => i.id === 'margins')?.status, 'fail');
});

test('enforces 3.2 mm reference numeral height and flags repeated callouts', () => {
  const w = 100;
  const h = 130;
  const data = makeCanvas(w, h);

  const tooSmall = analyzeRgbaBuffer({
    data,
    width: w,
    height: h,
    naturalWidth: 2550,
    naturalHeight: 3300,
    numeralHeightMm: 2.4,
    callouts: [{ label: '10' }],
  });
  assert.equal(tooSmall.items.find((i) => i.id === 'numerals')?.status, 'fail');

  const repeated = analyzeRgbaBuffer({
    data,
    width: w,
    height: h,
    naturalWidth: 2550,
    naturalHeight: 3300,
    numeralHeightMm: 3.5,
    callouts: [{ label: '10' }, { label: '10' }, { label: '20' }],
  });
  assert.equal(repeated.items.find((i) => i.id === 'numerals')?.status, 'warn');
});

test('omitting numeralHeightMm skips the numerals check instead of faking a pass', () => {
  const w = 300;
  const h = 388;
  const data = makeCanvas(w, h, [255, 255, 255, 255]);
  drawRect(data, w, h, 80, 90, 140, 2, [0, 0, 0, 255]);

  const report = analyzeRgbaBuffer({
    data,
    width: w,
    height: h,
    naturalWidth: 2550,
    naturalHeight: 3300,
    office: 'uspto-letter',
  });

  assert.equal(report.items.length, 4);
  assert.equal(report.items.find((i) => i.id === 'numerals'), undefined);
  assert.equal(report.overall, 'pass');
  assert.equal(report.score, 100);
});

test('checkDimensionsOnly evaluates DPI thresholds accurately across offices', () => {
  assert.equal(checkDimensionsOnly({ widthPx: 2550, heightPx: 3300, office: 'uspto-letter' }).status, 'pass');
  assert.equal(checkDimensionsOnly({ widthPx: 1700, heightPx: 2200, office: 'uspto-letter' }).status, 'warn');
  assert.equal(checkDimensionsOnly({ widthPx: 800, heightPx: 1000, office: 'uspto-letter' }).status, 'fail');
  assert.equal(checkDimensionsOnly({ widthPx: 2480, heightPx: 3508, office: 'epo-pct' }).status, 'pass');
});

test('strict KIPO margins catch ink that passes USPTO Letter margins', () => {
  const w = 210;
  const h = 297;
  const data = makeCanvas(w, h);
  // Place ink at y = 29..33 (inside USPTO 25mm top margin, outside KIPO 37.5mm top margin)
  drawRect(data, w, h, 80, 29, 40, 4, [0, 0, 0, 255]);

  const usptoReport = analyzeRgbaBuffer({
    data,
    width: w,
    height: h,
    naturalWidth: 2480,
    naturalHeight: 3508,
    office: 'uspto-a4',
  });
  const kipoReport = analyzeRgbaBuffer({
    data,
    width: w,
    height: h,
    naturalWidth: 2480,
    naturalHeight: 3508,
    office: 'kipo',
  });

  assert.equal(usptoReport.marginViolations.top, false);
  assert.equal(kipoReport.marginViolations.top, true);
  assert.equal(OFFICE_SPECS.kipo.marginsMm.top, 37.5);
});
