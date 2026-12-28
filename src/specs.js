/**
 * Official Patent Office Drawing Specifications
 * Sources: USPTO 37 CFR § 1.84, PCT Rule 11.5–11.13, EPO Guidelines A-IX, JPO, KIPO, CNIPA.
 */

export const OFFICE_SPECS = Object.freeze({
  'uspto-letter': Object.freeze({
    id: 'uspto-letter',
    label: 'USPTO · US Letter (8.5 × 11 in)',
    shortLabel: 'USPTO Letter',
    jurisdiction: 'United States',
    paperName: 'US Letter',
    widthMm: 215.9,
    heightMm: 279.4,
    marginsMm: Object.freeze({ top: 25.0, left: 25.0, right: 15.0, bottom: 10.0 }),
    minNumeralHeightMm: 3.2,
    minDpi: 300,
    figPrefix: 'FIG.',
    sheetNumberPos: 'top-center',
    ruleCitation: '37 CFR § 1.84(f)(g)(p)(t)',
    notes: 'Black ink on white matte sheet; no border frames; sheet numbering centered above sight area (e.g. 1/6).',
  }),
  'uspto-a4': Object.freeze({
    id: 'uspto-a4',
    label: 'USPTO · A4 (210 × 297 mm)',
    shortLabel: 'USPTO A4',
    jurisdiction: 'United States (A4)',
    paperName: 'A4',
    widthMm: 210.0,
    heightMm: 297.0,
    marginsMm: Object.freeze({ top: 25.0, left: 25.0, right: 15.0, bottom: 10.0 }),
    minNumeralHeightMm: 3.2,
    minDpi: 300,
    figPrefix: 'FIG.',
    sheetNumberPos: 'top-center',
    ruleCitation: '37 CFR § 1.84(f)(g)',
    notes: 'Accepted interchangeably with US Letter provided all sheets in one application share the same paper size.',
  }),
  'epo-pct': Object.freeze({
    id: 'epo-pct',
    label: 'EPO / PCT · A4 (International)',
    shortLabel: 'EPO / PCT',
    jurisdiction: 'Europe / WIPO',
    paperName: 'A4',
    widthMm: 210.0,
    heightMm: 297.0,
    marginsMm: Object.freeze({ top: 25.0, left: 25.0, right: 15.0, bottom: 10.0 }),
    minNumeralHeightMm: 3.2,
    minDpi: 300,
    figPrefix: 'Fig.',
    sheetNumberPos: 'top-center',
    ruleCitation: 'PCT Rule 11.5–11.13 / EPO A-IX',
    notes: 'Usable surface must not exceed 170 × 262 mm; text kept to single words where strictly necessary.',
  }),
  cnipa: Object.freeze({
    id: 'cnipa',
    label: 'CNIPA (China) · A4',
    shortLabel: 'CNIPA',
    jurisdiction: 'China',
    paperName: 'A4',
    widthMm: 210.0,
    heightMm: 297.0,
    marginsMm: Object.freeze({ top: 25.0, left: 25.0, right: 15.0, bottom: 15.0 }),
    minNumeralHeightMm: 3.2,
    minDpi: 300,
    figPrefix: '图',
    sheetNumberPos: 'top-center',
    ruleCitation: 'CNIPA Guidelines Part I Ch. 1 § 4.3',
    notes: 'Stricter 15 mm bottom margin; figure labels formatted as 图1, 图2.',
  }),
  jpo: Object.freeze({
    id: 'jpo',
    label: 'JPO (Japan) · 170 × 255 mm sight',
    shortLabel: 'JPO',
    jurisdiction: 'Japan',
    paperName: 'A4 (170×255 sight)',
    widthMm: 210.0,
    heightMm: 297.0,
    marginsMm: Object.freeze({ top: 25.0, left: 20.0, right: 20.0, bottom: 17.0 }),
    minNumeralHeightMm: 3.2,
    minDpi: 300,
    figPrefix: '【図',
    sheetNumberPos: 'top-center',
    ruleCitation: 'JPO Formal Drawing Format',
    notes: 'Strict 170 × 255 mm maximum figure area; individual figure image filing with 【図1】 captions.',
  }),
  kipo: Object.freeze({
    id: 'kipo',
    label: 'KIPO (Korea) · 165 × 222 mm sight',
    shortLabel: 'KIPO',
    jurisdiction: 'South Korea',
    paperName: 'A4 (165×222 sight)',
    widthMm: 210.0,
    heightMm: 297.0,
    marginsMm: Object.freeze({ top: 37.5, left: 22.5, right: 22.5, bottom: 37.5 }),
    minNumeralHeightMm: 3.2,
    minDpi: 300,
    figPrefix: '도',
    sheetNumberPos: 'top-center',
    ruleCitation: 'KIPO Formal Drawing Format',
    notes: 'Compact 165 × 222 mm usable area; figure captions formatted as 도1, 도2.',
  }),
});

export const OFFICE_LIST = Object.freeze(Object.values(OFFICE_SPECS));

export function getOfficeSpec(officeOrSpec) {
  if (typeof officeOrSpec === 'string') {
    const found = OFFICE_SPECS[officeOrSpec];
    if (!found) {
      throw new Error(
        `Unknown patent office "${officeOrSpec}". Valid IDs: ${Object.keys(OFFICE_SPECS).join(', ')}`,
      );
    }
    return found;
  }
  if (officeOrSpec && typeof officeOrSpec === 'object' && officeOrSpec.marginsMm) {
    return officeOrSpec;
  }
  throw new Error('Expected a valid office ID string or OfficeSpec object.');
}

export function getSightBoxMm(officeOrSpec) {
  const spec = getOfficeSpec(officeOrSpec);
  return {
    x: spec.marginsMm.left,
    y: spec.marginsMm.top,
    width: Number((spec.widthMm - spec.marginsMm.left - spec.marginsMm.right).toFixed(1)),
    height: Number((spec.heightMm - spec.marginsMm.top - spec.marginsMm.bottom).toFixed(1)),
  };
}

export function mmToPt(mm) {
  return (mm / 25.4) * 72;
}

export function ptToMm(pt) {
  return (pt / 72) * 25.4;
}

export function mmToPx(mm, dpi = 300) {
  return Math.round((mm / 25.4) * dpi);
}

export function getSightBoxPx(officeOrSpec, dpi = 300) {
  const spec = getOfficeSpec(officeOrSpec);
  const sight = getSightBoxMm(spec);
  return {
    sheetWidthPx: mmToPx(spec.widthMm, dpi),
    sheetHeightPx: mmToPx(spec.heightMm, dpi),
    x: mmToPx(sight.x, dpi),
    y: mmToPx(sight.y, dpi),
    width: mmToPx(sight.width, dpi),
    height: mmToPx(sight.height, dpi),
  };
}
