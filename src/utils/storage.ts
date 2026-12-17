import { createInitialAppState } from '../data/seedData';
import type {
  AppState,
  BudgetSnapshot,
  BusinessBudgetData,
  BusinessProfile,
  CalculatorSettings,
  ClientEntry,
  ClientProfile,
  ComparisonSlot,
  PersonalBudgetData,
  PersonalProfile,
} from '../engine/types';

export const STORAGE_KEY = 'practiceFeePlannerStateV2';
export const WINDOW_NAME_PREFIX = 'PRACTICE_FEE_STATE_V2:';
const STORAGE_PROBE_KEY = '__pfp_storage_probe__';
const IDB_NAME = 'PracticeFeePlannerDB';
const IDB_STORE = 'kv';
const IDB_VERSION = 1;

export interface SaveResult {
  ok: boolean;
  localStorageOk: boolean;
  sessionStorageOk: boolean;
  windowNameOk: boolean;
  savedAt: number;
}

export interface StorageEnvironment {
  isFileProtocol: boolean;
  isSafari: boolean;
  localStorageWorks: boolean;
  supportsFilePicker: boolean;
  isEphemeral: boolean;
}

export interface WritableFileHandleLike {
  name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<{
    write: (data: string) => Promise<void>;
    close: () => Promise<void>;
  }>;
}

export function makeId(prefix = 'id'): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
    }
  } catch {
    // Fallback below if running in an insecure/restricted context
  }
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36).slice(-4);
  return `${prefix}-${ts}${rand}`;
}

export function clonePersonalData(source: PersonalBudgetData): PersonalBudgetData {
  return JSON.parse(JSON.stringify(source)) as PersonalBudgetData;
}

export function cloneBusinessData(source: BusinessBudgetData): BusinessBudgetData {
  return JSON.parse(JSON.stringify(source)) as BusinessBudgetData;
}

export function cloneClientProfile(source: ClientProfile, newName: string): ClientProfile {
  const clonedClients: ClientEntry[] = (JSON.parse(JSON.stringify(source.clients)) as ClientEntry[]).map(
    (c) => ({ ...c, id: makeId('cli') })
  );
  return {
    id: makeId('cp'),
    name: newName,
    clients: clonedClients,
    fullCaseload: source.fullCaseload,
    sessionsPerYear: source.sessionsPerYear,
  };
}

export function createPersonalProfile(name: string, data: PersonalBudgetData): PersonalProfile {
  const nowIso = new Date().toISOString();
  return {
    id: makeId('pers'),
    name,
    createdAt: nowIso,
    updatedAt: nowIso,
    data: clonePersonalData(data),
  };
}

export function createBusinessProfile(name: string, data: BusinessBudgetData): BusinessProfile {
  const nowIso = new Date().toISOString();
  return {
    id: makeId('biz'),
    name,
    createdAt: nowIso,
    updatedAt: nowIso,
    data: cloneBusinessData(data),
  };
}

export function isApplePlatform(): boolean {
  try {
    if (typeof navigator !== 'undefined') {
      const target = `${navigator.platform || ''} ${navigator.userAgent || ''}`;
      return /Mac|iPhone|iPad|iPod/i.test(target);
    }
  } catch {
    // Ignore restricted navigator checks
  }
  return false;
}

export function getSaveShortcutLabel(): string {
  return isApplePlatform() ? '⌘S' : 'Ctrl+S';
}

export function detectStorageEnvironment(): StorageEnvironment {
  let isFileProtocol = false;
  let isSafari = false;
  let localStorageWorks = false;
  let supportsFilePicker = false;

  try {
    if (typeof window !== 'undefined') {
      isFileProtocol = window.location?.protocol === 'file:';
      supportsFilePicker =
        Boolean(window.isSecureContext) &&
        typeof (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker === 'function';
    }
  } catch {
    // Ignore restricted location/window inspection errors
  }

  try {
    if (typeof navigator !== 'undefined') {
      const ua = navigator.userAgent || '';
      isSafari =
        /Safari/i.test(ua) &&
        !/(Chrome|Chromium|CriOS|Edg|EdgiOS|OPR|Firefox|FxiOS|Brave|Vivaldi|Arc|SamsungBrowser)/i.test(ua);
    }
  } catch {
    // Ignore restricted navigator errors
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_PROBE_KEY, '1');
      localStorageWorks = localStorage.getItem(STORAGE_PROBE_KEY) === '1';
      localStorage.removeItem(STORAGE_PROBE_KEY);
    }
  } catch {
    localStorageWorks = false;
  }

  // Safari treats file:// HTML documents as ephemeral opaque origins across tabs/closes.
  const isEphemeral = !localStorageWorks || (isFileProtocol && isSafari);

  return {
    isFileProtocol,
    isSafari,
    localStorageWorks,
    supportsFilePicker,
    isEphemeral,
  };
}

