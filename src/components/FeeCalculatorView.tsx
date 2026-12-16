import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Edit3,
  ExternalLink,
  Plus,
  RotateCcw,
  Sliders,
  Trash2,
  Undo2,
  Users,
} from 'lucide-react';
import { getSnapshotColor } from '../data/palette';
import { getComparisonSlotLabel } from '../data/seedData';
import { getBusinessTotals } from '../engine/budgetTotals';
import {
  computeClientTotals,
  computeScenarioResult,
  formatMoney,
  type ResolvedBudgetSlot,
  type ScenarioResult,
  type WantsMap,
} from '../engine/feeEngine';
import { DEFAULT_TAX_TABLES, resolveTaxConfig, type TaxYearConfig } from '../engine/taxTables';
import type {
  BusinessProfile,
  CalculatorSettings,
  ClientEntry,
  ClientFreq,
  ClientLength,
  ClientProfile,
  ClientWho,
  ComparisonSlot,
  PersonalProfile,
  PriorityId,
  RaiseStage,
} from '../engine/types';
import { makeId } from '../utils/storage';
import { InlineValues, SnapshotTag, type SnapshotInlineItem } from './InlineValues';
import { Tooltip } from './Tooltip';

interface FeeCalculatorViewProps {
  comparisonSlots: readonly ComparisonSlot[];
  personalProfiles: readonly PersonalProfile[];
  businessProfiles: readonly BusinessProfile[];
  clientProfiles: readonly ClientProfile[];
  activeClientProfileId: string;
  onSelectClientProfile: (id: string) => void;
  onUpdateClientProfile: (id: string, updater: (cp: ClientProfile) => ClientProfile) => void;
  onCreateClientProfile: (name: string, copyFromId: string | 'blank') => void;
  onRenameClientProfile: (id: string, newName: string) => void;
  onDeleteClientProfile: (id: string) => void;
  settings: CalculatorSettings;
  onChangeSettings: (next: CalculatorSettings) => void;
  onJumpToPersonal: (personalId: string) => void;
  onJumpToBusiness: (businessId: string) => void;
}

const PRIORITY_NAMES: Record<PriorityId, string> = {
  cushion: 'Emergency cushion',
  retire: 'Retirement',
  nest: 'Nest egg',
  vac: 'Vacations',
  extras: 'Extras',
};

const WHO_LABELS: Record<ClientWho, { singular: string; plural: string }> = {
  ind: { singular: 'individual', plural: 'individuals' },
  cpl: { singular: 'couple', plural: 'couples' },
  fam: { singular: 'family', plural: 'families' },
};

const roundUp5 = (v: number): number => Math.ceil(v / 5) * 5;

