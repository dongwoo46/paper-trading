import { readStorage, writeStorage } from "@/shared/lib/safe-storage"
import { parseSafeInteger } from "@/shared/lib/safe-integer"

export const SELECTED_ACCOUNT_STORAGE_KEY = "selectedAccountId"

export function readStoredAccountId(): number | null {
  const stored = readStorage(SELECTED_ACCOUNT_STORAGE_KEY)
  return stored === null ? null : parseSafeInteger(stored)
}

export function writeStoredAccountId(accountId: number): void {
  writeStorage(SELECTED_ACCOUNT_STORAGE_KEY, String(accountId))
}
