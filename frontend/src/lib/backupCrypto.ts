const KIND = 'sabit-backup-encrypted'
const KDF = 'PBKDF2-SHA256'
const ITERATIONS = 250_000
export const MIN_BACKUP_PASSWORD_LENGTH = 8

function toBase64(bytes: Uint8Array) {
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))
}

function fromBase64(value: unknown) {
  if (typeof value !== 'string') throw new Error('Invalid backup encoding')
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0))
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: ITERATIONS, salt }, material,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  )
}

export function isEncryptedBackup(text: string) {
  try {
    return JSON.parse(text)?.kind === KIND
  } catch {
    return false
  }
}

export async function encryptBackup(text: string, password: string) {
  if (password.length < MIN_BACKUP_PASSWORD_LENGTH) throw new Error('Use at least 8 characters for your password.')
  if (!crypto.subtle) throw new Error('Password protection requires HTTPS or localhost.')
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(password, salt)
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text))
  return JSON.stringify({
    v: 1, kind: KIND, kdf: KDF, iter: ITERATIONS,
    salt: toBase64(salt), iv: toBase64(iv), data: toBase64(new Uint8Array(data)),
  }, null, 2)
}

export async function decryptBackup(text: string, password: string) {
  try {
    const envelope = JSON.parse(text)
    if (envelope?.kind !== KIND || envelope.v !== 1 || envelope.kdf !== KDF || envelope.iter !== ITERATIONS) {
      throw new Error('Invalid backup format')
    }
    const salt = fromBase64(envelope.salt)
    const iv = fromBase64(envelope.iv)
    const data = fromBase64(envelope.data)
    if (salt.length !== 16 || iv.length !== 12 || data.length < 16) throw new Error('Invalid backup parameters')
    const key = await deriveKey(password, salt)
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data)
    return new TextDecoder('utf-8', { fatal: true }).decode(plain)
  } catch {
    throw new Error('Wrong password or damaged file')
  }
}
