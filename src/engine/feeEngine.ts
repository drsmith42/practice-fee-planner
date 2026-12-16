import { getBusinessTotals, getPersonalTotals } from './budgetTotals';
import type { TaxBracket, TaxYearConfig } from './taxTables';
import type {
  BusinessBudgetData,
  CalculatorSettings,
  ClientEntry,
  ClientProfile,
  ClientWho,
  PersonalBudgetData,
  PriorityId,
} from './types';

export interface PracticeTaxBreakdown {
  se: number;
  fed: number;
  ca: number;
  total: number;
}

export interface KeepResult {
  p: number;
  t: number;
  r: number;
  k: number;
  cc: number;
}

export interface WantsMap {
  retire: number;
  nest: number;
  vac: number;
  extras: number;
}

export interface PourResult {
  got: Record<PriorityId, number>;
  want: WantsMap;
  avail: number;
  left: number;
}

export interface RosterSummary {
  sess: number;
  rev: number;
  n: number;
  avg: number;
  month: number;
}

export interface ClientTotalsResult {
  today: RosterSummary;
  before: RosterSummary;
  after: RosterSummary;
  byTypeToday: Array<{ who: ClientWho; n: number; avg: number }>;
  usedHrs: number;
  raiseProgress: {
    show: boolean;
    doneRatio: number;
    startedCount: number;
    toldCount: number;
    plannedCount: number;
  };
}

export interface PnLColumns {
  g: number;
  cc: number;
  co: number;
  p: number;
  tx: number;
  k: number;
}

export interface SlidingSpotRow {
  k: number;
  fullSpots: number;
  lowestFee: number | null; // null represents "any fee" (<= 0)
}

export interface ResolvedBudgetSlot {
  id: string;
  label: string;
  personalId: string;
  businessId: string;
  personal: PersonalBudgetData;
  business: BusinessBudgetData;
}

export interface ScenarioResult {
  slotId: string;
  slotLabel: string;
  personalId: string;
  businessId: string;
  /** Aliases kept for compact consumption by InlineValues */
  snapshotId: string;
  snapshotName: string;
  needMo: number;
  costsMo: number;
  ccRate: number;
  ccPercent: number;
  grossNeed: number;
  needTaxMo: number;
  salaryEquivalent: number;
  avgNeed: number;
  cushionTotal: number;
  grossSave: number;
  avgSave: number;
  saveWants: WantsMap;
  saveFill: PourResult;
  saveFull: PourResult;
  cushionMo: number;
  cushionMonths: number;
  shownOrderIds: PriorityId[];
  gapLifeMo: number;
  gapSaveMo: number;
  openHrs: number;
  lifeOpenAvg: number;
  saveOpenAvg: number;
  autoGoalAvg: number;
  goalAvgUsed: number;
  newAvgForGoal: number;
  fullFeeUsed: number;
  slidingMaxK: number;
  slidingRows: SlidingSpotRow[];
  slidingOne: number | null;
  pnlToday: PnLColumns;
  pnlAfter: PnLColumns;
  keepAfterSurplus: number;
  afterWants: WantsMap;
  afterPlanTotal: number;
  afterFill: PourResult;
  afterFull: PourResult;
  afterCushionMonths: number;
  todayTaxDetail: {
    profitMo: number;
    totalMo: number;
    per100: number;
    seMo: number;
    fedMo: number;
    caMo: number;
  };
}

export function formatMoney(n: number): string {
  const absRounded = Math.round(Math.abs(n));
  const prefix = n < 0 && absRounded > 0 ? '−' : '';
  return prefix + '$' + absRounded.toLocaleString('en-US');
}

export function formatMoneySigned(n: number): string {
  const absRounded = Math.round(Math.abs(n));
  if (absRounded === 0) return '$0';
  return (n < 0 ? '−' : '') + '$' + absRounded.toLocaleString('en-US');
}

export function bracket(x: number, br: readonly TaxBracket[]): number {
  let t = 0;
  let lo = 0;
  for (const [hi, r] of br) {
    if (x <= lo) break;
    t += (Math.min(x, hi) - lo) * r;
    lo = hi;
  }
  return t;
}

