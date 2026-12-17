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
  getPersonalCategoryEffectiveAmount,
  getPersonalTotals,
} from '../engine/budgetTotals';
import { formatMoney } from '../engine/feeEngine';
import type {
  PersonalBudgetData,
  PersonalCategoryItem,
} from '../engine/types';
import { makeId } from '../utils/storage';
import { useRowReorder } from '../utils/useRowReorder';
import { Tooltip } from './Tooltip';

interface PersonalBudgetViewProps {
  snapshotName: string;
  personal: PersonalBudgetData;
  onChange: (next: PersonalBudgetData) => void;
  onGoToCalculator: () => void;
  onGoToBusiness: () => void;
}

const formatCurrencyExact = (val: number): string =>
  '$' +
  val.toLocaleString('en-US', {
    minimumFractionDigits: val % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });

export const PersonalBudgetView: React.FC<PersonalBudgetViewProps> = ({
  snapshotName,
  personal,
  onChange,
  onGoToCalculator,
  onGoToBusiness,
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    personal.monthlyCategories.forEach((c) => {
      if (c.subItems.length > 0) initial[c.id] = true;
    });
    return initial;
  });

  const totals = getPersonalTotals(personal);
  const { getRowClassName, getRowDropProps, getHandleProps } = useRowReorder();

  const reorderCategories = (nextCategories: PersonalCategoryItem[]) =>
    onChange({ ...personal, monthlyCategories: nextCategories });

  const reorderAnnualBills = (nextBills: PersonalBudgetData['annualBills']) =>
    onChange({ ...personal, annualBills: nextBills });

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const updateCategory = (
    catId: string,
    updater: (c: PersonalCategoryItem) => PersonalCategoryItem
  ) => {
    onChange({
      ...personal,
      monthlyCategories: personal.monthlyCategories.map((c) =>
        c.id === catId ? updater(c) : c
      ),
    });
  };

  const addCategory = () => {
    const id = makeId('pcat');
    onChange({
      ...personal,
      monthlyCategories: [
        ...personal.monthlyCategories,
        {
          id,
          name: '',
          amount: 0,
          notes: '',
          included: true,
          rocketMoney: false,
          subItems: [],
        },
      ],
    });
  };

  const deleteCategory = (catId: string) => {
    onChange({
      ...personal,
      monthlyCategories: personal.monthlyCategories.filter((c) => c.id !== catId),
    });
  };

  const addSubItem = (cat: PersonalCategoryItem) => {
    const existingSubs =
      cat.subItems.length > 0
        ? cat.subItems
        : cat.amount > 0
        ? [
            {
              id: makeId('psub'),
              name: `${cat.name || 'Category'} - Base`,
              amount: cat.amount,
              notes: cat.notes,
              included: true,
            },
          ]
        : [];
    const newSub = {
      id: makeId('psub'),
      name: '',
      amount: 0,
      notes: '',
      included: true,
    };
    setExpandedIds((prev) => ({ ...prev, [cat.id]: true }));
    updateCategory(cat.id, (c) => ({
      ...c,
      subItems: [...existingSubs, newSub],
    }));
  };

  const addAnnualBill = () => {
    onChange({
      ...personal,
      annualBills: [
        ...personal.annualBills,
        {
          id: makeId('pbill'),
          name: '',
          annualAmount: 0,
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
            <span className="kpi-label">Monthly Personal Categories</span>
            <span className="kpi-val num">{formatCurrencyExact(totals.monthlyRegular)}</span>
          </div>
          <div className="kpi-box">
            <span className="kpi-label">
              Annual Personal Bills (÷ 12)
              <Tooltip text="Annual bills like Vehicle Registration, Medical & Vision, and Gifts are summed and divided by 12 so your monthly take-home sets money aside automatically." />
            </span>
            <span className="kpi-val num">
              {formatCurrencyExact(totals.annualBillsMonthly)}
              <small> ({formatMoney(totals.annualBillsYearly)}/yr)</small>
            </span>
          </div>
          <div className="kpi-box kpi-primary">
            <span className="kpi-label">
              Total Monthly Take-Home Needed ({snapshotName})
              <Tooltip text="This exact total feeds 'Take-home you need each month' in Step 1 of the Fee Calculator whenever this snapshot is loaded." />
            </span>
            <span className="kpi-val num">{formatMoney(totals.totalMonthly)}</span>
            <span className="kpi-sub">{formatMoney(totals.totalMonthly * 12)} a year</span>
          </div>
        </div>
        <div className="summary-strip-actions">
          <button type="button" className="btn-quiet-sm" onClick={onGoToBusiness}>
            Edit Business Budget
            <ArrowRight size={14} aria-hidden="true" />
          </button>
          <button type="button" className="btn-primary-sm" onClick={onGoToCalculator}>
            View in Fee Calculator
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Table 1: Monthly Personal Expenses */}
      <section className="card table-card" aria-labelledby="pers-monthly-heading">
        <div className="table-card-head">
          <div>
            <h2 id="pers-monthly-heading">
              Monthly Personal Expenses
              <Tooltip text="Monthly personal living expenses. Uncheck a box to test what-if cuts without deleting the row. Expand grouped categories to edit subcategories." />
            </h2>
            <p className="table-subtitle">
              Add categories or subcategories freely — drag the ⋮⋮ handle to reorder rows. Changes here never disturb your Annual Bills table below.
            </p>
          </div>
          <button type="button" className="btn-outline-sm" onClick={addCategory}>
            <Plus size={14} aria-hidden="true" />
            <span>Add Category</span>
          </button>
        </div>

        <div className="table-scroll">
          <table className="excel-table">
            <thead>
              <tr>
                <th className="col-drag" aria-label="Reorder row" />
                <th className="col-check">
                  Use
                  <Tooltip text="Checked rows count toward your budget total. Uncheck to temporarily exclude an item." />
                </th>
                <th className="col-name">Category / Subcategory</th>
                <th className="col-amt">Monthly ($)</th>
                <th className="col-notes">Notes — what&apos;s included?</th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {personal.monthlyCategories.map((cat, catIndex) => {
                const hasSubs = cat.subItems.length > 0;
                const isExpanded = Boolean(expandedIds[cat.id]);
                const effectiveAmt = getPersonalCategoryEffectiveAmount(cat);
                const rawSubTotal = cat.subItems.reduce(
                  (sum, s) => sum + (s.included ? s.amount : 0),
                  0
                );
                const reorderSubItems = (nextSubItems: typeof cat.subItems) =>
                  updateCategory(cat.id, (c) => ({ ...c, subItems: nextSubItems }));

                return (
                  <React.Fragment key={cat.id}>
                    <tr
                      className={[
                        !cat.included ? 'row-excluded' : '',
                        getRowClassName('pers-monthly', catIndex),
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      {...getRowDropProps(
                        'pers-monthly',
                        catIndex,
                        personal.monthlyCategories,
                        reorderCategories
                      )}
                    >
                      <td className="col-drag">
                        <span
                          {...getHandleProps(
                            'pers-monthly',
                            catIndex,
                            personal.monthlyCategories,
                            reorderCategories,
                            cat.name || 'category'
                          )}
                        >
                          <GripVertical size={15} aria-hidden="true" />
                        </span>
                      </td>
                      <td className="col-check">
                        <input
                          type="checkbox"
                          checked={cat.included}
                          aria-label={`Include ${cat.name || 'category'}`}
                          onChange={(e) =>
                            updateCategory(cat.id, (c) => ({
                              ...c,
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
                              aria-label={isExpanded ? 'Collapse subcategories' : 'Expand subcategories'}
                              aria-expanded={isExpanded}
                              onClick={() => toggleExpand(cat.id)}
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
                            value={cat.name}
                            placeholder="Category name"
                            aria-label="Category name"
                            onChange={(e) =>
                              updateCategory(cat.id, (c) => ({
                                ...c,
                                name: e.target.value,
                              }))
                            }
                          />
                        </div>
                      </td>
                      <td className="col-amt">
                        {hasSubs ? (
                          <div
                            className="computed-cell num"
                            title="Auto-summed from included subcategories below"
                          >
                            {formatCurrencyExact(cat.included ? rawSubTotal : effectiveAmt)}
                            <span className="auto-tag">auto</span>
                          </div>
                        ) : (
                          <div className="money-input-wrap">
                            <span>$</span>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              className="cell-input cell-num"
                              value={cat.amount || ''}
                              placeholder="0"
                              aria-label={`Monthly amount for ${cat.name}`}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                updateCategory(cat.id, (c) => ({
                                  ...c,
                                  amount: Number.isFinite(val) ? val : 0,
                                }));
                              }}
                            />
                          </div>
                        )}
                      </td>
                      <td className="col-notes">
                        <input
                          type="text"
                          className="cell-input cell-notes-input"
                          value={cat.notes}
                          placeholder="Add notes..."
                          aria-label={`Notes for ${cat.name}`}
                          onChange={(e) =>
                            updateCategory(cat.id, (c) => ({
                              ...c,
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
                            title="Add a subcategory under this row"
                            onClick={() => addSubItem(cat)}
                          >
                            + Sub
                          </button>
                          <button
                            type="button"
                            className="btn-icon-del"
                            title={`Delete ${cat.name || 'category'}`}
                            aria-label={`Delete ${cat.name || 'category'}`}
                            onClick={() => deleteCategory(cat.id)}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {hasSubs &&
                      isExpanded &&
                      cat.subItems.map((sub, subIndex) => (
                        <tr
                          key={sub.id}
                          className={[
                            'sub-row',
                            !cat.included || !sub.included ? 'row-excluded' : '',
                            getRowClassName(`pers-sub:${cat.id}`, subIndex),
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          {...getRowDropProps(
                            `pers-sub:${cat.id}`,
                            subIndex,
                            cat.subItems,
                            reorderSubItems
                          )}
                        >
                          <td className="col-drag">
                            <span
                              {...getHandleProps(
                                `pers-sub:${cat.id}`,
                                subIndex,
                                cat.subItems,
                                reorderSubItems,
                                sub.name || 'subcategory'
                              )}
                            >
                              <GripVertical size={14} aria-hidden="true" />
                            </span>
                          </td>
                          <td className="col-check">
                            <input
                              type="checkbox"
                              checked={sub.included}
                              aria-label={`Include ${sub.name || 'subcategory'}`}
                              onChange={(e) =>
                                updateCategory(cat.id, (c) => ({
                                  ...c,
                                  subItems: c.subItems.map((s) =>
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
                                placeholder="Subcategory name"
                                aria-label="Subcategory name"
                                onChange={(e) =>
                                  updateCategory(cat.id, (c) => ({
                                    ...c,
                                    subItems: c.subItems.map((s) =>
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
                                step="1"
                                className="cell-input cell-num"
                                value={sub.amount || ''}
                                placeholder="0"
                                aria-label={`Monthly amount for ${sub.name}`}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value);
                                  updateCategory(cat.id, (c) => ({
                                    ...c,
                                    subItems: c.subItems.map((s) =>
                                      s.id === sub.id
                                        ? { ...s, amount: Number.isFinite(val) ? val : 0 }
                                        : s
                                    ),
                                  }));
                                }}
                              />
                            </div>
                          </td>
                          <td className="col-notes">
                            <input
                              type="text"
                              className="cell-input cell-notes-input"
                              value={sub.notes}
                              placeholder="Notes..."
                              aria-label={`Notes for ${sub.name}`}
                              onChange={(e) =>
                                updateCategory(cat.id, (c) => ({
                                  ...c,
                                  subItems: c.subItems.map((s) =>
                                    s.id === sub.id ? { ...s, notes: e.target.value } : s
                                  ),
                                }))
                              }
                            />
                          </td>
                          <td className="col-actions">
                            <button
                              type="button"
                              className="btn-icon-del"
                              title={`Remove ${sub.name || 'subcategory'}`}
                              aria-label={`Remove ${sub.name || 'subcategory'}`}
                              onClick={() =>
                                updateCategory(cat.id, (c) => ({
                                  ...c,
                                  subItems: c.subItems.filter((s) => s.id !== sub.id),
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
                <td colSpan={3}>Monthly Personal Categories Total</td>
                <td className="col-amt num">
                  {formatCurrencyExact(totals.monthlyRegular)}
                </td>
                <td colSpan={2} className="total-hint">
                  Plus {formatCurrencyExact(totals.annualBillsMonthly)}/mo from Annual Bills below
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Table 2: Annual Personal Bills */}
      <section className="card table-card" aria-labelledby="pers-annual-heading">
        <div className="table-card-head">
          <div>
            <h2 id="pers-annual-heading">
              Annual Personal Bills
              <Tooltip text="Irregular once-a-year personal expenses (Vehicle Registration, Medical, Gifts, etc.). Each year's total is automatically divided by 12 and added to your monthly take-home need." />
            </h2>
            <p className="table-subtitle">
              Entered as annual totals and smoothly averaged per month (÷ 12) — drag ⋮⋮ to reorder.
            </p>
          </div>
          <button type="button" className="btn-outline-sm" onClick={addAnnualBill}>
            <Plus size={14} aria-hidden="true" />
            <span>Add Annual Bill</span>
          </button>
        </div>

        <div className="table-scroll">
          <table className="excel-table">
            <thead>
              <tr>
                <th className="col-drag" aria-label="Reorder row" />
                <th className="col-check">Use</th>
                <th className="col-name">Annual Bill</th>
                <th className="col-amt">Annual ($)</th>
                <th className="col-amt-readonly">Monthly (÷ 12)</th>
                <th className="col-notes">Notes</th>
                <th className="col-actions">Delete</th>
              </tr>
            </thead>
            <tbody>
              {personal.annualBills.map((bill, billIndex) => (
                <tr
                  key={bill.id}
                  className={[
                    !bill.included ? 'row-excluded' : '',
                    getRowClassName('pers-annual', billIndex),
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  {...getRowDropProps(
                    'pers-annual',
                    billIndex,
                    personal.annualBills,
                    reorderAnnualBills
                  )}
                >
                  <td className="col-drag">
                    <span
                      {...getHandleProps(
                        'pers-annual',
                        billIndex,
                        personal.annualBills,
                        reorderAnnualBills,
                        bill.name || 'annual bill'
                      )}
                    >
                      <GripVertical size={15} aria-hidden="true" />
                    </span>
                  </td>
                  <td className="col-check">
                    <input
                      type="checkbox"
                      checked={bill.included}
                      aria-label={`Include ${bill.name || 'annual bill'}`}
                      onChange={(e) =>
                        onChange({
                          ...personal,
                          annualBills: personal.annualBills.map((b) =>
                            b.id === bill.id ? { ...b, included: e.target.checked } : b
                          ),
                        })
                      }
                    />
                  </td>
                  <td className="col-name">
                    <input
                      type="text"
                      className="cell-input cell-input-bold"
                      value={bill.name}
                      placeholder="Bill name"
                      aria-label="Annual bill name"
                      onChange={(e) =>
                        onChange({
                          ...personal,
                          annualBills: personal.annualBills.map((b) =>
                            b.id === bill.id ? { ...b, name: e.target.value } : b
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
                        value={bill.annualAmount || ''}
                        placeholder="0"
                        aria-label={`Annual amount for ${bill.name}`}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          onChange({
                            ...personal,
                            annualBills: personal.annualBills.map((b) =>
                              b.id === bill.id
                                ? { ...b, annualAmount: Number.isFinite(val) ? val : 0 }
                                : b
                            ),
                          });
                        }}
                      />
                    </div>
                  </td>
                  <td className="col-amt-readonly num">
                    {formatCurrencyExact(bill.included ? bill.annualAmount / 12 : 0)}
                  </td>
                  <td className="col-notes">
                    <input
                      type="text"
                      className="cell-input cell-notes-input"
                      value={bill.notes}
                      placeholder="Notes..."
                      aria-label={`Notes for ${bill.name}`}
                      onChange={(e) =>
                        onChange({
                          ...personal,
                          annualBills: personal.annualBills.map((b) =>
                            b.id === bill.id ? { ...b, notes: e.target.value } : b
                          ),
                        })
                      }
                    />
                  </td>
                  <td className="col-actions">
                    <button
                      type="button"
                      className="btn-icon-del"
                      title={`Delete ${bill.name || 'annual bill'}`}
                      aria-label={`Delete ${bill.name || 'annual bill'}`}
                      onClick={() =>
                        onChange({
                          ...personal,
                          annualBills: personal.annualBills.filter((b) => b.id !== bill.id),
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
                <td colSpan={3}>Annual Personal Bills Total</td>
                <td className="col-amt num">
                  {formatCurrencyExact(totals.annualBillsYearly)}/yr
                </td>
                <td className="col-amt-readonly num">
                  {formatCurrencyExact(totals.annualBillsMonthly)}/mo
                </td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
};
