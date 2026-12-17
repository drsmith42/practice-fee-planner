import { afterEach, describe, expect, it, vi } from 'vitest';
import { getBusinessTotals, getPersonalTotals } from '../budgetTotals';
import {
  computeClientTotals,
  computeScenarioResult,
  formatMoney,
  grossFor,
  keepFromGross,
  practiceTax,
  salaryFor,
  type ResolvedBudgetSlot,
} from '../feeEngine';
import { DEFAULT_TAX_TABLES, resolveTaxConfig } from '../taxTables';
import type { CalculatorSettings, ClientEntry, ClientProfile } from '../types';
import {
  createInitialAppState,
  createSeedBusinessProfiles,
  createSeedPersonalProfiles,
  getComparisonSlotLabel,
} from '../../data/seedData';
import {
  STORAGE_KEY,
  WINDOW_NAME_PREFIX,
  createBusinessProfile,
  createPersonalProfile,
  detectStorageEnvironment,
  getSaveShortcutLabel,
  loadAppState,
  saveAppState,
  validateAppState,
} from '../../utils/storage';
import {
  CURRENT_BUILD,
  checkForAppUpdate,
  isNewerBuild,
} from '../../utils/updater';
import { computeDropIndex, reorderList } from '../../utils/reorder';

describe('Fee & Tax Calculation Engine (Reference Parity & Multi-Profile)', () => {
  const tax2026 = DEFAULT_TAX_TABLES['2026'];

  it('matches California fee calculator reference defaults to the exact dollar', () => {
    const slot: ResolvedBudgetSlot = {
      id: 'ref',
      label: 'Reference',
      personalId: 'p-ref',
      businessId: 'b-ref',
      personal: {
        monthlyCategories: [
          {
            id: 'need',
            name: 'Living',
            amount: 6000,
            notes: '',
            included: true,
            rocketMoney: false,
            subItems: [],
          },
        ],
        annualBills: [],
      },
      business: {
        annualRates: [],
        subscriptions: [],
        trainingsTravelSupplies: [],
        directExpenses: [
          {
            id: 'costs',
            name: 'Practice Costs',
            group: 'fixed',
            monthlyAmount: 3020,
            notes: '',
            included: true,
          },
        ],
        cardFeePercent: 3,
      },
    };

    const clientProfile: ClientProfile = {
      id: 'cp-ref',
      name: 'Ref',
      clients: [],
      fullCaseload: 20,
      sessionsPerYear: 42,
    };

    const settings: CalculatorSettings = {
      vacation: 3000,
      extras: 0,
      retirePct: 15,
      nestPct: 5,
      order: ['cushion', 'retire', 'nest', 'vac', 'extras'],
      goalAvgOverrides: {},
      fullFeeOverride: null,
      taxYear: '2026',
    };

    const clientTotals = computeClientTotals([], 42);
    const res = computeScenarioResult(slot, clientProfile, clientTotals, settings, tax2026);

    expect(Math.round(res.grossNeed)).toBe(11530);
    expect(Math.round(res.grossNeed * 12)).toBe(138358);
    expect(Math.round(res.needTaxMo)).toBe(2164);
    expect(res.salaryEquivalent).toBe(101000);
    expect(Math.round(res.avgNeed)).toBe(165);

    expect(Math.round(res.grossSave)).toBe(15096);
    expect(Math.round(res.grossSave * 12)).toBe(181152);
    expect(Math.round(res.avgSave)).toBe(216);

    expect(Math.round(res.cushionMo)).toBe(2106);
    expect(res.cushionMonths).toBe(18);
    expect(Math.round(res.saveFull.want.retire)).toBe(1743);
    expect(Math.round(res.saveFull.want.nest)).toBe(581);
    expect(Math.round(res.saveFull.want.vac)).toBe(250);
  });

  it('handles OASDI cap, Additional Medicare, and QBI SSTB phaseout accurately at high profit', () => {
    const highProfit = 280000;
    const tax = practiceTax(highProfit, 0, tax2026);
    const base = highProfit * 0.9235;
    const expectedSe =
      184500 * 0.124 + base * 0.029 + (base - 200000) * 0.009;
    expect(tax.se).toBeCloseTo(expectedSe, 6);

    const midTax = practiceTax(230000, 0, tax2026);
    const lowTax = practiceTax(150000, 0, tax2026);
    expect(tax.fed).toBeGreaterThan(midTax.fed);
    expect(midTax.fed).toBeGreaterThan(lowTax.fed);
    expect(salaryFor(15000, tax2026)).toBeGreaterThan(250000);

    const g = grossFor(8000, 2000, 0.029, 0.15, 250, 0.05, tax2026);
    const k = keepFromGross(g, 2000, 0.029, 0.15, tax2026);
    const leftover = k.k - k.r - k.p * 0.05 - 250;
    expect(leftover).toBeCloseTo(8000, 1);
  });

  it('correctly weights 50/75/90 min lengths, weekly/biweekly/monthly frequencies, and raise stages', () => {
    const clients: ClientEntry[] = [
      {
        id: '1',
        init: 'AA',
        who: 'cpl',
        len: 75,
        freq: 1,
        now: 300,
        next: 330,
        stage: 'started',
        date: '2026-11-01',
      },
      {
        id: '2',
        init: 'BB',
        who: 'fam',
        len: 90,
        freq: 0.5,
        now: 270,
        next: 300,
        stage: 'told',
        date: '2026-12-01',
      },
      {
        id: '3',
        init: 'CC',
        who: 'ind',
        len: 50,
        freq: 0.25,
        now: 200,
        next: 250,
        stage: 'none',
        date: '',
      },
    ];

    const tot = computeClientTotals(clients, 42);
    expect(tot.usedHrs).toBeCloseTo(1.5 + 0.9 + 0.25, 6);
    expect(tot.today.sess).toBeCloseTo(111.3, 6);
    expect(tot.today.rev).toBeCloseTo(21630, 6);
    expect(tot.before.rev).toBeCloseTo(20370, 6);
    expect(tot.after.rev).toBeCloseTo(22260, 6);
    expect(tot.raiseProgress.startedCount).toBe(1);
    expect(tot.raiseProgress.toldCount).toBe(1);
    expect(tot.raiseProgress.plannedCount).toBe(0);
  });

  it('computes sliding scale k=1..5 and "any fee" thresholds accurately', () => {
    const state = createInitialAppState();
    const pers = state.personalProfiles[0];
    const biz = state.businessProfiles[0];
    const slot: ResolvedBudgetSlot = {
      id: 'slot-1',
      label: pers.name,
      personalId: pers.id,
      businessId: biz.id,
      personal: pers.data,
      business: biz.data,
    };
    const cp: ClientProfile = {
      id: 'cp-empty',
      name: 'Empty',
      clients: [],
      fullCaseload: 20,
      sessionsPerYear: 42,
    };
    const settings: CalculatorSettings = {
      ...state.settings,
      goalAvgOverrides: { 'slot-1': 210 },
      fullFeeOverride: 250,
    };
    const tot = computeClientTotals([], 42);
    const res = computeScenarioResult(slot, cp, tot, settings, tax2026);

    expect(res.openHrs).toBe(20);
    expect(res.newAvgForGoal).toBeCloseTo(210, 6);
    expect(res.slidingRows).toHaveLength(5);
    expect(res.slidingRows[0].lowestFee).toBeNull();
    expect(res.slidingRows[4].lowestFee).toBe(90);
  });

  it('seeds generic template profiles with exact expected totals', () => {
    const [persBaseline, persLower] = createSeedPersonalProfiles();
    const [bizBaseline, bizLower] = createSeedBusinessProfiles();

    const totBaselinePers = getPersonalTotals(persBaseline.data);
    expect(totBaselinePers.monthlyRegular).toBeCloseTo(4700, 2);
    expect(totBaselinePers.annualBillsYearly).toBeCloseTo(3600, 2);
    expect(totBaselinePers.totalMonthly).toBeCloseTo(5000, 2);
    expect(formatMoney(totBaselinePers.totalMonthly)).toBe('$5,000');

    const totLowerPers = getPersonalTotals(persLower.data);
    expect(totLowerPers.monthlyRegular).toBeCloseTo(3900, 2);
    expect(totLowerPers.totalMonthly).toBeCloseTo(4200, 2);
    expect(formatMoney(totLowerPers.totalMonthly)).toBe('$4,200');

    const totBaselineBiz = getBusinessTotals(bizBaseline.data);
    expect(totBaselineBiz.annualRatesMonthly).toBeCloseTo(100, 2);
    expect(totBaselineBiz.subscriptionsMonthly).toBeCloseTo(200, 2);
    expect(totBaselineBiz.trainingsMonthly).toBeCloseTo(200, 2);
    expect(totBaselineBiz.fixedDirectMonthly).toBeCloseTo(40, 2);
    expect(totBaselineBiz.variableDirectMonthly).toBeCloseTo(960, 2);
    expect(totBaselineBiz.totalMonthlyPracticeCosts).toBeCloseTo(1500, 2);
    expect(totBaselineBiz.cardFeePercent).toBe(2.9);

    const totLowerBiz = getBusinessTotals(bizLower.data);
    expect(totLowerBiz.totalMonthlyPracticeCosts).toBeCloseTo(1250, 2);
    expect(totLowerBiz.cardFeePercent).toBe(2.9);
  });

  it('supports 2027 tax year overrides cleanly without mutating 2026', () => {
    const state = createInitialAppState();
    const pers = state.personalProfiles[0];
    const biz = state.businessProfiles[0];
    const cp = state.clientProfiles[0];
    const slot: ResolvedBudgetSlot = {
      id: 'slot-1',
      label: pers.name,
      personalId: pers.id,
      businessId: biz.id,
      personal: pers.data,
      business: biz.data,
    };
    const tot = computeClientTotals(cp.clients, cp.sessionsPerYear);

    const cfg2026 = resolveTaxConfig('2026', { fedStdDeduction: 20000 });
    expect(cfg2026.fedStdDeduction).toBe(16100);

    const cfg2027 = resolveTaxConfig('2027', { fedStdDeduction: 20000 });
    expect(cfg2027.fedStdDeduction).toBe(20000);
    expect(cfg2027.isProvisional).toBe(true);

    const r2026 = computeScenarioResult(slot, cp, tot, state.settings, cfg2026);
    const r2027 = computeScenarioResult(slot, cp, tot, state.settings, cfg2027);
    expect(r2027.needTaxMo).toBeLessThan(r2026.needTaxMo);
    expect(r2027.grossNeed).toBeLessThan(r2026.grossNeed);
  });

  it('generates short combo name when Personal and Business match and combined label when mixed', () => {
    const pers = createSeedPersonalProfiles();
    const biz = createSeedBusinessProfiles();

    expect(
      getComparisonSlotLabel(
        { id: 's1', personalId: pers[0].id, businessId: biz[0].id },
        pers,
        biz
      )
    ).toBe('Baseline Plan');

    expect(
      getComparisonSlotLabel(
        { id: 's2', personalId: pers[0].id, businessId: biz[1].id },
        pers,
        biz
      )
    ).toBe('Baseline Plan Pers / Lower Cost Plan Biz');

    expect(
      getComparisonSlotLabel(
        { id: 's3', personalId: 'p-cut', businessId: biz[1].id },
        [{ ...pers[0], id: 'p-cut', name: 'Cut Rent Pers' }],
        biz
      )
    ).toBe('Cut Rent Pers / Lower Cost Plan Biz');
  });

  it('keeps Step 3 sliding-scale outputs distinct across Baseline Plan vs Lower Cost Plan', () => {
    const state = createInitialAppState();
    const [persBaseline, persLower] = state.personalProfiles;
    const [bizBaseline, bizLower] = state.businessProfiles;

    const syntheticClients: ClientEntry[] = Array.from({ length: 9 }, (_, i) => ({
      id: `syn-${i + 1}`,
      init: `CL${i + 1}`,
      who: i % 4 === 0 ? 'cpl' : 'ind',
      len: i === 8 ? 75 : 50,
      freq: 1,
      now: 140 + i * 15,
      next: i === 0 ? 250 : i === 1 ? 120 : '',
      stage: 'plan',
      date: '',
    }));

    const cp9: ClientProfile = {
      id: 'cp-9',
      name: '9 Clients Plan',
      clients: syntheticClients,
      fullCaseload: 15,
      sessionsPerYear: 43,
    };
    const tot = computeClientTotals(cp9.clients, cp9.sessionsPerYear);
    const settings: CalculatorSettings = {
      ...state.settings,
      fullFeeOverride: 250,
      goalAvgOverrides: {},
    };

    const resBaseline = computeScenarioResult(
      {
        id: 'slot-base',
        label: 'Baseline Plan',
        personalId: persBaseline.id,
        businessId: bizBaseline.id,
        personal: persBaseline.data,
        business: bizBaseline.data,
      },
      cp9,
      tot,
      settings,
      tax2026
    );
    const resLower = computeScenarioResult(
      {
        id: 'slot-lower',
        label: 'Lower Cost Plan',
        personalId: persLower.id,
        businessId: bizLower.id,
        personal: persLower.data,
        business: bizLower.data,
      },
      cp9,
      tot,
      settings,
      tax2026
    );

    expect(resBaseline.goalAvgUsed).toBeGreaterThan(resLower.goalAvgUsed);
    expect(resBaseline.newAvgForGoal).toBeGreaterThan(resLower.newAvgForGoal);
    expect(resBaseline.slidingRows[1]?.lowestFee).not.toBe(
      resLower.slidingRows[1]?.lowestFee
    );
  });

  it('recalculates needed fees and open spots when switching client profile tabs', () => {
    const state = createInitialAppState();
    const slot: ResolvedBudgetSlot = {
      id: 'slot-1',
      label: 'Baseline Plan',
      personalId: state.personalProfiles[0].id,
      businessId: state.businessProfiles[0].id,
      personal: state.personalProfiles[0].data,
      business: state.businessProfiles[0].data,
    };

    const cp20: ClientProfile = {
      id: 'cp-20',
      name: '20 Clients',
      clients: state.clientProfiles[0].clients,
      fullCaseload: 20,
      sessionsPerYear: 42,
    };
    const cp10: ClientProfile = {
      id: 'cp-10',
      name: '10 Clients',
      clients: state.clientProfiles[0].clients,
      fullCaseload: 10,
      sessionsPerYear: 43,
    };

    const res20 = computeScenarioResult(
      slot,
      cp20,
      computeClientTotals(cp20.clients, cp20.sessionsPerYear),
      state.settings,
      tax2026
    );
    const res10 = computeScenarioResult(
      slot,
      cp10,
      computeClientTotals(cp10.clients, cp10.sessionsPerYear),
      state.settings,
      tax2026
    );

    expect(res10.openHrs).toBe(6);
    expect(res20.openHrs).toBe(16);
    expect(res10.avgNeed).toBeGreaterThan(res20.avgNeed);
  });

  it('migrates legacy v1 AppState JSON cleanly to v2 with independent profiles & client profile', () => {
    const seed = createInitialAppState();
    const v1 = {
      version: 1,
      snapshots: [
        {
          id: 'snap-a',
          name: 'Custom Alpha',
          createdAt: '2026-12-13T00:00:00Z',
          updatedAt: '2026-12-13T00:00:00Z',
          personal: seed.personalProfiles[0].data,
          business: { ...seed.businessProfiles[0].data, cardFeePercent: 3.1 },
        },
        {
          id: 'snap-b',
          name: 'Custom Beta',
          createdAt: '2026-12-13T00:00:00Z',
          updatedAt: '2026-12-13T00:00:00Z',
          personal: seed.personalProfiles[1].data,
          business: seed.businessProfiles[1].data,
        },
      ],
      editingSnapshotId: 'snap-b',
      comparedSnapshotIds: ['snap-a', 'snap-b'],
      clients: seed.clientProfiles[0].clients.slice(0, 3),
      settings: {
        vacation: 4500,
        extras: 600,
        retirePct: 12,
        nestPct: 6,
        fullCaseload: 16,
        sessionsPerYear: 44,
        order: ['cushion', 'retire', 'nest', 'vac', 'extras'],
        goalAvgOverride: 180,
        fullFeeOverride: 240,
        taxYear: '2027',
      },
      activeTab: 'business',
      hasSeenOnboarding: true,
    };

    const migrated = validateAppState(v1, seed);
    expect(migrated.version).toBe(2);
    expect(migrated.personalProfiles).toHaveLength(2);
    expect(migrated.businessProfiles).toHaveLength(2);
    expect(migrated.businessProfiles[0].data.cardFeePercent).toBe(3.1);
    expect(migrated.editingPersonalId).toBe('pers-snap-b');
    expect(migrated.editingBusinessId).toBe('biz-snap-b');
    expect(migrated.comparisonSlots).toHaveLength(2);
    expect(migrated.clientProfiles).toHaveLength(1);
    expect(migrated.clientProfiles[0].clients).toHaveLength(3);
    expect(migrated.clientProfiles[0].fullCaseload).toBe(16);
    expect(migrated.clientProfiles[0].sessionsPerYear).toBe(44);
    expect(migrated.settings.goalAvgOverrides).toEqual({});
    expect(migrated.settings.taxYear).toBe('2027');
    expect(migrated.activeTab).toBe('business');
    expect(migrated.lastSavedAt).toBe(1);
  });
});

