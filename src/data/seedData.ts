import type {
  AppState,
  BusinessBudgetData,
  BusinessProfile,
  CalculatorSettings,
  ClientEntry,
  ClientProfile,
  ComparisonSlot,
  PersonalBudgetData,
  PersonalProfile,
} from '../engine/types';

export function clonePersonalBaseline(): PersonalBudgetData {
  return {
    monthlyCategories: [
      {
        id: 'p-rent',
        name: 'Home Rent / Mortgage',
        amount: 2200,
        notes: 'Monthly housing',
        included: true,
        rocketMoney: false,
        subItems: [],
      },
      {
        id: 'p-util',
        name: 'Home Utilities',
        amount: 150,
        notes: '',
        included: true,
        rocketMoney: false,
        subItems: [
          {
            id: 'p-util-elec',
            name: 'Electric & Gas',
            amount: 100,
            notes: '',
            included: true,
          },
          {
            id: 'p-util-water',
            name: 'Water & Trash',
            amount: 50,
            notes: '',
            included: true,
          },
        ],
      },
      {
        id: 'p-groc',
        name: 'Groceries',
        amount: 600,
        notes: 'Food and household essentials',
        included: true,
        rocketMoney: false,
        subItems: [],
      },
      {
        id: 'p-house',
        name: 'Household',
        amount: 150,
        notes: 'Home supplies and toiletries',
        included: true,
        rocketMoney: false,
        subItems: [],
      },
      {
        id: 'p-health',
        name: 'Personal Healthcare',
        amount: 150,
        notes: 'Medical, dental, and wellness',
        included: true,
        rocketMoney: false,
        subItems: [],
      },
      {
        id: 'p-trans',
        name: 'Car + Transport',
        amount: 350,
        notes: 'Fuel, insurance, and routine maintenance',
        included: true,
        rocketMoney: false,
        subItems: [
          {
            id: 'p-trans-fuel',
            name: 'Fuel & Transit',
            amount: 150,
            notes: '',
            included: true,
          },
          {
            id: 'p-trans-ins',
            name: 'Auto Insurance',
            amount: 150,
            notes: '',
            included: true,
          },
          {
            id: 'p-trans-maint',
            name: 'Vehicle Maintenance',
            amount: 50,
            notes: '',
            included: true,
          },
        ],
      },
      {
        id: 'p-well',
        name: 'Wellness & Fitness',
        amount: 400,
        notes: 'Movement, classes, personal care',
        included: true,
        rocketMoney: false,
        subItems: [],
      },
      {
        id: 'p-dine',
        name: 'Dining & Entertainment',
        amount: 400,
        notes: 'Dining out, social activities, streaming',
        included: true,
        rocketMoney: false,
        subItems: [],
      },
      {
        id: 'p-debt',
        name: 'Debt / Student Loans',
        amount: 300,
        notes: 'Minimum monthly payment',
        included: true,
        rocketMoney: false,
        subItems: [],
      },
    ],
    annualBills: [
      { id: 'pa-reg', name: 'Vehicle Registration', annualAmount: 300, notes: '', included: true },
      { id: 'pa-med', name: 'Medical & Vision', annualAmount: 900, notes: '', included: true },
      { id: 'pa-gifts', name: 'Gifts & Holidays', annualAmount: 600, notes: '', included: true },
      { id: 'pa-misc', name: 'Home & Misc Annual', annualAmount: 1800, notes: '', included: true },
    ],
  };
}

export function clonePersonalLowerCost(): PersonalBudgetData {
  const base = clonePersonalBaseline();
  return {
    monthlyCategories: base.monthlyCategories.map((c) => {
      if (c.id === 'p-rent') return { ...c, id: 'pl-rent', amount: 1700, notes: 'Reduced housing option' };
      if (c.id === 'p-well') return { ...c, id: 'pl-well', amount: 250 };
      if (c.id === 'p-dine') return { ...c, id: 'pl-dine', amount: 250 };
      return {
        ...c,
        id: c.id.replace(/^p-/, 'pl-'),
        subItems: c.subItems.map((s) => ({ ...s, id: s.id.replace(/^p-/, 'pl-') })),
      };
    }),
    annualBills: base.annualBills.map((b) => ({
      ...b,
      id: b.id.replace(/^pa-/, 'pla-'),
    })),
  };
}

