import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Edit3,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { MAX_COMPARED_SNAPSHOTS, getSnapshotColor } from '../data/palette';
import { getComparisonSlotLabel } from '../data/seedData';
import type {
  ActiveTab,
  BusinessProfile,
  ComparisonSlot,
  PersonalProfile,
} from '../engine/types';
import { Tooltip } from './Tooltip';

interface SnapshotBarProps {
  activeTab: ActiveTab;
  personalProfiles: readonly PersonalProfile[];
  businessProfiles: readonly BusinessProfile[];
  editingPersonalId: string;
  editingBusinessId: string;
  comparisonSlots: readonly ComparisonSlot[];
  onSelectEditingPersonal: (id: string) => void;
  onSelectEditingBusiness: (id: string) => void;
  onJumpToPersonal: (id: string) => void;
  onJumpToBusiness: (id: string) => void;
  onRenamePersonal: (id: string, newName: string) => void;
  onRenameBusiness: (id: string, newName: string) => void;
  onDeletePersonal: (id: string) => void;
  onDeleteBusiness: (id: string) => void;
  onUpdateSlot: (slotId: string, patch: Partial<ComparisonSlot>) => void;
  onAddComparisonSlot: (personalId?: string, businessId?: string) => void;
  onRemoveComparisonSlot: (slotId: string) => void;
  onOpenCreateBudget: (scope: 'both' | 'personal' | 'business') => void;
}