class MemoryWebStorage {
  private map = new Map<string, string>();
  constructor(private shouldThrow = false) {}

  getItem(key: string): string | null {
    if (this.shouldThrow) throw new Error('Storage blocked');
    return this.map.get(key) ?? null;
  }

  setItem(key: string, val: string): void {
    if (this.shouldThrow) throw new Error('Storage blocked');
    this.map.set(key, String(val));
  }

  removeItem(key: string): void {
    if (this.shouldThrow) throw new Error('Storage blocked');
    this.map.delete(key);
  }
}

describe('Multi-Layer Persistence & Autosave', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('persists newly created profiles, budget edits, and client tabs synchronously across saveAppState/loadAppState', () => {
    const ls = new MemoryWebStorage();
    const ss = new MemoryWebStorage();
    const win = {
      name: '',
      location: { protocol: 'https:' },
      isSecureContext: true,
    };
    vi.stubGlobal('localStorage', ls);
    vi.stubGlobal('sessionStorage', ss);
    vi.stubGlobal('window', win);

    const state = createInitialAppState();
    const customPersData = {
      ...state.personalProfiles[0].data,
      monthlyCategories: state.personalProfiles[0].data.monthlyCategories.map((c, idx) =>
        idx === 0 ? { ...c, amount: 2222 } : c
      ),
    };
    const newPers = createPersonalProfile('Solo Studio Pers', customPersData);
    const newBiz = createBusinessProfile('Solo Studio Biz', {
      ...state.businessProfiles[0].data,
      cardFeePercent: 3.2,
    });
    const edited = {
      ...state,
      personalProfiles: [...state.personalProfiles, newPers],
      businessProfiles: [...state.businessProfiles, newBiz],
      editingPersonalId: newPers.id,
      editingBusinessId: newBiz.id,
      comparisonSlots: [
        ...state.comparisonSlots,
        { id: 'slot-custom', personalId: newPers.id, businessId: newBiz.id },
      ],
      clientProfiles: state.clientProfiles.map((cp, idx) =>
        idx === 0 ? { ...cp, name: '18 Clients Plan', fullCaseload: 18 } : cp
      ),
      lastSavedAt: 1_765_900_000_000,
    };

    const res = saveAppState(edited, { skipIndexedDB: true });
    expect(res.ok).toBe(true);
    expect(res.localStorageOk).toBe(true);
    expect(res.sessionStorageOk).toBe(true);
    expect(res.windowNameOk).toBe(true);
    expect(win.name.startsWith(WINDOW_NAME_PREFIX)).toBe(true);

    const reloaded = loadAppState();
    expect(reloaded.personalProfiles).toHaveLength(3);
    expect(reloaded.personalProfiles[2].name).toBe('Solo Studio Pers');
    expect(reloaded.personalProfiles[2].data.monthlyCategories[0].amount).toBe(2222);
    expect(reloaded.businessProfiles).toHaveLength(3);
    expect(reloaded.businessProfiles[2].data.cardFeePercent).toBe(3.2);
    expect(reloaded.comparisonSlots).toHaveLength(3);
    expect(reloaded.clientProfiles[0].name).toBe('18 Clients Plan');
    expect(reloaded.clientProfiles[0].fullCaseload).toBe(18);
    expect(reloaded.lastSavedAt).toBe(1_765_900_000_000);
  });

  it('recovers saved state from window.name / sessionStorage when localStorage is empty or throws', () => {
    const lsThrows = new MemoryWebStorage(true);
    const ss = new MemoryWebStorage();
    const win = {
      name: '',
      location: { protocol: 'file:' },
      isSecureContext: false,
    };
    vi.stubGlobal('localStorage', lsThrows);
    vi.stubGlobal('sessionStorage', ss);
    vi.stubGlobal('window', win);

    const state = createInitialAppState();
    const customPers = createPersonalProfile('Saved In Session', state.personalProfiles[0].data);
    const saved = {
      ...state,
      personalProfiles: [...state.personalProfiles, customPers],
      lastSavedAt: 1_765_900_001_000,
    };

    const res = saveAppState(saved, { skipIndexedDB: true });
    expect(res.localStorageOk).toBe(false);
    expect(res.sessionStorageOk).toBe(true);
    expect(res.windowNameOk).toBe(true);
    expect(res.ok).toBe(true);

    ss.removeItem(STORAGE_KEY);
    const recoveredFromWindowName = loadAppState();
    expect(recoveredFromWindowName.personalProfiles).toHaveLength(3);
    expect(recoveredFromWindowName.personalProfiles[2].name).toBe('Saved In Session');
  });

  it('picks the newest lastSavedAt across layers and gives legacy pre-timestamp saves priority over defaults', () => {
    const ls = new MemoryWebStorage();
    const ss = new MemoryWebStorage();
    const win = {
      name: '',
      location: { protocol: 'https:' },
      isSecureContext: true,
    };
    vi.stubGlobal('localStorage', ls);
    vi.stubGlobal('sessionStorage', ss);
    vi.stubGlobal('window', win);

    const base = createInitialAppState();
    const olderLs = {
      ...base,
      activeTab: 'personal' as const,
      lastSavedAt: 5000,
    };
    const newerWin = {
      ...base,
      activeTab: 'business' as const,
      lastSavedAt: 9000,
    };
    ls.setItem(STORAGE_KEY, JSON.stringify(olderLs));
    win.name = WINDOW_NAME_PREFIX + JSON.stringify(newerWin);

    expect(loadAppState().activeTab).toBe('business');

    const { lastSavedAt: _omit, ...legacyWithoutTs } = {
      ...base,
      activeTab: 'personal' as const,
    };
    win.name = '';
    ls.setItem(STORAGE_KEY, JSON.stringify(legacyWithoutTs));
    ss.setItem(STORAGE_KEY, JSON.stringify({ ...base, activeTab: 'fees', lastSavedAt: 0 }));

    const loaded = loadAppState();
    expect(loaded.lastSavedAt).toBe(1);
    expect(loaded.activeTab).toBe('personal');
  });

  it('flags Safari + file:// as ephemeral while Safari + https:// is persistent', () => {
    const ls = new MemoryWebStorage();
    vi.stubGlobal('localStorage', ls);
    vi.stubGlobal('navigator', {
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
    });

    vi.stubGlobal('window', {
      location: { protocol: 'file:' },
      isSecureContext: false,
    });
    const safariFileEnv = detectStorageEnvironment();
    expect(safariFileEnv.isFileProtocol).toBe(true);
    expect(safariFileEnv.isSafari).toBe(true);
    expect(safariFileEnv.isEphemeral).toBe(true);

    vi.stubGlobal('window', {
      location: { protocol: 'https:' },
      isSecureContext: true,
    });
    const safariHttpsEnv = detectStorageEnvironment();
    expect(safariHttpsEnv.isFileProtocol).toBe(false);
    expect(safariHttpsEnv.isSafari).toBe(true);
    expect(safariHttpsEnv.isEphemeral).toBe(false);
  });
});

