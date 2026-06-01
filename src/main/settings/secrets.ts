import { safeStorage } from 'electron'
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'

// API Key 通过 Electron safeStorage 加密（密钥来自系统钥匙串），密文落 userData/secret.bin，明文不入库。
function secretPath(userDataDir: string): string {
  return join(userDataDir, 'secret.bin')
}

export function saveApiKey(userDataDir: string, key: string): void {
  if (!key) {
    rmSync(secretPath(userDataDir), { force: true })
    return
  }
  const enc = safeStorage.encryptString(key)
  writeFileSync(secretPath(userDataDir), enc)
}

export function loadApiKey(userDataDir: string): string | null {
  const p = secretPath(userDataDir)
  if (!existsSync(p)) return null
  try {
    return safeStorage.decryptString(readFileSync(p))
  } catch {
    return null
  }
}

export function hasApiKey(userDataDir: string): boolean {
  return existsSync(secretPath(userDataDir))
}
