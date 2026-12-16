import type { TaxYearConfig, TaxYearId } from './taxTables';

export interface PersonalSubItem {
  id: string;
  name: string;
  amount: number;
  notes: string;
  included: boolean;
}

export interface PersonalCategoryItem {
  id: string;
  name: string;
  amount: number;
  notes: string;
  included: boolean;
  rocketMoney: boolean;
  subItems: PersonalSubItem[];
}

export interface AnnualPersonalBill {
  id: string;
  name: string;
  annualAmount: number;
  notes: string;
  included: boolean;
}

export interface PersonalBudgetData {
  monthlyCategories: PersonalCategoryItem[];
  annualBills: AnnualPersonalBill[];
}

export interface AnnualRateSubItem {
  id: string;
  name: string;
  annualAmount: number;
  notes: string;
  included: boolean;
}

export interface AnnualRateItem {
  id: string;
  name: string;
  annualAmount: number;
  notes: string;
  included: boolean;
  subItems: AnnualRateSubItem[];
}

export interface MonthlySubscriptionItem {
  id: string;
  name: string;
  monthlyAmount: number;
  notes: string;
  included: boolean;
}

export interface AnnualTrainingItem {
  id: string;
  name: string;
  annualAmount: number;
  notes: string;
  included: boolean;
}

export interface MonthlyDirectExpenseItem {
  id: string;
  name: string;
  group: 'fixed' | 'variable';
  monthlyAmount: number;
  notes: string;
  included: boolean;
}

export interface BusinessBudgetData {
  annualRates: AnnualRateItem[];
  subscriptions: MonthlySubscriptionItem[];
  trainingsTravelSupplies: AnnualTrainingItem[];
  directExpenses: MonthlyDirectExpenseItem[];
  cardFeePercent: number;
}

export interface PersonalProfile {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  data: PersonalBudgetData;
}

export interface BusinessProfile {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  data: BusinessBudgetData;
}

export interface ComparisonSlot {
  id: string;
  personalId: string;
  businessId: string;
}

/** Legacy v1 paired snapshot retained solely for v1 -> v2 migration compatibility. */
export interface BudgetSnapshot {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  personal: PersonalBudgetData;
  business: BusinessBudgetData;
}

export type ClientWho = 'ind' | 'cpl' | 'fam';
export type ClientLength = 50 | 75 | 90;
export type ClientFreq = 1 | 0.5 | 0.25;
export type RaiseStage = 'plan' | 'told' | 'started' | 'none';

export interface ClientEntry {
  id: string;
  init: string;
  who: ClientWho;
  len: ClientLength;
  freq: ClientFreq;
  now: number | '';
  next: number | '';
  stage: RaiseStage;
  date: string;
}

export interface ClientProfile {
  id: string;
  name: string;
  clients: ClientEntry[];
  fullCaseload: number;
  sessionsPerYear: number;
}

export type PriorityId = 'cushion' | 'retire' | 'nest' | 'vac' | 'extras';

export interface CalculatorSettings {
  vacation: number;
  extras: number;
  retirePct: number;
  nestPct: number;
  order: PriorityId[];
  /** Per-comparison-slot target average override (null/missing = auto per slot). */
  goalAvgOverrides: Record<string, number | null>;
  fullFeeOverride: number | null;
  taxYear: TaxYearId;
  taxOverrides2027?: Partial<TaxYearConfig>;
}

export type ActiveTab = 'fees' | 'personal' | 'business';

export interface AppState {
  version: 2;
  personalProfiles: PersonalProfile[];
  businessProfiles: BusinessProfile[];
  editingPersonalId: string;
  editingBusinessId: string;
  comparisonSlots: ComparisonSlot[];
  clientProfiles: ClientProfile[];
  activeClientProfileId: string;
  settings: CalculatorSettings;
  activeTab: ActiveTab;
  hasSeenOnboarding: boolean;
  /** Unix ms timestamp of last persisted user save (0 = untouched seed defaults, 1 = legacy migrated). */
  lastSavedAt?: number;
}