describe('Hosted Auto-Updater', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('detects newer build timestamps cleanly without false positives on identical or older builds', () => {
    expect(
      isNewerBuild('2026-12-16T20:00:00.000Z', '2026-12-16T20:05:00.000Z')
    ).toBe(true);
    expect(
      isNewerBuild('2026-12-16T20:00:00.000Z', '2026-12-16T20:00:00.500Z')
    ).toBe(false);
    expect(
      isNewerBuild('2026-12-16T20:05:00.000Z', '2026-12-16T20:00:00.000Z')
    ).toBe(false);
    expect(isNewerBuild('', '2026-12-16T20:05:00.000Z')).toBe(false);
  });

  it('handles update-available, up-to-date, offline, and local-file states in checkForAppUpdate', async () => {
    vi.stubGlobal('window', {
      location: { protocol: 'file:' },
    });
    const localRes = await checkForAppUpdate();
    expect(localRes.status).toBe('local-file');

    vi.stubGlobal('window', {
      location: { protocol: 'https:' },
    });

    const curMs = Date.parse(CURRENT_BUILD.buildId) || Date.now();
    const newerIso = new Date(curMs + 120_000).toISOString();

    const updateRes = await checkForAppUpdate(async () => ({
      ok: true,
      json: async () => ({
        version: '2.3.0',
        buildId: newerIso,
        notes: 'Fresh features',
      }),
    }) as Response);
    expect(updateRes.status).toBe('update-available');

    const upToDateRes = await checkForAppUpdate(async () => ({
      ok: true,
      json: async () => ({
        version: CURRENT_BUILD.version,
        buildId: CURRENT_BUILD.buildId,
        notes: 'Current build',
      }),
    }) as Response);
    expect(upToDateRes.status).toBe('up-to-date');

    const offlineRes = await checkForAppUpdate(async () => {
      throw new Error('Network error');
    });
    expect(offlineRes.status).toBe('offline');
  });
});

