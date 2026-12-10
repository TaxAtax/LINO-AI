export function getNativeBridge() {
  if (typeof window === 'undefined') return null
  return window.NativeBridge ?? null
}

export function getDirectoryBridge() {
  if (typeof window === 'undefined') return null
  const bridge = window.WtaDirectory
  if (
    bridge &&
    typeof bridge.read === 'function' &&
    typeof bridge.write === 'function'
  ) {
    return bridge
  }
  return null
}

export function isNativeStorageAvailable() {
  return Boolean(getDirectoryBridge())
}

export async function copyText(text) {
  const value = String(text ?? '')

  const bridge = getNativeBridge()
  if (bridge && typeof bridge.copyToClipboard === 'function') {
    try {
      if (bridge.copyToClipboard(value)) return true
    } catch {
      /* fall through */
    }
  }

  // 先同步尝试 execCommand，保留用户点击手势；否则 await 之后再调用可能失效。
  const legacy = legacyCopy(value)
  if (legacy) return true

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
      return true
    }
  } catch {
    /* fall through */
  }

  return false
}

function legacyCopy(value) {
  try {
    const area = document.createElement('textarea')
    area.value = value
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.top = '-1000px'
    area.style.left = '-1000px'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    area.setSelectionRange(0, area.value.length)
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  } catch {
    return false
  }
}

export function openExternal(url) {
  const href = String(url ?? '').trim()
  if (!href) return

  const bridge = getNativeBridge()
  if (bridge && typeof bridge.openUrl === 'function') {
    try {
      bridge.openUrl(href)
      return
    } catch {
      /* fall through */
    }
  }

  window.open(href, '_blank', 'noopener,noreferrer')
}

export function saveTextFile(text, filename, mime = 'application/json') {
  const bridge = getNativeBridge()
  if (bridge && typeof bridge.saveToFile === 'function') {
    try {
      bridge.saveToFile(String(text), filename, mime)
      return true
    } catch {
      /* fall through */
    }
  }

  try {
    const blob = new Blob([String(text)], { type: mime })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 4000)
    return true
  } catch {
    return false
  }
}