export function incomeTax(
  practice: number,
  se: number,
  ret: number,
  taxCfg: TaxYearConfig
): { fed: number; ca: number } {
  const agi = Math.max(0, practice - se / 2 - (ret || 0));
  const taxable = Math.max(0, agi - taxCfg.fedStdDeduction);
  let qbi = taxCfg.qbiRate * Math.max(0, practice - se / 2 - (ret || 0));
  if (taxable > taxCfg.qbiStart) {
    qbi *= Math.max(0, 1 - (taxable - taxCfg.qbiStart) / taxCfg.qbiRange);
  }
  qbi = Math.min(qbi, taxCfg.qbiRate * taxable);
  const fed = bracket(taxable - qbi, taxCfg.fedBrackets);
  const ca = Math.max(
    0,
    bracket(Math.max(0, agi - taxCfg.caStdDeduction), taxCfg.caBrackets) - taxCfg.caCredit
  );
  return { fed, ca };
}

export function practiceTax(
  profit: number,
  ret: number,
  taxCfg: TaxYearConfig
): PracticeTaxBreakdown {
  const P = Math.max(0, profit);
  const base = P * taxCfg.seBaseFactor;
  let se =
    Math.min(base, taxCfg.ssWageBase) * taxCfg.oasdiRate +
    base * taxCfg.medicareRate +
    Math.max(0, base - taxCfg.addMedicareThreshold) * taxCfg.addMedicareRate;
  if (base < taxCfg.seMinThreshold) se = 0;

  const withP = incomeTax(P, se, ret || 0, taxCfg);
  const without = incomeTax(0, 0, 0, taxCfg);
  const fed = withP.fed - without.fed;
  const ca = withP.ca - without.ca;
  return { se, fed, ca, total: se + fed + ca };
}

export function w2TakeHome(salary: number, taxCfg: TaxYearConfig): number {
  const fica =
    Math.min(salary, taxCfg.ssWageBase) * (taxCfg.oasdiRate / 2) +
    salary * (taxCfg.medicareRate / 2) +
    Math.max(0, salary - taxCfg.addMedicareThreshold) * taxCfg.addMedicareRate;
  const fed = bracket(Math.max(0, salary - taxCfg.fedStdDeduction), taxCfg.fedBrackets);
  const ca = Math.max(
    0,
    bracket(Math.max(0, salary - taxCfg.caStdDeduction), taxCfg.caBrackets) - taxCfg.caCredit
  );
  return salary - fica - salary * taxCfg.caSdiRate - fed - ca;
}

export function salaryFor(monthlyTakeHome: number, taxCfg: TaxYearConfig): number {
  if (!(monthlyTakeHome > 0)) return 0;
  const target = monthlyTakeHome * 12 + taxCfg.empHealthShare;
  let lo = 0;
  let hi = 2e6;
  for (let i = 0; i < 70; i++) {
    const mid = (lo + hi) / 2;
    if (w2TakeHome(mid, taxCfg) < target) lo = mid;
    else hi = mid;
  }
  return Math.round(hi / 1000) * 1000;
}

export function keepFromGross(
  grossMo: number,
  costsMo: number,
  ccRate: number,
  retRate: number,
  taxCfg: TaxYearConfig
): KeepResult {
  const p = grossMo - grossMo * ccRate - costsMo;
  const r = Math.max(0, p) * (retRate || 0);
  const t = practiceTax(p * 12, r * 12, taxCfg).total / 12;
  return { p, t, r, k: p - t, cc: grossMo * ccRate };
}

export function grossFor(
  needMo: number,
  costsMo: number,
  ccRate: number,
  retRate: number,
  fixedMo: number,
  nestRate: number,
  taxCfg: TaxYearConfig
): number {
  if (!(needMo > 0)) return 0;
  const left = (g: number) => {
    const x = keepFromGross(g, costsMo, ccRate, retRate, taxCfg);
    return x.k - x.r - Math.max(0, x.p) * (nestRate || 0) - (fixedMo || 0);
  };
  let lo = 0;
  let hi = Math.max(1000, (needMo * 3 + costsMo) * 2);
  while (left(hi) < needMo) hi *= 2;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (left(mid) < needMo) lo = mid;
    else hi = mid;
  }
  return hi;
}