export const SnapshotBar: React.FC<SnapshotBarProps> = ({
  activeTab,
  personalProfiles,
  businessProfiles,
  editingPersonalId,
  editingBusinessId,
  comparisonSlots,
  onSelectEditingPersonal,
  onSelectEditingBusiness,
  onJumpToPersonal,
  onJumpToBusiness,
  onRenamePersonal,
  onRenameBusiness,
  onDeletePersonal,
  onDeleteBusiness,
  onUpdateSlot,
  onAddComparisonSlot,
  onRemoveComparisonSlot,
  onOpenCreateBudget,
}) => {
  const [renaming, setRenaming] = useState(false);
  const [renameText, setRenameText] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const skipBlurRef = useRef(false);

  useEffect(() => {
    setRenaming(false);
    setConfirmDelete(false);
  }, [activeTab, editingPersonalId, editingBusinessId]);

  if (activeTab === 'fees') {
    return (
      <section className="snapshot-bar" aria-label="Budget comparison combinations">
        <div className="snapshot-bar-inner fees-bar-inner">
          <div className="fees-bar-top">
            <div className="snap-bar-title">
              <span>Comparing Budget Profiles</span>
              <Tooltip
                align="left"
                text="Compare up to 5 Personal + Business combinations side by side. Each column lets you mix and match any Personal profile with any Business profile independently."
              />
              <span className="snap-count">
                ({comparisonSlots.length} of {MAX_COMPARED_SNAPSHOTS})
              </span>
            </div>

            <div className="fees-bar-actions">
              {comparisonSlots.length < MAX_COMPARED_SNAPSHOTS && (
                <button
                  type="button"
                  className="btn-outline-sm"
                  onClick={() => onAddComparisonSlot()}
                >
                  <Plus size={13} aria-hidden="true" />
                  <span>Add Comparison Column</span>
                </button>
              )}
              <button
                type="button"
                className="btn-primary-sm"
                onClick={() => onOpenCreateBudget('both')}
              >
                <Plus size={13} aria-hidden="true" />
                <span>New Budget Profile</span>
              </button>
            </div>
          </div>

          <div className="compare-slots-grid">
            {comparisonSlots.map((slot, idx) => {
              const col = getSnapshotColor(idx);
              const label = getComparisonSlotLabel(
                slot,
                personalProfiles,
                businessProfiles
              );
              return (
                <div
                  key={slot.id}
                  className="compare-slot-card"
                  style={{
                    backgroundColor: col.bg,
                    borderColor: col.border,
                    color: col.text,
                  }}
                >
                  <div className="slot-card-head">
                    <div className="slot-title-wrap">
                      <span
                        className="snap-dot"
                        style={{ backgroundColor: col.dot }}
                        aria-hidden="true"
                      />
                      <span className="slot-title-text" title={label}>
                        {label}
                      </span>
                    </div>
                    {comparisonSlots.length > 1 && (
                      <button
                        type="button"
                        className="pill-icon-btn"
                        title={`Remove "${label}" column`}
                        aria-label={`Remove ${label} column`}
                        onClick={() => onRemoveComparisonSlot(slot.id)}
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div className="slot-selectors">
                    <div className="slot-select-row">
                      <span className="slot-sel-lbl">Pers:</span>
                      <select
                        aria-label={`Personal profile for column ${idx + 1}`}
                        className="slot-mini-select"
                        value={slot.personalId}
                        onChange={(e) =>
                          onUpdateSlot(slot.id, { personalId: e.target.value })
                        }
                      >
                        {personalProfiles.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="pill-icon-btn"
                        title="Edit this Personal profile"
                        aria-label="Edit selected Personal profile"
                        onClick={() => onJumpToPersonal(slot.personalId)}
                      >
                        <Edit3 size={12} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="slot-select-row">
                      <span className="slot-sel-lbl">Biz:</span>
                      <select
                        aria-label={`Business profile for column ${idx + 1}`}
                        className="slot-mini-select"
                        value={slot.businessId}
                        onChange={(e) =>
                          onUpdateSlot(slot.id, { businessId: e.target.value })
                        }
                      >
                        {businessProfiles.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="pill-icon-btn"
                        title="Edit this Business profile"
                        aria-label="Edit selected Business profile"
                        onClick={() => onJumpToBusiness(slot.businessId)}
                      >
                        <Edit3 size={12} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  const isPersonalTab = activeTab === 'personal';
  const profiles = isPersonalTab ? personalProfiles : businessProfiles;
  const activeProfile = isPersonalTab
    ? personalProfiles.find((p) => p.id === editingPersonalId) ?? personalProfiles[0]
    : businessProfiles.find((b) => b.id === editingBusinessId) ?? businessProfiles[0];

  const usedSlots = comparisonSlots
    .map((s, idx) => ({ slot: s, idx }))
    .filter(({ slot }) =>
      isPersonalTab ? slot.personalId === activeProfile.id : slot.businessId === activeProfile.id
    );

  const commitRename = () => {
    const trimmed = renameText.trim();
    if (trimmed && trimmed !== activeProfile.name) {
      if (isPersonalTab) {
        onRenamePersonal(activeProfile.id, trimmed);
      } else {
        onRenameBusiness(activeProfile.id, trimmed);
      }
    }
    setRenaming(false);
  };

  return (
    <section
      className="snapshot-bar"
      aria-label={isPersonalTab ? 'Personal profile controls' : 'Business profile controls'}
    >
      <div className="snapshot-bar-inner">
        <div className="snap-edit-left">
          <span className="snap-bar-title">
            <span>
              {isPersonalTab ? 'Editing Personal Profile:' : 'Editing Business Profile:'}
            </span>
            <Tooltip
              align="left"
              text={
                isPersonalTab
                  ? 'Personal profiles are independent from Business profiles. Create or edit any Personal profile here, then mix and match it into any Fee Calculator column.'
                  : 'Business profiles are independent from Personal profiles. Create or edit any Business profile here, then mix and match it into any Fee Calculator column.'
              }
            />
          </span>

          {!renaming ? (
            <select
              aria-label={
                isPersonalTab
                  ? 'Select personal budget profile to edit'
                  : 'Select business budget profile to edit'
              }
              className="snap-select"
              value={activeProfile.id}
              onChange={(e) => {
                setConfirmDelete(false);
                if (isPersonalTab) onSelectEditingPersonal(e.target.value);
                else onSelectEditingBusiness(e.target.value);
              }}
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="inline-snap-form">
              <input
                type="text"
                value={renameText}
                aria-label="Profile name"
                autoFocus
                onChange={(e) => setRenameText(e.target.value)}
                onBlur={() => {
                  if (!skipBlurRef.current) {
                    commitRename();
                  }
                  skipBlurRef.current = false;
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    skipBlurRef.current = true;
                    commitRename();
                  } else if (e.key === 'Escape') {
                    skipBlurRef.current = true;
                    setRenaming(false);
                  }
                }}
              />
              <button
                type="button"
                className="btn-primary-sm"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  skipBlurRef.current = true;
                  commitRename();
                }}
              >
                Save Name
              </button>
              <button
                type="button"
                className="btn-quiet-sm"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  skipBlurRef.current = true;
                  setRenaming(false);
                }}
              >
                Cancel
              </button>
            </div>
          )}

          {!renaming && (
            <>
              <button
                type="button"
                className="btn-quiet-sm"
                onClick={() => {
                  skipBlurRef.current = false;
                  setRenameText(activeProfile.name);
                  setRenaming(true);
                  setConfirmDelete(false);
                }}
              >
                <Edit3 size={13} aria-hidden="true" />
                <span>Rename</span>
              </button>

              <button
                type="button"
                className="btn-outline-sm"
                onClick={() =>
                  onOpenCreateBudget(isPersonalTab ? 'personal' : 'business')
                }
              >
                <Plus size={13} aria-hidden="true" />
                <span>New / Copy Profile</span>
              </button>

              {profiles.length > 1 && !confirmDelete && (
                <button
                  type="button"
                  className="btn-quiet-sm danger-text"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={13} aria-hidden="true" />
                  <span>Delete</span>
                </button>
              )}

              {confirmDelete && (
                <span className="inline-confirm">
                  <span>Delete &ldquo;{activeProfile.name}&rdquo;?</span>
                  <button
                    type="button"
                    className="btn-danger-sm"
                    onClick={() => {
                      if (isPersonalTab) onDeletePersonal(activeProfile.id);
                      else onDeleteBusiness(activeProfile.id);
                      setConfirmDelete(false);
                    }}
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    className="btn-quiet-sm"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </button>
                </span>
              )}
            </>
          )}
        </div>

        <div className="snap-edit-right">
          {usedSlots.length > 0 ? (
            <div className="used-slots-badges">
              {usedSlots.map(({ slot, idx }) => {
                const col = getSnapshotColor(idx);
                return (
                  <span
                    key={slot.id}
                    className="compare-status-btn"
                    style={{
                      color: col.text,
                      backgroundColor: col.bg,
                      borderColor: col.border,
                    }}
                  >
                    <Check size={13} aria-hidden="true" />
                    <span>
                      In Fee Calculator ({col.name} ·{' '}
                      {getComparisonSlotLabel(slot, personalProfiles, businessProfiles)})
                    </span>
                  </span>
                );
              })}
            </div>
          ) : (
            <button
              type="button"
              className="btn-primary-sm"
              disabled={comparisonSlots.length >= MAX_COMPARED_SNAPSHOTS}
              onClick={() =>
                isPersonalTab
                  ? onAddComparisonSlot(activeProfile.id, undefined)
                  : onAddComparisonSlot(undefined, activeProfile.id)
              }
              title={
                comparisonSlots.length >= MAX_COMPARED_SNAPSHOTS
                  ? 'Already comparing 5 columns — remove one on Fee Calculator first'
                  : 'Add a Fee Calculator column using this profile'
              }
            >
              <Plus size={13} aria-hidden="true" />
              <span>
                {comparisonSlots.length >= MAX_COMPARED_SNAPSHOTS
                  ? '5 of 5 Columns Used'
                  : 'Add Column to Fee Calculator'}
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
