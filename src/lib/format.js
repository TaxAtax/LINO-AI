export function makeTitle(text, max = 24) {
  const value = String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!value) return '新对话'
  return value.length > max ? `${value.slice(0, max)}…` : value
}

export function snippet(text, max = 46) {
  const value = String(text ?? '')
    .replace(/```[\s\S]*?```/g, ' [代码] ')
    .replace(/[*_`>#-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!value) return ''
  return value.length > max ? `${value.slice(0, max)}…` : value
}

function pad(value) {
  return String(value).padStart(2, '0')
}

function clock(date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

export function dayKey(timestamp) {
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

export function welcomeDateLabel(date = new Date()) {
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日 · ${weekdays[date.getDay()]}`
}

export function chatDayLabel(timestamp) {
  if (!timestamp) return ''

  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''

  const now = new Date()
  const today = startOfDay(now)
  const day = startOfDay(date)
  const diffDays = Math.round((today - day) / 86_400_000)

  if (diffDays === 0) return `今天 ${clock(date)}`
  if (diffDays === 1) return `昨天 ${clock(date)}`

  if (date.getFullYear() === now.getFullYear()) {
    return `${date.getMonth() + 1} 月 ${date.getDate()} 日`
  }

  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日`
}

export function dayGroupLabel(timestamp) {
  if (!timestamp) return '更早'

  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return '更早'

  const now = new Date()
  const diffDays = Math.round(
    (startOfDay(now) - startOfDay(date)) / 86_400_000,
  )

  if (diffDays === 0) return '今天'
  if (diffDays === 1) return '昨天'

  if (date.getFullYear() === now.getFullYear()) {
    return `${date.getMonth() + 1} 月 ${date.getDate()} 日`
  }

  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日`
}

export function relativeTime(timestamp) {
  if (!timestamp) return ''

  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''

  const now = new Date()
  const diff = now.getTime() - date.getTime()

  if (diff >= 0 && diff < 60_000) return '刚刚'
  if (diff >= 0 && diff < 3_600_000) {
    return `${Math.floor(diff / 60_000)} 分钟前`
  }

  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  if (sameDay) return `今天 ${clock(date)}`

  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate()
  if (isYesterday) return `昨天 ${clock(date)}`

  if (date.getFullYear() === now.getFullYear()) {
    return `${date.getMonth() + 1} 月 ${date.getDate()} 日`
  }

  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日`
}

export function conversationCount(sessions) {
  return Array.isArray(sessions) ? sessions.length : 0
}

export function messageCount(sessions) {
  if (!Array.isArray(sessions)) return 0
  return sessions.reduce((total, session) => {
    if (!Array.isArray(session?.messages)) return total
    return total + session.messages.length
  }, 0)
}
