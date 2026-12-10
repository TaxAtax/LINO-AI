import { marked } from 'marked'
import DOMPurify from 'dompurify'
import hljs from 'highlight.js/lib/core'
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'
import css from 'highlight.js/lib/languages/css'
import json from 'highlight.js/lib/languages/json'
import python from 'highlight.js/lib/languages/python'
import bash from 'highlight.js/lib/languages/bash'
import markdownLanguage from 'highlight.js/lib/languages/markdown'
import sql from 'highlight.js/lib/languages/sql'
import java from 'highlight.js/lib/languages/java'
import cpp from 'highlight.js/lib/languages/cpp'
import csharp from 'highlight.js/lib/languages/csharp'
import go from 'highlight.js/lib/languages/go'
import rust from 'highlight.js/lib/languages/rust'
import php from 'highlight.js/lib/languages/php'
import yaml from 'highlight.js/lib/languages/yaml'
import diff from 'highlight.js/lib/languages/diff'

const languages = {
  javascript,
  typescript,
  xml,
  css,
  json,
  python,
  bash,
  markdown: markdownLanguage,
  sql,
  java,
  cpp,
  csharp,
  go,
  rust,
  php,
  yaml,
  diff,
}

for (const [name, definition] of Object.entries(languages)) {
  hljs.registerLanguage(name, definition)
}

const languageAliases = {
  js: 'javascript',
  jsx: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  html: 'xml',
  vue: 'xml',
  svg: 'xml',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  py: 'python',
  md: 'markdown',
  yml: 'yaml',
  'c++': 'cpp',
  cs: 'csharp',
  'c#': 'csharp',
}

marked.setOptions({
  gfm: true,
  breaks: true,
})

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function normalizeLanguage(language) {
  return languageAliases[language] || language
}

function highlightCode(text, language) {
  const normalized = normalizeLanguage(language)
  if (!normalized || !hljs.getLanguage(normalized)) return escapeHtml(text)

  try {
    return hljs.highlight(String(text ?? ''), {
      language: normalized,
      ignoreIllegals: true,
    }).value
  } catch {
    return escapeHtml(text)
  }
}

const renderer = new marked.Renderer()

renderer.code = ({ text, lang }) => {
  const language = String(lang ?? '')
    .trim()
    .split(/\s+/)[0]
    .toLowerCase()
    .replace(/[^\w-]/g, '')
  const label = language || 'code'
  const code = highlightCode(text, language)
  const languageClass = language ? ` class="language-${language}"` : ''

  return `<div class="code-block"><div class="code-block__head"><span class="code-block__lang">${escapeHtml(label)}</span><button type="button" class="code-block__copy" data-code-copy>复制</button></div><pre><code${languageClass}>${code}</code></pre></div>`
}

marked.use({ renderer })

let hookInstalled = false

function installHook() {
  if (hookInstalled) return
  hookInstalled = true

  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') {
      node.setAttribute('target', '_blank')
      node.setAttribute('rel', 'noopener noreferrer')
    }
  })
}

export function renderMarkdown(text) {
  installHook()

  const source = String(text ?? '')
  if (!source.trim()) return ''

  const html = marked.parse(source, {
    async: false,
    gfm: true,
    breaks: true,
  })

  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
  })
}
