import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Download,
  FolderOpen,
  HardDrive,
  HelpCircle,
  RefreshCw,
  RotateCcw,
  Unlink,
  Upload,
} from 'lucide-react';
import type { ActiveTab } from '../engine/types';
import { getSaveShortcutLabel } from '../utils/storage';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenGuide: () => void;
  onDownloadBackup: () => void;
  onImportBackup: (file: File) => void;
  onResetDefaults: () => void;
  saveStatusKind: 'ok' | 'file' | 'warn';
  saveStatusText: string;
  onManualSave: () => void;
  supportsFilePicker: boolean;
  linkedFileName: string | null;
  onLinkSaveFile: () => void;
  onOpenLinkedFile: () => void;
  onUnlinkSaveFile: () => void;
  appVersion: string;
  hasUpdate: boolean;
  checkingUpdate: boolean;
  onCheckForUpdates: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  onOpenGuide,
  onDownloadBackup,
  onImportBackup,
  onResetDefaults,
  saveStatusKind,
  saveStatusText,
  onManualSave,
  supportsFilePicker,
  linkedFileName,
  onLinkSaveFile,
  onOpenLinkedFile,
  onUnlinkSaveFile,
  appVersion,
  hasUpdate,
  checkingUpdate,
  onCheckForUpdates,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const shortcut = getSaveShortcutLabel();

  useEffect(() => {
    if (!menuOpen) {
      setConfirmReset(false);
      return;
    }
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand-block">
          <h1 className="brand-title">Financial Wellness &amp; Fee Calculator</h1>
          <button
            type="button"
            className={`save-pill save-pill-${saveStatusKind}`}
            onClick={onManualSave}
            title={
              saveStatusKind === 'warn'
                ? `Safari limits local-file storage — use the hosted link, Chrome, or click Backup (${shortcut}) to save to disk`
                : `Click to save immediately (or press ${shortcut})`
            }
          >
            {saveStatusKind === 'file' ? (
              <HardDrive size={13} aria-hidden="true" />
            ) : saveStatusKind === 'warn' ? (
              <AlertTriangle size={13} aria-hidden="true" />
            ) : (
              <Check size={13} aria-hidden="true" />
            )}
            <span>{saveStatusText}</span>
          </button>
        </div>

        <nav className="main-tabs" aria-label="Dashboard sections">
          <button
            type="button"
            className={`tab-btn ${activeTab === 'fees' ? 'active' : ''}`}
            onClick={() => onSelectTab('fees')}
          >
            Fee Calculator
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'personal' ? 'active' : ''}`}
            onClick={() => onSelectTab('personal')}
          >
            Personal Budget
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'business' ? 'active' : ''}`}
            onClick={() => onSelectTab('business')}
          >
            Business Budget
          </button>
        </nav>

        <div className="topbar-actions">
          <button
            type="button"
            className="btn-quiet"
            onClick={onOpenGuide}
            title="Open the interactive walkthrough tutorial"
          >
            <HelpCircle size={15} aria-hidden="true" />
            <span>Guide</span>
          </button>

          <div className="menu-wrap" ref={menuRef}>
            <button
              type="button"
              className="btn-quiet"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
            >
              {hasUpdate && <span className="update-dot" aria-label="Update available" />}
              <span>Backup</span>
              <ChevronDown size={14} aria-hidden="true" />
            </button>
            {menuOpen && (
              <div className="dropdown-panel" role="menu">
                {supportsFilePicker && (
                  <>
                    {!linkedFileName ? (
                      <button
                        type="button"
                        className="dropdown-item"
                        role="menuitem"
                        onClick={() => {
                          onLinkSaveFile();
                          setMenuOpen(false);
                        }}
                      >
                        <HardDrive size={14} aria-hidden="true" />
                        <div>
                          <div>Link Auto-Save File (Local Disk)</div>
                          <small>Auto-write every change to a .json file</small>
                        </div>
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="dropdown-item"
                        role="menuitem"
                        onClick={() => {
                          onUnlinkSaveFile();
                          setMenuOpen(false);
                        }}
                      >
                        <Unlink size={14} aria-hidden="true" />
                        <div>
                          <div>Unlink {linkedFileName}</div>
                          <small>Keep saving in browser only</small>
                        </div>
                      </button>
                    )}
                    <button
                      type="button"
                      className="dropdown-item"
                      role="menuitem"
                      onClick={() => {
                        onOpenLinkedFile();
                        setMenuOpen(false);
                      }}
                    >
                      <FolderOpen size={14} aria-hidden="true" />
                      <div>
                        <div>Open Linked Save File</div>
                        <small>Load &amp; keep syncing with an existing .json</small>
                      </div>
                    </button>
                    <div className="dropdown-divider" />
                  </>
                )}

                <button
                  type="button"
                  className="dropdown-item"
                  role="menuitem"
                  onClick={() => {
                    onDownloadBackup();
                    setMenuOpen(false);
                  }}
                >
                  <Download size={14} aria-hidden="true" />
                  <div>
                    <div>Download Backup (.json)</div>
                    <small>Save a copy of all versions &amp; clients ({shortcut})</small>
                  </div>
                </button>
                <button
                  type="button"
                  className="dropdown-item"
                  role="menuitem"
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload size={14} aria-hidden="true" />
                  <div>
                    <div>Restore from Backup File</div>
                    <small>Load a starter or saved .json file</small>
                  </div>
                </button>
                <div className="dropdown-divider" />
                <button
                  type="button"
                  className="dropdown-item"
                  role="menuitem"
                  disabled={checkingUpdate}
                  onClick={() => {
                    onCheckForUpdates();
                    setMenuOpen(false);
                  }}
                >
                  <RefreshCw
                    size={14}
                    className={checkingUpdate ? 'spin' : undefined}
                    aria-hidden="true"
                  />
                  <div>
                    <div>Check for Updates (v{appVersion})</div>
                    <small>
                      {hasUpdate
                        ? 'Update ready — click banner to refresh'
                        : checkingUpdate
                        ? 'Checking for latest version...'
                        : 'Also checks automatically on startup'}
                    </small>
                  </div>
                </button>
                <div className="dropdown-divider" />
                {!confirmReset ? (
                  <button
                    type="button"
                    className="dropdown-item danger"
                    role="menuitem"
                    onClick={() => setConfirmReset(true)}
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                    <div>
                      <div>Reset to Default Template</div>
                      <small>Restore starter sample budgets</small>
                    </div>
                  </button>
                ) : (
                  <div className="dropdown-confirm">
                    <p>Replace current edits with starter sample data?</p>
                    <div className="dropdown-confirm-btns">
                      <button
                        type="button"
                        className="btn-danger-sm"
                        onClick={() => {
                          onResetDefaults();
                          setConfirmReset(false);
                          setMenuOpen(false);
                        }}
                      >
                        Yes, Reset
                      </button>
                      <button
                        type="button"
                        className="btn-quiet-sm"
                        onClick={() => setConfirmReset(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json,text/plain"
              className="sr-only"
              aria-label="Restore from backup JSON file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onImportBackup(file);
                  setMenuOpen(false);
                }
                e.target.value = '';
              }}
            />
          </div>
        </div>
      </div>
    </header>
  );
};