export function cloneBusinessDefault(
  prefix = 'b',
  officeRentMonthly = 700
): BusinessBudgetData {
  return {
    annualRates: [
      {
        id: `${prefix}-assoc`,
        name: 'Professional Association Dues',
        annualAmount: 240,
        notes: 'Annual membership renewal',
        included: true,
        subItems: [],
      },
      {
        id: `${prefix}-liab`,
        name: 'Liability Insurance',
        annualAmount: 360,
        notes: 'Annual malpractice coverage',
        included: true,
        subItems: [],
      },
      {
        id: `${prefix}-lic`,
        name: 'License Renewal',
        annualAmount: 120,
        notes: 'Prorated annual license cost',
        included: true,
        subItems: [],
      },
      {
        id: `${prefix}-web`,
        name: 'Website & Domain',
        annualAmount: 480,
        notes: 'Website hosting and domain renewals',
        included: true,
        subItems: [
          {
            id: `${prefix}-web-host`,
            name: 'Website Hosting',
            annualAmount: 240,
            notes: '',
            included: true,
          },
          {
            id: `${prefix}-web-dom`,
            name: 'Domain & Design Tools',
            annualAmount: 240,
            notes: '',
            included: true,
          },
        ],
      },
    ],
    subscriptions: [
      {
        id: `${prefix}-sub-ehr`,
        name: 'EHR Platform',
        monthlyAmount: 60,
        notes: 'Practice management & telehealth',
        included: true,
      },
      {
        id: `${prefix}-sub-email`,
        name: 'Email & Cloud Storage',
        monthlyAmount: 20,
        notes: 'HIPAA-compliant email & backup',
        included: true,
      },
      {
        id: `${prefix}-sub-acct`,
        name: 'Bookkeeping Software',
        monthlyAmount: 40,
        notes: 'Accounting & invoicing',
        included: true,
      },
      {
        id: `${prefix}-sub-net`,
        name: 'Internet',
        monthlyAmount: 80,
        notes: 'Office / home internet share',
        included: true,
      },
    ],
    trainingsTravelSupplies: [
      {
        id: `${prefix}-tts-ce`,
        name: 'Continuing Education',
        annualAmount: 1200,
        notes: 'Annual CEUs and courses',
        included: true,
      },
      {
        id: `${prefix}-tts-travel`,
        name: 'Conference Travel',
        annualAmount: 900,
        notes: '',
        included: true,
      },
      {
        id: `${prefix}-tts-supplies`,
        name: 'Office Supplies',
        annualAmount: 300,
        notes: 'Books, forms, tissues',
        included: true,
      },
    ],
    directExpenses: [
      {
        id: `${prefix}-dir-phone`,
        name: 'Business Phone',
        group: 'fixed',
        monthlyAmount: 40,
        notes: '',
        included: true,
      },
      {
        id: `${prefix}-dir-consult`,
        name: 'Clinical Consultation',
        group: 'variable',
        monthlyAmount: 260,
        notes: '',
        included: true,
      },
      {
        id: `${prefix}-dir-rent`,
        name: 'Office Rental',
        group: 'variable',
        monthlyAmount: officeRentMonthly,
        notes: '',
        included: true,
      },
    ],
    cardFeePercent: 2.9,
  };
}

export function createBlankPersonalData(): PersonalBudgetData {
  return {
    monthlyCategories: [
      {
        id: 'p-blank-1',
        name: 'Home Rent',
        amount: 0,
        notes: '',
        included: true,
        rocketMoney: false,
        subItems: [],
      },
    ],
    annualBills: [],
  };
}

export function createBlankBusinessData(): BusinessBudgetData {
  return {
    annualRates: [],
    subscriptions: [],
    trainingsTravelSupplies: [],
    directExpenses: [
      {
        id: 'b-blank-1',
        name: 'Office Rental',
        group: 'fixed',
        monthlyAmount: 0,
        notes: '',
        included: true,
      },
    ],
    cardFeePercent: 2.9,
  };
}