export function pourAt(
  profitMo: number,
  phase: 'fill' | 'full',
  needMo: number,
  order: readonly PriorityId[],
  wants: WantsMap,
  taxCfg: TaxYearConfig
): PourResult {
  let r = 0;
  let res: Record<PriorityId, number> = {
    cushion: 0,
    retire: 0,
    nest: 0,
    vac: 0,
    extras: 0,
  };
  let rem = 0;
  let avail = 0;

  for (let n = 0; n < 8; n++) {
    avail = Math.max(0, profitMo - practiceTax(profitMo * 12, r * 12, taxCfg).total / 12 - needMo);
    rem = avail;
    res = { cushion: 0, retire: 0, nest: 0, vac: 0, extras: 0 };
    for (const id of order) {
      if (id === 'cushion') {
        if (phase === 'fill') {
          res.cushion = rem;
          rem = 0;
        }
        continue;
      }
      const g = Math.min(wants[id], rem);
      res[id] = g;
      rem -= g;
    }
    r = res.retire || 0;
  }

  return { got: res, want: wants, avail, left: rem };
}

const parseNum = (v: number | ''): number => {
  if (v === '') return NaN;
  return Number.isFinite(v) ? v : NaN;
};

export function feeToday(c: ClientEntry): number {
  const now = parseNum(c.now);
  const nx = parseNum(c.next);
  const baseNow = Number.isFinite(now) ? now : 0;
  return c.stage === 'started' && Number.isFinite(nx) ? nx : baseNow;
}

export function feeAfter(c: ClientEntry): number {
  const now = parseNum(c.now);
  const nx = parseNum(c.next);
  const baseNow = Number.isFinite(now) ? now : 0;
  return c.stage !== 'none' && Number.isFinite(nx) ? nx : baseNow;
}

export function feeBefore(c: ClientEntry): number {
  const now = parseNum(c.now);
  return Number.isFinite(now) ? now : 0;
}

function summarizeRoster(
  clients: readonly ClientEntry[],
  spy: number,
  feeFn: (c: ClientEntry) => number,
  whoFilter?: ClientWho
): RosterSummary {
  let units = 0;
  let rev = 0;
  let n = 0;
  for (const c of clients) {
    if (whoFilter && c.who !== whoFilter) continue;
    const f = feeFn(c);
    const nowVal = parseNum(c.now);
    if (!(nowVal > 0) && !(f > 0)) continue;
    const s = spy * c.freq;
    const u = (s * c.len) / 50;
    units += u;
    rev += s * f;
    n++;
  }
  return {
    sess: units,
    rev,
    n,
    avg: units > 0 ? rev / units : 0,
    month: rev / 12,
  };
}

export function computeClientTotals(
  clients: readonly ClientEntry[],
  sessionsPerYear: number
): ClientTotalsResult {
  const spy = sessionsPerYear || 42;
  const today = summarizeRoster(clients, spy, feeToday);
  const before = summarizeRoster(clients, spy, feeBefore);
  const after = summarizeRoster(clients, spy, feeAfter);

  const byTypeToday = (['ind', 'cpl', 'fam'] as const)
    .map((who) => {
      const x = summarizeRoster(clients, spy, feeToday, who);
      return x.n > 0 ? { who, n: x.n, avg: x.avg } : null;
    })
    .filter((x): x is { who: ClientWho; n: number; avg: number } => x !== null);

  const usedHrs = clients.reduce((t, c) => {
    const nowVal = parseNum(c.now);
    return t + (nowVal > 0 ? (c.freq * c.len) / 50 : 0);
  }, 0);

  const showProgress = today.n > 0 && after.avg > before.avg + 0.5;
  const span = after.avg - before.avg;
  const doneRatio = showProgress && span > 0 ? Math.max(0, Math.min(1, (today.avg - before.avg) / span)) : 0;

  return {
    today,
    before,
    after,
    byTypeToday,
    usedHrs,
    raiseProgress: {
      show: showProgress,
      doneRatio,
      startedCount: clients.filter((c) => c.stage === 'started').length,
      toldCount: clients.filter((c) => c.stage === 'told').length,
      plannedCount: clients.filter((c) => c.stage === 'plan' && Number.isFinite(parseNum(c.next))).length,
    },
  };
}