export const FeeCalculatorView: React.FC<FeeCalculatorViewProps> = ({
  comparisonSlots,
  personalProfiles,
  businessProfiles,
  clientProfiles,
  activeClientProfileId,
  onSelectClientProfile,
  onUpdateClientProfile,
  onCreateClientProfile,
  onRenameClientProfile,
  onDeleteClientProfile,
  settings,
  onChangeSettings,
  onJumpToPersonal,
  onJumpToBusiness,
}) => {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [pnlMode, setPnlMode] = useState<'today' | 'after'>('today');
  const [pourMode, setPourMode] = useState<'fill' | 'full'>('fill');
  const [showTaxDrawer, setShowTaxDrawer] = useState(false);
  const [recentlyRemoved, setRecentlyRemoved] = useState<{
    profileId: string;
    client: ClientEntry;
    index: number;
  } | null>(null);

  // Client profile tab creation / rename / delete UI states (no <form> tags!)
  const [creatingClientTab, setCreatingClientTab] = useState(false);
  const [newTabName, setNewTabName] = useState('');
  const [newTabCopySource, setNewTabCopySource] = useState<string>(activeClientProfileId);
  const [renamingClientTab, setRenamingClientTab] = useState(false);
  const [renameTabText, setRenameTabText] = useState('');
  const [confirmDeleteClientTab, setConfirmDeleteClientTab] = useState(false);
  const skipClientBlurRef = useRef(false);

  const activeClientProfile =
    clientProfiles.find((cp) => cp.id === activeClientProfileId) ?? clientProfiles[0];

  const taxCfg = useMemo(
    () => resolveTaxConfig(settings.taxYear, settings.taxOverrides2027),
    [settings.taxYear, settings.taxOverrides2027]
  );

  const resolvedSlots: ResolvedBudgetSlot[] = useMemo(
    () =>
      comparisonSlots.map((slot) => {
        const pers =
          personalProfiles.find((p) => p.id === slot.personalId) ?? personalProfiles[0];
        const biz =
          businessProfiles.find((b) => b.id === slot.businessId) ?? businessProfiles[0];
        return {
          id: slot.id,
          label: getComparisonSlotLabel(slot, personalProfiles, businessProfiles),
          personalId: pers.id,
          businessId: biz.id,
          personal: pers.data,
          business: biz.data,
        };
      }),
    [comparisonSlots, personalProfiles, businessProfiles]
  );

  const clientTotals = useMemo(
    () =>
      computeClientTotals(
        activeClientProfile.clients,
        activeClientProfile.sessionsPerYear
      ),
    [activeClientProfile.clients, activeClientProfile.sessionsPerYear]
  );

  const scenarios: ScenarioResult[] = useMemo(
    () =>
      resolvedSlots.map((slot) =>
        computeScenarioResult(slot, activeClientProfile, clientTotals, settings, taxCfg)
      ),
    [resolvedSlots, activeClientProfile, clientTotals, settings, taxCfg]
  );

  const primary = scenarios[0];
  const isMulti = scenarios.length > 1;
  const anyNeedPositive = scenarios.some((s) => s.needMo > 0);
  const anyGrossNeedPositive = scenarios.some((s) => s.grossNeed > 0);

  const toInline = (getter: (s: ScenarioResult) => string): SnapshotInlineItem[] =>
    scenarios.map((s) => ({
      snapshotId: s.slotId,
      snapshotName: s.slotLabel,
      value: getter(s),
    }));

  const plusList = useMemo(() => {
    const arr = ['saving'];
    if (settings.vacation > 0) arr.push('vacations');
    if (settings.extras > 0) arr.push('extras');
    return arr.length > 1
      ? `${arr.slice(0, -1).join(', ')} and ${arr[arr.length - 1]}`
      : arr[0];
  }, [settings.vacation, settings.extras]);

  const toggleCollapse = (key: string) =>
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));

  const jumpToRoster = () => {
    setCollapsed((prev) => ({ ...prev, roster: false }));
    window.setTimeout(() => {
      document.getElementById('c-roster')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 30);
  };

  const updateSetting = <K extends keyof CalculatorSettings>(
    key: K,
    val: CalculatorSettings[K]
  ) => {
    onChangeSettings({ ...settings, [key]: val });
  };

  const setSlotGoalAvgOverride = (slotId: string, val: number | null) => {
    onChangeSettings({
      ...settings,
      goalAvgOverrides: {
        ...(settings.goalAvgOverrides ?? {}),
        [slotId]: val,
      },
    });
  };

  const movePriority = (id: PriorityId, dir: -1 | 1) => {
    const shown = primary.shownOrderIds;
    const vi = shown.indexOf(id);
    const other = shown[vi + dir];
    if (!other) return;
    const nextOrder = [...settings.order];
    const a = nextOrder.indexOf(id);
    const b = nextOrder.indexOf(other);
    nextOrder[a] = other;
    nextOrder[b] = id;
    updateSetting('order', nextOrder);
  };

  const addClient = () => {
    const blank: ClientEntry = {
      id: makeId('cli'),
      init: '',
      who: 'ind',
      len: 50,
      freq: 1,
      now: '',
      next: '',
      stage: 'plan',
      date: '',
    };
    onUpdateClientProfile(activeClientProfile.id, (cp) => ({
      ...cp,
      clients: [...cp.clients, blank],
    }));
  };

  const updateClient = (id: string, patch: Partial<ClientEntry>) => {
    onUpdateClientProfile(activeClientProfile.id, (cp) => ({
      ...cp,
      clients: cp.clients.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const removeClient = (index: number) => {
    const target = activeClientProfile.clients[index];
    setRecentlyRemoved({
      profileId: activeClientProfile.id,
      client: target,
      index,
    });
    onUpdateClientProfile(activeClientProfile.id, (cp) => ({
      ...cp,
      clients: cp.clients.filter((_, idx) => idx !== index),
    }));
  };

  const undoRemoveClient = () => {
    if (!recentlyRemoved) return;
    onUpdateClientProfile(recentlyRemoved.profileId, (cp) => {
      const next = [...cp.clients];
      const insertAt = Math.min(recentlyRemoved.index, next.length);
      next.splice(insertAt, 0, recentlyRemoved.client);
      return { ...cp, clients: next };
    });
    setRecentlyRemoved(null);
  };

  const commitCreateClientTab = () => {
    const trimmed = newTabName.trim();
    if (!trimmed) return;
    onCreateClientProfile(trimmed, newTabCopySource);
    setCreatingClientTab(false);
    setNewTabName('');
  };

  const commitRenameClientTab = () => {
    const trimmed = renameTabText.trim();
    if (trimmed && trimmed !== activeClientProfile.name) {
      onRenameClientProfile(activeClientProfile.id, trimmed);
    }
    setRenamingClientTab(false);
  };

  const update2027Override = <K extends keyof TaxYearConfig>(
    key: K,
    val: TaxYearConfig[K]
  ) => {
    onChangeSettings({
      ...settings,
      taxOverrides2027: {
        ...(settings.taxOverrides2027 ?? {}),
        [key]: val,
      },
    });
  };

  const renderSnapshotHeaders = (leadingLabel = '') => (
    <div
      className="multi-grid-row multi-grid-head"
      style={{ '--cols': scenarios.length } as React.CSSProperties}
    >
      <div className="mg-label">{leadingLabel}</div>
      {scenarios.map((s, idx) => {
        const col = getSnapshotColor(idx);
        return (
          <div key={s.slotId} className="mg-val mg-col-head">
            <span
              className="snap-pill-mini"
              style={{
                color: col.text,
                backgroundColor: col.bg,
                borderColor: col.border,
              }}
              title={s.slotLabel}
            >
              <span className="snap-dot" style={{ backgroundColor: col.dot }} />
              <span className="snap-mini-text">{s.slotLabel}</span>
            </span>
          </div>
        );
      })}
    </div>
  );

  const renderMultiRow = (
    label: React.ReactNode,
    renderVal: (s: ScenarioResult, idx: number) => React.ReactNode,
    opts?: { total?: boolean; sublabel?: React.ReactNode }
  ) => (
    <div
      className={`multi-grid-row ${opts?.total ? 'tot' : ''}`}
      style={{ '--cols': scenarios.length } as React.CSSProperties}
    >
      <div className="mg-label">
        <div className="k">{label}</div>
        {opts?.sublabel && <small className="k-sub">{opts.sublabel}</small>}
      </div>
      {scenarios.map((s, idx) => {
        const col = getSnapshotColor(idx);
        return (
          <div
            key={s.slotId}
            className="mg-val num"
            style={isMulti ? { color: col.text } : undefined}
          >
            {isMulti && (
              <span className="mg-mobile-name">
                <span className="snap-dot" style={{ backgroundColor: col.dot }} />
                <span>{s.slotLabel}</span>
              </span>
            )}
            <div className="mg-val-body">{renderVal(s, idx)}</div>
          </div>
        );
      })}
    </div>
  );

  const allShortfall = scenarios.every((s) => s.gapLifeMo > 1);
  const allCoverLifeNeedSave = scenarios.every(
    (s) => s.gapLifeMo <= 1 && s.gapSaveMo > 1
  );
  const allSurplus = scenarios.every((s) => s.gapSaveMo <= 1);

  const allOpenSurplus = scenarios.every((s) => s.gapSaveMo <= 0);
  const allOpenCoverLifeOnly = scenarios.every(
    (s) => s.gapLifeMo <= 0 && s.gapSaveMo > 0
  );
  const allOpenShortLife = scenarios.every((s) => s.gapLifeMo > 0);

  return (
    <div className="fc-layout">
      {/* Main 4-Step Calculator Column */}
      <div className="fc-main">
        {/* STEP 1 */}
        <section className={`card collapse ${collapsed.need ? 'min' : ''}`}>
          <div
            className="chead"
            role="button"
            tabIndex={0}
            aria-expanded={!collapsed.need}
            onClick={() => toggleCollapse('need')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleCollapse('need');
              }
            }}
          >
            <span className="step">1</span>
            <h2 className="eyebrow">What you need</h2>
            <span className="ctog" aria-hidden="true" />
          </div>

          <div className="cbody">
            <div className="grp">
              <p className="glabel">
                Living costs
                <Tooltip text="Pulled automatically from each column's Personal & Business budget profiles. To edit expenses, click Edit below or use the Personal / Business Budget tabs." />
              </p>

              {isMulti && renderSnapshotHeaders('Line item')}

              {renderMultiRow(
                <>
                  Take-home you need each month
                  <Tooltip text="Comes directly from the Personal Budget profile chosen for each column." />
                </>,
                (s) => (
                  <div className="val-stack">
                    <span>{formatMoney(s.needMo)}</span>
                    <button
                      type="button"
                      className="yr-link"
                      onClick={() => onJumpToPersonal(s.personalId)}
                      title={`Edit Personal profile for ${s.slotLabel}`}
                    >
                      {formatMoney(s.needMo * 12)}/yr · Edit
                    </button>
                  </div>
                ),
                { sublabel: 'From Personal Budget profile (after tax)' }
              )}

              {renderMultiRow(
                <>
                  Estimated taxes each month
                  <Tooltip text="Single filer, California: includes 15.3% self-employment tax (with 50% deduction), 2026 Federal brackets & 20% QBI deduction, plus California income tax." />
                </>,
                (s) => (s.grossNeed > 0 ? `about ${formatMoney(s.needTaxMo)}` : '$0'),
                { sublabel: 'Self-employment, federal and California (at floor)' }
              )}

              {renderMultiRow(
                <>
                  Practice costs each month
                  <Tooltip text="Comes directly from the Business Budget profile chosen for each column (excluding card fees)." />
                </>,
                (s) => (
                  <div className="val-stack">
                    <span>{formatMoney(s.costsMo)}</span>
                    <button
                      type="button"
                      className="yr-link"
                      onClick={() => onJumpToBusiness(s.businessId)}
                      title={`Edit Business profile for ${s.slotLabel}`}
                    >
                      Edit Biz
                    </button>
                  </div>
                ),
                { sublabel: 'From Business Budget profile (excluding card fees)' }
              )}

              {renderMultiRow(
                <>
                  Card fees, out of every $100 clients pay
                  <Tooltip text="Set inside each Business Budget profile (defaults to $2.75 per $100). Scales automatically with gross revenue." />
                </>,
                (s) => `$${s.ccPercent.toFixed(2).replace(/\.00$/, '')}`
              )}

              {renderMultiRow(
                'To cover your life, clients need to pay you each month',
                (s) => (
                  <div className="val-stack">
                    <span>{formatMoney(s.grossNeed)}</span>
                    <span className="yr">{formatMoney(s.grossNeed * 12)} a year</span>
                  </div>
                ),
                {
                  total: true,
                  sublabel:
                    primary.avgNeed > 0 && !isMulti
                      ? `The bare floor, nothing saved yet. At ${activeClientProfile.fullCaseload} clients a week (${activeClientProfile.name}), that averages ${formatMoney(primary.avgNeed)} per session.`
                      : 'The bare floor before saving, vacations, or extras.',
                }
              )}

              {anyNeedPositive &&
                renderMultiRow(
                  <>
                    To earn that as an employee with health coverage, a job would have to pay
                    <Tooltip text="Estimates the W-2 salary needed to match your take-home pay after employee FICA, 1.3% CA SDI, Federal/CA tax, and $1,440/yr typical employee health share." />
                  </>,
                  (s) =>
                    s.salaryEquivalent > 0
                      ? `about ${formatMoney(s.salaryEquivalent)}/yr`
                      : '$0'
                )}
            </div>

            <div className="grp">
              <p className="glabel">
                Saving and extras, on top of that
                <Tooltip text="These shared practice goals sit on top of your living floor. Watch how each budget combination handles them!" />
              </p>

              {renderMultiRow(
                'Your emergency cushion',
                (s) => formatMoney(s.cushionTotal),
                { sublabel: 'Six months of what you live on; fills up, then stops' }
              )}

              <div className="row">
                <span className="k">
                  Vacations and time away, for the year
                  <small>flights, hotels, the trip itself</small>
                </span>
                <span className="v u">
                  $
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={settings.vacation || ''}
                    placeholder="0"
                    aria-label="Vacations and time away per year"
                    onChange={(e) =>
                      updateSetting('vacation', parseFloat(e.target.value) || 0)
                    }
                  />
                </span>
              </div>

              <div className="row">
                <span className="k">
                  Extras, for the year
                  <small>equipment, a big training, paying off debt faster</small>
                </span>
                <span className="v u">
                  $
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={settings.extras || ''}
                    placeholder="0"
                    aria-label="Extras per year"
                    onChange={(e) =>
                      updateSetting('extras', parseFloat(e.target.value) || 0)
                    }
                  />
                </span>
              </div>

              <div className="row">
                <span className="k">
                  Retirement, out of every $100 of profit
                  <Tooltip text="Deductible retirement contributions (e.g., Solo 401k / SEP IRA) reduce your Federal and California income tax in the calculation." />
                  <small>SEP IRA, Solo 401(k); lowers income tax</small>
                </span>
                <span className="v u">
                  $
                  <input
                    type="number"
                    min="0"
                    max="60"
                    step="1"
                    value={settings.retirePct || ''}
                    placeholder="0"
                    aria-label="Retirement percent of profit"
                    onChange={(e) =>
                      updateSetting(
                        'retirePct',
                        Math.max(0, Math.min(60, parseFloat(e.target.value) || 0))
                      )
                    }
                  />
                </span>
              </div>

              <div className="row">
                <span className="k">
                  Nest egg, out of every $100 of profit
                  <small>regular savings toward a home, sabbatical, or big cushion</small>
                </span>
                <span className="v u">
                  $
                  <input
                    type="number"
                    min="0"
                    max="60"
                    step="1"
                    value={settings.nestPct || ''}
                    placeholder="0"
                    aria-label="Nest egg percent of profit"
                    onChange={(e) =>
                      updateSetting(
                        'nestPct',
                        Math.max(0, Math.min(60, parseFloat(e.target.value) || 0))
                      )
                    }
                  />
                </span>
              </div>

              <div className="priority-block">
                <p className="glabel" style={{ marginTop: 14 }}>
                  What gets paid first?
                  <Tooltip text="Use the arrows to choose which savings goals receive surplus profit first while your 6-month emergency cushion is filling." />
                </p>
                {primary.shownOrderIds.map((id, n) => {
                  const first = n === 0;
                  const last = n === primary.shownOrderIds.length - 1;
                  const ci = settings.order.indexOf('cushion');
                  const itemIdx = settings.order.indexOf(id);

                  return (
                    <div key={id} className="row ord-multi">
                      <div className="ord-left">
                        <span className="k">
                          <span className="on">{n + 1}</span>
                          {PRIORITY_NAMES[id]}
                        </span>
                        <small className="ord-note">
                          {id === 'cushion' ? (
                            isMulti ? (
                              <>
                                Fills in{' '}
                                <InlineValues
                                  items={toInline((s) =>
                                    s.cushionMonths
                                      ? `~${s.cushionMonths} mo`
                                      : 'never (move up)'
                                  )}
                                />
                              </>
                            ) : primary.cushionMonths ? (
                              `from the start, until it reaches ${formatMoney(primary.cushionTotal)}: about ${primary.cushionMonths} months`
                            ) : (
                              'everything above it uses up the money, so it never fills; move it up'
                            )
                          ) : itemIdx < ci ? (
                            'from the start'
                          ) : isMulti ? (
                            'starts once each version’s cushion is full'
                          ) : primary.cushionMonths ? (
                            `starts once the cushion is full, in about ${primary.cushionMonths} months`
                          ) : (
                            'starts once the cushion is full'
                          )}
                        </small>
                      </div>
                      <div className="ord-right">
                        <div className="ord-vals">
                          <InlineValues
                            items={toInline((s) =>
                              id === 'cushion'
                                ? `${formatMoney(s.cushionMo)}/mo`
                                : `${formatMoney(s.saveFull.want[id])}/mo`
                            )}
                          />
                        </div>
                        <div className="ord-arrows">
                          <button
                            type="button"
                            className="mvb"
                            disabled={first}
                            title="Move up: pay this sooner"
                            aria-label={`Move ${PRIORITY_NAMES[id]} up`}
                            onClick={() => movePriority(id, -1)}
                          >
                            <ArrowUp size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="mvb"
                            disabled={last}
                            title="Move down: pay this later"
                            aria-label={`Move ${PRIORITY_NAMES[id]} down`}
                            onClick={() => movePriority(id, 1)}
                          >
                            <ArrowDown size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {renderMultiRow(
                `To cover your life, plus ${plusList}, clients need to pay you each month`,
                (s) => (
                  <div className="val-stack">
                    <span>{formatMoney(s.grossSave)}</span>
                    <span className="yr">{formatMoney(s.grossSave * 12)}/yr</span>
                  </div>
                ),
                {
                  total: true,
                  sublabel:
                    !isMulti && primary.avgSave > 0
                      ? `At ${activeClientProfile.fullCaseload} clients a week (${activeClientProfile.name}), that is an average of ${formatMoney(primary.avgSave)} per client each session.`
                      : undefined,
                }
              )}
            </div>

            {/* Step 1 Narratives */}
            {anyNeedPositive && activeClientProfile.fullCaseload > 0 ? (
              <>
                <p className="say">
                  To cover the{' '}
                  <InlineValues items={toInline((s) => formatMoney(s.needMo))} /> a
                  month (
                  <InlineValues items={toInline((s) => formatMoney(s.needMo * 12))} />{' '}
                  a year) you live on, clients need to pay you at least{' '}
                  <InlineValues items={toInline((s) => formatMoney(s.grossNeed))} /> a
                  month (
                  <InlineValues
                    items={toInline((s) => formatMoney(s.grossNeed * 12))}
                  />{' '}
                  a year). With{' '}
                  <strong>{activeClientProfile.fullCaseload}</strong> clients a week (
                  <strong>{activeClientProfile.name}</strong>), each coming about{' '}
                  {activeClientProfile.sessionsPerYear} times a year, that is an average
                  of{' '}
                  <InlineValues items={toInline((s) => formatMoney(s.avgNeed))} /> per
                  client each session.{' '}
                  <button
                    type="button"
                    className="btn-link-xs"
                    onClick={jumpToRoster}
                  >
                    Change caseload in Step 2 ↓
                  </button>
                </p>

                {scenarios.some((s) => s.grossSave > s.grossNeed + 1) && (
                  <>
                    <p className="say good">
                      To cover {plusList} as well, clients need to pay you{' '}
                      <InlineValues
                        items={toInline((s) => formatMoney(s.grossSave))}
                      />{' '}
                      a month,{' '}
                      <InlineValues
                        items={toInline((s) => formatMoney(s.grossSave - s.grossNeed))}
                      />{' '}
                      more. That is an average of{' '}
                      <InlineValues
                        items={toInline((s) => formatMoney(s.avgSave))}
                      />{' '}
                      per client each session.
                    </p>

                    <div className="say">
                      {(() => {
                        const ci = settings.order.indexOf('cushion');
                        const low = (id: PriorityId) => PRIORITY_NAMES[id].toLowerCase();
                        const beforeIds = primary.shownOrderIds.filter(
                          (id): id is keyof WantsMap =>
                            id !== 'cushion' && settings.order.indexOf(id) < ci
                        );
                        const afterIds = primary.shownOrderIds.filter(
                          (id): id is keyof WantsMap =>
                            id !== 'cushion' && settings.order.indexOf(id) > ci
                        );
                        const joinItems = (ids: Array<keyof WantsMap>) =>
                          ids.map((id, i) => (
                            <React.Fragment key={id}>
                              {i > 0 && (i === ids.length - 1 ? ' and ' : ', ')}
                              {low(id)} (
                              <InlineValues
                                items={toInline((s) =>
                                  `${formatMoney(s.saveFull.want[id])} a month`
                                )}
                              />
                              )
                            </React.Fragment>
                          ));

                        return (
                          <>
                            At that level, in your order: about{' '}
                            <InlineValues
                              items={toInline((s) => formatMoney(s.cushionMo))}
                            />{' '}
                            a month goes into your emergency cushion, and it is full (
                            <InlineValues
                              items={toInline((s) => formatMoney(s.cushionTotal))}
                            />
                            ) in about{' '}
                            <InlineValues
                              items={toInline((s) =>
                                s.cushionMonths ? `${s.cushionMonths} months` : 'never'
                              )}
                            />
                            .
                            {beforeIds.length > 0 && (
                              <> The whole time, money goes to {joinItems(beforeIds)}.</>
                            )}
                            {afterIds.length > 0 && (
                              <>
                                {' '}
                                Once the cushion is full, it goes to {joinItems(afterIds)}{' '}
                                as well.
                              </>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </>
                )}
              </>
            ) : (
              <p className="say">
                Fill in your Personal Budget take-home and full caseload size in Step 2,
                and the average fee you need will appear here.
              </p>
            )}
          </div>
        </section>

        {/* STEP 2 */}
        <section
          id="c-roster"
          className={`card collapse ${collapsed.roster ? 'min' : ''}`}
        >
          <div
            className="chead"
            role="button"
            tabIndex={0}
            aria-expanded={!collapsed.roster}
            onClick={() => toggleCollapse('roster')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleCollapse('roster');
              }
            }}
          >
            <span className="step">2</span>
            <h2 className="eyebrow">Your clients and their fees</h2>
            <span className="ctog" aria-hidden="true" />
          </div>

          <div className="cbody">
            <p className="intro">
              Create named client roster &amp; caseload tabs below (for example, comparing
              a 12-client caseload vs. 15 or 20 clients). Whichever tab is in front drives
              all calculations across the page.
              <Tooltip text="Use the tabs below (or the floating selector on the right) to switch instantly between different caseload sizes, session counts, or client lineups." />
            </p>

            {/* Client Profile Tabs Bar */}
            <div className="client-tabs-wrap">
              <div className="client-tabs-row" role="tablist" aria-label="Client roster profiles">
                {clientProfiles.map((cp) => {
                  const isActive = cp.id === activeClientProfile.id;
                  const count = cp.clients.filter(
                    (c) => (typeof c.now === 'number' && c.now > 0) || (typeof c.next === 'number' && c.next > 0)
                  ).length;
                  return (
                    <button
                      key={cp.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`client-tab-btn ${isActive ? 'active' : ''}`}
                      onClick={() => {
                        onSelectClientProfile(cp.id);
                        setRenamingClientTab(false);
                        setConfirmDeleteClientTab(false);
                      }}
                    >
                      <span className="client-tab-name">{cp.name}</span>
                      <span className="client-tab-meta">
                        {count} · {cp.fullCaseload}/wk
                      </span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  className="client-tab-add-btn"
                  onClick={() => {
                    setNewTabName(`Caseload ${clientProfiles.length + 1}`);
                    setNewTabCopySource(activeClientProfile.id);
                    setCreatingClientTab((v) => !v);
                    setRenamingClientTab(false);
                  }}
                >
                  <Plus size={13} aria-hidden="true" />
                  <span>New Tab</span>
                </button>
              </div>

              {/* Active Tab Management Toolbar */}
              <div className="client-tab-toolbar">
                {!renamingClientTab ? (
                  <>
                    <span className="client-tab-active-note">
                      Active tab: <strong>{activeClientProfile.name}</strong>
                    </span>
                    <button
                      type="button"
                      className="btn-quiet-sm"
                      onClick={() => {
                        skipClientBlurRef.current = false;
                        setRenameTabText(activeClientProfile.name);
                        setRenamingClientTab(true);
                        setCreatingClientTab(false);
                        setConfirmDeleteClientTab(false);
                      }}
                    >
                      <Edit3 size={12} aria-hidden="true" />
                      <span>Rename Tab</span>
                    </button>
                    {clientProfiles.length > 1 && !confirmDeleteClientTab && (
                      <button
                        type="button"
                        className="btn-quiet-sm danger-text"
                        onClick={() => setConfirmDeleteClientTab(true)}
                      >
                        <Trash2 size={12} aria-hidden="true" />
                        <span>Delete Tab</span>
                      </button>
                    )}
                    {confirmDeleteClientTab && (
                      <span className="inline-confirm">
                        <span>Delete &ldquo;{activeClientProfile.name}&rdquo;?</span>
                        <button
                          type="button"
                          className="btn-danger-sm"
                          onClick={() => {
                            onDeleteClientProfile(activeClientProfile.id);
                            setConfirmDeleteClientTab(false);
                          }}
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          className="btn-quiet-sm"
                          onClick={() => setConfirmDeleteClientTab(false)}
                        >
                          Cancel
                        </button>
                      </span>
                    )}
                  </>
                ) : (
                  <div className="inline-snap-form">
                    <input
                      type="text"
                      value={renameTabText}
                      aria-label="Client tab name"
                      autoFocus
                      onChange={(e) => setRenameTabText(e.target.value)}
                      onBlur={() => {
                        if (!skipClientBlurRef.current) {
                          commitRenameClientTab();
                        }
                        skipClientBlurRef.current = false;
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          skipClientBlurRef.current = true;
                          commitRenameClientTab();
                        } else if (e.key === 'Escape') {
                          skipClientBlurRef.current = true;
                          setRenamingClientTab(false);
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="btn-primary-sm"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        skipClientBlurRef.current = true;
                        commitRenameClientTab();
                      }}
                    >
                      Save Name
                    </button>
                    <button
                      type="button"
                      className="btn-quiet-sm"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        skipClientBlurRef.current = true;
                        setRenamingClientTab(false);
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              {/* Inline New Tab Panel (no <form>) */}
              {creatingClientTab && (
                <div className="new-tab-panel">
                  <div className="new-tab-fields">
                    <div className="new-tab-field">
                      <label htmlFor="new-client-tab-name">New Tab Name</label>
                      <input
                        id="new-client-tab-name"
                        type="text"
                        value={newTabName}
                        placeholder="e.g., 15 Clients Plan"
                        autoFocus
                        onChange={(e) => setNewTabName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitCreateClientTab();
                          } else if (e.key === 'Escape') {
                            setCreatingClientTab(false);
                          }
                        }}
                      />
                    </div>
                    <div className="new-tab-field">
                      <label htmlFor="new-client-tab-src">Copy clients &amp; settings from</label>
                      <select
                        id="new-client-tab-src"
                        value={newTabCopySource}
                        onChange={(e) => setNewTabCopySource(e.target.value)}
                      >
                        {clientProfiles.map((cp) => (
                          <option key={cp.id} value={cp.id}>
                            Copy: {cp.name} ({cp.fullCaseload}/wk · {cp.sessionsPerYear} sess/yr)
                          </option>
                        ))}
                        <option value="blank">Start with an empty roster</option>
                      </select>
                    </div>
                  </div>
                  <div className="new-tab-actions">
                    <button
                      type="button"
                      className="btn-primary-sm"
                      onClick={commitCreateClientTab}
                    >
                      Create Tab
                    </button>
                    <button
                      type="button"
                      className="btn-quiet-sm"
                      onClick={() => setCreatingClientTab(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Active Client Profile Panel: Caseload + Roster */}
            <div className="client-tab-body">
              <div className="grp caseload-in-roster">
                <p className="glabel">
                  Caseload &amp; annual sessions ({activeClientProfile.name})
                </p>
                <div className="row">
                  <span className="k">
                    How many clients a week is full for you?
                    <small>one 75-minute client counts as 1½; one 90-minute counts as 1.8</small>
                  </span>
                  <span className="v">
                    <input
                      type="number"
                      min="1"
                      max="60"
                      step="1"
                      value={activeClientProfile.fullCaseload || ''}
                      placeholder="20"
                      aria-label="Full caseload weekly client count"
                      onChange={(e) =>
                        onUpdateClientProfile(activeClientProfile.id, (cp) => ({
                          ...cp,
                          fullCaseload: parseFloat(e.target.value) || 0,
                        }))
                      }
                    />
                  </span>
                </div>

                <div className="slide">
                  <label htmlFor="spy-slider">
                    <span className="k">
                      Sessions a year, on average, with a weekly client
                      <Tooltip text="42 sessions/year (default) allows ~10 weeks for holidays, vacations & cancellations. Typical range is 40–44 sessions/year depending on time off and cancellations." />
                      <small>
                        allows for your time off and theirs (52 weeks minus vacations &amp; cancellations)
                      </small>
                    </span>
                    <b className="num">{activeClientProfile.sessionsPerYear}</b>
                  </label>
                  <input
                    id="spy-slider"
                    type="range"
                    min="30"
                    max="52"
                    step="1"
                    value={activeClientProfile.sessionsPerYear}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10) || 42;
                      onUpdateClientProfile(activeClientProfile.id, (cp) => ({
                        ...cp,
                        sessionsPerYear: val,
                      }));
                    }}
                  />
                  <div className="ticks">
                    <span>30</span>
                    <span>42 (default)</span>
                    <span>52</span>
                  </div>
                </div>
              </div>

              <div className="roster">
                <div className="rhead">
                  <span>Initials</span>
                  <span>Who</span>
                  <span>Length</span>
                  <span>How often</span>
                  <span>Fee now</span>
                  <span>Raise</span>
                  <span>New fee</span>
                  <span />
                </div>

                {activeClientProfile.clients.map((c, idx) => (
                  <div
                    key={c.id}
                    className={`rrow ${c.stage === 'started' ? 'started' : ''}`}
                  >
                    <div className="c-init">
                      <span className="ml">Initials</span>
                      <input
                        type="text"
                        maxLength={10}
                        value={c.init}
                        placeholder="AB"
                        aria-label="Client initials"
                        onChange={(e) => updateClient(c.id, { init: e.target.value })}
                      />
                    </div>
                    <div>
                      <span className="ml">Who</span>
                      <select
                        value={c.who}
                        aria-label="Client type"
                        onChange={(e) =>
                          updateClient(c.id, { who: e.target.value as ClientWho })
                        }
                      >
                        <option value="ind">Indiv.</option>
                        <option value="cpl">Couple</option>
                        <option value="fam">Family</option>
                      </select>
                    </div>
                    <div>
                      <span className="ml">Length</span>
                      <select
                        value={c.len}
                        aria-label="Session length in minutes"
                        onChange={(e) =>
                          updateClient(c.id, {
                            len: parseInt(e.target.value, 10) as ClientLength,
                          })
                        }
                      >
                        <option value={50}>50</option>
                        <option value={75}>75</option>
                        <option value={90}>90</option>
                      </select>
                    </div>
                    <div className="c-freq">
                      <span className="ml">How often</span>
                      <select
                        value={c.freq}
                        aria-label="Session frequency"
                        onChange={(e) =>
                          updateClient(c.id, {
                            freq: parseFloat(e.target.value) as ClientFreq,
                          })
                        }
                      >
                        <option value={1}>Weekly</option>
                        <option value={0.5}>Every 2 wks</option>
                        <option value={0.25}>Monthly</option>
                      </select>
                    </div>
                    <div>
                      <span className="ml">Fee now</span>
                      <input
                        type="number"
                        min="0"
                        step="5"
                        value={c.now}
                        placeholder="0"
                        aria-label={`Current fee for ${c.init || 'client'}`}
                        onChange={(e) => {
                          const raw = e.target.value;
                          updateClient(c.id, {
                            now: raw === '' ? '' : parseFloat(raw) || 0,
                          });
                        }}
                      />
                    </div>
                    <div className="st c-st">
                      <span className="ml" style={{ flexBasis: '100%' }}>
                        Raise
                      </span>
                      <select
                        value={c.stage}
                        aria-label="Raise stage"
                        onChange={(e) =>
                          updateClient(c.id, { stage: e.target.value as RaiseStage })
                        }
                      >
                        <option value="plan">To raise</option>
                        <option value="told">Told</option>
                        <option value="started">Started</option>
                        <option value="none">Staying</option>
                      </select>
                      {(c.stage === 'told' || c.stage === 'started') && (
                        <input
                          type="date"
                          value={c.date}
                          title={
                            c.stage === 'told'
                              ? 'Date you told them'
                              : 'Date the new fee started'
                          }
                          aria-label={
                            c.stage === 'told'
                              ? 'Date told'
                              : 'Date new fee started'
                          }
                          onChange={(e) => updateClient(c.id, { date: e.target.value })}
                        />
                      )}
                    </div>
                    <div className="c-nf">
                      <span className="ml">New fee</span>
                      <input
                        type="number"
                        min="0"
                        step="5"
                        value={c.next}
                        placeholder="same"
                        aria-label={`New fee for ${c.init || 'client'}`}
                        onChange={(e) => {
                          const raw = e.target.value;
                          updateClient(c.id, {
                            next: raw === '' ? '' : parseFloat(raw) || 0,
                          });
                        }}
                      />
                    </div>
                    <div className="c-x">
                      <button
                        type="button"
                        className="x"
                        title={`Remove ${c.init || 'this client'}`}
                        aria-label={`Remove ${c.init || 'client'}`}
                        onClick={() => removeClient(idx)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {recentlyRemoved && recentlyRemoved.profileId === activeClientProfile.id && (
                <div className="undo-banner">
                  <span>
                    Removed client <strong>{recentlyRemoved.client.init || 'Blank row'}</strong>.
                  </span>
                  <button type="button" className="btn-quiet-sm" onClick={undoRemoveClient}>
                    <Undo2 size={13} aria-hidden="true" />
                    <span>Undo</span>
                  </button>
                </div>
              )}

              <div className="addrow">
                <button type="button" className="btn-outline-sm" onClick={addClient}>
                  <Plus size={14} aria-hidden="true" />
                  <span>Add a client</span>
                </button>
              </div>
            </div>

            {/* Step 2 Narratives */}
            {clientTotals.today.n > 0 ? (
              <>
                <p className="say">
                  Today your <strong>{clientTotals.today.n}</strong> clients (
                  {activeClientProfile.name}) pay an average of{' '}
                  <strong>{formatMoney(clientTotals.today.avg)}</strong> per 50 minutes,
                  which comes to about{' '}
                  <strong>{formatMoney(clientTotals.today.month)}</strong> a month.
                  {clientTotals.byTypeToday.length > 1 && (
                    <>
                      {' '}
                      Per 50 minutes,{' '}
                      {clientTotals.byTypeToday
                        .map(
                          (t) =>
                            `your ${
                              WHO_LABELS[t.who][t.n > 1 ? 'plural' : 'singular']
                            } average ${formatMoney(t.avg)}`
                        )
                        .join(', ')}
                      .
                    </>
                  )}
                  {Math.round(clientTotals.after.avg) !==
                    Math.round(clientTotals.today.avg) && (
                    <>
                      {' '}
                      Once every raise you have planned is in place, your average will be{' '}
                      <strong>{formatMoney(clientTotals.after.avg)}</strong> and you will
                      bring in about{' '}
                      <strong>{formatMoney(clientTotals.after.month)}</strong> a month.
                    </>
                  )}
                </p>

                {anyGrossNeedPositive && (
                  <>
                    {allShortfall ? (
                      <p className="say warn">
                        After your planned raises you would still be about{' '}
                        <InlineValues
                          items={toInline((s) => formatMoney(s.gapLifeMo))}
                        />{' '}
                        a month short of covering your life, and{' '}
                        <InlineValues
                          items={toInline((s) => formatMoney(s.gapSaveMo))}
                        />{' '}
                        short of saving too. Covering your life would take about{' '}
                        <InlineValues
                          items={toInline((s) => {
                            const perClient =
                              ((s.avgSave || s.avgNeed) *
                                activeClientProfile.sessionsPerYear) /
                              12;
                            const nNew =
                              perClient > 0 ? Math.ceil(s.gapLifeMo / perClient) : 0;
                            return `${nNew} more weekly 50-min session${nNew === 1 ? '' : 's'}`;
                          })}
                        />{' '}
                        at{' '}
                        <InlineValues
                          items={toInline((s) => formatMoney(s.avgSave || s.avgNeed))}
                        />
                        , or more raises.
                      </p>
                    ) : allCoverLifeNeedSave ? (
                      <p className="say">
                        With your planned raises in place you would cover your life, with{' '}
                        <InlineValues
                          items={toInline((s) => formatMoney(-s.gapLifeMo))}
                        />{' '}
                        a month to spare. To cover everything in your order from step 1 you
                        would need about{' '}
                        <InlineValues
                          items={toInline((s) => formatMoney(s.gapSaveMo))}
                        />{' '}
                        more a month.
                      </p>
                    ) : allSurplus ? (
                      <p className="say good">
                        With your planned raises in place you would cover your life and
                        everything in your order from step 1, with about{' '}
                        <InlineValues
                          items={toInline((s) => formatMoney(-s.gapSaveMo))}
                        />{' '}
                        a month beyond that.
                      </p>
                    ) : (
                      <div className="say split-outcomes">
                        <div className="split-title">
                          How your planned roster compares to each budget profile:
                        </div>
                        {scenarios.map((s, idx) => (
                          <div key={s.slotId} className="split-line">
                            <SnapshotTag index={idx} name={s.slotLabel} />
                            {s.gapLifeMo > 1 ? (
                              <span>
                                About <strong>{formatMoney(s.gapLifeMo)}/mo</strong> short
                                of covering living costs ({formatMoney(s.gapSaveMo)}/mo
                                short of saving too).
                              </span>
                            ) : s.gapSaveMo > 1 ? (
                              <span>
                                Covers living costs (+{formatMoney(-s.gapLifeMo)}/mo),
                                needs <strong>{formatMoney(s.gapSaveMo)}/mo</strong> more
                                for full saving goals.
                              </span>
                            ) : (
                              <span>
                                Covers living costs and all saving goals with{' '}
                                <strong>{formatMoney(-s.gapSaveMo)}/mo</strong> beyond
                                that.
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {clientTotals.raiseProgress.show && (
                  <div className="grp" style={{ marginTop: 14 }}>
                    <p className="glabel">How far along the raises are</p>
                    <div className="bar">
                      <div
                        className="fill"
                        style={{
                          width: `${clientTotals.raiseProgress.doneRatio * 100}%`,
                        }}
                      />
                    </div>
                    <div className="barlab num">
                      <span>{formatMoney(clientTotals.before.avg)} before</span>
                      <span>{formatMoney(clientTotals.today.avg)} today</span>
                      <span>{formatMoney(clientTotals.after.avg)} when done</span>
                    </div>
                    <p className="fine">
                      {clientTotals.raiseProgress.startedCount} started,{' '}
                      {clientTotals.raiseProgress.toldCount} told and waiting,{' '}
                      {clientTotals.raiseProgress.plannedCount} still to tell.
                    </p>
                  </div>
                )}
              </>
            ) : (
              <p className="say">
                Add your clients and their fees, and your average will appear here.
              </p>
            )}
          </div>
        </section>

        {/* STEP 3 */}
        <section className={`card collapse ${collapsed.new ? 'min' : ''}`}>
          <div
            className="chead"
            role="button"
            tabIndex={0}
            aria-expanded={!collapsed.new}
            onClick={() => toggleCollapse('new')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleCollapse('new');
              }
            }}
          >
            <span className="step">3</span>
            <h2 className="eyebrow">What should a new client pay?</h2>
            <span className="ctog" aria-hidden="true" />
          </div>

          <div className="cbody">
            {!(activeClientProfile.fullCaseload > 0) || !anyGrossNeedPositive ? (
              <p className="say">
                Fill in your budgets and set how many clients a week is full in step 2.
                Then this tells you what to charge new clients.
              </p>
            ) : primary.openHrs <= 0.25 ? (
              <p className="say warn">
                Your clients already fill your {activeClientProfile.fullCaseload} spots a
                week, so there is no room for new clients. More money has to come from
                raises.
              </p>
            ) : (
              <>
                {clientTotals.after.n > 0 ? (
                  <p className="say">
                    Your clients fill about{' '}
                    <strong>{Math.round(clientTotals.usedHrs * 10) / 10}</strong> of your{' '}
                    <strong>{activeClientProfile.fullCaseload}</strong> spots a week,
                    leaving <strong>{Math.round(primary.openHrs * 10) / 10}</strong>{' '}
                    open (a 75-minute client fills 1½).
                  </p>
                ) : (
                  <p className="say warn">
                    No clients are entered in step 2 yet, so this treats all{' '}
                    <strong>{activeClientProfile.fullCaseload}</strong> of your spots as
                    open. Add your clients in step 2 and these figures will update.
                  </p>
                )}

                {allOpenSurplus ? (
                  <p className="say good">
                    Your current clients, with your planned raises, already bring in enough
                    to cover your life and everything in your order. New clients add on
                    top, so any fee works. Keep an eye on your average below.
                  </p>
                ) : allOpenCoverLifeOnly || allOpenShortLife ? (
                  <>
                    <p className="say">
                      {allOpenCoverLifeOnly ? (
                        <>Your current clients already cover your life. </>
                      ) : (
                        <>
                          To cover your life, new clients in those open spots need to pay
                          an average of{' '}
                          <InlineValues
                            items={toInline((s) => formatMoney(s.lifeOpenAvg))}
                          />{' '}
                          per 50 minutes.{' '}
                        </>
                      )}
                      To also cover {plusList}, they need to average{' '}
                      <InlineValues
                        items={toInline((s) => formatMoney(s.saveOpenAvg))}
                      />{' '}
                      per 50 minutes.
                    </p>
                    <p className="say good">
                      So your fee for new clients should be at least{' '}
                      <InlineValues
                        items={toInline((s) =>
                          formatMoney(roundUp5(s.saveOpenAvg))
                        )}
                      />{' '}
                      for 50 minutes, or{' '}
                      <InlineValues
                        items={toInline((s) =>
                          formatMoney(roundUp5(s.saveOpenAvg * 1.5))
                        )}
                      />{' '}
                      for 75 minutes. Any new client who pays less means another one has to
                      pay more.
                    </p>
                  </>
                ) : (
                  <div className="say split-outcomes">
                    <div className="split-title">
                      Required average fee for your{' '}
                      {Math.round(primary.openHrs * 10) / 10} open weekly spots:
                    </div>
                    {scenarios.map((s, idx) => (
                      <div key={s.slotId} className="split-line">
                        <SnapshotTag index={idx} name={s.slotLabel} />
                        {s.gapSaveMo <= 0 ? (
                          <span>
                            Already covered by current roster + planned raises; any fee
                            works.
                          </span>
                        ) : (
                          <span>
                            Needs{' '}
                            <strong>{formatMoney(roundUp5(s.saveOpenAvg))}</strong>/50m (
                            {formatMoney(roundUp5(s.saveOpenAvg * 1.5))}/75m) to cover life
                            + {plusList}.
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            <div className="grp" style={{ marginTop: 18 }}>
              <p className="glabel">
                How low can you slide?
                <Tooltip text="Calculates the lowest fee you can offer 1–5 sliding-scale spots while filling the remaining open spots at your Full Fee and hitting each budget column's Target Average." />
              </p>

              {isMulti && renderSnapshotHeaders('Target average per column')}

              {renderMultiRow(
                <>
                  The average per 50 minutes you need to keep
                  <Tooltip text="Defaults independently for each budget column to what that budget needs (saving + life). You can override any column individually or click Auto to restore its calculated target." />
                </>,
                (s) => {
                  const hasOverride =
                    settings.goalAvgOverrides?.[s.slotId] !== undefined &&
                    settings.goalAvgOverrides?.[s.slotId] !== null;
                  return (
                    <div className="slot-goal-input-wrap">
                      <span className="u">
                        $
                        <input
                          type="number"
                          min="0"
                          step="5"
                          className="slot-goal-input"
                          value={s.goalAvgUsed || ''}
                          placeholder="0"
                          aria-label={`Target average fee for ${s.slotLabel}`}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setSlotGoalAvgOverride(
                              s.slotId,
                              raw === '' ? null : parseFloat(raw) || 0
                            );
                          }}
                        />
                      </span>
                      {hasOverride ? (
                        <button
                          type="button"
                          className="btn-link-xs"
                          onClick={() => setSlotGoalAvgOverride(s.slotId, null)}
                        >
                          Auto ({formatMoney(s.autoGoalAvg)})
                        </button>
                      ) : (
                        <span className="yr">auto</span>
                      )}
                    </div>
                  );
                },
                {
                  sublabel: isMulti
                    ? 'Each column tracks its own budget target automatically'
                    : `Auto-synced (${formatMoney(primary.autoGoalAvg)}) unless you override`,
                }
              )}

              <div className="row">
                <span className="k">
                  Your full fee, per 50 minutes
                  <small>what new full-fee clients pay (clear to auto-set above each column&apos;s needed average)</small>
                </span>
                <span className="v u">
                  $
                  <input
                    type="number"
                    min="0"
                    step="5"
                    value={
                      settings.fullFeeOverride !== null
                        ? settings.fullFeeOverride
                        : primary.fullFeeUsed || ''
                    }
                    placeholder="0"
                    aria-label="Full fee per 50 minutes"
                    onChange={(e) => {
                      const raw = e.target.value;
                      updateSetting(
                        'fullFeeOverride',
                        raw === '' ? null : parseFloat(raw) || 0
                      );
                    }}
                  />
                  {settings.fullFeeOverride !== null && (
                    <button
                      type="button"
                      className="btn-link-xs"
                      onClick={() => updateSetting('fullFeeOverride', null)}
                    >
                      Auto
                    </button>
                  )}
                </span>
              </div>

              {!scenarios.some((s) => s.goalAvgUsed > 0) ? (
                <p className="say">Fill in step 1, and how low you can slide appears here.</p>
              ) : primary.openHrs <= 0.25 ? (
                <p className="say warn">
                  Your {activeClientProfile.fullCaseload} spots a week are full, so there
                  is no open spot to slide. When one opens, come back to this.
                </p>
              ) : !scenarios.some((s) => s.fullFeeUsed > 0) ? (
                <p className="say">
                  Put in your full fee, and how low you can slide appears here.
                </p>
              ) : !isMulti ? (
                primary.newAvgForGoal <= 0 ? (
                  <p className="say good">
                    Your current clients already bring your average to{' '}
                    {formatMoney(primary.goalAvgUsed)} or more, even with open spots at
                    nothing. A new client at <strong>any fee</strong> keeps you there.
                  </p>
                ) : primary.fullFeeUsed <= primary.newAvgForGoal + 0.5 ? (
                  <p className="say warn">
                    No room to slide at a full fee of{' '}
                    <strong>{formatMoney(primary.fullFeeUsed)}</strong>. Open spots have
                    to average <strong>{formatMoney(primary.newAvgForGoal)}</strong> per 50
                    minutes to hit {formatMoney(primary.goalAvgUsed)} overall, so your
                    full fee must be higher before anyone can pay less.
                  </p>
                ) : (
                  <>
                    <p className="say good">
                      At a full fee of <strong>{formatMoney(primary.fullFeeUsed)}</strong>,
                      each full-fee client pays{' '}
                      <strong>
                        {formatMoney(primary.fullFeeUsed - primary.newAvgForGoal)}
                      </strong>{' '}
                      over the {formatMoney(primary.newAvgForGoal)} your{' '}
                      {Math.round(primary.openHrs * 10) / 10} open spots need to average.{' '}
                      {primary.slidingOne === null ? (
                        <>
                          One sliding spot can go to <strong>any fee</strong>.
                        </>
                      ) : (
                        <>
                          One sliding spot can go as low as{' '}
                          <strong>{formatMoney(primary.slidingOne)}</strong> per 50
                          minutes.
                        </>
                      )}
                    </p>
                    {primary.slidingRows.length > 0 && (
                      <div className="sliding-box">
                        <div className="two h sl">
                          <span>If you offer</span>
                          <span className="v">The lowest each can pay, per 50 min</span>
                        </div>
                        {primary.slidingRows.map((row) => (
                          <div key={row.k} className="two sl">
                            <span className="k">
                              {row.k} sliding spot{row.k > 1 ? 's' : ''}
                              <small>
                                {row.fullSpots} at {formatMoney(primary.fullFeeUsed)}
                              </small>
                            </span>
                            <span className="v num">
                              {row.lowestFee === null
                                ? 'any fee'
                                : formatMoney(row.lowestFee)}
                            </span>
                          </div>
                        ))}
                        <p className="fine">
                          Each line assumes every other open spot is filled at your full
                          fee, weekly
                          {clientTotals.after.n > 0
                            ? ', and counts your current clients with their planned raises'
                            : ''}
                          . A 75-minute session is 1½ times these.
                        </p>
                      </div>
                    )}
                  </>
                )
              ) : (
                <>
                  <p className="say">
                    Comparing sliding-scale flexibility across your loaded budget profiles
                    {settings.fullFeeOverride !== null
                      ? ` at a shared ${formatMoney(settings.fullFeeOverride)} full fee`
                      : ' (each using its own auto full fee unless overridden above)'}
                    .
                  </p>
                  {primary.slidingMaxK >= 1 && (
                    <div className="sliding-box">
                      {renderSnapshotHeaders('Sliding spots (lowest / 50m)')}
                      {Array.from({ length: primary.slidingMaxK }, (_, i) => i + 1).map(
                        (k) =>
                          renderMultiRow(
                            `${k} sliding spot${k > 1 ? 's' : ''}`,
                            (s) => {
                              if (s.newAvgForGoal <= 0) {
                                return (
                                  <span>
                                    any fee
                                    <small className="yr">
                                      target {formatMoney(s.goalAvgUsed)}
                                    </small>
                                  </span>
                                );
                              }
                              if (s.fullFeeUsed <= s.newAvgForGoal + 0.5) {
                                return (
                                  <span>
                                    <span className="short">no room</span>
                                    <small className="yr">
                                      need {formatMoney(s.newAvgForGoal)} avg
                                    </small>
                                  </span>
                                );
                              }
                              const row = s.slidingRows.find((r) => r.k === k);
                              if (!row) return '—';
                              return row.lowestFee === null ? (
                                <span>
                                  any fee
                                  <small className="yr">
                                    target {formatMoney(s.goalAvgUsed)} · full{' '}
                                    {formatMoney(s.fullFeeUsed)}
                                  </small>
                                </span>
                              ) : (
                                <span>
                                  {formatMoney(row.lowestFee)}
                                  <small className="yr">
                                    target {formatMoney(s.goalAvgUsed)} · full{' '}
                                    {formatMoney(s.fullFeeUsed)}
                                  </small>
                                </span>
                              );
                            },
                            {
                              sublabel: `${Math.round((primary.openHrs - k) * 10) / 10} remaining open spots at full fee`,
                            }
                          )
                      )}
                      <p className="fine">
                        Each line assumes the remaining open spots are filled at full fee,
                        weekly. A 75-minute session is 1½ times these.
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </section>

        {/* STEP 4 */}
        <section className={`card collapse ${collapsed.costs ? 'min' : ''}`}>
          <div
            className="chead"
            role="button"
            tabIndex={0}
            aria-expanded={!collapsed.costs}
            onClick={() => toggleCollapse('costs')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleCollapse('costs');
              }
            }}
          >
            <span className="step">4</span>
            <h2 className="eyebrow">What the practice costs, and what you keep</h2>
            <span className="ctog" aria-hidden="true" />
          </div>

          <div className="cbody">
            {/* Business Budget Linked Summary */}
            <div className="grp">
              <div className="grp-head-flex">
                <p className="glabel">
                  Practice costs by loaded profile
                  <Tooltip text="Detailed business expenses live in the Business Budget tab so adding rows there never shifts other tables. Click Edit Business Budget below any column to customize it." />
                </p>
              </div>
              {isMulti && renderSnapshotHeaders('Expense category')}
              {renderMultiRow('Annual & Biannual Rates (÷ 12)', (_s, idx) => {
                const bt = getBusinessTotals(resolvedSlots[idx].business);
                return formatMoney(bt.annualRatesMonthly);
              })}
              {renderMultiRow('Monthly Subscriptions', (_s, idx) => {
                const bt = getBusinessTotals(resolvedSlots[idx].business);
                return formatMoney(bt.subscriptionsMonthly);
              })}
              {renderMultiRow('Trainings, Travel & Supplies (÷ 12)', (_s, idx) => {
                const bt = getBusinessTotals(resolvedSlots[idx].business);
                return formatMoney(bt.trainingsMonthly);
              })}
              {renderMultiRow('Fixed & Variable Direct Monthly', (_s, idx) => {
                const bt = getBusinessTotals(resolvedSlots[idx].business);
                return formatMoney(bt.fixedDirectMonthly + bt.variableDirectMonthly);
              })}
              {renderMultiRow(
                'Total Monthly Practice Costs',
                (s) => (
                  <div className="val-stack">
                    <span>{formatMoney(s.costsMo)}</span>
                    <button
                      type="button"
                      className="yr-link"
                      onClick={() => onJumpToBusiness(s.businessId)}
                    >
                      Edit Business Budget <ExternalLink size={11} aria-hidden="true" />
                    </button>
                  </div>
                ),
                { total: true }
              )}
            </div>

            {/* Monthly P&L Table with Today | After Raises toggle */}
            <div className="grp" style={{ marginTop: 18 }}>
              <div className="grp-head-flex">
                <p className="glabel">
                  From gross to what you keep, each month
                  <Tooltip text="Shows what remains after Card Fees, Practice Costs, and estimated Single California taxes under each loaded budget column." />
                </p>
                <div className="seg-toggle" role="tablist" aria-label="P&L timeframe">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={pnlMode === 'today'}
                    className={pnlMode === 'today' ? 'active' : ''}
                    onClick={() => setPnlMode('today')}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={pnlMode === 'after'}
                    className={pnlMode === 'after' ? 'active' : ''}
                    onClick={() => setPnlMode('after')}
                  >
                    After raises
                  </button>
                </div>
              </div>

              {isMulti && renderSnapshotHeaders('Monthly P&L')}
              {renderMultiRow('Clients pay you', (s) =>
                formatMoney(pnlMode === 'today' ? s.pnlToday.g : s.pnlAfter.g)
              )}
              {renderMultiRow('Card fees', (s) => {
                const r = pnlMode === 'today' ? s.pnlToday : s.pnlAfter;
                return r.cc ? `−${formatMoney(r.cc)}` : '$0';
              })}
              {renderMultiRow('Practice costs', (s) => {
                const r = pnlMode === 'today' ? s.pnlToday : s.pnlAfter;
                return r.co ? `−${formatMoney(r.co)}` : '$0';
              })}
              {renderMultiRow('Profit before tax', (s) =>
                formatMoney(pnlMode === 'today' ? s.pnlToday.p : s.pnlAfter.p)
              )}
              {renderMultiRow('Estimated taxes to set aside', (s) => {
                const r = pnlMode === 'today' ? s.pnlToday : s.pnlAfter;
                return r.tx ? `−${formatMoney(r.tx)}` : '$0';
              })}
              {renderMultiRow(
                'You keep',
                (s) => {
                  const val = pnlMode === 'today' ? s.pnlToday.k : s.pnlAfter.k;
                  return (
                    <span className={val < 0 ? 'tl-neg' : ''}>
                      {formatMoney(val)}
                    </span>
                  );
                },
                { total: true }
              )}

              {clientTotals.today.n > 0 && (
                <div className="say">
                  Today you keep about{' '}
                  <InlineValues
                    items={toInline((s) => formatMoney(s.pnlToday.k))}
                  />{' '}
                  a month
                  {Math.round(clientTotals.after.month) !==
                    Math.round(clientTotals.today.month) && (
                    <>
                      , and about{' '}
                      <InlineValues
                        items={toInline((s) => formatMoney(s.pnlAfter.k))}
                      />{' '}
                      once your raises are in
                    </>
                  )}
                  .{' '}
                  {!isMulti && primary.needMo > 0 && (
                    <>
                      {primary.keepAfterSurplus >= 0 ? (
                        <>
                          That covers the {formatMoney(primary.needMo)} you live on and
                          leaves <strong>{formatMoney(primary.keepAfterSurplus)}</strong>{' '}
                          a month
                          {primary.afterPlanTotal > 0
                            ? primary.afterFull.left >= -0.5 &&
                              primary.afterFull.avail + 1 >= primary.afterPlanTotal
                              ? ', enough for everything in your order once the cushion is full.'
                              : `, short of the ${formatMoney(primary.afterPlanTotal)} a month everything in your order calls for.`
                            : '.'}
                        </>
                      ) : (
                        <>
                          That is{' '}
                          <strong>{formatMoney(-primary.keepAfterSurplus)}</strong> a
                          month less than the {formatMoney(primary.needMo)} you live on.
                        </>
                      )}
                    </>
                  )}
                  {isMulti && (
                    <div className="split-outcomes-compact">
                      {scenarios.map((s, idx) => (
                        <div key={s.slotId} className="split-line">
                          <SnapshotTag index={idx} name={s.slotLabel} />
                          {s.keepAfterSurplus >= 0 ? (
                            <span>
                              Covers {formatMoney(s.needMo)} living need and leaves{' '}
                              <strong>{formatMoney(s.keepAfterSurplus)}/mo</strong>.
                            </span>
                          ) : (
                            <span>
                              <strong>{formatMoney(-s.keepAfterSurplus)}/mo</strong> less
                              than {formatMoney(s.needMo)} living need.
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* At your fees, what gets paid Waterfall */}
            {clientTotals.today.n > 0 &&
              scenarios.some((s) => s.keepAfterSurplus >= 0) &&
              primary.shownOrderIds.length > 1 && (
                <div className="grp" style={{ marginTop: 18 }}>
                  <div className="grp-head-flex">
                    <p className="glabel">
                      At your fees, what gets paid
                      <Tooltip text="Takes what you keep once your raises are in, sets aside your living need, and funds your Step 1 priorities in order. Numbers in rust fall short of what that line calls for." />
                    </p>
                    <div className="seg-toggle" role="tablist" aria-label="Cushion phase">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={pourMode === 'fill'}
                        className={pourMode === 'fill' ? 'active' : ''}
                        onClick={() => setPourMode('fill')}
                      >
                        While cushion fills
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={pourMode === 'full'}
                        className={pourMode === 'full' ? 'active' : ''}
                        onClick={() => setPourMode('full')}
                      >
                        Once full
                      </button>
                    </div>
                  </div>

                  {isMulti && renderSnapshotHeaders('Savings priority')}
                  {primary.shownOrderIds.map((id) =>
                    id === 'cushion'
                      ? renderMultiRow(
                          'Emergency cushion',
                          (s) => {
                            if (s.keepAfterSurplus < 0) return '—';
                            if (pourMode === 'full') return 'full';
                            return s.afterCushionMonths ? (
                              <span>
                                {formatMoney(s.afterFill.got.cushion)}
                                <small className="yr">
                                  {s.afterCushionMonths} mo
                                </small>
                              </span>
                            ) : (
                              <span className="short">$0</span>
                            );
                          },
                          { sublabel: '6-month buffer' }
                        )
                      : renderMultiRow(
                          PRIORITY_NAMES[id],
                          (s) => {
                            if (s.keepAfterSurplus < 0) return '—';
                            const res = pourMode === 'fill' ? s.afterFill : s.afterFull;
                            const got = res.got[id] || 0;
                            const want =
                              pourMode === 'fill'
                                ? settings.order.indexOf(id) <
                                  settings.order.indexOf('cushion')
                                  ? s.afterFill.want[id]
                                  : 0
                                : s.afterFull.want[id];
                            const isShort = got < want - 0.5;
                            return (
                              <span className={isShort ? 'short' : ''}>
                                {formatMoney(got)}
                                <small className="yr">
                                  goal {formatMoney(s.afterFull.want[id])}
                                </small>
                              </span>
                            );
                          }
                        )
                  )}
                  {pourMode === 'full' &&
                    scenarios.some((s) => s.afterFull.left > 0.5) &&
                    renderMultiRow(
                      'Left over',
                      (s) => formatMoney(s.afterFull.left),
                      { total: true }
                    )}
                </div>
              )}

            {/* Tax Breakdown Narrative */}
            {clientTotals.today.n > 0 && scenarios.some((s) => s.pnlToday.p > 0) && (
              <p className="say" style={{ marginTop: 16 }}>
                This is an estimate, not your tax bill. Of the{' '}
                <InlineValues
                  items={toInline((s) => formatMoney(s.todayTaxDetail.profitMo))}
                />{' '}
                profit you make each month today, a sensible amount to set aside for taxes
                is about{' '}
                <InlineValues
                  items={toInline((s) => formatMoney(s.todayTaxDetail.totalMo))}
                />
                , roughly{' '}
                <InlineValues
                  items={toInline((s) => `$${s.todayTaxDetail.per100} of every $100`)}
                />
                . Roughly, that is{' '}
                <InlineValues
                  items={toInline((s) => formatMoney(s.todayTaxDetail.seMo))}
                />{' '}
                self-employment tax,{' '}
                <InlineValues
                  items={toInline((s) => formatMoney(s.todayTaxDetail.fedMo))}
                />{' '}
                federal income tax and{' '}
                <InlineValues
                  items={toInline((s) => formatMoney(s.todayTaxDetail.caMo))}
                />{' '}
                California income tax.
              </p>
            )}

            {/* 2026 / 2027 Tax Year Panel */}
            <div className="tax-year-panel">
              <div className="tax-year-head">
                <div>
                  <strong>
                    Tax Year Rules (Single Adult, No Dependents, California)
                    <Tooltip text="Matches the 2026 Federal + latest California tax brackets used by the reference calculator. Switch to 2027 to enter official IRS/FTB adjustments as soon as they are published." />
                  </strong>
                  <small>{taxCfg.label}</small>
                </div>

                <div className="seg-toggle" role="tablist" aria-label="Tax year">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={settings.taxYear === '2026'}
                    className={settings.taxYear === '2026' ? 'active' : ''}
                    onClick={() => updateSetting('taxYear', '2026')}
                  >
                    2026
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={settings.taxYear === '2027'}
                    className={settings.taxYear === '2027' ? 'active' : ''}
                    onClick={() => updateSetting('taxYear', '2027')}
                  >
                    2027 (Ready)
                  </button>
                </div>
              </div>

              {settings.taxYear === '2027' && (
                <p className="tax-provisional-note">
                  Using 2026 federal &amp; California brackets as the starting baseline
                  until official 2027 tables publish. You can update the 2027 thresholds
                  below anytime.
                </p>
              )}

              <button
                type="button"
                className="btn-link-xs tax-drawer-toggle"
                onClick={() => setShowTaxDrawer((v) => !v)}
              >
                <Sliders size={13} aria-hidden="true" />
                <span>
                  {showTaxDrawer ? 'Hide' : 'View / Customize'} {settings.taxYear} Tax
                  Parameters
                </span>
                {showTaxDrawer ? (
                  <ChevronDown size={13} aria-hidden="true" />
                ) : (
                  <ChevronRight size={13} aria-hidden="true" />
                )}
              </button>

              {showTaxDrawer && (
                <div className="tax-drawer-body">
                  {settings.taxYear === '2026' ? (
                    <p className="fine" style={{ marginTop: 0 }}>
                      2026 parameters are locked for exact reference parity: Federal Std.
                      Deduction{' '}
                      <strong>{formatMoney(taxCfg.fedStdDeduction)}</strong>, SS Wage Base{' '}
                      <strong>{formatMoney(taxCfg.ssWageBase)}</strong>, QBI SSTB
                      Phaseout Start <strong>{formatMoney(taxCfg.qbiStart)}</strong>, CA
                      Std. Deduction <strong>{formatMoney(taxCfg.caStdDeduction)}</strong>,
                      CA Exemption Credit <strong>{formatMoney(taxCfg.caCredit)}</strong>.
                      Switch to <strong>2027 (Ready)</strong> to customize values.
                    </p>
                  ) : (
                    <>
                      <div className="tax-grid">
                        <label>
                          <span>Federal Std. Deduction</span>
                          <input
                            type="number"
                            value={taxCfg.fedStdDeduction}
                            onChange={(e) =>
                              update2027Override(
                                'fedStdDeduction',
                                parseFloat(e.target.value) || 0
                              )
                            }
                          />
                        </label>
                        <label>
                          <span>Social Security Wage Base</span>
                          <input
                            type="number"
                            value={taxCfg.ssWageBase}
                            onChange={(e) =>
                              update2027Override(
                                'ssWageBase',
                                parseFloat(e.target.value) || 0
                              )
                            }
                          />
                        </label>
                        <label>
                          <span>QBI SSTB Phaseout Start</span>
                          <input
                            type="number"
                            value={taxCfg.qbiStart}
                            onChange={(e) =>
                              update2027Override(
                                'qbiStart',
                                parseFloat(e.target.value) || 0
                              )
                            }
                          />
                        </label>
                        <label>
                          <span>California Std. Deduction</span>
                          <input
                            type="number"
                            value={taxCfg.caStdDeduction}
                            onChange={(e) =>
                              update2027Override(
                                'caStdDeduction',
                                parseFloat(e.target.value) || 0
                              )
                            }
                          />
                        </label>
                        <label>
                          <span>California Personal Credit</span>
                          <input
                            type="number"
                            value={taxCfg.caCredit}
                            onChange={(e) =>
                              update2027Override(
                                'caCredit',
                                parseFloat(e.target.value) || 0
                              )
                            }
                          />
                        </label>
                        <label>
                          <span>CA SDI Rate (decimal, e.g. 0.013)</span>
                          <input
                            type="number"
                            step="0.001"
                            value={taxCfg.caSdiRate}
                            onChange={(e) =>
                              update2027Override(
                                'caSdiRate',
                                parseFloat(e.target.value) || 0
                              )
                            }
                          />
                        </label>
                      </div>
                      <button
                        type="button"
                        className="btn-quiet-sm"
                        onClick={() => updateSetting('taxOverrides2027', undefined)}
                      >
                        <RotateCcw size={13} aria-hidden="true" />
                        <span>
                          Reset 2027 to {DEFAULT_TAX_TABLES['2026'].year} Baseline
                        </span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Right-Justified Sticky Summary + Floating Client Profile Switcher */}
      <aside className="fc-summary" aria-label="Client profile switcher and live fee summary">
        <div className="summary-sticky">
          {/* Desktop Docked Client Profile Selector */}
          <div className="tile tile-client-switcher">
            <div className="switcher-head">
              <span className="switcher-title">
                <Users size={14} aria-hidden="true" />
                <span>Client Load Profile</span>
                <Tooltip
                  align="right"
                  text="Switch between your Step 2 Client Profile tabs from anywhere on the page. Each profile stores its own client lineup, weekly caseload, and sessions/year."
                />
              </span>
              <button
                type="button"
                className="btn-link-xs"
                onClick={jumpToRoster}
              >
                Edit tabs ↓
              </button>
            </div>
            <select
              aria-label="Active client profile"
              className="switcher-select"
              value={activeClientProfile.id}
              onChange={(e) => onSelectClientProfile(e.target.value)}
            >
              {clientProfiles.map((cp) => (
                <option key={cp.id} value={cp.id}>
                  {cp.name}
                </option>
              ))}
            </select>
            <div className="switcher-meta">
              {clientTotals.today.n} active clients · {activeClientProfile.fullCaseload}/wk ·{' '}
              {activeClientProfile.sessionsPerYear} sess/yr
            </div>
          </div>

          {clientTotals.today.n > 0 && (
            <div className="tile">
              <div className="l">Average fee today, per 50 min</div>
              <div className="v num">{formatMoney(clientTotals.today.avg)}</div>
              <div className="s">
                {clientTotals.today.n} clients ({activeClientProfile.name})
              </div>
            </div>
          )}

          <div className="tile tile-goal">
            <div className="l">
              Average fee you need, per 50 min
              <Tooltip text="Top number is the floor to cover living costs + business expenses + taxes. Bottom line adds your savings, cushion & vacations." />
            </div>

            {!isMulti ? (
              <>
                <div className="v num">
                  {primary.avgNeed > 0 ? formatMoney(primary.avgNeed) : '$0'}
                </div>
                <div className="s">
                  {primary.avgNeed > 0
                    ? primary.avgSave > primary.avgNeed + 0.5
                      ? `${formatMoney(primary.avgSave)} with ${plusList}`
                      : `at ${activeClientProfile.fullCaseload} clients a week`
                    : 'fill in step 1'}
                </div>
              </>
            ) : (
              <div className="tile-goal-list">
                {scenarios.map((s, idx) => {
                  const col = getSnapshotColor(idx);
                  return (
                    <div key={s.slotId} className="goal-snap-row">
                      <div className="goal-snap-name">
                        <span
                          className="snap-dot-light"
                          style={{ backgroundColor: col.dot }}
                        />
                        <span title={s.slotLabel}>{s.slotLabel}</span>
                      </div>
                      <div className="goal-snap-nums num">
                        <strong>
                          {s.avgNeed > 0 ? formatMoney(s.avgNeed) : '$0'}
                        </strong>
                        {s.avgSave > s.avgNeed + 0.5 && (
                          <span> · {formatMoney(s.avgSave)} w/ save</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {clientTotals.today.n > 0 && (
            <div className="tile">
              <div className="l">From clients each month</div>
              <div className="v num">{formatMoney(clientTotals.today.month)}</div>
              <div className="s tile-mo-sub">
                {!isMulti ? (
                  primary.grossNeed > 0 ? (
                    `need ${formatMoney(primary.grossNeed)}, ${formatMoney(primary.grossSave)} with ${plusList}`
                  ) : (
                    'today'
                  )
                ) : (
                  scenarios.map((s, idx) => {
                    const col = getSnapshotColor(idx);
                    return (
                      <div key={s.slotId} className="mo-sub-line">
                        <span
                          className="snap-dot"
                          style={{ backgroundColor: col.dot }}
                        />
                        <span>
                          {s.slotLabel}: need{' '}
                          <strong>{formatMoney(s.grossNeed)}</strong> /{' '}
                          {formatMoney(s.grossSave)}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          <p className="summary-footnote">
            Based on {settings.taxYear} Federal &amp; California Single-filer rates
            {taxCfg.isProvisional ? ' (2026 baseline)' : ''}. Everything stays locally in
            this browser.
          </p>
        </div>
      </aside>

      {/* Right-Justified Floating Client Profile Selector for Narrower Viewports */}
      <div className="floating-client-switcher" aria-label="Quick client profile selector">
        <label htmlFor="floating-client-select">
          <Users size={13} aria-hidden="true" />
          <span>Client Profile</span>
        </label>
        <select
          id="floating-client-select"
          value={activeClientProfile.id}
          onChange={(e) => onSelectClientProfile(e.target.value)}
        >
          {clientProfiles.map((cp) => (
            <option key={cp.id} value={cp.id}>
              {cp.name} ({cp.fullCaseload}/wk)
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