function parseCandidateState(raw: string | null, fallback: AppState): AppState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return validateAppState(parsed as Record<string, unknown>, fallback);
  } catch {
    return null;
  }
}

export function readLocalStorageState(fallback: AppState = createInitialAppState()): AppState | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return parseCandidateState(localStorage.getItem(STORAGE_KEY), fallback);
  } catch {
    return null;
  }
}

export function loadAppState(): AppState {
  const fallback = createInitialAppState();
  const candidates: Array<{ state: AppState; priority: number }> = [];

  const lsState = readLocalStorageState(fallback);
  if (lsState) {
    candidates.push({ state: lsState, priority: 3 });
  }

  try {
    if (typeof sessionStorage !== 'undefined') {
      const ssState = parseCandidateState(sessionStorage.getItem(STORAGE_KEY), fallback);
      if (ssState) {
        candidates.push({ state: ssState, priority: 2 });
      }
    }
  } catch {
    // sessionStorage unavailable
  }

  try {
    if (typeof window !== 'undefined' && typeof window.name === 'string' && window.name.startsWith(WINDOW_NAME_PREFIX)) {
      const wnState = parseCandidateState(
        window.name.slice(WINDOW_NAME_PREFIX.length),
        fallback
      );
      if (wnState) {
        candidates.push({ state: wnState, priority: 1 });
      }
    }
  } catch {
    // window.name unavailable
  }

  if (candidates.length === 0) return fallback;

  candidates.sort((a, b) => {
    const diff = (b.state.lastSavedAt ?? 0) - (a.state.lastSavedAt ?? 0);
    if (diff !== 0) return diff;
    return b.priority - a.priority;
  });

  return candidates[0].state;
}

function openStateDB(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        } catch {
          // Ignore upgrade errors in restricted origins
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveStateToIndexedDB(state: AppState): Promise<boolean> {
  const db = await openStateDB();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(JSON.stringify(state), STORAGE_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    } catch {
      try {
        db.close();
      } catch {
        // Ignore close error
      }
      resolve(false);
    }
  });
}

export async function loadStateFromIndexedDB(): Promise<AppState | null> {
  const db = await openStateDB();
  if (!db) return null;
  const fallback = createInitialAppState();
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(STORAGE_KEY);
      req.onsuccess = () => {
        db.close();
        const raw = req.result;
        if (typeof raw === 'string') {
          resolve(parseCandidateState(raw, fallback));
          return;
        }
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
          resolve(validateAppState(raw as Record<string, unknown>, fallback));
          return;
        }
        resolve(null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      try {
        db.close();
      } catch {
        // Ignore close error
      }
      resolve(null);
    }
  });
}

interface LegacyV1Settings extends Partial<CalculatorSettings> {
  fullCaseload?: number;
  sessionsPerYear?: number;
  goalAvgOverride?: number | null;
}

interface LegacyV1State {
  version?: number;
  snapshots?: BudgetSnapshot[];
  editingSnapshotId?: string;
  comparedSnapshotIds?: string[];
  clients?: ClientEntry[];
  settings?: LegacyV1Settings;
  activeTab?: string;
  hasSeenOnboarding?: boolean;
  lastSavedAt?: number;
}

function resolveSavedTimestamp(rawTs: unknown): number {
  if (typeof rawTs === 'number' && Number.isFinite(rawTs) && rawTs >= 0) {
    return rawTs;
  }
  // Real legacy/pre-timestamp saves use 1 so they always beat fresh defaults (0).
  return 1;
}

