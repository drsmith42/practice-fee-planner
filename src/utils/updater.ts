export interface AppVersionInfo {
  version: string;
  buildId: string;
  notes: string;
}

export type UpdateCheckResult =
  | { status: 'update-available'; remote: AppVersionInfo }
  | { status: 'up-to-date'; remote: AppVersionInfo }
  | { status: 'offline' }
  | { status: 'local-file' };

export const CURRENT_BUILD: AppVersionInfo = {
  version: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '2.2.0',
  buildId: typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : '',
  notes: typeof __APP_RELEASE_NOTES__ !== 'undefined' ? __APP_RELEASE_NOTES__ : '',
};

export function formatBuildDate(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  try {
    return new Date(ms).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function isNewerBuild(currentBuildId: string, remoteBuildId: string): boolean {
  const cur = currentBuildId.trim();
  const rem = remoteBuildId.trim();
  if (!cur || !rem || cur === rem) return false;

  const curMs = Date.parse(cur);
  const remMs = Date.parse(rem);
  if (Number.isFinite(curMs) && Number.isFinite(remMs)) {
    return remMs > curMs + 1000;
  }
  return true;
}

export async function checkForAppUpdate(
  fetchImpl: typeof fetch = globalThis.fetch
): Promise<UpdateCheckResult> {
  try {
    if (typeof window !== 'undefined' && window.location?.protocol === 'file:') {
      return { status: 'local-file' };
    }
  } catch {
    // Ignore restricted window/location checks
  }

  if (typeof fetchImpl !== 'function') {
    return { status: 'offline' };
  }

  try {
    const res = await fetchImpl(`./version.json?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      return { status: 'offline' };
    }

    const data = (await res.json()) as unknown;
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { status: 'offline' };
    }

    const rec = data as Record<string, unknown>;
    if (
      typeof rec.version !== 'string' ||
      typeof rec.buildId !== 'string' ||
      !rec.buildId.trim()
    ) {
      return { status: 'offline' };
    }

    const remote: AppVersionInfo = {
      version: rec.version,
      buildId: rec.buildId,
      notes: typeof rec.notes === 'string' ? rec.notes : '',
    };

    if (isNewerBuild(CURRENT_BUILD.buildId, remote.buildId)) {
      return { status: 'update-available', remote };
    }

    return { status: 'up-to-date', remote };
  } catch {
    return { status: 'offline' };
  }
}