export function createSeedClients(): ClientEntry[] {
  return [
    { id: 'c-1', init: 'AB', who: 'ind', len: 50, freq: 1, now: 175, next: '', stage: 'plan', date: '' },
    { id: 'c-2', init: 'CD', who: 'cpl', len: 50, freq: 1, now: 225, next: '', stage: 'plan', date: '' },
    { id: 'c-3', init: 'EF', who: 'ind', len: 50, freq: 1, now: 150, next: '', stage: 'plan', date: '' },
    { id: 'c-4', init: 'GH', who: 'ind', len: 50, freq: 1, now: 200, next: '', stage: 'plan', date: '' },
  ];
}

export function createSeedClientProfiles(): ClientProfile[] {
  return [
    {
      id: 'cp-sample',
      name: 'Sample Roster',
      clients: createSeedClients(),
      fullCaseload: 20,
      sessionsPerYear: 42,
    },
  ];
}

export function createSeedSettings(): CalculatorSettings {
  return {
    vacation: 3000,
    extras: 0,
    retirePct: 15,
    nestPct: 5,
    order: ['cushion', 'retire', 'nest', 'vac', 'extras'],
    goalAvgOverrides: {},
    fullFeeOverride: null,
    taxYear: '2026',
  };
}

export function createSeedPersonalProfiles(): PersonalProfile[] {
  const nowIso = '2026-01-01T12:00:00.000Z';
  return [
    {
      id: 'pers-baseline',
      name: 'Baseline Plan',
      createdAt: nowIso,
      updatedAt: nowIso,
      data: clonePersonalBaseline(),
    },
    {
      id: 'pers-lower-cost',
      name: 'Lower Cost Plan',
      createdAt: nowIso,
      updatedAt: nowIso,
      data: clonePersonalLowerCost(),
    },
  ];
}

export function createSeedBusinessProfiles(): BusinessProfile[] {
  const nowIso = '2026-01-01T12:00:00.000Z';
  return [
    {
      id: 'biz-baseline',
      name: 'Baseline Plan',
      createdAt: nowIso,
      updatedAt: nowIso,
      data: cloneBusinessDefault('b1', 700),
    },
    {
      id: 'biz-lower-cost',
      name: 'Lower Cost Plan',
      createdAt: nowIso,
      updatedAt: nowIso,
      data: cloneBusinessDefault('b2', 450),
    },
  ];
}

export function getComparisonSlotLabel(
  slot: ComparisonSlot,
  personalProfiles: readonly PersonalProfile[],
  businessProfiles: readonly BusinessProfile[]
): string {
  const pers = personalProfiles.find((p) => p.id === slot.personalId) ?? personalProfiles[0];
  const biz = businessProfiles.find((b) => b.id === slot.businessId) ?? businessProfiles[0];
  const pName = pers?.name.trim() || 'Personal';
  const bName = biz?.name.trim() || 'Business';
  if (pName.toLowerCase() === bName.toLowerCase()) {
    return pName;
  }
  const pPart = /\bpers(onal)?$/i.test(pName) ? pName : `${pName} Pers`;
  const bPart = /\b(biz|business)$/i.test(bName) ? bName : `${bName} Biz`;
  return `${pPart} / ${bPart}`;
}

export function createInitialAppState(): AppState {
  const personalProfiles = createSeedPersonalProfiles();
  const businessProfiles = createSeedBusinessProfiles();
  const clientProfiles = createSeedClientProfiles();
  const comparisonSlots: ComparisonSlot[] = [
    {
      id: 'slot-1',
      personalId: personalProfiles[0].id,
      businessId: businessProfiles[0].id,
    },
    {
      id: 'slot-2',
      personalId: personalProfiles[1].id,
      businessId: businessProfiles[1].id,
    },
  ];

  return {
    version: 2,
    personalProfiles,
    businessProfiles,
    editingPersonalId: personalProfiles[0].id,
    editingBusinessId: businessProfiles[0].id,
    comparisonSlots,
    clientProfiles,
    activeClientProfileId: clientProfiles[0].id,
    settings: createSeedSettings(),
    activeTab: 'fees',
    hasSeenOnboarding: false,
    lastSavedAt: 0,
  };
}
