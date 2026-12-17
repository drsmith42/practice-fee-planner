import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Layers,
  ShieldCheck,
  Sparkles,
  Table2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { SNAPSHOT_PALETTE } from '../data/palette';

interface OnboardingModalProps {
  open: boolean;
  onClose: () => void;
  onImportBackup?: (file: File) => void;
}

const STEPS = [
  {
    title: 'Welcome — Your Budgets & Fee Calculator, Connected',
    icon: Sparkles,
    summary:
      'Everything from your Personal Budget, Business Budget, and Fee Calculator now lives together in three clean tabs — all running privately right in your browser.',
    bullets: [
      'Fee Calculator: Works out what you need to charge, tracks raises, models California 2026 taxes, and compares up to 5 Personal + Business budget combinations at once.',
      'Personal Budget: Independent Personal profiles mirroring your monthly expenses and annual bills, feeding straight into "Take-home you need" in Step 1.',
      'Business Budget: Independent Business profiles for annual renewals, subscriptions, trainings/travel, direct expenses, and card processing fee percentage.',
    ],
    tip: 'Look for small (?) icons next to labels anywhere in the app — hover or click one anytime for a plain-English explanation.',
  },
  {
    title: 'Independent Tables (Add Rows Without Breaking Anything)',
    icon: Table2,
    summary:
      'In a traditional spreadsheet, Annual Rates, Subscriptions, and Monthly Expenses often share rows — so inserting a row in one table shifts the others.',
    bullets: [
      'Every section now has its own separate table with its own "+ Add" button — adding, deleting, or dragging the ⋮⋮ handle to reorder rows never disturbs any other table.',
      'Want to test a temporary cut without deleting an expense? Simply uncheck its "Use" box on the left — your totals and Fee Calculator update instantly.',
      'Grouped categories expand with a small arrow (▸) to show their sub-items and auto-sum automatically.',
    ],
    tip: 'Just like Excel, click straight into any name, dollar cell, or note to type — press Tab to move across cells.',
  },
  {
    title: 'Mix & Match Independent Personal and Business Profiles',
    icon: Layers,
    summary:
      'Personal and Business budgets are completely separate sub-profiles — so you can test any Personal profile paired with any Business profile inside up to 5 Fee Calculator columns.',
    bullets: [
      'Click "New Budget Profile" (or "New / Copy Profile" on either budget tab) to create a profile by copying any existing Personal or Business budget, or starting fresh.',
      'In the Fee Calculator bar, each colored column has its own Pers: and Biz: dropdowns. Pick matching names for a short label ("Baseline Plan") or mix them ("Baseline Plan Pers / Lower Cost Plan Biz").',
      'Each column calculates its own independent Target Average and Sliding-Scale options — never forced into the same output.',
    ],
    previewColors: [
      'Baseline Plan',
      'Lower Cost Plan',
      'Baseline Plan Pers / Lower Cost Plan Biz',
      'Cut Rent',
      'Solo Office',
    ],
    tip: 'Click the small pencil icon next to any Pers: or Biz: dropdown to jump directly to editing that profile.',
  },
  {
    title: 'Client Load Profile Tabs & Floating Switcher',
    icon: Users,
    summary:
      'Step 2 ("Your clients and their fees") holds your client roster, full weekly caseload target, and annual sessions/year — organized into named tabs so you can test different caseloads (like 12 vs. 15 vs. 18 clients).',
    bullets: [
      'Use "+ New Tab" at the top of Step 2 to copy an existing client lineup (or start fresh) and compare different weekly client counts or raise plans.',
      'Whichever tab is in front drives all calculations across the entire dashboard.',
      'Need to toggle caseloads while looking at Step 1 or Step 4? Use the floating "Client Load Profile" dropdown anchored on the right side of your screen!',
    ],
    exampleChips: [
      { label: 'Baseline Plan', value: '$9,280', idx: 0 },
      { label: 'Lower Cost Plan', value: '$7,820', idx: 1 },
      { label: 'Cut Rent', value: '$7,150', idx: 2 },
    ],
    tip: 'Hover your mouse over any colored number inside a sentence to see a reminder of which budget column it belongs to.',
  },
  {
    title: 'Private Saving, Automatic Updates & 2026 / 2027 Taxes',
    icon: ShieldCheck,
    summary:
      'Everything runs privately in your browser — zero financial numbers are ever uploaded to any server. When opened from the hosted web link, your budgets save permanently on your computer (Windows or Mac) in Chrome, Edge, Brave, Arc, Safari, or Firefox, and updates arrive automatically.',
    bullets: [
      'If a new version publishes while this tab is open, a banner offers a 1-click Refresh to Update (without touching your saved budgets). You can also click Backup → Check for Updates anytime.',
      'Press ⌘S (Mac) or Ctrl+S (Windows) — or click Backup → Download Backup (.json) — anytime to save a portable copy, or use Backup → Link Auto-Save File (Local Disk) in Chrome, Edge, or Arc to write straight to a .json file.',
      'Tax math uses 2026 Single-filer Federal + California rates (including self-employment tax & 20% QBI deduction), with a Step 4 "2027 (Ready)" switch for 2027 tables.',
    ],
    tip: 'You can reopen this tutorial anytime by clicking "Guide" in the top-right corner.',
  },
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  onClose,
  onImportBackup,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [dragOverImport, setDragOverImport] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setDragOverImport(false);
      return;
    }
    setStepIdx(0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const current = STEPS[stepIdx];
  const Icon = current.icon;
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === STEPS.length - 1;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-head">
          <div className="modal-step-meta">
            <span className="modal-icon-badge">
              <Icon size={18} aria-hidden="true" />
            </span>
            <span>
              Quick Tour · Step {stepIdx + 1} of {STEPS.length}
            </span>
          </div>
          <button
            type="button"
            className="modal-close"
            aria-label="Close tutorial"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-progress">
          {STEPS.map((s, i) => (
            <button
              key={s.title}
              type="button"
              aria-label={`Jump to step ${i + 1}`}
              className={`prog-dot ${i === stepIdx ? 'active' : i < stepIdx ? 'done' : ''}`}
              onClick={() => setStepIdx(i)}
            />
          ))}
        </div>

        <div className="modal-body">
          <h2 id="onboarding-title">{current.title}</h2>
          <p className="modal-summary">{current.summary}</p>

          {stepIdx === 0 && onImportBackup && (
            <div
              className={`modal-import-callout ${dragOverImport ? 'drop-zone-active' : ''}`}
              onDragOver={(e) => {
                if (e.dataTransfer?.types?.includes('Files')) {
                  e.preventDefault();
                  setDragOverImport(true);
                }
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setDragOverImport(false);
                }
              }}
              onDrop={(e) => {
                const file = e.dataTransfer?.files?.[0];
                if (!file) return;
                e.preventDefault();
                setDragOverImport(false);
                onImportBackup(file);
              }}
            >
              <div className="modal-import-text">
                <strong>Have a starter or backup file?</strong>
                <span>
                  Click to pick your <code>.json</code> file or drag &amp; drop it right here —
                  stays 100% private in your browser (or skip this to start fresh).
                </span>
              </div>
              <button
                type="button"
                className="btn-starter-import"
                onClick={() => fileRef.current?.click()}
              >
                <Upload size={14} aria-hidden="true" />
                <span>Load Data File (.json)</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json,text/plain"
                className="sr-only"
                aria-label="Load starter or backup JSON file"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onImportBackup(file);
                  }
                  e.target.value = '';
                }}
              />
            </div>
          )}

          {current.previewColors && (
            <div className="modal-preview-box">
              <div className="preview-label">Up to 5 column colors &amp; smart naming:</div>
              <div className="preview-pills">
                {current.previewColors.map((name, i) => {
                  const col = SNAPSHOT_PALETTE[i];
                  return (
                    <span
                      key={name}
                      className="snap-tag"
                      style={{
                        color: col.text,
                        backgroundColor: col.bg,
                        borderColor: col.border,
                      }}
                    >
                      <span
                        className="snap-dot"
                        style={{ backgroundColor: col.dot }}
                      />
                      {name}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {current.exampleChips && (
            <div className="modal-preview-box">
              <div className="preview-label">Example multi-version sentence:</div>
              <p className="preview-sentence">
                &ldquo;To cover your life, clients need to pay you at least{' '}
                {current.exampleChips.map((chip, i) => {
                  const col = SNAPSHOT_PALETTE[chip.idx];
                  return (
                    <React.Fragment key={chip.label}>
                      {i > 0 && <span className="inline-sep">/</span>}
                      <span
                        className="val-chip"
                        title={`${chip.label}: ${chip.value}`}
                        style={{
                          color: col.text,
                          backgroundColor: col.bg,
                          borderColor: col.border,
                        }}
                      >
                        {chip.value}
                      </span>
                    </React.Fragment>
                  );
                })}{' '}
                a month.&rdquo;
              </p>
            </div>
          )}

          <ul className="modal-bullets">
            {current.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>

          <div className="modal-tip">
            <strong>Tip:</strong> {current.tip}
          </div>
        </div>

        <div className="modal-foot">
          <button type="button" className="btn-quiet" onClick={onClose}>
            Skip Tutorial
          </button>

          <div className="modal-nav-btns">
            {!isFirst && (
              <button
                type="button"
                className="btn-outline"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              >
                <ArrowLeft size={15} aria-hidden="true" />
                <span>Back</span>
              </button>
            )}
            {!isLast ? (
              <button
                type="button"
                className="btn-primary"
                onClick={() => setStepIdx((i) => Math.min(STEPS.length - 1, i + 1))}
              >
                <span>Next</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={onClose}>
                <Check size={15} aria-hidden="true" />
                <span>Get Started</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
