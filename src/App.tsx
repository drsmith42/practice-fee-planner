import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Download, RefreshCw, Upload, X } from 'lucide-react';
import { MAX_COMPARED_SNAPSHOTS } from './data/palette';
import {
  createBlankBusinessData,
  createBlankPersonalData,
  createInitialAppState,
} from './data/seedData';
import type {
  ActiveTab,
  AppState,
  BusinessBudgetData,
  BusinessProfile,
  CalculatorSettings,
  ClientProfile,
  ComparisonSlot,
  PersonalBudgetData,
  PersonalProfile,
} from './engine/types';
import {
  STORAGE_KEY,
  type SaveResult,
  type WritableFileHandleLike,
  cloneClientProfile,
  createBusinessProfile,
  createPersonalProfile,
  detectStorageEnvironment,
  getSaveShortcutLabel,
  loadAppState,
  loadStateFromIndexedDB,
  makeId,
  openLinkedFileHandle,
  pickSaveFileHandle,
  readLocalStorageState,
  saveAppState,
  validateAppState,
  writeStateToFileHandle,
} from './utils/storage';
import {
  CURRENT_BUILD,
  type AppVersionInfo,
  checkForAppUpdate,
  formatBuildDate,
} from './utils/updater';
import { BusinessBudgetView } from './components/BusinessBudgetView';
import {
  CreateBudgetModal,
  type CreateBudgetPayload,
} from './components/CreateBudgetModal';
import { FeeCalculatorView } from './components/FeeCalculatorView';
import { OnboardingModal } from './components/OnboardingModal';
import { PersonalBudgetView } from './components/PersonalBudgetView';
import { SnapshotBar } from './components/SnapshotBar';
import { TopBar } from './components/TopBar';

const STARTER_BANNER_DONE_KEY = 'pfpStarterImportDone';

function isUntouchedTemplate(state: AppState): boolean {
  return (
    state.personalProfiles.length === 2 &&
    state.personalProfiles[0]?.id === 'pers-baseline' &&
    state.personalProfiles[0]?.updatedAt === '2026-01-01T12:00:00.000Z' &&
    state.businessProfiles.length === 2 &&
    state.businessProfiles[0]?.id === 'biz-baseline' &&
    state.businessProfiles[0]?.updatedAt === '2026-01-01T12:00:00.000Z' &&
    state.clientProfiles.length === 1 &&
    state.clientProfiles[0]?.id === 'cp-sample' &&
    state.comparisonSlots.length === 2
  );
}

function formatSavedTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return 'just now';
  }
}

