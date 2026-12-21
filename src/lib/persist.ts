/**
 * Keeping progress safe. Progress lives in this tablet's browser storage, which
 * a browser may clear on its own (Safari can, after 7 days without a visit, when
 * the app is used in a browser tab). These helpers ask the browser to keep it,
 * and tell grown-ups how safe it is right now.
 */

/** Ask the browser not to clear this site's storage on its own. */
export async function requestPersistentStorage(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persist) return null
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return null
  }
}

/** true / false, or null when the browser can't say. */
export async function isStoragePersisted(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persisted) return null
    return await navigator.storage.persisted()
  } catch {
    return null
  }
}

/** Opened from the home screen (installed), rather than in a browser tab. */
export function isInstalledApp(): boolean {
  try {
    const standalone = (navigator as Navigator & { standalone?: boolean }).standalone
    return Boolean(standalone) || window.matchMedia('(display-mode: standalone)').matches
  } catch {
    return false
  }
}

const BACKUP_DUE_DAYS = 30

/** A gentle nudge to save a backup file once there is progress worth keeping. */
export function backupDue(lastBackupAt: number | undefined, hasProgress: boolean, now = Date.now()) {
  if (!hasProgress) return false
  if (!lastBackupAt) return true
  return now - lastBackupAt >= BACKUP_DUE_DAYS * 24 * 60 * 60 * 1000
}

export function daysSince(t: number | undefined, now = Date.now()): number | null {
  if (!t) return null
  return Math.floor((now - t) / (24 * 60 * 60 * 1000))
}