function migrateV1ToV2(v1: LegacyV1State, fallback: AppState): AppState {
  const legacySnaps = Array.isArray(v1.snapshots) && v1.snapshots.length > 0 ? v1.snapshots : null;
  if (!legacySnaps) return fallback;

  const personalProfiles: PersonalProfile[] = legacySnaps.map((s) => ({
    id: `pers-${s.id}`,
    name: s.name,
    createdAt: s.createdAt || new Date().toISOString(),
    updatedAt: s.updatedAt || new Date().toISOString(),
    data: clonePersonalData(s.personal),
  }));

  const businessProfiles: BusinessProfile[] = legacySnaps.map((s) => ({
    id: `biz-${s.id}`,
    name: s.name,
    createdAt: s.createdAt || new Date().toISOString(),
    updatedAt: s.updatedAt || new Date().toISOString(),
    data: cloneBusinessData(s.business),
  }));

  const snapIdToIdx = new Map<string, number>();
  legacySnaps.forEach((s, i) => snapIdToIdx.set(s.id, i));

  const editingIdx =
    v1.editingSnapshotId && snapIdToIdx.has(v1.editingSnapshotId)
      ? snapIdToIdx.get(v1.editingSnapshotId)!
      : 0;

  const rawCompared = Array.isArray(v1.comparedSnapshotIds) ? v1.comparedSnapshotIds : [];
  const comparisonSlots: ComparisonSlot[] = rawCompared
    .filter((id) => snapIdToIdx.has(id))
    .slice(0, 5)
    .map((id, idx) => {
      const i = snapIdToIdx.get(id)!;
      return {
        id: `slot-${idx + 1}`,
        personalId: personalProfiles[i].id,
        businessId: businessProfiles[i].id,
      };
    });

  if (comparisonSlots.length === 0) {
    comparisonSlots.push({
      id: 'slot-1',
      personalId: personalProfiles[0].id,
      businessId: businessProfiles[0].id,
    });
  }

  const legacyClients = Array.isArray(v1.clients)
    ? v1.clients
    : fallback.clientProfiles[0].clients;
  const legacyCaseload =
    typeof v1.settings?.fullCaseload === 'number' && v1.settings.fullCaseload > 0
      ? v1.settings.fullCaseload
      : fallback.clientProfiles[0].fullCaseload;
  const legacySpy =
    typeof v1.settings?.sessionsPerYear === 'number' && v1.settings.sessionsPerYear >= 1
      ? v1.settings.sessionsPerYear
      : fallback.clientProfiles[0].sessionsPerYear;

  const clientProfiles: ClientProfile[] = [
    {
      id: 'cp-current',
      name: 'Current Roster',
      clients: legacyClients,
      fullCaseload: legacyCaseload,
      sessionsPerYear: legacySpy,
    },
  ];

  const baseSettings = fallback.settings;
  const settings: CalculatorSettings = {
    vacation:
      typeof v1.settings?.vacation === 'number' ? v1.settings.vacation : baseSettings.vacation,
    extras: typeof v1.settings?.extras === 'number' ? v1.settings.extras : baseSettings.extras,
    retirePct:
      typeof v1.settings?.retirePct === 'number' ? v1.settings.retirePct : baseSettings.retirePct,
    nestPct: typeof v1.settings?.nestPct === 'number' ? v1.settings.nestPct : baseSettings.nestPct,
    order: Array.isArray(v1.settings?.order) ? v1.settings.order : baseSettings.order,
    goalAvgOverrides: {},
    fullFeeOverride:
      typeof v1.settings?.fullFeeOverride === 'number' ? v1.settings.fullFeeOverride : null,
    taxYear: v1.settings?.taxYear === '2027' ? '2027' : '2026',
    taxOverrides2027: v1.settings?.taxOverrides2027,
  };

  const activeTab =
    v1.activeTab === 'fees' || v1.activeTab === 'personal' || v1.activeTab === 'business'
      ? v1.activeTab
      : 'fees';

  return {
    version: 2,
    personalProfiles,
    businessProfiles,
    editingPersonalId: personalProfiles[editingIdx].id,
    editingBusinessId: businessProfiles[editingIdx].id,
    comparisonSlots,
    clientProfiles,
    activeClientProfileId: clientProfiles[0].id,
    settings,
    activeTab,
    hasSeenOnboarding: Boolean(v1.hasSeenOnboarding),
    lastSavedAt: resolveSavedTimestamp(v1.lastSavedAt),
  };
}