export const App: React.FC = () => {
  const [initialState] = useState<AppState>(() => loadAppState());
  const [state, setState] = useState<AppState>(initialState);
  const [guideOpen, setGuideOpen] = useState<boolean>(
    () => !initialState.hasSeenOnboarding
  );
  const [createBudgetModal, setCreateBudgetModal] = useState<{
    open: boolean;
    scope: 'both' | 'personal' | 'business';
  }>({ open: false, scope: 'both' });

  const storageEnv = useMemo(() => detectStorageEnvironment(), []);
  const [lastSaveResult, setLastSaveResult] = useState<SaveResult | null>(null);
  const [linkedFileName, setLinkedFileName] = useState<string | null>(null);
  const [fileWriteOk, setFileWriteOk] = useState<boolean>(true);
  const [warningDismissed, setWarningDismissed] = useState<boolean>(false);
  const [availableUpdate, setAvailableUpdate] = useState<AppVersionInfo | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState<boolean>(false);
  const [starterBannerDismissed, setStarterBannerDismissed] = useState<boolean>(() => {
    try {
      if (localStorage.getItem(STARTER_BANNER_DONE_KEY) === '1') return true;
    } catch {
      // Ignore storage read errors
    }
    return !isUntouchedTemplate(initialState);
  });
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [starterDragOver, setStarterDragOver] = useState<boolean>(false);

  const latestStateRef = useRef<AppState>(initialState);
  const fileHandleRef = useRef<WritableFileHandleLike | null>(null);
  const fileWriteTimerRef = useRef<number | null>(null);
  const hasUnexportedEditsRef = useRef<boolean>(false);
  const toastTimerRef = useRef<number | null>(null);
  const lastUpdateCheckRef = useRef<number>(0);
  const starterFileInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMsg(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 3400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const scheduleLinkedFileWrite = useCallback(() => {
    const handle = fileHandleRef.current;
    if (!handle) return;
    if (fileWriteTimerRef.current !== null) {
      window.clearTimeout(fileWriteTimerRef.current);
    }
    fileWriteTimerRef.current = window.setTimeout(() => {
      fileWriteTimerRef.current = null;
      void writeStateToFileHandle(handle, latestStateRef.current).then((ok) => {
        setFileWriteOk(ok);
        if (ok) {
          hasUnexportedEditsRef.current = false;
        }
      });
    }, 300);
  }, []);

  const markStarterBannerDone = useCallback(() => {
    setStarterBannerDismissed(true);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STARTER_BANNER_DONE_KEY, '1');
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const commitState = useCallback(
    (
      updater: AppState | ((prev: AppState) => AppState),
      opts?: { keepStarterBanner?: boolean }
    ) => {
      const prev = latestStateRef.current;
      const base = typeof updater === 'function' ? updater(prev) : updater;
      if (base === prev) return;

      const nextTs = Math.max(Date.now(), (prev.lastSavedAt ?? 0) + 1);
      const next: AppState = { ...base, lastSavedAt: nextTs };

      latestStateRef.current = next;
      const res = saveAppState(next);
      setState(next);
      setLastSaveResult(res);

      if (!opts?.keepStarterBanner) {
        markStarterBannerDone();
      }
      if (storageEnv.isEphemeral) {
        hasUnexportedEditsRef.current = true;
      }
      if (fileHandleRef.current) {
        scheduleLinkedFileWrite();
      }
    },
    [storageEnv.isEphemeral, scheduleLinkedFileWrite, markStarterBannerDone]
  );

  // Hydrate newer data from IndexedDB on mount (e.g., if localStorage was evicted)
  useEffect(() => {
    let cancelled = false;
    void loadStateFromIndexedDB().then((idbState) => {
      if (cancelled || !idbState) return;
      if ((idbState.lastSavedAt ?? 0) > (latestStateRef.current.lastSavedAt ?? 0)) {
        latestStateRef.current = idbState;
        setState(idbState);
        const res = saveAppState(idbState, { skipIndexedDB: true });
        setLastSaveResult(res);
        showToast('Restored saved budgets from browser backup.');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  const runBackgroundUpdateCheck = useCallback(async () => {
    lastUpdateCheckRef.current = Date.now();
    const res = await checkForAppUpdate();
    if (res.status === 'update-available') {
      setAvailableUpdate(res.remote);
    }
  }, []);

  // Check for hosted app updates on startup
  useEffect(() => {
    void runBackgroundUpdateCheck();
  }, [runBackgroundUpdateCheck]);

  // Synchronous flush on click-away / hide / close & non-clobbering cross-tab sync
  useEffect(() => {
    const hydrateFromExternal = (ext: AppState, toastText?: string) => {
      latestStateRef.current = ext;
      setState(ext);
      const res = saveAppState(ext, { skipIndexedDB: true });
      setLastSaveResult(res);
      if (toastText) showToast(toastText);
    };

    const syncFromExternalStorage = () => {
      const ext = readLocalStorageState();
      if (ext && (ext.lastSavedAt ?? 0) > (latestStateRef.current.lastSavedAt ?? 0)) {
        hydrateFromExternal(ext, 'Synced newer changes from another tab.');
      }
      if (Date.now() - lastUpdateCheckRef.current >= 5 * 60 * 1000) {
        void runBackgroundUpdateCheck();
      }
    };

    const flushNow = () => {
      const current = latestStateRef.current;
      if ((current.lastSavedAt ?? 0) <= 0) return;

      // Never overwrite newer edits made in another open window/tab
      const ext = readLocalStorageState();
      if (ext && (ext.lastSavedAt ?? 0) > (current.lastSavedAt ?? 0)) {
        hydrateFromExternal(ext, 'Synced newer changes from another tab.');
        return;
      }

      const res = saveAppState(current);
      setLastSaveResult(res);

      if (fileHandleRef.current) {
        if (fileWriteTimerRef.current !== null) {
          window.clearTimeout(fileWriteTimerRef.current);
          fileWriteTimerRef.current = null;
        }
        void writeStateToFileHandle(fileHandleRef.current, current).then((ok) => {
          setFileWriteOk(ok);
          if (ok) hasUnexportedEditsRef.current = false;
        });
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushNow();
      } else {
        syncFromExternalStorage();
      }
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) {
        syncFromExternalStorage();
      }
    };

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      flushNow();
      if (
        storageEnv.isEphemeral &&
        !fileHandleRef.current &&
        hasUnexportedEditsRef.current
      ) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    window.addEventListener('blur', flushNow);
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('focus', syncFromExternalStorage);
    window.addEventListener('storage', onStorage);
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('blur', flushNow);
      window.removeEventListener('pagehide', flushNow);
      window.removeEventListener('focus', syncFromExternalStorage);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (fileWriteTimerRef.current !== null) {
        window.clearTimeout(fileWriteTimerRef.current);
        fileWriteTimerRef.current = null;
      }
    };
  }, [storageEnv.isEphemeral, showToast, runBackgroundUpdateCheck]);

  const handleCheckForUpdates = useCallback(async () => {
    setCheckingUpdate(true);
    lastUpdateCheckRef.current = Date.now();
    try {
      const res = await checkForAppUpdate();
      if (res.status === 'update-available') {
        setAvailableUpdate(res.remote);
        showToast(`Update v${res.remote.version} is ready — click Refresh to Update.`);
      } else if (res.status === 'up-to-date') {
        setAvailableUpdate(null);
        showToast(`You're up to date (v${CURRENT_BUILD.version}).`);
      } else if (res.status === 'local-file') {
        showToast('Open the hosted web link for automatic updates.');
      } else {
        showToast('Could not check for updates right now (offline).');
      }
    } finally {
      setCheckingUpdate(false);
    }
  }, [showToast]);

  const handleApplyUpdate = useCallback(() => {
    const current = latestStateRef.current;
    if ((current.lastSavedAt ?? 0) > 0) {
      saveAppState(current);
    }
    window.location.reload();
  }, []);

  const handleDownloadBackup = useCallback(() => {
    const json = JSON.stringify(latestStateRef.current, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `financial-wellness-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    hasUnexportedEditsRef.current = false;
    showToast('Downloaded backup file.');
  }, [showToast]);

  const handleManualSave = useCallback(async () => {
    const current = latestStateRef.current;
    const nextTs = Math.max(Date.now(), (current.lastSavedAt ?? 0) + 1);
    const next: AppState = { ...current, lastSavedAt: nextTs };

    latestStateRef.current = next;
    const res = saveAppState(next);
    setState(next);
    setLastSaveResult(res);

    if (fileHandleRef.current) {
      if (fileWriteTimerRef.current !== null) {
        window.clearTimeout(fileWriteTimerRef.current);
        fileWriteTimerRef.current = null;
      }
      const ok = await writeStateToFileHandle(fileHandleRef.current, next);
      setFileWriteOk(ok);
      if (ok) {
        hasUnexportedEditsRef.current = false;
        showToast(`Saved all profiles to "${fileHandleRef.current.name}".`);
        return;
      }
      showToast('Could not write linked save file — try Backup → Download Backup.');
      return;
    }

    const shortcut = getSaveShortcutLabel();
    if (storageEnv.isEphemeral) {
      showToast(`Saved for this tab only (Safari local file) — use Backup or ${shortcut} to download.`);
    } else if (res.ok) {
      showToast('All profiles and budgets saved.');
    } else {
      showToast('Browser storage blocked — use Backup → Download Backup.');
    }
  }, [storageEnv.isEphemeral, showToast]);

  // Global Cmd+S / Ctrl+S shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (storageEnv.isEphemeral && !fileHandleRef.current) {
          handleDownloadBackup();
        } else {
          void handleManualSave();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [storageEnv.isEphemeral, handleDownloadBackup, handleManualSave]);

  const handleLinkSaveFile = useCallback(async () => {
    const handle = await pickSaveFileHandle();
    if (!handle) return;
    const current = latestStateRef.current;
    const nextTs = Math.max(Date.now(), (current.lastSavedAt ?? 0) + 1);
    const next: AppState = { ...current, lastSavedAt: nextTs };

    const ok = await writeStateToFileHandle(handle, next);
    if (!ok) {
      showToast('Could not write to that file.');
      return;
    }
    fileHandleRef.current = handle;
    setLinkedFileName(handle.name);
    setFileWriteOk(true);
    hasUnexportedEditsRef.current = false;
    latestStateRef.current = next;
    const res = saveAppState(next);
    setState(next);
    setLastSaveResult(res);
    showToast(`Auto-saving future changes to "${handle.name}".`);
  }, [showToast]);

  const handleOpenLinkedFile = useCallback(async () => {
    const result = await openLinkedFileHandle();
    if (!result) return;
    fileHandleRef.current = result.handle;
    setLinkedFileName(result.handle.name);
    setFileWriteOk(true);
    commitState({ ...result.state, hasSeenOnboarding: true });
    hasUnexportedEditsRef.current = false;
    showToast(`Loaded & linked "${result.handle.name}" for auto-save.`);
  }, [commitState, showToast]);

  const handleUnlinkSaveFile = useCallback(() => {
    if (fileWriteTimerRef.current !== null) {
      window.clearTimeout(fileWriteTimerRef.current);
      fileWriteTimerRef.current = null;
    }
    fileHandleRef.current = null;
    setLinkedFileName(null);
    setFileWriteOk(true);
    showToast('Unlinked local disk file (browser autosave stays active).');
  }, [showToast]);

  const editingPersonal =
    state.personalProfiles.find((p) => p.id === state.editingPersonalId) ??
    state.personalProfiles[0];
  const editingBusiness =
    state.businessProfiles.find((b) => b.id === state.editingBusinessId) ??
    state.businessProfiles[0];

  const handleCloseGuide = () => {
    setGuideOpen(false);
    if (!latestStateRef.current.hasSeenOnboarding) {
      commitState((prev) => ({ ...prev, hasSeenOnboarding: true }), {
        keepStarterBanner: true,
      });
    }
  };

  const handleSelectTab = (tab: ActiveTab) => {
    commitState((prev) => ({ ...prev, activeTab: tab }), {
      keepStarterBanner: true,
    });
  };

  const handleUpdatePersonal = (nextData: PersonalBudgetData) => {
    const nowIso = new Date().toISOString();
    commitState((prev) => ({
      ...prev,
      personalProfiles: prev.personalProfiles.map((p) =>
        p.id === prev.editingPersonalId
          ? { ...p, data: nextData, updatedAt: nowIso }
          : p
      ),
    }));
  };

  const handleUpdateBusiness = (nextData: BusinessBudgetData) => {
    const nowIso = new Date().toISOString();
    commitState((prev) => ({
      ...prev,
      businessProfiles: prev.businessProfiles.map((b) =>
        b.id === prev.editingBusinessId
          ? { ...b, data: nextData, updatedAt: nowIso }
          : b
      ),
    }));
  };

  const handleRenamePersonal = (id: string, newName: string) => {
    const nowIso = new Date().toISOString();
    commitState((prev) => ({
      ...prev,
      personalProfiles: prev.personalProfiles.map((p) =>
        p.id === id ? { ...p, name: newName, updatedAt: nowIso } : p
      ),
    }));
    showToast(`Renamed Personal profile to "${newName}".`);
  };

  const handleRenameBusiness = (id: string, newName: string) => {
    const nowIso = new Date().toISOString();
    commitState((prev) => ({
      ...prev,
      businessProfiles: prev.businessProfiles.map((b) =>
        b.id === id ? { ...b, name: newName, updatedAt: nowIso } : b
      ),
    }));
    showToast(`Renamed Business profile to "${newName}".`);
  };

  const handleDeletePersonal = (id: string) => {
    if (latestStateRef.current.personalProfiles.length <= 1) return;
    commitState((prev) => {
      if (prev.personalProfiles.length <= 1) return prev;
      const remaining = prev.personalProfiles.filter((p) => p.id !== id);
      const fallbackId = remaining[0].id;
      return {
        ...prev,
        personalProfiles: remaining,
        editingPersonalId:
          prev.editingPersonalId === id ? fallbackId : prev.editingPersonalId,
        comparisonSlots: prev.comparisonSlots.map((slot) =>
          slot.personalId === id ? { ...slot, personalId: fallbackId } : slot
        ),
      };
    });
    showToast('Deleted Personal profile.');
  };

  const handleDeleteBusiness = (id: string) => {
    if (latestStateRef.current.businessProfiles.length <= 1) return;
    commitState((prev) => {
      if (prev.businessProfiles.length <= 1) return prev;
      const remaining = prev.businessProfiles.filter((b) => b.id !== id);
      const fallbackId = remaining[0].id;
      return {
        ...prev,
        businessProfiles: remaining,
        editingBusinessId:
          prev.editingBusinessId === id ? fallbackId : prev.editingBusinessId,
        comparisonSlots: prev.comparisonSlots.map((slot) =>
          slot.businessId === id ? { ...slot, businessId: fallbackId } : slot
        ),
      };
    });
    showToast('Deleted Business profile.');
  };

  const handleCreateBudget = (payload: CreateBudgetPayload) => {
    commitState((prev) => {
      let createdPers: PersonalProfile | null = null;
      let createdBiz: BusinessProfile | null = null;
      const currentPers =
        prev.personalProfiles.find((p) => p.id === prev.editingPersonalId) ??
        prev.personalProfiles[0];
      const currentBiz =
        prev.businessProfiles.find((b) => b.id === prev.editingBusinessId) ??
        prev.businessProfiles[0];

      if (payload.personalSource !== 'none') {
        const sourceData =
          payload.personalSource === 'fresh'
            ? createBlankPersonalData()
            : (
                prev.personalProfiles.find((p) => p.id === payload.personalSource) ??
                currentPers
              ).data;
        createdPers = createPersonalProfile(payload.name, sourceData);
      }

      if (payload.businessSource !== 'none') {
        const sourceData =
          payload.businessSource === 'fresh'
            ? createBlankBusinessData()
            : (
                prev.businessProfiles.find((b) => b.id === payload.businessSource) ??
                currentBiz
              ).data;
        createdBiz = createBusinessProfile(payload.name, sourceData);
      }

      const nextPers = createdPers
        ? [...prev.personalProfiles, createdPers]
        : prev.personalProfiles;
      const nextBiz = createdBiz
        ? [...prev.businessProfiles, createdBiz]
        : prev.businessProfiles;

      const shouldAddSlot =
        payload.addToComparison &&
        prev.comparisonSlots.length < MAX_COMPARED_SNAPSHOTS;

      const nextSlots = shouldAddSlot
        ? [
            ...prev.comparisonSlots,
            {
              id: makeId('slot'),
              personalId: createdPers?.id ?? prev.editingPersonalId,
              businessId: createdBiz?.id ?? prev.editingBusinessId,
            },
          ]
        : prev.comparisonSlots;

      return {
        ...prev,
        personalProfiles: nextPers,
        businessProfiles: nextBiz,
        editingPersonalId: createdPers?.id ?? prev.editingPersonalId,
        editingBusinessId: createdBiz?.id ?? prev.editingBusinessId,
        comparisonSlots: nextSlots,
      };
    });

    showToast(`Created budget profile "${payload.name}".`);
  };

  const handleUpdateSlot = (slotId: string, patch: Partial<ComparisonSlot>) => {
    commitState((prev) => ({
      ...prev,
      comparisonSlots: prev.comparisonSlots.map((slot) =>
        slot.id === slotId ? { ...slot, ...patch } : slot
      ),
    }));
  };

  const handleAddComparisonSlot = (personalId?: string, businessId?: string) => {
    commitState((prev) => {
      if (prev.comparisonSlots.length >= MAX_COMPARED_SNAPSHOTS) return prev;

      let chosenPers = personalId ?? prev.editingPersonalId;
      let chosenBiz = businessId ?? prev.editingBusinessId;

      if (!personalId && !businessId) {
        const existingKeys = new Set(
          prev.comparisonSlots.map((s) => `${s.personalId}|${s.businessId}`)
        );
        outer: for (const p of prev.personalProfiles) {
          for (const b of prev.businessProfiles) {
            if (!existingKeys.has(`${p.id}|${b.id}`)) {
              chosenPers = p.id;
              chosenBiz = b.id;
              break outer;
            }
          }
        }
      }

      return {
        ...prev,
        comparisonSlots: [
          ...prev.comparisonSlots,
          {
            id: makeId('slot'),
            personalId: chosenPers,
            businessId: chosenBiz,
          },
        ],
      };
    });
  };

  const handleRemoveComparisonSlot = (slotId: string) => {
    commitState((prev) => {
      if (prev.comparisonSlots.length <= 1) return prev;
      const nextOverrides = { ...(prev.settings.goalAvgOverrides ?? {}) };
      delete nextOverrides[slotId];
      return {
        ...prev,
        comparisonSlots: prev.comparisonSlots.filter((s) => s.id !== slotId),
        settings: {
          ...prev.settings,
          goalAvgOverrides: nextOverrides,
        },
      };
    });
  };

  // Client Profile Tab Handlers
  const handleSelectClientProfile = (id: string) => {
    commitState((prev) => ({ ...prev, activeClientProfileId: id }));
  };

  const handleUpdateClientProfile = (
    id: string,
    updater: (cp: ClientProfile) => ClientProfile
  ) => {
    commitState((prev) => ({
      ...prev,
      clientProfiles: prev.clientProfiles.map((cp) =>
        cp.id === id ? updater(cp) : cp
      ),
    }));
  };

  const handleCreateClientProfile = (
    name: string,
    copyFromId: string | 'blank'
  ) => {
    commitState((prev) => {
      let newProfile: ClientProfile;
      if (copyFromId === 'blank') {
        newProfile = {
          id: makeId('cp'),
          name,
          clients: [],
          fullCaseload: 20,
          sessionsPerYear: 42,
        };
      } else {
        const source =
          prev.clientProfiles.find((cp) => cp.id === copyFromId) ??
          prev.clientProfiles[0];
        newProfile = cloneClientProfile(source, name);
      }

      return {
        ...prev,
        clientProfiles: [...prev.clientProfiles, newProfile],
        activeClientProfileId: newProfile.id,
      };
    });
    showToast(`Created client profile tab "${name}".`);
  };

  const handleRenameClientProfile = (id: string, newName: string) => {
    commitState((prev) => ({
      ...prev,
      clientProfiles: prev.clientProfiles.map((cp) =>
        cp.id === id ? { ...cp, name: newName } : cp
      ),
    }));
    showToast(`Renamed client tab to "${newName}".`);
  };

  const handleDeleteClientProfile = (id: string) => {
    if (latestStateRef.current.clientProfiles.length <= 1) return;
    commitState((prev) => {
      if (prev.clientProfiles.length <= 1) return prev;
      const remaining = prev.clientProfiles.filter((cp) => cp.id !== id);
      return {
        ...prev,
        clientProfiles: remaining,
        activeClientProfileId:
          prev.activeClientProfileId === id
            ? remaining[0].id
            : prev.activeClientProfileId,
      };
    });
    showToast('Deleted client profile tab.');
  };

  const handleImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const cleanText = String(reader.result).replace(/^\uFEFF/, '');
        const parsed = JSON.parse(cleanText) as Record<string, unknown>;
        const validated = validateAppState(parsed, createInitialAppState());
        commitState({ ...validated, hasSeenOnboarding: true });
        hasUnexportedEditsRef.current = false;
        setGuideOpen(false);
        const persNames = validated.personalProfiles.map((p) => p.name).join(', ');
        const activeCp =
          validated.clientProfiles.find(
            (cp) => cp.id === validated.activeClientProfileId
          ) ?? validated.clientProfiles[0];
        const clientCount = activeCp?.clients.length ?? 0;
        showToast(
          `Loaded "${persNames}" (${validated.personalProfiles.length} Personal, ${validated.businessProfiles.length} Business, ${clientCount} clients) — saved automatically!`
        );
      } catch {
        showToast('Could not read that file as a valid data or backup file.');
      }
    };
    reader.readAsText(file);
  };

  const handleResetDefaults = () => {
    const fresh = createInitialAppState();
    commitState({ ...fresh, hasSeenOnboarding: true });
    showToast('Reset to default template budgets.');
  };

  // Derive honest save status badge
  let saveStatusKind: 'ok' | 'file' | 'warn' = 'ok';
  let saveStatusText = 'Saved locally';

  if (linkedFileName) {
    if (!fileWriteOk) {
      saveStatusKind = 'warn';
      saveStatusText = 'File write failed — click Backup';
    } else {
      saveStatusKind = 'file';
      saveStatusText =
        state.lastSavedAt && state.lastSavedAt > 1
          ? `Auto-saving to ${linkedFileName} · ${formatSavedTime(state.lastSavedAt)}`
          : `Auto-saving to ${linkedFileName}`;
    }
  } else if (lastSaveResult && !lastSaveResult.ok) {
    saveStatusKind = 'warn';
    saveStatusText = 'Browser storage full — export backup';
  } else if (storageEnv.isEphemeral) {
    saveStatusKind = 'warn';
    saveStatusText = 'Tab-only save (Safari local file)';
  } else if (state.lastSavedAt && state.lastSavedAt > 1) {
    saveStatusKind = 'ok';
    saveStatusText = `Saved · ${formatSavedTime(state.lastSavedAt)}`;
  }

  return (
    <div className="app-shell">
      <TopBar
        activeTab={state.activeTab}
        onSelectTab={handleSelectTab}
        onOpenGuide={() => setGuideOpen(true)}
        onDownloadBackup={handleDownloadBackup}
        onImportBackup={handleImportBackup}
        onResetDefaults={handleResetDefaults}
        saveStatusKind={saveStatusKind}
        saveStatusText={saveStatusText}
        onManualSave={() => void handleManualSave()}
        supportsFilePicker={storageEnv.supportsFilePicker}
        linkedFileName={linkedFileName}
        onLinkSaveFile={() => void handleLinkSaveFile()}
        onOpenLinkedFile={() => void handleOpenLinkedFile()}
        onUnlinkSaveFile={handleUnlinkSaveFile}
        appVersion={CURRENT_BUILD.version}
        hasUpdate={Boolean(availableUpdate)}
        checkingUpdate={checkingUpdate}
        onCheckForUpdates={() => void handleCheckForUpdates()}
      />

      {availableUpdate && (
        <div className="update-available-banner" role="status">
          <div className="storage-warning-inner">
            <div className="storage-warning-copy">
              <RefreshCw size={16} aria-hidden="true" />
              <span>
                <strong>Update ready (v{availableUpdate.version}</strong>
                {availableUpdate.buildId ? ` · ${formatBuildDate(availableUpdate.buildId)}` : ''}
                <strong>):</strong>{' '}
                {availableUpdate.notes || 'A newer version of the dashboard is live.'} Your saved
                budgets stay safely in this browser.
              </span>
            </div>
            <div className="storage-warning-actions">
              <button
                type="button"
                className="btn-update-now"
                onClick={handleApplyUpdate}
              >
                <RefreshCw size={13} aria-hidden="true" />
                <span>Refresh to Update</span>
              </button>
              <button
                type="button"
                className="btn-banner-dismiss"
                aria-label="Dismiss update notice"
                onClick={() => setAvailableUpdate(null)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {!starterBannerDismissed && (
        <div
          className={`starter-import-banner ${starterDragOver ? 'drop-zone-active' : ''}`}
          role="region"
          aria-label="Load starter or backup data file"
          onDragOver={(e) => {
            if (e.dataTransfer?.types?.includes('Files')) {
              e.preventDefault();
              setStarterDragOver(true);
            }
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setStarterDragOver(false);
            }
          }}
          onDrop={(e) => {
            const file = e.dataTransfer?.files?.[0];
            if (!file) return;
            e.preventDefault();
            setStarterDragOver(false);
            handleImportBackup(file);
          }}
        >
          <div className="storage-warning-inner">
            <div className="storage-warning-copy">
              <Upload size={16} aria-hidden="true" />
              <span>
                <strong>Sample template budgets loaded</strong> — start editing right away, or
                load a saved <code>.json</code> file (click the button or drag &amp; drop it here;
                stays 100% private on your computer).
              </span>
            </div>
            <div className="storage-warning-actions">
              <button
                type="button"
                className="btn-starter-import"
                onClick={() => starterFileInputRef.current?.click()}
              >
                <Upload size={13} aria-hidden="true" />
                <span>Load Data File (.json)</span>
              </button>
              <button
                type="button"
                className="btn-starter-secondary"
                onClick={markStarterBannerDone}
              >
                <span>Start with Template</span>
              </button>
              <button
                type="button"
                className="btn-banner-dismiss"
                aria-label="Dismiss starter import banner"
                onClick={markStarterBannerDone}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
            <input
              ref={starterFileInputRef}
              type="file"
              accept=".json,application/json,text/plain"
              className="sr-only"
              aria-label="Choose .json data or backup file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  handleImportBackup(file);
                }
                e.target.value = '';
              }}
            />
          </div>
        </div>
      )}

      {storageEnv.isEphemeral && !linkedFileName && !warningDismissed && (
        <div className="storage-warning-banner" role="alert">
          <div className="storage-warning-inner">
            <div className="storage-warning-copy">
              <AlertTriangle size={16} aria-hidden="true" />
              <span>
                <strong>Safari local-file heads-up:</strong> macOS Safari clears edits from local{' '}
                <code>file://</code> pages when you close or switch away to a new window. For
                automatic permanent saving on your Mac, use the hosted web link, open{' '}
                <code>index.html</code> in <strong>Google Chrome</strong>, or click{' '}
                <strong>Download Backup</strong> (or press <code>{getSaveShortcutLabel()}</code>)
                before closing.
              </span>
            </div>
            <div className="storage-warning-actions">
              <button
                type="button"
                className="btn-warning-save"
                onClick={handleDownloadBackup}
              >
                <Download size={13} aria-hidden="true" />
                <span>Download Backup (.json)</span>
              </button>
              <button
                type="button"
                className="btn-warning-dismiss"
                aria-label="Dismiss storage warning"
                onClick={() => setWarningDismissed(true)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      <SnapshotBar
        activeTab={state.activeTab}
        personalProfiles={state.personalProfiles}
        businessProfiles={state.businessProfiles}
        editingPersonalId={editingPersonal.id}
        editingBusinessId={editingBusiness.id}
        comparisonSlots={state.comparisonSlots}
        onSelectEditingPersonal={(id) =>
          commitState((prev) => ({ ...prev, editingPersonalId: id }))
        }
        onSelectEditingBusiness={(id) =>
          commitState((prev) => ({ ...prev, editingBusinessId: id }))
        }
        onJumpToPersonal={(id) =>
          commitState((prev) => ({
            ...prev,
            editingPersonalId: id,
            activeTab: 'personal',
          }))
        }
        onJumpToBusiness={(id) =>
          commitState((prev) => ({
            ...prev,
            editingBusinessId: id,
            activeTab: 'business',
          }))
        }
        onRenamePersonal={handleRenamePersonal}
        onRenameBusiness={handleRenameBusiness}
        onDeletePersonal={handleDeletePersonal}
        onDeleteBusiness={handleDeleteBusiness}
        onUpdateSlot={handleUpdateSlot}
        onAddComparisonSlot={handleAddComparisonSlot}
        onRemoveComparisonSlot={handleRemoveComparisonSlot}
        onOpenCreateBudget={(scope) =>
          setCreateBudgetModal({ open: true, scope })
        }
      />

      <main className="main-wrap">
        {state.activeTab === 'fees' && (
          <FeeCalculatorView
            comparisonSlots={state.comparisonSlots}
            personalProfiles={state.personalProfiles}
            businessProfiles={state.businessProfiles}
            clientProfiles={state.clientProfiles}
            activeClientProfileId={state.activeClientProfileId}
            onSelectClientProfile={handleSelectClientProfile}
            onUpdateClientProfile={handleUpdateClientProfile}
            onCreateClientProfile={handleCreateClientProfile}
            onRenameClientProfile={handleRenameClientProfile}
            onDeleteClientProfile={handleDeleteClientProfile}
            settings={state.settings}
            onChangeSettings={(nextSettings: CalculatorSettings) =>
              commitState((prev) => ({ ...prev, settings: nextSettings }))
            }
            onJumpToPersonal={(personalId) =>
              commitState((prev) => ({
                ...prev,
                editingPersonalId: personalId,
                activeTab: 'personal',
              }))
            }
            onJumpToBusiness={(businessId) =>
              commitState((prev) => ({
                ...prev,
                editingBusinessId: businessId,
                activeTab: 'business',
              }))
            }
          />
        )}

        {state.activeTab === 'personal' && (
          <PersonalBudgetView
            snapshotName={editingPersonal.name}
            personal={editingPersonal.data}
            onChange={handleUpdatePersonal}
            onGoToCalculator={() => handleSelectTab('fees')}
            onGoToBusiness={() => handleSelectTab('business')}
          />
        )}

        {state.activeTab === 'business' && (
          <BusinessBudgetView
            snapshotName={editingBusiness.name}
            business={editingBusiness.data}
            onChange={handleUpdateBusiness}
            onGoToCalculator={() => handleSelectTab('fees')}
            onGoToPersonal={() => handleSelectTab('personal')}
          />
        )}
      </main>

      {toastMsg && (
        <div className="toast-banner" role="status">
          {toastMsg}
        </div>
      )}

      <CreateBudgetModal
        open={createBudgetModal.open}
        defaultScope={createBudgetModal.scope}
        personalProfiles={state.personalProfiles}
        businessProfiles={state.businessProfiles}
        defaultSourcePersonalId={editingPersonal.id}
        defaultSourceBusinessId={editingBusiness.id}
        canAddComparisonSlot={state.comparisonSlots.length < MAX_COMPARED_SNAPSHOTS}
        onCreate={handleCreateBudget}
        onClose={() => setCreateBudgetModal((prev) => ({ ...prev, open: false }))}
      />

      <OnboardingModal
        open={guideOpen}
        onClose={handleCloseGuide}
        onImportBackup={handleImportBackup}
      />
    </div>
  );
};

export default App;
