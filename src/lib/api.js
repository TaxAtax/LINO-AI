export class ApiError extends Error {
  constructor(message, { status = 0, detail = '' } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}

export function buildChatUrl(baseUrl) {
  const base = String(baseUrl ?? '')
    .trim()
    .replace(/\/+$/, '')

  if (!base) throw new ApiError('请先在设置中填写接口地址')
  if (!/^https?:\/\//i.test(base)) {
    throw new ApiError('接口地址需要以 http:// 或 https:// 开头')
  }

  if (/\/chat\/completions$/i.test(base)) return base
  return `${base}/chat/completions`
}

function statusHint(status) {
  if (status === 401) return 'API Key 无效或已过期'
  if (status === 403) return '没有权限访问这个接口'
  if (status === 404) return '接口地址或模型不存在'
  if (status === 429) return '请求过于频繁，请稍后再试'
  if (status >= 500) return '接口服务异常，请稍后再试'
  return `请求失败（HTTP ${status}）`
}

async function readErrorDetail(response) {
  try {
    const text = (await response.text()).trim()
    if (!text) return ''
    try {
      const json = JSON.parse(text)
      const message = json?.error?.message || json?.message || json?.error
      if (typeof message === 'string' && message.trim()) return message.trim()
    } catch {
      /* not json */
    }
    return text.slice(0, 300)
  } catch {
    return ''
  }
}

function handleJsonPayload(payload, onDelta) {
  let json

  try {
    json = JSON.parse(payload)
  } catch {
    return false
  }

  if (json?.error) {
    const message =
      typeof json.error === 'string'
        ? json.error
        : json.error?.message || '接口返回错误'
    throw new ApiError(message)
  }

  const choice = json?.choices?.[0]
  const delta = choice?.delta?.content ?? choice?.text
  if (typeof delta === 'string' && delta) onDelta(delta)
  return true
}

export async function streamChat({
  baseUrl,
  apiKey,
  model,
  messages,
  signal,
  onDelta,
}) {
  const url = buildChatUrl(baseUrl)
  const key = String(apiKey ?? '').trim()
  if (!key) throw new ApiError('请先在设置中填写 API Key')

  const body = {
    model: String(model ?? '').trim() || 'deepseek-chat',
    messages,
    stream: true,
  }

  let response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(body),
      signal,
      cache: 'no-store',
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new ApiError('无法连接接口，请检查接口地址和网络')
  }

  if (!response.ok) {
    const detail = await readErrorDetail(response)
    const hint = statusHint(response.status)
    throw new ApiError(detail ? `${hint}：${detail}` : hint, {
      status: response.status,
      detail,
    })
  }

  const contentType = response.headers.get('content-type') || ''

  if (contentType.includes('application/json')) {
    let data
    try {
      data = await response.json()
    } catch {
      throw new ApiError('接口返回了无法解析的数据')
    }

    const content =
      data?.choices?.[0]?.message?.content ?? data?.choices?.[0]?.text
    if (typeof content === 'string' && content) {
      onDelta(content)
      return
    }

    const message = data?.error?.message || data?.message
    throw new ApiError(message || '接口没有返回内容')
  }

  if (!response.body) {
    const text = await response.text()
    for (const line of text.split('\n')) {
      const trimmed = line.replace(/\r$/, '')
      if (trimmed.startsWith('data: ')) {
        const payload = trimmed.slice(6).trim()
        if (payload && payload !== '[DONE]') {
          handleJsonPayload(payload, onDelta)
        }
      }
    }
    return
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let finished = false

  const consumeLine = (rawLine) => {
    const line = rawLine.replace(/\r$/, '')
    if (!line.startsWith('data:')) return

    const payload = line.slice(5).trim()
    if (!payload) return
    if (payload === '[DONE]') {
      finished = true
      return
    }

    handleJsonPayload(payload, onDelta)
  }

  try {
    while (!finished) {
      const { value, done } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''

      for (const line of lines) {
        consumeLine(line)
        if (finished) break
      }
    }

    if (!finished) {
      buffer += decoder.decode()
      if (buffer.trim()) consumeLine(buffer)
    }
  } catch (error) {
    if (error?.name === 'AbortError' || signal?.aborted) throw error
    if (error instanceof ApiError) throw error
    throw new ApiError('读取流式响应时中断，请重试')
  } finally {
    try {
      await reader.cancel()
    } catch {
      /* already closed */
    }
  }
}

export async function testConnection({ baseUrl, apiKey, model }) {
  const key = String(apiKey ?? '').trim()
  if (!key) throw new ApiError('请先填写 API Key')

  const chatUrl = buildChatUrl(baseUrl)
  const modelsUrl = chatUrl.replace(/\/chat\/completions$/i, '/models')

  let modelsResponse
  try {
    modelsResponse = await fetch(modelsUrl, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${key}`,
      },
      cache: 'no-store',
    })
  } catch {
    throw new ApiError('无法连接接口：请检查接口地址和网络')
  }

  if (modelsResponse.ok) return true

  if (modelsResponse.status !== 404 && modelsResponse.status !== 405) {
    const detail = await readErrorDetail(modelsResponse)
    const hint = statusHint(modelsResponse.status)
    throw new ApiError(detail ? `${hint}：${detail}` : hint, {
      status: modelsResponse.status,
      detail,
    })
  }

  let chatResponse
  try {
    chatResponse = await fetch(chatUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: String(model ?? '').trim() || 'deepseek-chat',
        messages: [{ role: 'user', content: 'ping' }],
        max_tokens: 1,
        stream: false,
      }),
      cache: 'no-store',
    })
  } catch {
    throw new ApiError('无法连接接口：请检查接口地址和网络')
  }

  if (!chatResponse.ok) {
    const detail = await readErrorDetail(chatResponse)
    const hint = statusHint(chatResponse.status)
    throw new ApiError(detail ? `${hint}：${detail}` : hint, {
      status: chatResponse.status,
      detail,
    })
  }

  return true
}

export function describeError(error) {
  if (!error) return '生成失败，请重试'
  if (error instanceof ApiError) return error.message
  if (error?.name === 'AbortError' || error?.code === 20) return '已停止生成'
  if (error instanceof TypeError) {
    return '网络请求失败，请检查接口地址和网络。'
  }
  return error?.message || '生成失败，请重试'
}