export function validateAppState(
  parsed: Record<string, unknown> | Partial<AppState>,
  fallback: AppState = createInitialAppState()
): AppState {
  if (!parsed || typeof parsed !== 'object') return fallback;

  const rec = parsed as Record<string, unknown>;
  if (
    rec.version === 1 ||
    (Array.isArray(rec.snapshots) && !Array.isArray(rec.personalProfiles))
  ) {
    return migrateV1ToV2(rec as LegacyV1State, fallback);
  }

  const v2 = parsed as Partial<AppState>;
  const personalProfiles =
    Array.isArray(v2.personalProfiles) && v2.personalProfiles.length > 0
      ? v2.personalProfiles
      : fallback.personalProfiles;
  const businessProfiles =
    Array.isArray(v2.businessProfiles) && v2.businessProfiles.length > 0
      ? v2.businessProfiles
      : fallback.businessProfiles;

  const persIds = new Set(personalProfiles.map((p) => p.id));
  const bizIds = new Set(businessProfiles.map((b) => b.id));

  const editingPersonalId =
    v2.editingPersonalId && persIds.has(v2.editingPersonalId)
      ? v2.editingPersonalId
      : personalProfiles[0].id;
  const editingBusinessId =
    v2.editingBusinessId && bizIds.has(v2.editingBusinessId)
      ? v2.editingBusinessId
      : businessProfiles[0].id;

  const rawSlots = Array.isArray(v2.comparisonSlots) ? v2.comparisonSlots : [];
  const comparisonSlots: ComparisonSlot[] = rawSlots
    .filter((s) => s && typeof s === 'object' && persIds.has(s.personalId) && bizIds.has(s.businessId))
    .slice(0, 5);

  if (comparisonSlots.length === 0) {
    comparisonSlots.push({
      id: makeId('slot'),
      personalId: personalProfiles[0].id,
      businessId: businessProfiles[0].id,
    });
  }

  const clientProfiles =
    Array.isArray(v2.clientProfiles) && v2.clientProfiles.length > 0
      ? v2.clientProfiles
      : fallback.clientProfiles;
  const cpIds = new Set(clientProfiles.map((cp) => cp.id));
  const activeClientProfileId =
    v2.activeClientProfileId && cpIds.has(v2.activeClientProfileId)
      ? v2.activeClientProfileId
      : clientProfiles[0].id;

  const settings: CalculatorSettings = {
    ...fallback.settings,
    ...(v2.settings ?? {}),
    goalAvgOverrides:
      v2.settings &&
      typeof v2.settings.goalAvgOverrides === 'object' &&
      v2.settings.goalAvgOverrides !== null
        ? v2.settings.goalAvgOverrides
        : {},
  };

  const activeTab =
    v2.activeTab === 'fees' || v2.activeTab === 'personal' || v2.activeTab === 'business'
      ? v2.activeTab
      : 'fees';

  return {
    version: 2,
    personalProfiles,
    businessProfiles,
    editingPersonalId,
    editingBusinessId,
    comparisonSlots,
    clientProfiles,
    activeClientProfileId,
    settings,
    activeTab,
    hasSeenOnboarding: Boolean(v2.hasSeenOnboarding),
    lastSavedAt: resolveSavedTimestamp(rec.lastSavedAt),
  };
}

export function saveAppState(
  state: AppState,
  opts?: { skipIndexedDB?: boolean }
): SaveResult {
  const savedAt =
    typeof state.lastSavedAt === 'number' && state.lastSavedAt > 0
      ? state.lastSavedAt
      : Date.now();
  const stateToSave: AppState = { ...state, lastSavedAt: savedAt };
  const json = JSON.stringify(stateToSave);

  let localStorageOk = false;
  let sessionStorageOk = false;
  let windowNameOk = false;

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, json);
      localStorageOk = true;
    }
  } catch {
    localStorageOk = false;
  }

  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(STORAGE_KEY, json);
      sessionStorageOk = true;
    }
  } catch {
    sessionStorageOk = false;
  }

  try {
    if (typeof window !== 'undefined') {
      window.name = WINDOW_NAME_PREFIX + json;
      windowNameOk = true;
    }
  } catch {
    windowNameOk = false;
  }

  if (!opts?.skipIndexedDB) {
    void saveStateToIndexedDB(stateToSave);
  }

  return {
    ok: localStorageOk || sessionStorageOk || windowNameOk,
    localStorageOk,
    sessionStorageOk,
    windowNameOk,
    savedAt,
  };
}

export async function pickSaveFileHandle(): Promise<WritableFileHandleLike | null> {
  try {
    if (typeof window === 'undefined') return null;
    const picker = (
      window as unknown as {
        showSaveFilePicker?: (opts: unknown) => Promise<WritableFileHandleLike>;
      }
    ).showSaveFilePicker;
    if (typeof picker !== 'function') return null;
    return await picker({
      suggestedName: 'financial-wellness-data.json',
      types: [
        {
          description: 'Financial Wellness Save File',
          accept: { 'application/json': ['.json'] },
        },
      ],
    });
  } catch {
    return null;
  }
}

export async function openLinkedFileHandle(): Promise<{
  handle: WritableFileHandleLike;
  state: AppState;
} | null> {
  try {
    if (typeof window === 'undefined') return null;
    const picker = (
      window as unknown as {
        showOpenFilePicker?: (opts: unknown) => Promise<WritableFileHandleLike[]>;
      }
    ).showOpenFilePicker;
    if (typeof picker !== 'function') return null;
    const handles = await picker({
      multiple: false,
      types: [
        {
          description: 'Financial Wellness Save File',
          accept: { 'application/json': ['.json'] },
        },
      ],
    });
    const handle = handles[0];
    if (!handle) return null;
    const file = await handle.getFile();
    const raw = await file.text();
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const validated = validateAppState(
      parsed as Record<string, unknown>,
      createInitialAppState()
    );
    return { handle, state: validated };
  } catch {
    return null;
  }
}

export async function writeStateToFileHandle(
  handle: WritableFileHandleLike,
  state: AppState
): Promise<boolean> {
  try {
    const writable = await handle.createWritable();
    await writable.write(JSON.stringify(state, null, 2));
    await writable.close();
    return true;
  } catch {
    return false;
  }
}
