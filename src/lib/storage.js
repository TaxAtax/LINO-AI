import { uid } from './id'
import { makeTitle } from './format'
import { isNativeStorageAvailable, getDirectoryBridge, saveTextFile } from './native'

const FILE_NAME = 'lino-data.json'
const LEGACY_FILE_NAME = 'aichat-data.json'
const MODE_KEY = 'aichat:storage-mode'
const APP_KEY = 'aichat:app:v2'
const DB_NAME = 'aichat'
const DB_STORE = 'app'
const DB_KEY = 'app'

export const DEFAULT_SETTINGS = Object.freeze({
  username: '',
  baseUrl: '',
  apiKey: '',
  model: '',
})

let mode = 'indexeddb'
let folderName = ''
let ready = false
let idbUsable = null

function lsGet(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function lsSet(key, value) {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

function nativeBridge() {
  return getDirectoryBridge()
}

async function nativeInfo() {
  const bridge = nativeBridge()
  if (!bridge || typeof bridge.directoryInfo !== 'function') return null
  try {
    return await bridge.directoryInfo()
  } catch {
    return null
  }
}

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('本机存储不可用'))
      return
    }

    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(DB_STORE)) {
        db.createObjectStore(DB_STORE)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('无法打开本机存储'))
  })
}

async function idbGet(key) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readonly')
    const request = tx.objectStore(DB_STORE).get(key)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function idbSet(key, value) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite')
    tx.objectStore(DB_STORE).put(value, key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

async function canUseIdb() {
  if (idbUsable !== null) return idbUsable
  try {
    await openDb()
    idbUsable = true
  } catch {
    idbUsable = false
  }
  return idbUsable
}

function bytesToText(value) {
  if (value == null) return null

  if (typeof value === 'string') return value

  let data = value
  if (value?.data !== undefined && value?.ok !== undefined) data = value.data
  if (data == null) return null
  if (typeof data === 'string') return data

  if (data instanceof Blob) return data.text()
  if (data instanceof ArrayBuffer) data = new Uint8Array(data)
  if (Array.isArray(data)) data = new Uint8Array(data)

  if (data instanceof Uint8Array) {
    return new TextDecoder().decode(data)
  }

  return null
}

async function nativeFileExists(name = FILE_NAME) {
  const bridge = nativeBridge()
  if (!bridge || typeof bridge.list !== 'function') return null

  try {
    const result = await bridge.list('')
    const entries = Array.isArray(result?.entries) ? result.entries : []
    return entries.some(
      (entry) =>
        entry &&
        (entry.name === name ||
          entry.fileName === name ||
          entry.title === name),
    )
  } catch {
    return null
  }
}

async function readNativeText() {
  const bridge = nativeBridge()
  if (!bridge) return null

  for (const name of [FILE_NAME, LEGACY_FILE_NAME]) {
    const exists = await nativeFileExists(name)
    if (exists === false) continue

    let raw
    try {
      raw = await bridge.read(name)
    } catch (error) {
      if (exists === true) throw error
      continue
    }

    if (raw == null || raw?.ok === false) continue
    return bytesToText(raw)
  }

  return null
}

function toBase64(bytes) {
  let binary = ''
  const chunk = 0x8000
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(index, index + chunk))
  }
  return btoa(binary)
}

async function writeNativeText(text) {
  const bridge = nativeBridge()
  if (!bridge) throw new Error('本机文件夹不可用')

  const bytes = new TextEncoder().encode(text)
  let result

  try {
    result = await bridge.write(FILE_NAME, bytes)
  } catch (error) {
    // 部分实现只接受 base64 字符串。
    result = await bridge.write(FILE_NAME, toBase64(bytes))
  }

  if (result && result.ok === false) {
    throw new Error(result.error || '写入本机文件夹失败')
  }
}

function cleanString(value) {
  return typeof value === 'string' ? value : ''
}

function cleanNumber(value, fallback) {
  return Number.isFinite(value) ? value : fallback
}