describe('Table Row Reordering Helpers', () => {
  it('moves items cleanly up or down and preserves immutability', () => {
    const original = ['Rent', 'Utilities', 'Groceries', 'Transport'];

    const down = reorderList(original, 0, 2);
    expect(down).toEqual(['Utilities', 'Groceries', 'Rent', 'Transport']);
    expect(original).toEqual(['Rent', 'Utilities', 'Groceries', 'Transport']);

    const up = reorderList(original, 3, 1);
    expect(up).toEqual(['Rent', 'Transport', 'Utilities', 'Groceries']);

    expect(reorderList(original, 1, 1)).toEqual(original);
    expect(reorderList(original, -1, 2)).toEqual(original);
    expect(reorderList(original, 1, 99)).toEqual(original);
  });

  it('computes exact destination indices for before/after drops', () => {
    const items = ['A', 'B', 'C', 'D'];

    // Dragging 'A' (0) before 'C' (2) -> drops at index 1
    expect(
      reorderList(items, 0, computeDropIndex(0, 2, 'before'))
    ).toEqual(['B', 'A', 'C', 'D']);

    // Dragging 'A' (0) after 'C' (2) -> drops at index 2
    expect(
      reorderList(items, 0, computeDropIndex(0, 2, 'after'))
    ).toEqual(['B', 'C', 'A', 'D']);

    // Dragging 'D' (3) before 'B' (1) -> drops at index 1
    expect(
      reorderList(items, 3, computeDropIndex(3, 1, 'before'))
    ).toEqual(['A', 'D', 'B', 'C']);

    // Dragging 'D' (3) after 'B' (1) -> drops at index 2
    expect(
      reorderList(items, 3, computeDropIndex(3, 1, 'after'))
    ).toEqual(['A', 'B', 'D', 'C']);

    // Adjacent no-op drops stay put
    expect(computeDropIndex(1, 2, 'before')).toBe(1);
    expect(computeDropIndex(2, 1, 'after')).toBe(2);
  });
});

describe('Cross-Platform Shortcut & Browser Detection', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns OS-appropriate save shortcut and recognizes Windows/Chromium browsers as persistent', () => {
    const ls = new MemoryWebStorage();
    vi.stubGlobal('localStorage', ls);
    vi.stubGlobal('window', {
      location: { protocol: 'https:' },
      isSecureContext: true,
    });

    vi.stubGlobal('navigator', {
      platform: 'MacIntel',
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    });
    expect(getSaveShortcutLabel()).toBe('⌘S');
    expect(detectStorageEnvironment().isSafari).toBe(false);
    expect(detectStorageEnvironment().isEphemeral).toBe(false);

    const winUas = [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Vivaldi/7.0',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Brave Chrome/131.0.0.0 Safari/537.36',
    ];
    for (const ua of winUas) {
      vi.stubGlobal('navigator', {
        platform: 'Win32',
        userAgent: ua,
      });
      expect(getSaveShortcutLabel()).toBe('Ctrl+S');
      const env = detectStorageEnvironment();
      expect(env.isSafari).toBe(false);
      expect(env.isEphemeral).toBe(false);
    }
  });
});
