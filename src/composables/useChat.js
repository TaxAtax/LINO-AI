import { computed, reactive, ref } from 'vue'
import { describeError, streamChat } from '../lib/api'
import { hasApiConfig } from '../lib/storage'
import { makeTitle } from '../lib/format'
import { uid } from '../lib/id'

export function useChat({ getSettings, onChange, notify, openSettings }) {
  const sessions = ref([])
  const currentId = ref(null)
  const streaming = ref(false)

  let controller = null

  const currentSession = computed(
    () => sessions.value.find((session) => session.id === currentId.value) ?? null,
  )

  const hasSessions = computed(() => sessions.value.length > 0)

  function hydrate(data) {
    sessions.value = Array.isArray(data?.sessions) ? data.sessions : []
    currentId.value = null
  }

  function snapshot() {
    return {
      version: 2,
      sessions: sessions.value,
      currentSessionId: currentId.value,
      updatedAt: Date.now(),
    }
  }

  function ensureSession() {
    if (currentSession.value) return currentSession.value

    const session = reactive({
      id: uid('s_'),
      title: '',
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    })
    sessions.value.push(session)
    currentId.value = session.id
    return session
  }

  const CONTEXT_CHAR_BUDGET = 40000
  const RECENT_CHAR_BUDGET = 28000
  const SUMMARY_CHAR_BUDGET = 6000

  function buildSystemPrompt() {
    const userName = String(getSettings().username ?? '').trim()
    const now = new Date()
    const timeZone =
      Intl.DateTimeFormat().resolvedOptions().timeZone || '本地时区'
    let timeLabel = ''
    try {
      timeLabel = new Intl.DateTimeFormat('zh-CN', {
        dateStyle: 'full',
        timeStyle: 'short',
      }).format(now)
    } catch {
      timeLabel = now.toLocaleString()
    }

    return [
      '你是 LINO AI，一个运行在用户手机上的 AI 助手。',
      '当用户问你是谁、你叫什么名字时，回答你是 LINO AI；不要声称自己是其他产品或模型。',
      `当前时间：${timeLabel}（${timeZone}）。如果用户问现在的时间，以此为准；不要声称自己能获取实时新闻、行情或其他实时信息。`,
      userName
        ? `用户的名字是「${userName}」。当用户问自己的名字、或你需要称呼用户时，使用这个名字。`
        : '用户还没有设置用户名。当用户问自己的名字、问你怎么称呼他/她，或你需要称呼用户时，明确告诉用户还没有设置用户名，并提示可以在设置里填写；不要猜测或编造一个名字。',
      '只在本次对话内使用这些信息，不要把它们带到其他对话里。',
    ].join('\n')
  }

  function buildUserContent(text, attachments = []) {
    let combined = String(text ?? '').trim()
    const textFiles = attachments.filter((item) => item.kind === 'text')
    const images = attachments.filter((item) => item.kind === 'image')

    for (const file of textFiles) {
      combined += `${combined ? '\n\n' : ''}[附件：${file.name}]\n${file.text}`
    }

    if (!images.length) return combined || '请查看附件。'

    const parts = []
    if (combined) parts.push({ type: 'text', text: combined })
    else parts.push({ type: 'text', text: '请查看图片。' })

    for (const image of images) {
      parts.push({
        type: 'image_url',
        image_url: { url: image.dataUrl },
      })
    }

    return parts
  }

  function contentLength(content) {
    if (typeof content === 'string') return content.length
    if (!Array.isArray(content)) return 0
    return content.reduce((total, part) => {
      if (part?.type === 'text') return total + String(part.text ?? '').length
      return total + 160
    }, 0)
  }

  function contentText(content) {
    if (typeof content === 'string') return content
    if (!Array.isArray(content)) return ''
    return content
      .filter((part) => part?.type === 'text')
      .map((part) => String(part.text ?? ''))
      .join('\n')
  }

  function messageText(message) {
    let text = contentText(message.content)
    if (message.role === 'user' && Array.isArray(message.attachments)) {
      for (const attachment of message.attachments) {
        text += `\n[${attachment.kind === 'image' ? '图片' : '附件'}：${attachment.name}]`
      }
    }
    return text.trim()
  }

  function summarizeEarlier(messages) {
    const lines = []
    let used = 0

    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index]
      const text = messageText(message)
      if (!text) continue

      const limit = message.role === 'user' ? 220 : 260
      const line = `${message.role === 'user' ? '用户' : 'AI'}：${text
        .replace(/\s+/g, ' ')
        .slice(0, limit)}${text.length > limit ? '…' : ''}`

      if (used + line.length > SUMMARY_CHAR_BUDGET) break
      lines.unshift(line)
      used += line.length + 1
    }

    if (!lines.length) return ''

    return [
      '以下是本次对话较早内容的压缩记录（只属于当前对话，不要当成跨对话记忆）：',
      ...lines,
    ].join('\n')
  }

  function compactContext(messages) {
    const total = messages.reduce(
      (sum, message) => sum + contentLength(message.content),
      0,
    )
    if (total <= CONTEXT_CHAR_BUDGET) return messages

    const recent = []
    let recentChars = 0

    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index]
      const length = contentLength(message.content)
      if (recent.length && recentChars + length > RECENT_CHAR_BUDGET) break
      recent.unshift(message)
      recentChars += length
    }

    const older = messages.slice(0, messages.length - recent.length)
    const summary = summarizeEarlier(older)
    if (!summary) return recent

    return [{ role: 'system', content: summary }, ...recent]
  }

  function buildHistory(session, excludedId) {
    const messages = session.messages
      .filter((message) => message.id !== excludedId)
      .filter(
        (message) =>
          message.role === 'user' ||
          (message.role === 'assistant' &&
            message.content &&
            message.status !== 'error'),
      )
      .map((message) =>
        message.role === 'user'
          ? {
              role: 'user',
              content: buildUserContent(
                message.content,
                message.attachments ?? [],
              ),
            }
          : {
              role: 'assistant',
              content: message.content,
            },
      )

    const compacted = compactContext(messages)
    const summaryMessage =
      compacted[0]?.role === 'system' &&
      compacted[0].content.startsWith('以下是本次对话较早内容的压缩记录')
        ? compacted.shift()
        : null

    return [
      {
        role: 'system',
        content: summaryMessage
          ? `${buildSystemPrompt()}\n\n${summaryMessage.content}`
          : buildSystemPrompt(),
      },
      ...compacted,
    ]
  }

  function newAssistantMessage() {
    return {
      id: uid('m_'),
      role: 'assistant',
      content: '',
      status: 'streaming',
      createdAt: Date.now(),
    }
  }

  async function runCompletion(session, assistant, history) {
    if (!history.length) {
      assistant.status = 'error'
      assistant.error = '没有可发送的消息'
      onChange()
      return
    }

    const config = getSettings()
    const activeController = new AbortController()
    controller = activeController
    streaming.value = true

    try {
      await streamChat({
        baseUrl: config.baseUrl,
        apiKey: config.apiKey,
        model: config.model,
        messages: history,
        signal: activeController.signal,
        onDelta: (delta) => {
          assistant.content += delta
        },
      })

      if (!assistant.content.trim()) {
        assistant.status = 'error'
        assistant.error = '接口没有返回内容'
      } else {
        assistant.status = 'done'
      }
    } catch (error) {
      if (activeController.signal.aborted) {
        if (!assistant.content.trim()) {
          const index = session.messages.findIndex(
            (message) => message.id === assistant.id,
          )
          if (index >= 0) session.messages.splice(index, 1)
        } else {
          assistant.status = 'stopped'
        }
      } else {
        assistant.status = 'error'
        assistant.error = describeError(error)
      }
    } finally {
      streaming.value = false
      controller = null
      session.updatedAt = Date.now()
      onChange()
    }
  }

  async function send(text, attachments = []) {
    const content = String(text ?? '').trim()
    const files = Array.isArray(attachments) ? attachments : []
    if ((!content && !files.length) || streaming.value) return false

    if (!hasApiConfig(getSettings())) {
      notify('请先在设置中填写 API Key 和接口地址', {
        actionLabel: '去设置',
        action: openSettings,
      })
      return false
    }

    const session = ensureSession()
    const userMessage = {
      id: uid('m_'),
      role: 'user',
      content,
      ...(files.length ? { attachments: files } : {}),
      createdAt: Date.now(),
    }

    session.messages.push(userMessage)
    if (!session.title) {
      session.title = makeTitle(content || files[0]?.name || '新对话')
    }
    session.updatedAt = Date.now()

    const assistant = reactive(newAssistantMessage())
    session.messages.push(assistant)

    const liveAssistant = session.messages[session.messages.length - 1]
    const history = buildHistory(session, liveAssistant.id)
    onChange()

    await runCompletion(session, liveAssistant, history)
    return true
  }

  async function retry(assistantId) {
    if (streaming.value) return

    const session = currentSession.value
    if (!session) return

    const index = session.messages.findIndex(
      (message) => message.id === assistantId,
    )
    if (index < 0) return

    const target = session.messages[index]
    if (!target || target.role !== 'assistant') return

    if (!hasApiConfig(getSettings())) {
      notify('请先在设置中填写 API Key 和接口地址', {
        actionLabel: '去设置',
        action: openSettings,
      })
      return
    }

    const history = buildHistory(session, target.id)
    const assistant = reactive(newAssistantMessage())
    session.messages.splice(index, 1, assistant)

    const liveAssistant = session.messages[index]
    session.updatedAt = Date.now()
    onChange()

    await runCompletion(session, liveAssistant, history)
  }

  async function regenerate(assistantId) {
    if (streaming.value) return

    const session = currentSession.value
    if (!session) return

    const index = session.messages.findIndex(
      (message) => message.id === assistantId,
    )
    if (index < 0 || index !== session.messages.length - 1) return

    const target = session.messages[index]
    if (!target || target.role !== 'assistant') return

    if (!hasApiConfig(getSettings())) {
      notify('请先在设置中填写 API Key 和接口地址', {
        actionLabel: '去设置',
        action: openSettings,
      })
      return
    }

    const history = buildHistory(session, target.id)
    const assistant = reactive(newAssistantMessage())
    session.messages.splice(index, 1, assistant)

    const liveAssistant = session.messages[index]
    session.updatedAt = Date.now()
    onChange()

    await runCompletion(session, liveAssistant, history)
  }

  function stop() {
    if (controller) controller.abort()
  }

  function openSession(id) {
    if (!sessions.value.some((session) => session.id === id)) return
    if (id !== currentId.value) stop()
    currentId.value = id
  }

  function newSession() {
    stop()
    currentId.value = null
  }

  function removeSession(id) {
    if (currentId.value === id) {
      stop()
      currentId.value = null
    }
    sessions.value = sessions.value.filter((session) => session.id !== id)
    onChange()
  }

  function clearSessions() {
    stop()
    sessions.value = []
    currentId.value = null
    onChange()
  }

  function replaceAll(data) {
    stop()
    sessions.value = Array.isArray(data?.sessions) ? data.sessions : []
    currentId.value = null
  }

  return {
    sessions,
    currentId,
    currentSession,
    streaming,
    hasSessions,
    hydrate,
    snapshot,
    send,
    retry,
    regenerate,
    stop,
    openSession,
    newSession,
    removeSession,
    clearSessions,
    replaceAll,
  }
}