export function computeScenarioResult(
  slot: ResolvedBudgetSlot,
  clientProfile: ClientProfile,
  clientTotals: ClientTotalsResult,
  settings: CalculatorSettings,
  taxCfg: TaxYearConfig
): ScenarioResult {
  const personalTotals = getPersonalTotals(slot.personal);
  const bizTotals = getBusinessTotals(slot.business);

  const needMo = personalTotals.totalMonthly;
  const costsMo = bizTotals.totalMonthlyPracticeCosts;
  const ccPercent = bizTotals.cardFeePercent;
  const ccRate = ccPercent / 100;
  const spy = clientProfile.sessionsPerYear || 42;
  const full = clientProfile.fullCaseload;

  const grossNeed = grossFor(needMo, costsMo, ccRate, 0, 0, 0, taxCfg);
  const needTaxMo = grossNeed > 0 ? keepFromGross(grossNeed, costsMo, ccRate, 0, taxCfg).t : 0;
  const salaryEquivalent = needMo > 0 ? salaryFor(needMo, taxCfg) : 0;
  const avgNeed = grossNeed > 0 && full > 0 ? (grossNeed * 12) / (full * spy) : 0;

  const retRate = settings.retirePct / 100;
  const nestRate = settings.nestPct / 100;
  const vacMo = settings.vacation / 12;
  const extrasMo = settings.extras / 12;
  const fixedMo = vacMo + extrasMo;
  const cushionTotal = needMo * 6;

  const grossSave = grossFor(needMo, costsMo, ccRate, retRate, fixedMo, nestRate, taxCfg);
  const avgSave = grossSave > 0 && full > 0 ? (grossSave * 12) / (full * spy) : 0;
  const saveX =
    grossSave > 0
      ? keepFromGross(grossSave, costsMo, ccRate, retRate, taxCfg)
      : { p: 0, r: 0, t: 0, k: 0, cc: 0 };

  const wantsAt = (p: number): WantsMap => ({
    retire: Math.max(0, p) * retRate,
    nest: Math.max(0, p) * nestRate,
    vac: vacMo,
    extras: extrasMo,
  });

  const saveWants = wantsAt(saveX.p);
  const saveWantsUnit = wantsAt(1);
  const shownOrderIds = settings.order.filter((id) => id === 'cushion' || saveWantsUnit[id] > 0);
  const monthsFor = (x: number): number => (x > 0.5 ? Math.ceil(cushionTotal / x) : 0);

  const saveFill = pourAt(saveX.p, 'fill', needMo, settings.order, saveWants, taxCfg);
  const saveFull = pourAt(saveX.p, 'full', needMo, settings.order, saveWants, taxCfg);
  const cushionMo = grossSave > 0 ? saveFill.got.cushion : 0;
  const cushionMonths = monthsFor(cushionMo);

  const { today, after, usedHrs } = clientTotals;
  const gapLifeMo = grossNeed - after.month;
  const gapSaveMo = grossSave - after.month;

  const openHrs = full - usedHrs;
  const perNew = (x: number): number => x / ((openHrs * spy) / 12);
  const lifeOpenAvg = openHrs > 0.25 ? perNew(grossNeed - after.month) : 0;
  const saveOpenAvg = openHrs > 0.25 ? perNew(grossSave - after.month) : 0;

  const autoGoalRaw = avgSave || avgNeed;
  const autoGoalAvg = autoGoalRaw > 0 ? Math.round(autoGoalRaw) : 0;
  const slotGoalOverride = settings.goalAvgOverrides?.[slot.id] ?? null;
  const goalAvgUsed =
    slotGoalOverride !== null && slotGoalOverride > 0 ? slotGoalOverride : autoGoalAvg;

  const newSess = openHrs * spy;
  const newAvgForGoal =
    goalAvgUsed > 0 && openHrs > 0.25
      ? (goalAvgUsed * (after.sess + newSess) - after.rev) / newSess
      : 0;

  const autoFullFee = newAvgForGoal > 0 ? Math.ceil(newAvgForGoal / 5) * 5 + 10 : 0;
  const fullFeeUsed =
    settings.fullFeeOverride !== null && settings.fullFeeOverride > 0
      ? settings.fullFeeOverride
      : autoFullFee;

  const slidingMaxK = Math.min(5, Math.floor(openHrs) - 1);
  const lowFor = (k: number): number => (newAvgForGoal * openHrs - fullFeeUsed * (openHrs - k)) / k;
  const slidingRows: SlidingSpotRow[] = [];
  if (goalAvgUsed > 0 && openHrs > 0.25 && fullFeeUsed > newAvgForGoal + 0.5 && newAvgForGoal > 0) {
    for (let k = 1; k <= slidingMaxK; k++) {
      const s = lowFor(k);
      slidingRows.push({
        k,
        fullSpots: Math.round((openHrs - k) * 10) / 10,
        lowestFee: s <= 0 ? null : Math.ceil(s),
      });
    }
  }
  const slidingOneRaw = openHrs > 0.25 ? lowFor(1) : 0;
  const slidingOne = slidingOneRaw <= 0 ? null : Math.ceil(slidingOneRaw);

  const toPnL = (g: number): PnLColumns => {
    const r = keepFromGross(g, costsMo, ccRate, 0, taxCfg);
    return { g, cc: r.cc, co: costsMo, p: r.p, tx: r.t, k: r.k };
  };
  const pnlToday = toPnL(today.month);
  const pnlAfter = toPnL(after.month);

  const keepAfterSurplus = pnlAfter.k - needMo;
  const afterWants = wantsAt(pnlAfter.p);
  const afterPlanTotal = afterWants.retire + afterWants.nest + afterWants.vac + afterWants.extras;
  const afterFill = pourAt(pnlAfter.p, 'fill', needMo, settings.order, afterWants, taxCfg);
  const afterFull = pourAt(pnlAfter.p, 'full', needMo, settings.order, afterWants, taxCfg);
  const afterCushionMonths = monthsFor(afterFill.got.cushion);

  const todayTaxYearly =
    pnlToday.p > 0 ? practiceTax(pnlToday.p * 12, 0, taxCfg) : { se: 0, fed: 0, ca: 0, total: 0 };
  const todayTaxDetail = {
    profitMo: pnlToday.p,
    totalMo: todayTaxYearly.total / 12,
    per100: pnlToday.p > 0 ? Math.round((todayTaxYearly.total / (pnlToday.p * 12)) * 100) : 0,
    seMo: todayTaxYearly.se / 12,
    fedMo: todayTaxYearly.fed / 12,
    caMo: todayTaxYearly.ca / 12,
  };

  return {
    slotId: slot.id,
    slotLabel: slot.label,
    personalId: slot.personalId,
    businessId: slot.businessId,
    snapshotId: slot.id,
    snapshotName: slot.label,
    needMo,
    costsMo,
    ccRate,
    ccPercent,
    grossNeed,
    needTaxMo,
    salaryEquivalent,
    avgNeed,
    cushionTotal,
    grossSave,
    avgSave,
    saveWants,
    saveFill,
    saveFull,
    cushionMo,
    cushionMonths,
    shownOrderIds,
    gapLifeMo,
    gapSaveMo,
    openHrs,
    lifeOpenAvg,
    saveOpenAvg,
    autoGoalAvg,
    goalAvgUsed,
    newAvgForGoal,
    fullFeeUsed,
    slidingMaxK,
    slidingRows,
    slidingOne,
    pnlToday,
    pnlAfter,
    keepAfterSurplus,
    afterWants,
    afterPlanTotal,
    afterFill,
    afterFull,
    afterCushionMonths,
    todayTaxDetail,
  };
}
