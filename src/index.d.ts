export type OfficeId =
  | 'uspto-letter'
  | 'uspto-a4'
  | 'epo-pct'
  | 'cnipa'
  | 'jpo'
  | 'kipo';

export interface OfficeMarginsMm {
  readonly top: number;
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
}

export interface OfficeSpec {
  readonly id: OfficeId;
  readonly label: string;
  readonly shortLabel: string;
  readonly jurisdiction: string;
  readonly paperName: string;
  readonly widthMm: number;
  readonly heightMm: number;
  readonly marginsMm: OfficeMarginsMm;
  readonly minNumeralHeightMm: number;
  readonly minDpi: number;
  readonly figPrefix: string;
  readonly sheetNumberPos: 'top-center' | 'top-right';
  readonly ruleCitation: string;
  readonly notes: string;
}

export type CheckSeverity = 'pass' | 'warn' | 'fail';

export interface CheckItem {
  id: 'color' | 'grayscale' | 'dpi' | 'margins' | 'numerals';
  title: string;
  status: CheckSeverity;
  summary: string;
  detail: string;
}

export interface CalloutRef {
  label: string;
}

export interface AnalyzeBufferInput {
  data: Uint8ClampedArray | Uint8Array;
  width: number;
  height: number;
  naturalWidth?: number;
  naturalHeight?: number;
  office?: OfficeId | OfficeSpec;
  checkAsFullSheet?: boolean;
  numeralHeightMm?: number;
  callouts?: CalloutRef[];
  includeOverlay?: boolean;
}

export interface ComplianceReport {
  office: OfficeId | string;
  ruleCitation: string;
  overall: CheckSeverity;
  score: number;
  effectiveDpiX: number;
  effectiveDpiY: number;
  colorPixelPct: number;
  grayPixelPct: number;
  nonWhiteBgPct: number;
  inkCoveragePct: number;
  marginBoundsPx: { top: number; left: number; right: number; bottom: number };
  marginViolations: { top: boolean; left: boolean; right: boolean; bottom: boolean };
  items: CheckItem[];
  overlayRgba: Uint8ClampedArray | null;
  analyzedWidth: number;
  analyzedHeight: number;
}

export interface BrowserComplianceReport extends ComplianceReport {
  overlayDataUrl: string;
}

export declare const OFFICE_SPECS: Readonly<Record<OfficeId, OfficeSpec>>;
export declare const OFFICE_LIST: readonly OfficeSpec[];

export declare function getOfficeSpec(officeOrSpec: OfficeId | OfficeSpec): OfficeSpec;
export declare function getSightBoxMm(officeOrSpec: OfficeId | OfficeSpec): {
  x: number;
  y: number;
  width: number;
  height: number;
};
export declare function getSightBoxPx(
  officeOrSpec: OfficeId | OfficeSpec,
  dpi?: number,
): {
  sheetWidthPx: number;
  sheetHeightPx: number;
  x: number;
  y: number;
  width: number;
  height: number;
};
export declare function mmToPt(mm: number): number;
export declare function ptToMm(pt: number): number;
export declare function mmToPx(mm: number, dpi?: number): number;

export declare function analyzeRgbaBuffer(input: AnalyzeBufferInput): ComplianceReport;
export declare function checkDimensionsOnly(input: {
  widthPx: number;
  heightPx: number;
  office?: OfficeId | OfficeSpec;
  checkAsFullSheet?: boolean;
}): {
  office: OfficeId | string;
  dpiX: number;
  dpiY: number;
  minDpi: number;
  requiredDpi: number;
  status: CheckSeverity;
};
export declare function analyzeBrowserImage(
  source: HTMLImageElement | HTMLCanvasElement,
  options?: {
    office?: OfficeId | OfficeSpec;
    checkAsFullSheet?: boolean;
    numeralHeightMm?: number;
    callouts?: CalloutRef[];
    maxDim?: number;
  },
): BrowserComplianceReport;
