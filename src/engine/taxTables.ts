export type TaxYearId = '2026' | '2027';

export type TaxBracket = readonly [number, number];

export interface TaxYearConfig {
  year: TaxYearId;
  label: string;
  isProvisional: boolean;
  /** Social Security wage base cap for OASDI (12.4% SE / 6.2% W-2). */
  ssWageBase: number;
  /** Schedule SE multiplier (0.9235 = 1 - 7.65%). */
  seBaseFactor: number;
  /** Minimum net SE earnings subject to SE tax ($400). */
  seMinThreshold: number;
  oasdiRate: number;
  medicareRate: number;
  addMedicareRate: number;
  addMedicareThreshold: number;
  /** 2026 Federal Single standard deduction ($16,100). */
  fedStdDeduction: number;
  /** Federal Single marginal brackets: [upperBound, rate]. */
  fedBrackets: readonly TaxBracket[];
  /** Qualified Business Income (Section 199A) deduction rate and SSTB phaseout. */
  qbiRate: number;
  qbiStart: number;
  qbiRange: number;
  /** California Single standard deduction, personal exemption credit, and brackets. */
  caStdDeduction: number;
  caCredit: number;
  caBrackets: readonly TaxBracket[];
  /** California SDI rate and annualized employer health share used for W-2 salary equivalent. */
  caSdiRate: number;
  empHealthShare: number;
}

const FED_BRACKETS_2026: readonly TaxBracket[] = [
  [12400, 0.1],
  [50400, 0.12],
  [105700, 0.22],
  [201775, 0.24],
  [256225, 0.32],
  [640600, 0.35],
  [Infinity, 0.37],
];

const CA_BRACKETS_2025: readonly TaxBracket[] = [
  [11079, 0.01],
  [26264, 0.02],
  [41452, 0.04],
  [57542, 0.06],
  [72724, 0.08],
  [371479, 0.093],
  [445771, 0.103],
  [742953, 0.113],
  [Infinity, 0.123],
];

export const DEFAULT_TAX_TABLES: Record<TaxYearId, TaxYearConfig> = {
  '2026': {
    year: '2026',
    label: '2026 Tax Year (Published Federal + Latest California)',
    isProvisional: false,
    ssWageBase: 184500,
    seBaseFactor: 0.9235,
    seMinThreshold: 400,
    oasdiRate: 0.124,
    medicareRate: 0.029,
    addMedicareRate: 0.009,
    addMedicareThreshold: 200000,
    fedStdDeduction: 16100,
    fedBrackets: FED_BRACKETS_2026,
    qbiRate: 0.2,
    qbiStart: 201775,
    qbiRange: 75000,
    caStdDeduction: 5706,
    caCredit: 153,
    caBrackets: CA_BRACKETS_2025,
    caSdiRate: 0.013,
    empHealthShare: 1440,
  },
  '2027': {
    year: '2027',
    label: '2027 Tax Year (2026 Baseline — Editable When IRS/FTB Publish)',
    isProvisional: true,
    ssWageBase: 184500,
    seBaseFactor: 0.9235,
    seMinThreshold: 400,
    oasdiRate: 0.124,
    medicareRate: 0.029,
    addMedicareRate: 0.009,
    addMedicareThreshold: 200000,
    fedStdDeduction: 16100,
    fedBrackets: FED_BRACKETS_2026,
    qbiRate: 0.2,
    qbiStart: 201775,
    qbiRange: 75000,
    caStdDeduction: 5706,
    caCredit: 153,
    caBrackets: CA_BRACKETS_2025,
    caSdiRate: 0.013,
    empHealthShare: 1440,
  },
};

export function resolveTaxConfig(
  taxYear: TaxYearId,
  overrides2027?: Partial<TaxYearConfig>
): TaxYearConfig {
  const base = DEFAULT_TAX_TABLES[taxYear];
  if (taxYear === '2027' && overrides2027) {
    return {
      ...base,
      ...overrides2027,
      year: '2027',
    };
  }
  return base;
}
