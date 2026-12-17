import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  GripVertical,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  getAnnualRateEffectiveYearly,
  getBusinessTotals,
} from '../engine/budgetTotals';
import type { AnnualRateItem, BusinessBudgetData } from '../engine/types';
import { makeId } from '../utils/storage';
import { useRowReorder } from '../utils/useRowReorder';
import { Tooltip } from './Tooltip';

interface BusinessBudgetViewProps {
  snapshotName: string;
  business: BusinessBudgetData;
  onChange: (next: BusinessBudgetData) => void;
  onGoToCalculator: () => void;
  onGoToPersonal: () => void;
}

const fmtCurrency = (val: number): string =>
  '$' +
  val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const BusinessBudgetView: React.FC<BusinessBudgetViewProps> = ({
  snapshotName,
  business,
  onChange,
  onGoToCalculator,
  onGoToPersonal,
}) => {
  const [expandedRateIds, setExpandedRateIds] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    business.annualRates.forEach((r) => {
      if (r.subItems.length > 0) init[r.id] = true;
    });
    return init;
  });

  const totals = getBusinessTotals(business);
  const { getRowClassName, getRowDropProps, getHandleProps } = useRowReorder();

  const reorderRates = (nextRates: AnnualRateItem[]) =>
    onChange({ ...business, annualRates: nextRates });

  const reorderSubs = (nextSubs: BusinessBudgetData['subscriptions']) =>
    onChange({ ...business, subscriptions: nextSubs });

  const reorderTrainings = (nextItems: BusinessBudgetData['trainingsTravelSupplies']) =>
    onChange({ ...business, trainingsTravelSupplies: nextItems });

  const reorderDirect = (nextDirect: BusinessBudgetData['directExpenses']) =>
    onChange({ ...business, directExpenses: nextDirect });

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const updateAnnualRate = (
    id: string,
    updater: (r: AnnualRateItem) => AnnualRateItem
  ) => {
    onChange({
      ...business,
      annualRates: business.annualRates.map((r) => (r.id === id ? updater(r) : r)),
    });
  };

  const addAnnualRate = () => {
    onChange({
      ...business,
      annualRates: [
        ...business.annualRates,
        {
          id: makeId('brate'),
          name: '',
          annualAmount: 0,
          notes: '',
          included: true,
          subItems: [],
        },
      ],
    });
  };

  const addAnnualSub = (rate: AnnualRateItem) => {
    const existing =
      rate.subItems.length > 0
        ? rate.subItems
        : rate.annualAmount > 0
        ? [
            {
              id: makeId('brsub'),
              name: `${rate.name || 'Item'} - Base`,
              annualAmount: rate.annualAmount,
              notes: rate.notes,
              included: true,
            },
          ]
        : [];
    setExpandedRateIds((prev) => ({ ...prev, [rate.id]: true }));
    updateAnnualRate(rate.id, (r) => ({
      ...r,
      subItems: [
        ...existing,
        {
          id: makeId('brsub'),
          name: '',
          annualAmount: 0,
          notes: '',
          included: true,
        },
      ],
    }));
  };

  const addSubscription = () => {
    onChange({
      ...business,
      subscriptions: [
        ...business.subscriptions,
        {
          id: makeId('bsub'),
          name: '',
          monthlyAmount: 0,
          notes: '',
          included: true,
        },
      ],
    });
  };

  const addTrainingItem = () => {
    onChange({
      ...business,
      trainingsTravelSupplies: [
        ...business.trainingsTravelSupplies,
        {
          id: makeId('btts'),
          name: '',
          annualAmount: 0,
          notes: '',
          included: true,
        },
      ],
    });
  };

  const addDirectExpense = (group: 'fixed' | 'variable') => {
    onChange({
      ...business,
      directExpenses: [
        ...business.directExpenses,
        {
          id: makeId('bdir'),
          name: '',
          group,
          monthlyAmount: 0,
          notes: '',
          included: true,
        },
      ],
    });
  };

  return (
    <div className="budget-page">
      <div className="budget-summary-strip card">
        <div className="summary-kpis">
          <div className="kpi-box">
            <span className="kpi-label">Annual Rates (÷ 12)</span>
            <span className="kpi-val num">{fmtCurrency(totals.annualRatesMonthly)}</span>
          </div>
          <div className="kpi-box">
            <span className="kpi-label">Subscriptions</span>
            <span className="kpi-val num">{fmtCurrency(totals.subscriptionsMonthly)}</span>
          </div>
          <div className="kpi-box">
            <span className="kpi-label">Trainings &amp; Travel (÷ 12)</span>
            <span className="kpi-val num">{fmtCurrency(totals.trainingsMonthly)}</span>
          </div>
          <div className="kpi-box">
            <span className="kpi-label">Direct Monthly</span>
            <span className="kpi-val num">
              {fmtCurrency(totals.fixedDirectMonthly + totals.variableDirectMonthly)}
            </span>
          </div>
          <div className="kpi-box kpi-primary">
            <span className="kpi-label">
              Practice Costs / Mo ({snapshotName})
              <Tooltip text="Sum of Tables 1–4 (excluding credit card fees, which are calculated dynamically as a % of client revenue so they scale accurately)." />
            </span>
            <span className="kpi-val num">{fmtCurrency(totals.totalMonthlyPracticeCosts)}</span>
            <span className="kpi-sub">
              + {totals.cardFeePercent.toFixed(2)}% card fee rate
            </span>
          </div>
        </div>
        <div className="summary-strip-actions">
          <button type="button" className="btn-quiet-sm" onClick={onGoToPersonal}>
            Edit Personal Budget
            <ArrowRight size={14} aria-hidden="true" />
          </button>
          <button type="button" className="btn-primary-sm" onClick={onGoToCalculator}>
            View in Fee Calculator
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Table 1: Annual & Biannual Practice Rates */}
      <section
        id="biz-annual-rates"
        className="card table-card"
        aria-labelledby="biz-annual-heading"
      >
        <div className="table-card-head">
          <div>
            <h2 id="biz-annual-heading">
              1. Annual &amp; Biannual Practice Rates
              <Tooltip text="Annual and biannual practice renewals. Grouped sections expand to show each renewal. Each included item is divided by 12 into monthly practice costs." />
            </h2>
            <p className="table-subtitle">
              Add, delete, or drag ⋮⋮ to reorder annual renewals without shifting any other business expense table.
            </p>
          </div>
          <button type="button" className="btn-outline-sm" onClick={addAnnualRate}>
            <Plus size={14} aria-hidden="true" />
            <span>Add Annual Rate</span>
          </button>
        </div>

        <div className="table-scroll">
          <table className="excel-table">
            <thead>
              <tr>
                <th className="col-drag" aria-label="Reorder row" />
                <th className="col-check">Use</th>
                <th className="col-name">Renewal / Group</th>
                <th className="col-amt">Annual ($)</th>
                <th className="col-amt-readonly">Monthly (÷ 12)</th>
                <th className="col-notes">Renewal Notes</th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {business.annualRates.map((rate, rateIndex) => {
                const hasSubs = rate.subItems.length > 0;
                const isExpanded = Boolean(expandedRateIds[rate.id]);
                const effYearly = getAnnualRateEffectiveYearly(rate);
                const rawSubYearly = rate.subItems.reduce(
                  (sum, s) => sum + (s.included ? s.annualAmount : 0),
                  0
                );
                const reorderRateSubs = (nextSubItems: typeof rate.subItems) =>
                  updateAnnualRate(rate.id, (r) => ({ ...r, subItems: nextSubItems }));

                return (
                  <React.Fragment key={rate.id}>
                    <tr
                      className={[
                        !rate.included ? 'row-excluded' : '',
                        getRowClassName('biz-rates', rateIndex),
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      {...getRowDropProps(
                        'biz-rates',
                        rateIndex,
                        business.annualRates,
                        reorderRates
                      )}
                    >
                      <td className="col-drag">
                        <span
                          {...getHandleProps(
                            'biz-rates',
                            rateIndex,
                            business.annualRates,
                            reorderRates,
                            rate.name || 'annual rate'
                          )}
                        >
                          <GripVertical size={15} aria-hidden="true" />
                        </span>
                      </td>
                      <td className="col-check">
                        <input
                          type="checkbox"
                          checked={rate.included}
                          aria-label={`Include ${rate.name || 'annual rate'}`}
                          onChange={(e) =>
                            updateAnnualRate(rate.id, (r) => ({
                              ...r,
                              included: e.target.checked,
                            }))
                          }
                        />
                      </td>
                      <td className="col-name">
                        <div className="cat-name-cell">
                          {hasSubs ? (
                            <button
                              type="button"
                              className="expand-btn"
                              aria-label={isExpanded ? 'Collapse items' : 'Expand items'}
                              aria-expanded={isExpanded}
                              onClick={() =>
                                setExpandedRateIds((p) => ({
                                  ...p,
                                  [rate.id]: !p[rate.id],
                                }))
                              }
                            >
                              {isExpanded ? (
                                <ChevronDown size={15} aria-hidden="true" />
                              ) : (
                                <ChevronRight size={15} aria-hidden="true" />
                              )}
                            </button>
                          ) : (
                            <span className="expand-spacer" aria-hidden="true" />
                          )}
                          <input
                            type="text"
                            className="cell-input cell-input-bold"
                            value={rate.name}
                            placeholder="Renewal item"
                            aria-label="Annual rate name"
                            onChange={(e) =>
                              updateAnnualRate(rate.id, (r) => ({
                                ...r,
                                name: e.target.value,
                              }))
                            }
                          />
                        </div>
                      </td>
                      <td className="col-amt">
                        {hasSubs ? (
                          <div className="computed-cell num">
                            {fmtCurrency(rate.included ? rawSubYearly : effYearly)}
                            <span className="auto-tag">auto</span>
                          </div>
                        ) : (
                          <div className="money-input-wrap">
                            <span>$</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              className="cell-input cell-num"
                              value={rate.annualAmount || ''}
                              placeholder="0"
                              aria-label={`Annual cost for ${rate.name}`}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                updateAnnualRate(rate.id, (r) => ({
                                  ...r,
                                  annualAmount: Number.isFinite(val) ? val : 0,
                                }));
                              }}
                            />
                          </div>
                        )}
                      </td>
                      <td className="col-amt-readonly num">
                        {fmtCurrency(effYearly / 12)}
                      </td>
                      <td className="col-notes">
                        <input
                          type="text"
                          className="cell-input cell-notes-input"
                          value={rate.notes}
                          placeholder="Renewal month..."
                          aria-label={`Notes for ${rate.name}`}
                          onChange={(e) =>
                            updateAnnualRate(rate.id, (r) => ({
                              ...r,
                              notes: e.target.value,
                            }))
                          }
                        />
                      </td>
                      <td className="col-actions">
                        <div className="row-action-btns">
                          <button
                            type="button"
                            className="btn-cell-action"
                            title="Add sub-item inside this annual group"
                            onClick={() => addAnnualSub(rate)}
                          >
                            + Sub
                          </button>
                          <button
                            type="button"
                            className="btn-icon-del"
                            title={`Delete ${rate.name || 'annual rate'}`}
                            aria-label={`Delete ${rate.name || 'annual rate'}`}
                            onClick={() =>
                              onChange({
                                ...business,
                                annualRates: business.annualRates.filter(
                                  (r) => r.id !== rate.id
                                ),
                              })
                            }
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {hasSubs &&
                      isExpanded &&
                      rate.subItems.map((sub, subIndex) => (
                        <tr
                          key={sub.id}
                          className={[
                            'sub-row',
                            !rate.included || !sub.included ? 'row-excluded' : '',
                            getRowClassName(`biz-rate-sub:${rate.id}`, subIndex),
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          {...getRowDropProps(
                            `biz-rate-sub:${rate.id}`,
                            subIndex,
                            rate.subItems,
                            reorderRateSubs
                          )}
                        >
                          <td className="col-drag">
                            <span
                              {...getHandleProps(
                                `biz-rate-sub:${rate.id}`,
                                subIndex,
                                rate.subItems,
                                reorderRateSubs,
                                sub.name || 'sub-item'
                              )}
                            >
                              <GripVertical size={14} aria-hidden="true" />
                            </span>
                          </td>
                          <td className="col-check">
                            <input
                              type="checkbox"
                              checked={sub.included}
                              aria-label={`Include ${sub.name || 'sub-item'}`}
                              onChange={(e) =>
                                updateAnnualRate(rate.id, (r) => ({
                                  ...r,
                                  subItems: r.subItems.map((s) =>
                                    s.id === sub.id
                                      ? { ...s, included: e.target.checked }
                                      : s
                                  ),
                                }))
                              }
                            />
                          </td>
                          <td className="col-name">
                            <div className="sub-name-cell">
                              <span className="sub-branch" aria-hidden="true">
                                └
                              </span>
                              <input
                                type="text"
                                className="cell-input"
                                value={sub.name}
                                placeholder="Sub-item name"
                                aria-label="Sub-item name"
                                onChange={(e) =>
                                  updateAnnualRate(rate.id, (r) => ({
                                    ...r,
                                    subItems: r.subItems.map((s) =>
                                      s.id === sub.id
                                        ? { ...s, name: e.target.value }
                                        : s
                                    ),
                                  }))
                                }
                              />
                            </div>
                          </td>
                          <td className="col-amt">
                            <div className="money-input-wrap">
                              <span>$</span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                className="cell-input cell-num"
                                value={sub.annualAmount || ''}
                                placeholder="0"
                                aria-label={`Annual cost for ${sub.name}`}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value);
                                  updateAnnualRate(rate.id, (r) => ({
                                    ...r,
                                    subItems: r.subItems.map((s) =>
                                      s.id === sub.id
                                        ? {
                                            ...s,
                                            annualAmount: Number.isFinite(val) ? val : 0,
                                          }
                                        : s
                                    ),
                                  }));
                                }}
                              />
                            </div>
                          </td>
                          <td className="col-amt-readonly num">
                            {fmtCurrency(
                              rate.included && sub.included ? sub.annualAmount / 12 : 0
                            )}
                          </td>
                          <td className="col-notes">
                            <input
                              type="text"
                              className="cell-input cell-notes-input"
                              value={sub.notes}
                              placeholder="Notes..."
                              aria-label={`Notes for ${sub.name}`}
                              onChange={(e) =>
                                updateAnnualRate(rate.id, (r) => ({
                                  ...r,
                                  subItems: r.subItems.map((s) =>
                                    s.id === sub.id
                                      ? { ...s, notes: e.target.value }
                                      : s
                                  ),
                                }))
                              }
                            />
                          </td>
                          <td className="col-actions">
                            <button
                              type="button"
                              className="btn-icon-del"
                              title={`Delete ${sub.name || 'sub-item'}`}
                              aria-label={`Delete ${sub.name || 'sub-item'}`}
                              onClick={() =>
                                updateAnnualRate(rate.id, (r) => ({
                                  ...r,
                                  subItems: r.subItems.filter((s) => s.id !== sub.id),
                                }))
                              }
                            >
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      ))}
                  </React.Fragment>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="table-total-row">
                <td colSpan={3}>Annual &amp; Biannual Rates Total</td>
                <td className="col-amt num">{fmtCurrency(totals.annualRatesYearly)}/yr</td>
                <td className="col-amt-readonly num">
                  {fmtCurrency(totals.annualRatesMonthly)}/mo
                </td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Table 2: Monthly Subscriptions */}
      <section
        id="biz-subscriptions"
        className="card table-card"
        aria-labelledby="biz-subs-heading"
      >
        <div className="table-card-head">
          <div>
            <h2 id="biz-subs-heading">
              2. Monthly Subscriptions
              <Tooltip text="Monthly Subscriptions (EHR, Email, Bookkeeping, Internet, etc.)." />
            </h2>
            <p className="table-subtitle">
              Recurring monthly software, memberships, and utilities — drag ⋮⋮ to reorder.
            </p>
          </div>
          <button type="button" className="btn-outline-sm" onClick={addSubscription}>
            <Plus size={14} aria-hidden="true" />
            <span>Add Subscription</span>
          </button>
        </div>

        <div className="table-scroll">
          <table className="excel-table">
            <thead>
              <tr>
                <th className="col-drag" aria-label="Reorder row" />
                <th className="col-check">Use</th>
                <th className="col-name">Subscription</th>
                <th className="col-amt">Monthly ($)</th>
                <th className="col-notes">Category / Notes</th>
                <th className="col-actions">Delete</th>
              </tr>
            </thead>
            <tbody>
              {business.subscriptions.map((sub, subIndex) => (
                <tr
                  key={sub.id}
                  className={[
                    !sub.included ? 'row-excluded' : '',
                    getRowClassName('biz-subs', subIndex),
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  {...getRowDropProps(
                    'biz-subs',
                    subIndex,
                    business.subscriptions,
                    reorderSubs
                  )}
                >
                  <td className="col-drag">
                    <span
                      {...getHandleProps(
                        'biz-subs',
                        subIndex,
                        business.subscriptions,
                        reorderSubs,
                        sub.name || 'subscription'
                      )}
                    >
                      <GripVertical size={15} aria-hidden="true" />
                    </span>
                  </td>
                  <td className="col-check">
                    <input
                      type="checkbox"
                      checked={sub.included}
                      aria-label={`Include ${sub.name || 'subscription'}`}
                      onChange={(e) =>
                        onChange({
                          ...business,
                          subscriptions: business.subscriptions.map((s) =>
                            s.id === sub.id ? { ...s, included: e.target.checked } : s
                          ),
                        })
                      }
                    />
                  </td>
                  <td className="col-name">
                    <input
                      type="text"
                      className="cell-input cell-input-bold"
                      value={sub.name}
                      placeholder="Subscription name"
                      aria-label="Subscription name"
                      onChange={(e) =>
                        onChange({
                          ...business,
                          subscriptions: business.subscriptions.map((s) =>
                            s.id === sub.id ? { ...s, name: e.target.value } : s
                          ),
                        })
                      }
                    />
                  </td>
                  <td className="col-amt">
                    <div className="money-input-wrap">
                      <span>$</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="cell-input cell-num"
                        value={sub.monthlyAmount || ''}
                        placeholder="0"
                        aria-label={`Monthly amount for ${sub.name}`}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          onChange({
                            ...business,
                            subscriptions: business.subscriptions.map((s) =>
                              s.id === sub.id
                                ? { ...s, monthlyAmount: Number.isFinite(val) ? val : 0 }
                                : s
                            ),
                          });
                        }}
                      />
                    </div>
                  </td>
                  <td className="col-notes">
                    <input
                      type="text"
                      className="cell-input cell-notes-input"
                      value={sub.notes}
                      placeholder="Purpose..."
                      aria-label={`Notes for ${sub.name}`}
                      onChange={(e) =>
                        onChange({
                          ...business,
                          subscriptions: business.subscriptions.map((s) =>
                            s.id === sub.id ? { ...s, notes: e.target.value } : s
                          ),
                        })
                      }
                    />
                  </td>
                  <td className="col-actions">
                    <button
                      type="button"
                      className="btn-icon-del"
                      title={`Delete ${sub.name || 'subscription'}`}
                      aria-label={`Delete ${sub.name || 'subscription'}`}
                      onClick={() =>
                        onChange({
                          ...business,
                          subscriptions: business.subscriptions.filter(
                            (s) => s.id !== sub.id
                          ),
                        })
                      }
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="table-total-row">
                <td colSpan={3}>Monthly Subscriptions Total</td>
                <td className="col-amt num">{fmtCurrency(totals.subscriptionsMonthly)}/mo</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Table 3: Trainings, Travel & Supplies (Annual) */}
      <section
        id="biz-trainings"
        className="card table-card"
        aria-labelledby="biz-trainings-heading"
      >
        <div className="table-card-head">
          <div>
            <h2 id="biz-trainings-heading">
              3. Trainings, Travel &amp; Supplies (Annual)
              <Tooltip text="Annual CE, travel, and supply budgets ($2,400/yr = $200/mo in template). Annual allowances are automatically divided by 12." />
            </h2>
            <p className="table-subtitle">
              Annual CE, travel, and clinical supply budgets averaged monthly (÷ 12) — drag ⋮⋮ to reorder.
            </p>
          </div>
          <button type="button" className="btn-outline-sm" onClick={addTrainingItem}>
            <Plus size={14} aria-hidden="true" />
            <span>Add Item</span>
          </button>
        </div>

        <div className="table-scroll">
          <table className="excel-table">
            <thead>
              <tr>
                <th className="col-drag" aria-label="Reorder row" />
                <th className="col-check">Use</th>
                <th className="col-name">Item</th>
                <th className="col-amt">Annual ($)</th>
                <th className="col-amt-readonly">Monthly (÷ 12)</th>
                <th className="col-notes">Notes</th>
                <th className="col-actions">Delete</th>
              </tr>
            </thead>
            <tbody>
              {business.trainingsTravelSupplies.map((item, itemIndex) => (
                <tr
                  key={item.id}
                  className={[
                    !item.included ? 'row-excluded' : '',
                    getRowClassName('biz-trainings', itemIndex),
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  {...getRowDropProps(
                    'biz-trainings',
                    itemIndex,
                    business.trainingsTravelSupplies,
                    reorderTrainings
                  )}
                >
                  <td className="col-drag">
                    <span
                      {...getHandleProps(
                        'biz-trainings',
                        itemIndex,
                        business.trainingsTravelSupplies,
                        reorderTrainings,
                        item.name || 'item'
                      )}
                    >
                      <GripVertical size={15} aria-hidden="true" />
                    </span>
                  </td>
                  <td className="col-check">
                    <input
                      type="checkbox"
                      checked={item.included}
                      aria-label={`Include ${item.name || 'item'}`}
                      onChange={(e) =>
                        onChange({
                          ...business,
                          trainingsTravelSupplies: business.trainingsTravelSupplies.map((t) =>
                            t.id === item.id ? { ...t, included: e.target.checked } : t
                          ),
                        })
                      }
                    />
                  </td>
                  <td className="col-name">
                    <input
                      type="text"
                      className="cell-input cell-input-bold"
                      value={item.name}
                      placeholder="Item name"
                      aria-label="Training or supply item"
                      onChange={(e) =>
                        onChange({
                          ...business,
                          trainingsTravelSupplies: business.trainingsTravelSupplies.map((t) =>
                            t.id === item.id ? { ...t, name: e.target.value } : t
                          ),
                        })
                      }
                    />
                  </td>
                  <td className="col-amt">
                    <div className="money-input-wrap">
                      <span>$</span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        className="cell-input cell-num"
                        value={item.annualAmount || ''}
                        placeholder="0"
                        aria-label={`Annual allowance for ${item.name}`}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          onChange({
                            ...business,
                            trainingsTravelSupplies: business.trainingsTravelSupplies.map((t) =>
                              t.id === item.id
                                ? { ...t, annualAmount: Number.isFinite(val) ? val : 0 }
                                : t
                            ),
                          });
                        }}
                      />
                    </div>
                  </td>
                  <td className="col-amt-readonly num">
                    {fmtCurrency(item.included ? item.annualAmount / 12 : 0)}
                  </td>
                  <td className="col-notes">
                    <input
                      type="text"
                      className="cell-input cell-notes-input"
                      value={item.notes}
                      placeholder="Notes..."
                      aria-label={`Notes for ${item.name}`}
                      onChange={(e) =>
                        onChange({
                          ...business,
                          trainingsTravelSupplies: business.trainingsTravelSupplies.map((t) =>
                            t.id === item.id ? { ...t, notes: e.target.value } : t
                          ),
                        })
                      }
                    />
                  </td>
                  <td className="col-actions">
                    <button
                      type="button"
                      className="btn-icon-del"
                      title={`Delete ${item.name || 'item'}`}
                      aria-label={`Delete ${item.name || 'item'}`}
                      onClick={() =>
                        onChange({
                          ...business,
                          trainingsTravelSupplies: business.trainingsTravelSupplies.filter(
                            (t) => t.id !== item.id
                          ),
                        })
                      }
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="table-total-row">
                <td colSpan={3}>Trainings, Travel &amp; Supplies Total</td>
                <td className="col-amt num">{fmtCurrency(totals.trainingsYearly)}/yr</td>
                <td className="col-amt-readonly num">
                  {fmtCurrency(totals.trainingsMonthly)}/mo
                </td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Table 4: Fixed & Variable Direct Monthly Expenses + Rollups + Card Fees */}
      <section
        id="biz-direct"
        className="card table-card"
        aria-labelledby="biz-direct-heading"
      >
        <div className="table-card-head">
          <div>
            <h2 id="biz-direct-heading">
              4. Fixed &amp; Variable Monthly Practice Expenses
              <Tooltip text="Direct monthly practice expenses (Office Rental, Clinical Consultation, Business Phone, etc.). Linked rows from Tables 1–3 roll in automatically below." />
            </h2>
            <p className="table-subtitle">
              Direct monthly costs (drag ⋮⋮ to reorder) plus automatic rollups from Tables 1–3 above.
            </p>
          </div>
          <div className="head-btn-pair">
            <button
              type="button"
              className="btn-outline-sm"
              onClick={() => addDirectExpense('fixed')}
            >
              <Plus size={14} aria-hidden="true" />
              <span>Add Fixed</span>
            </button>
            <button
              type="button"
              className="btn-outline-sm"
              onClick={() => addDirectExpense('variable')}
            >
              <Plus size={14} aria-hidden="true" />
              <span>Add Variable</span>
            </button>
          </div>
        </div>

        <div className="table-scroll">
          <table className="excel-table">
            <thead>
              <tr>
                <th className="col-drag" aria-label="Reorder row" />
                <th className="col-check">Use</th>
                <th className="col-name">Expense Item</th>
                <th className="col-type">Type</th>
                <th className="col-amt">Monthly ($)</th>
                <th className="col-notes">Notes</th>
                <th className="col-actions">Delete</th>
              </tr>
            </thead>
            <tbody>
              {business.directExpenses.map((item, itemIndex) => (
                <tr
                  key={item.id}
                  className={[
                    !item.included ? 'row-excluded' : '',
                    getRowClassName('biz-direct', itemIndex),
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  {...getRowDropProps(
                    'biz-direct',
                    itemIndex,
                    business.directExpenses,
                    reorderDirect
                  )}
                >
                  <td className="col-drag">
                    <span
                      {...getHandleProps(
                        'biz-direct',
                        itemIndex,
                        business.directExpenses,
                        reorderDirect,
                        item.name || 'expense'
                      )}
                    >
                      <GripVertical size={15} aria-hidden="true" />
                    </span>
                  </td>
                  <td className="col-check">
                    <input
                      type="checkbox"
                      checked={item.included}
                      aria-label={`Include ${item.name || 'expense'}`}
                      onChange={(e) =>
                        onChange({
                          ...business,
                          directExpenses: business.directExpenses.map((d) =>
                            d.id === item.id ? { ...d, included: e.target.checked } : d
                          ),
                        })
                      }
                    />
                  </td>
                  <td className="col-name">
                    <input
                      type="text"
                      className="cell-input cell-input-bold"
                      value={item.name}
                      placeholder="Expense name"
                      aria-label="Expense name"
                      onChange={(e) =>
                        onChange({
                          ...business,
                          directExpenses: business.directExpenses.map((d) =>
                            d.id === item.id ? { ...d, name: e.target.value } : d
                          ),
                        })
                      }
                    />
                  </td>
                  <td className="col-type">
                    <select
                      className="cell-select"
                      value={item.group}
                      aria-label={`Expense group for ${item.name}`}
                      onChange={(e) =>
                        onChange({
                          ...business,
                          directExpenses: business.directExpenses.map((d) =>
                            d.id === item.id
                              ? { ...d, group: e.target.value as 'fixed' | 'variable' }
                              : d
                          ),
                        })
                      }
                    >
                      <option value="fixed">Fixed</option>
                      <option value="variable">Variable</option>
                    </select>
                  </td>
                  <td className="col-amt">
                    <div className="money-input-wrap">
                      <span>$</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="cell-input cell-num"
                        value={item.monthlyAmount === 0 ? '0' : item.monthlyAmount || ''}
                        placeholder="0"
                        aria-label={`Monthly amount for ${item.name}`}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          onChange({
                            ...business,
                            directExpenses: business.directExpenses.map((d) =>
                              d.id === item.id
                                ? { ...d, monthlyAmount: Number.isFinite(val) ? val : 0 }
                                : d
                            ),
                          });
                        }}
                      />
                    </div>
                  </td>
                  <td className="col-notes">
                    <input
                      type="text"
                      className="cell-input cell-notes-input"
                      value={item.notes}
                      placeholder="Notes..."
                      aria-label={`Notes for ${item.name}`}
                      onChange={(e) =>
                        onChange({
                          ...business,
                          directExpenses: business.directExpenses.map((d) =>
                            d.id === item.id ? { ...d, notes: e.target.value } : d
                          ),
                        })
                      }
                    />
                  </td>
                  <td className="col-actions">
                    <button
                      type="button"
                      className="btn-icon-del"
                      title={`Delete ${item.name || 'expense'}`}
                      aria-label={`Delete ${item.name || 'expense'}`}
                      onClick={() =>
                        onChange({
                          ...business,
                          directExpenses: business.directExpenses.filter(
                            (d) => d.id !== item.id
                          ),
                        })
                      }
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}

              {/* Linked Rollups from Tables 1-3 */}
              <tr className="rollup-link-row">
                <td className="col-drag" />
                <td className="col-check">Auto</td>
                <td className="col-name">
                  <button
                    type="button"
                    className="link-jump-btn"
                    onClick={() => scrollToSection('biz-annual-rates')}
                  >
                    Annual &amp; Biannual Rates (from Table 1) ↑
                  </button>
                </td>
                <td className="col-type">Linked</td>
                <td className="col-amt num">{fmtCurrency(totals.annualRatesMonthly)}</td>
                <td colSpan={2} className="total-hint">
                  Auto-updated when Table 1 changes
                </td>
              </tr>
              <tr className="rollup-link-row">
                <td className="col-drag" />
                <td className="col-check">Auto</td>
                <td className="col-name">
                  <button
                    type="button"
                    className="link-jump-btn"
                    onClick={() => scrollToSection('biz-subscriptions')}
                  >
                    Monthly Subscriptions (from Table 2) ↑
                  </button>
                </td>
                <td className="col-type">Linked</td>
                <td className="col-amt num">{fmtCurrency(totals.subscriptionsMonthly)}</td>
                <td colSpan={2} className="total-hint">
                  Auto-updated when Table 2 changes
                </td>
              </tr>
              <tr className="rollup-link-row">
                <td className="col-drag" />
                <td className="col-check">Auto</td>
                <td className="col-name">
                  <button
                    type="button"
                    className="link-jump-btn"
                    onClick={() => scrollToSection('biz-trainings')}
                  >
                    Trainings, Travel &amp; Supplies (from Table 3) ↑
                  </button>
                </td>
                <td className="col-type">Linked</td>
                <td className="col-amt num">{fmtCurrency(totals.trainingsMonthly)}</td>
                <td colSpan={2} className="total-hint">
                  Auto-updated when Table 3 changes
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="table-total-row">
                <td colSpan={4}>Total Monthly Practice Costs (Before Card Fees)</td>
                <td className="col-amt num">
                  {fmtCurrency(totals.totalMonthlyPracticeCosts)}/mo
                </td>
                <td colSpan={2} className="total-hint">
                  Feeds Step 1 &amp; Step 4 in Fee Calculator
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="card-fee-panel">
          <div className="card-fee-copy">
            <strong>
              Credit Card &amp; Bank Processing Fee Rate
              <Tooltip text="Percentage of gross client revenue taken by card processing (e.g., 2.75%–2.9%). Keeping it as a percentage ensures the Fee Calculator automatically scales card fees up or down as your target income or client fees change." />
            </strong>
            <span>
              Out of every $100 clients pay by card, how much goes to card processing? (Template default: $2.90)
            </span>
          </div>
          <div className="card-fee-input-box">
            <input
              type="number"
              min="0"
              max="15"
              step="0.05"
              className="cell-input cell-num"
              value={business.cardFeePercent}
              aria-label="Card processing fee percent"
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                onChange({
                  ...business,
                  cardFeePercent: Number.isFinite(val) ? Math.max(0, Math.min(15, val)) : 0,
                });
              }}
            />
            <span>%</span>
          </div>
        </div>
      </section>
    </div>
  );
};