function normalizeAttachments(raw) {
  if (!Array.isArray(raw)) return []

  const attachments = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    if (item.kind !== 'image' && item.kind !== 'text') continue

    const name = cleanString(item.name).slice(0, 120)
    const id = cleanString(item.id) || uid('a_')
    const size = cleanNumber(item.size, 0)

    if (item.kind === 'image') {
      const dataUrl = cleanString(item.dataUrl)
      if (!dataUrl.startsWith('data:image/') || dataUrl.length > 8 * 1024 * 1024) {
        continue
      }
      attachments.push({
        id,
        kind: 'image',
        name: name || '图片',
        mime: cleanString(item.mime) || 'image/jpeg',
        size,
        width: cleanNumber(item.width, 0),
        height: cleanNumber(item.height, 0),
        dataUrl,
      })
    } else {
      const text = cleanString(item.text).slice(0, 8000)
      if (!text.trim()) continue
      attachments.push({
        id,
        kind: 'text',
        name: name || '文本',
        mime: cleanString(item.mime) || 'text/plain',
        size,
        text,
      })
    }

    if (attachments.length >= 4) break
  }

  return attachments
}

export function normalizeSettings(raw) {
  return {
    username: cleanString(raw?.username).slice(0, 64),
    baseUrl: cleanString(raw?.baseUrl).trim(),
    apiKey: cleanString(raw?.apiKey).trim(),
    model: cleanString(raw?.model).trim(),
  }
}

function normalizeMessages(raw) {
  if (!Array.isArray(raw)) return []

  const messages = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    if (item.role !== 'user' && item.role !== 'assistant') continue

    const content = cleanString(item.content)
    if (item.role === 'user') {
      const attachments = normalizeAttachments(item.attachments)
      if (!content && !attachments.length) continue
      messages.push({
        id: cleanString(item.id) || uid('m_'),
        role: 'user',
        content,
        ...(attachments.length ? { attachments } : {}),
        createdAt: cleanNumber(item.createdAt, Date.now()),
      })
      continue
    }

    const error = cleanString(item.error)
    if (!content && !error) continue

    let status = cleanString(item.status)
    if (status === 'streaming') status = content ? 'stopped' : 'done'
    if (error) status = 'error'
    else if (status !== 'stopped' && status !== 'done') status = 'done'

    messages.push({
      id: cleanString(item.id) || uid('m_'),
      role: 'assistant',
      content,
      status,
      ...(error ? { error } : {}),
      createdAt: cleanNumber(item.createdAt, Date.now()),
    })
  }

  return messages
}

function normalizeSession(raw) {
  if (!raw || typeof raw !== 'object') return null

  const messages = normalizeMessages(raw.messages)
  if (!messages.length) return null

  const firstUser = messages.find((message) => message.role === 'user')
  const timestamps = messages
    .map((message) => message.createdAt)
    .filter((value) => Number.isFinite(value))

  const createdAt = cleanNumber(raw.createdAt, timestamps[0] ?? Date.now())
  const updatedAt = cleanNumber(
    raw.updatedAt,
    timestamps.length ? Math.max(...timestamps) : createdAt,
  )

  return {
    id: cleanString(raw.id) || uid('s_'),
    title:
      cleanString(raw.title).trim() ||
      makeTitle(
        firstUser?.content ||
          firstUser?.attachments?.[0]?.name ||
          '',
      ),
    messages,
    createdAt,
    updatedAt: Math.max(updatedAt, createdAt),
  }
}

export function normalizeAppData(raw) {
  const sessions = Array.isArray(raw?.sessions)
    ? raw.sessions.map(normalizeSession).filter(Boolean)
    : []

  const wanted = cleanString(raw?.currentSessionId)
  const currentSessionId = sessions.some((session) => session.id === wanted)
    ? wanted
    : null

  return {
    version: 2,
    settings: normalizeSettings(raw?.settings),
    sessions,
    currentSessionId,
    updatedAt: cleanNumber(raw?.updatedAt, Date.now()),
  }
}

export function hasApiConfig(settings) {
  return Boolean(
    settings &&
      cleanString(settings.apiKey).trim() &&
      cleanString(settings.baseUrl).trim(),
  )
}

export async function initStorage() {
  if (ready) return mode

  const preferred = lsGet(MODE_KEY)
  const info = await nativeInfo()

  if (info?.granted) {
    folderName = cleanString(info.name)
    if (preferred !== 'app') {
      mode = 'file'
      ready = true
      lsSet(MODE_KEY, 'file')
      return mode
    }
  } else if (preferred === 'file') {
    lsSet(MODE_KEY, 'app')
  }

  mode = (await canUseIdb()) ? 'indexeddb' : 'localstorage'
  ready = true
  return mode
}

