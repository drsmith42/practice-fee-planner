import React, { useEffect, useState } from 'react';
import { Check, Layers, X } from 'lucide-react';
import type { BusinessProfile, PersonalProfile } from '../engine/types';

export interface CreateBudgetPayload {
  name: string;
  personalSource: 'none' | 'fresh' | string;
  businessSource: 'none' | 'fresh' | string;
  addToComparison: boolean;
}

interface CreateBudgetModalProps {
  open: boolean;
  defaultScope: 'both' | 'personal' | 'business';
  personalProfiles: readonly PersonalProfile[];
  businessProfiles: readonly BusinessProfile[];
  defaultSourcePersonalId: string;
  defaultSourceBusinessId: string;
  canAddComparisonSlot: boolean;
  onCreate: (payload: CreateBudgetPayload) => void;
  onClose: () => void;
}

export const CreateBudgetModal: React.FC<CreateBudgetModalProps> = ({
  open,
  defaultScope,
  personalProfiles,
  businessProfiles,
  defaultSourcePersonalId,
  defaultSourceBusinessId,
  canAddComparisonSlot,
  onCreate,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [personalSource, setPersonalSource] = useState<string>(defaultSourcePersonalId);
  const [businessSource, setBusinessSource] = useState<string>(defaultSourceBusinessId);
  const [addToComparison, setAddToComparison] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const count = Math.max(personalProfiles.length, businessProfiles.length) + 1;
    setName(`Scenario ${count}`);
    setPersonalSource(defaultScope === 'business' ? 'none' : defaultSourcePersonalId);
    setBusinessSource(defaultScope === 'personal' ? 'none' : defaultSourceBusinessId);
    setAddToComparison(canAddComparisonSlot);
    setErrorMsg(null);
  }, [
    open,
    defaultScope,
    defaultSourcePersonalId,
    defaultSourceBusinessId,
    canAddComparisonSlot,
    personalProfiles.length,
    businessProfiles.length,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg('Please enter a name for this budget profile.');
      return;
    }
    if (personalSource === 'none' && businessSource === 'none') {
      setErrorMsg('Choose at least a Personal or Business budget to create.');
      return;
    }
    onCreate({
      name: trimmed,
      personalSource,
      businessSource,
      addToComparison: canAddComparisonSlot && addToComparison,
    });
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-budget-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card modal-compact">
        <div className="modal-head">
          <div className="modal-step-meta">
            <span className="modal-icon-badge">
              <Layers size={18} aria-hidden="true" />
            </span>
            <span>New Budget Profile</span>
          </div>
          <button
            type="button"
            className="modal-close"
            aria-label="Close modal"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <h2 id="create-budget-title" className="create-modal-title">
          Create a Personal, Business, or Paired Budget
        </h2>
        <p className="modal-summary" style={{ marginBottom: 16 }}>
          Name your new budget and choose whether to copy an existing Personal or Business
          profile, start fresh, or create just one side.
        </p>

        <div className="create-field">
          <label htmlFor="create-budget-name">Budget Profile Name</label>
          <input
            id="create-budget-name"
            type="text"
            value={name}
            placeholder="e.g., Cut Rent, Solo Office, Hypothetical 3"
            autoFocus
            onChange={(e) => {
              setName(e.target.value);
              setErrorMsg(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSubmit();
              }
            }}
          />
        </div>

        <div className="create-field">
          <label htmlFor="create-budget-pers">Personal Budget</label>
          <select
            id="create-budget-pers"
            value={personalSource}
            onChange={(e) => {
              setPersonalSource(e.target.value);
              setErrorMsg(null);
            }}
          >
            {personalProfiles.map((p) => (
              <option key={p.id} value={p.id}>
                Copy existing Personal: {p.name}
              </option>
            ))}
            <option value="fresh">Start fresh (blank Personal budget)</option>
            <option value="none">Do not create a Personal budget</option>
          </select>
        </div>

        <div className="create-field">
          <label htmlFor="create-budget-biz">Business Budget</label>
          <select
            id="create-budget-biz"
            value={businessSource}
            onChange={(e) => {
              setBusinessSource(e.target.value);
              setErrorMsg(null);
            }}
          >
            {businessProfiles.map((b) => (
              <option key={b.id} value={b.id}>
                Copy existing Business: {b.name}
              </option>
            ))}
            <option value="fresh">Start fresh (blank Business budget)</option>
            <option value="none">Do not create a Business budget</option>
          </select>
        </div>

        {canAddComparisonSlot ? (
          <label className="create-checkbox-row">
            <input
              type="checkbox"
              checked={addToComparison}
              onChange={(e) => setAddToComparison(e.target.checked)}
            />
            <span>Load into a new Fee Calculator comparison column</span>
          </label>
        ) : (
          <p className="fine" style={{ marginTop: 8 }}>
            You already have 5 columns loaded in the Fee Calculator. After creating, you can
            select this profile from any column&apos;s dropdown.
          </p>
        )}

        {errorMsg && <p className="create-error-msg">{errorMsg}</p>}

        <div className="modal-foot">
          <button type="button" className="btn-quiet" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn-primary" onClick={handleSubmit}>
            <Check size={15} aria-hidden="true" />
            <span>Create Budget</span>
          </button>
        </div>
      </div>
    </div>
  );
};
