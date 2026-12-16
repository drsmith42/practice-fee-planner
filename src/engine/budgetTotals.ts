import type {
  AnnualRateItem,
  BusinessBudgetData,
  PersonalBudgetData,
  PersonalCategoryItem,
} from './types';

export interface PersonalBudgetTotals {
  monthlyRegular: number;
  annualBillsYearly: number;
  annualBillsMonthly: number;
  totalMonthly: number;
}

export interface BusinessBudgetTotals {
  annualRatesYearly: number;
  annualRatesMonthly: number;
  subscriptionsMonthly: number;
  trainingsYearly: number;
  trainingsMonthly: number;
  fixedDirectMonthly: number;
  variableDirectMonthly: number;
  totalMonthlyPracticeCosts: number;
  cardFeePercent: number;
}

const cleanNum = (v: number): number => (Number.isFinite(v) && v > 0 ? v : 0);

export function getPersonalCategoryEffectiveAmount(cat: PersonalCategoryItem): number {
  if (!cat.included) return 0;
  if (cat.subItems.length > 0) {
    return cat.subItems.reduce(
      (sum, sub) => sum + (sub.included ? cleanNum(sub.amount) : 0),
      0
    );
  }
  return cleanNum(cat.amount);
}

export function getPersonalTotals(p: PersonalBudgetData): PersonalBudgetTotals {
  const monthlyRegular = p.monthlyCategories.reduce(
    (sum, cat) => sum + getPersonalCategoryEffectiveAmount(cat),
    0
  );
  const annualBillsYearly = p.annualBills.reduce(
    (sum, bill) => sum + (bill.included ? cleanNum(bill.annualAmount) : 0),
    0
  );
  const annualBillsMonthly = annualBillsYearly / 12;
  return {
    monthlyRegular,
    annualBillsYearly,
    annualBillsMonthly,
    totalMonthly: monthlyRegular + annualBillsMonthly,
  };
}

export function getAnnualRateEffectiveYearly(item: AnnualRateItem): number {
  if (!item.included) return 0;
  if (item.subItems.length > 0) {
    return item.subItems.reduce(
      (sum, sub) => sum + (sub.included ? cleanNum(sub.annualAmount) : 0),
      0
    );
  }
  return cleanNum(item.annualAmount);
}

export function getBusinessTotals(b: BusinessBudgetData): BusinessBudgetTotals {
  const annualRatesYearly = b.annualRates.reduce(
    (sum, item) => sum + getAnnualRateEffectiveYearly(item),
    0
  );
  const annualRatesMonthly = annualRatesYearly / 12;

  const subscriptionsMonthly = b.subscriptions.reduce(
    (sum, sub) => sum + (sub.included ? cleanNum(sub.monthlyAmount) : 0),
    0
  );

  const trainingsYearly = b.trainingsTravelSupplies.reduce(
    (sum, item) => sum + (item.included ? cleanNum(item.annualAmount) : 0),
    0
  );
  const trainingsMonthly = trainingsYearly / 12;

  const fixedDirectMonthly = b.directExpenses.reduce(
    (sum, item) =>
      sum + (item.included && item.group === 'fixed' ? cleanNum(item.monthlyAmount) : 0),
    0
  );
  const variableDirectMonthly = b.directExpenses.reduce(
    (sum, item) =>
      sum + (item.included && item.group === 'variable' ? cleanNum(item.monthlyAmount) : 0),
    0
  );

  return {
    annualRatesYearly,
    annualRatesMonthly,
    subscriptionsMonthly,
    trainingsYearly,
    trainingsMonthly,
    fixedDirectMonthly,
    variableDirectMonthly,
    totalMonthlyPracticeCosts:
      annualRatesMonthly +
      subscriptionsMonthly +
      trainingsMonthly +
      fixedDirectMonthly +
      variableDirectMonthly,
    cardFeePercent: cleanNum(b.cardFeePercent),
  };
}