export function getStorageInfo() {
  const nativeAvailable = isNativeStorageAvailable()

  if (mode === 'file') {
    return {
      mode,
      label: '本机文件夹',
      detail: folderName ? `保存在「${folderName}」中` : '保存在你选择的文件夹中',
      nativeAvailable,
      folder: folderName,
      granted: Boolean(folderName),
    }
  }

  return {
    mode,
    label: '本机存储',
    detail: '保存在这台设备上，不会同步到云端',
    nativeAvailable,
    folder: '',
    granted: false,
  }
}

export async function loadAppData() {
  await initStorage()

  if (mode === 'file') {
    const text = await readNativeText()
    if (!text || !text.trim()) return normalizeAppData(null)

    let parsed
    try {
      parsed = JSON.parse(text)
    } catch {
      throw new Error('本机数据文件已损坏，无法解析')
    }
    return normalizeAppData(parsed)
  }

  if (mode === 'indexeddb') {
    let raw = null
    try {
      raw = await idbGet(DB_KEY)
    } catch {
      raw = lsGet(APP_KEY)
    }
    if (!raw) return normalizeAppData(null)

    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
      return normalizeAppData(parsed)
    } catch {
      throw new Error('本机应用数据已损坏，无法解析')
    }
  }

  const text = lsGet(APP_KEY)
  if (!text) return normalizeAppData(null)
  try {
    return normalizeAppData(JSON.parse(text))
  } catch {
    throw new Error('本地数据已损坏，无法解析')
  }
}

export async function saveAppData(data) {
  await initStorage()
  const text = JSON.stringify(data)

  if (mode === 'file') {
    await writeNativeText(text)
    return
  }

  if (mode === 'indexeddb') {
    await idbSet(DB_KEY, text)
    return
  }

  if (!lsSet(APP_KEY, text)) {
    throw new Error('本机存储空间不足')
  }
}

export async function pickNativeFolder(currentData) {
  const bridge = nativeBridge()
  if (!bridge || typeof bridge.pick !== 'function') {
    return { ok: false, error: '当前环境没有本机文件夹能力' }
  }

  const previousMode = mode
  const previousFolder = folderName

  let grant
  try {
    grant = await bridge.pick()
  } catch (error) {
    return { ok: false, error: error?.message || '打开文件夹选择器失败' }
  }

  if (!grant?.granted) return { ok: false, cancelled: true }

  mode = 'file'
  folderName = cleanString(grant.name)

  try {
    const info = await nativeInfo()
    if (info?.name) folderName = cleanString(info.name)

    const text = await readNativeText()
    if (text && text.trim()) {
      let parsed
      try {
        parsed = JSON.parse(text)
      } catch {
        throw new Error('所选文件夹里的数据文件无法解析')
      }
      lsSet(MODE_KEY, 'file')
      return { ok: true, loaded: normalizeAppData(parsed) }
    }

    await writeNativeText(JSON.stringify(currentData))
    lsSet(MODE_KEY, 'file')
    return { ok: true, loaded: null }
  } catch (error) {
    mode = previousMode
    folderName = previousFolder
    return { ok: false, error: error?.message || '无法访问所选文件夹' }
  }
}

export async function useAppStorage(currentData) {
  const previousMode = mode
  const previousFolder = folderName

  mode = (await canUseIdb()) ? 'indexeddb' : 'localstorage'
  folderName = ''

  try {
    await saveAppData(currentData)
    lsSet(MODE_KEY, 'app')
    return { ok: true, info: getStorageInfo() }
  } catch (error) {
    mode = previousMode
    folderName = previousFolder
    return { ok: false, error: error?.message || '切换存储失败' }
  }
}

export function exportBackup(data) {
  const text = JSON.stringify(normalizeAppData(data), null, 2)
  const now = new Date()
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('')
  return saveTextFile(text, `lino-backup-${stamp}.json`)
}

export function parseBackup(text) {
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('备份文件不是有效的 JSON')
  }

  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.sessions)) {
    throw new Error('备份文件缺少会话数据')
  }

  return normalizeAppData(parsed)
}
