import { uid } from './id'

export const MAX_ATTACHMENTS = 4
export const MAX_TEXT_CHARS = 8000

const MAX_IMAGE_FILE = 10 * 1024 * 1024
const MAX_TEXT_FILE = 200 * 1024
const IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
])
const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'json',
  'csv',
  'tsv',
  'js',
  'mjs',
  'cjs',
  'jsx',
  'ts',
  'tsx',
  'vue',
  'html',
  'htm',
  'css',
  'scss',
  'less',
  'py',
  'java',
  'c',
  'h',
  'cpp',
  'hpp',
  'cs',
  'go',
  'rs',
  'php',
  'rb',
  'sh',
  'bash',
  'zsh',
  'yml',
  'yaml',
  'xml',
  'sql',
  'log',
  'ini',
  'conf',
  'toml',
  'env',
])

export const FILE_ACCEPT = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'text/*',
  '.txt',
  '.md',
  '.json',
  '.csv',
  '.js',
  '.ts',
  '.vue',
  '.html',
  '.css',
  '.py',
  '.java',
  '.c',
  '.cpp',
  '.cs',
  '.go',
  '.rs',
  '.php',
  '.yml',
  '.yaml',
  '.xml',
  '.sql',
  '.sh',
].join(',')

function extensionOf(name) {
  const match = /\.([^.]+)$/.exec(String(name ?? ''))
  return match ? match[1].toLowerCase() : ''
}

function isTextFile(file) {
  return (
    String(file.type ?? '').startsWith('text/') ||
    TEXT_EXTENSIONS.has(extensionOf(file.name))
  )
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('图片读取失败'))
    image.src = url
  })
}

async function prepareImage(file) {
  if (file.size > MAX_IMAGE_FILE) {
    throw new Error('图片不能超过 10MB')
  }

  const objectUrl = URL.createObjectURL(file)
  try {
    const image = await loadImage(objectUrl)
    const maxSide = 1600
    const scale = Math.min(1, maxSide / Math.max(image.width, image.height))
    const width = Math.max(1, Math.round(image.width * scale))
    const height = Math.max(1, Math.round(image.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('图片处理失败')

    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, width, height)
    context.drawImage(image, 0, 0, width, height)

    return {
      id: uid('a_'),
      kind: 'image',
      name: file.name || '图片',
      mime: 'image/jpeg',
      size: file.size,
      width,
      height,
      dataUrl: canvas.toDataURL('image/jpeg', 0.82),
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

async function prepareText(file) {
  if (file.size > MAX_TEXT_FILE) {
    throw new Error('文本文件不能超过 200KB')
  }

  const text = (await file.text()).slice(0, MAX_TEXT_CHARS)
  if (!text.trim()) throw new Error('文本文件是空的')

  return {
    id: uid('a_'),
    kind: 'text',
    name: file.name || '文本',
    mime: file.type || 'text/plain',
    size: file.size,
    text,
  }
}

export async function prepareFiles(files, existingCount = 0) {
  const list = [...files]
  const room = Math.max(0, MAX_ATTACHMENTS - existingCount)
  const attachments = []
  const errors = []

  for (const file of list) {
    if (attachments.length >= room) {
      errors.push(`最多只能添加 ${MAX_ATTACHMENTS} 个附件`)
      break
    }

    try {
      if (IMAGE_TYPES.has(file.type)) {
        attachments.push(await prepareImage(file))
      } else if (isTextFile(file)) {
        attachments.push(await prepareText(file))
      } else {
        errors.push(`${file.name} 暂不支持，目前只支持图片和文本文件`)
      }
    } catch (error) {
      errors.push(error?.message || `${file.name} 读取失败`)
    }
  }

  return { attachments, errors }
}

export function formatFileSize(bytes) {
  const value = Number(bytes)
  if (!Number.isFinite(value) || value <= 0) return ''
  if (value < 1024) return `${value}B`
  if (value < 1024 * 1024) return `${Math.round(value / 1024)}KB`
  return `${(value / (1024 * 1024)).toFixed(1)}MB`
}
