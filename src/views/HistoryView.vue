<script setup>
import { computed, ref } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import { dayGroupLabel, relativeTime, snippet } from '../lib/format'

const props = defineProps({
  sessions: { type: Array, default: () => [] },
  currentId: { type: String, default: null },
  streamingId: { type: String, default: null },
})

const emit = defineEmits(['back', 'open', 'delete', 'clear', 'new-chat', 'stop'])

const query = ref('')
const pendingDelete = ref(null)
const confirmClear = ref(false)

const ordered = computed(() =>
  [...props.sessions].sort(
    (a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0),
  ),
)

const filtered = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  if (!keyword) return ordered.value

  return ordered.value.filter((session) => {
    if (String(session.title ?? '').toLowerCase().includes(keyword)) return true
    return (session.messages ?? []).some((message) =>
      String(message.content ?? '').toLowerCase().includes(keyword),
    )
  })
})

const grouped = computed(() => {
  const groups = []

  for (const session of filtered.value) {
    const label = dayGroupLabel(session.updatedAt || session.createdAt)
    let group = groups[groups.length - 1]

    if (!group || group.label !== label) {
      group = { label, sessions: [] }
      groups.push(group)
    }

    group.sessions.push(session)
  }

  return groups
})

const deleteMessage = computed(() => {
  const title = pendingDelete.value?.title || '新对话'
  return `「${title}」及其中的消息会从本机删除，无法恢复。`
})

function preview(session) {
  const last = [...(session.messages ?? [])]
    .reverse()
    .find(
      (message) =>
        String(message.content ?? '').trim() ||
        (message.role === 'assistant' && message.error),
    )

  if (last?.role === 'assistant' && last.error && !String(last.content ?? '').trim()) {
    return snippet(last.error)
  }

  return snippet(last?.content ?? '')
}

function isStreaming(session) {
  return Boolean(props.streamingId) && session.id === props.streamingId
}

function meta(session) {
  const count = (session.messages ?? []).length
  if (isStreaming(session)) return `生成中 · ${count} 条消息`
  return `${relativeTime(session.updatedAt)} · ${count} 条消息`
}

function confirmDelete() {
  if (!pendingDelete.value) return
  emit('delete', pendingDelete.value.id)
  pendingDelete.value = null
}

function confirmClearAll() {
  emit('clear')
  confirmClear.value = false
}
</script>

<template>
  <div class="view">
    <header class="view__head">
      <button
        type="button"
        class="icon-btn icon-btn--sm"
        aria-label="返回上一页"
        @click="emit('back')"
      >
        <AppIcon name="back" />
      </button>
      <h2 class="view__title">历史记录</h2>
      <span class="head-spacer"></span>
      <button
        v-if="ordered.length"
        type="button"
        class="head-action"
        @click="confirmClear = true"
      >
        清空
      </button>
    </header>

    <div class="view__body">
      <div v-if="!ordered.length" class="empty">
        <span class="empty__badge">
          <AppIcon name="clock" :size="26" />
        </span>
        <h3 class="empty__title">还没有历史会话</h3>
        <p class="empty__text">发出第一条消息后，对话会自动保存在本机。</p>
        <button type="button" class="btn-ghost empty__cta" @click="emit('new-chat')">
          开始新对话
        </button>
      </div>

      <template v-else>
        <label class="history-search">
          <AppIcon name="search" :size="18" />
          <input
            v-model="query"
            type="search"
            placeholder="搜索会话"
            aria-label="搜索会话"
          />
        </label>

        <p class="history-count">
          {{ query.trim() ? `找到 ${filtered.length} 个会话` : `共 ${ordered.length} 个会话` }}
        </p>

        <div v-if="!filtered.length" class="empty empty--search">
          <span class="empty__badge">
            <AppIcon name="search" :size="24" />
          </span>
          <h3 class="empty__title">没有匹配的会话</h3>
          <p class="empty__text">换个关键词试试。</p>
          <button type="button" class="btn-ghost empty__cta" @click="query = ''">
            清空搜索
          </button>
        </div>

        <template v-else>
          <section
            v-for="group in grouped"
            :key="group.label"
            class="history-group"
          >
            <h3 class="history-group__label">{{ group.label }}</h3>

            <div class="session-list">
              <div
                v-for="session in group.sessions"
                :key="session.id"
                class="session"
                :class="{ 'is-current': session.id === currentId }"
              >
                <button
                  type="button"
                  class="session__main"
                  @click="emit('open', session.id)"
                >
                  <span class="session__title">{{ session.title || '新对话' }}</span>
                  <span class="session__meta">
                    <span
                      v-if="isStreaming(session)"
                      class="session__live-dot"
                      aria-hidden="true"
                    ></span>
                    {{ meta(session) }}
                  </span>
                  <span class="session__preview">{{ preview(session) }}</span>
                </button>
                <button
                  v-if="isStreaming(session)"
                  type="button"
                  class="session__stop"
                  aria-label="停止生成"
                  @click.stop="emit('stop')"
                >
                  <AppIcon name="stop" :size="18" />
                </button>
                <button
                  type="button"
                  class="session__delete"
                  aria-label="删除这个会话"
                  @click.stop="pendingDelete = session"
                >
                  <AppIcon name="trash" :size="18" />
                </button>
              </div>
            </div>
          </section>
        </template>
      </template>
    </div>

    <ConfirmDialog
      :open="Boolean(pendingDelete)"
      title="删除会话"
      :message="deleteMessage"
      confirm-text="删除"
      @confirm="confirmDelete"
      @cancel="pendingDelete = null"
    />

    <ConfirmDialog
      :open="confirmClear"
      title="清空所有对话"
      message="所有会话和消息都会从本机删除，此操作无法恢复。"
      confirm-text="清空"
      @confirm="confirmClearAll"
      @cancel="confirmClear = false"
    />
  </div>
</template>

<style scoped>
.head-spacer {
  flex: 1;
}

.head-action {
  min-height: 44px;
  padding: 8px 4px;
  color: var(--fog);
  line-height: 1.5;
  transition: color 0.16s ease;
}

.head-action:hover {
  color: var(--ink);
}

.history-search {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 52px;
  margin-bottom: 14px;
  padding: 0 18px;
  border: 1.5px solid var(--ink);
  border-radius: var(--radius);
  color: var(--fog);
}

.history-search input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--ink);
  font-size: var(--font-size);
}

.history-search input::-webkit-search-cancel-button {
  display: none;
}

.history-search:focus-within {
  box-shadow: 0 0 0 4px var(--mist);
}

.session__live-dot {
  width: 7px;
  height: 7px;
  display: inline-block;
  border-radius: 50%;
  background: var(--ink);
  vertical-align: 1px;
  animation: live-pulse 1.1s ease-in-out infinite;
}

@keyframes live-pulse {
  0%,
  100% {
    opacity: 0.25;
  }
  50% {
    opacity: 1;
  }
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding-top: 16vh;
  text-align: center;
}

.empty__badge {
  width: 78px;
  height: 78px;
  display: grid;
  place-items: center;
  border: 1.5px solid var(--ink);
  border-radius: var(--radius);
}

.empty__title {
  font-size: var(--font-size);
  font-weight: 600;
}

.empty__text {
  max-width: 300px;
  color: var(--fog);
  line-height: 1.7;
}

.empty__cta {
  margin-top: 10px;
}

.empty--search {
  padding-top: 8vh;
}

.history-count {
  margin: 2px 0 4px;
  color: var(--fog);
  line-height: 1.6;
}

.history-group {
  margin-top: 18px;
}

.history-group__label {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 0 10px;
  font-size: var(--font-size);
  font-weight: 600;
  line-height: 1.5;
}

.history-group__label::after {
  content: '';
  flex: 1;
  height: 1px;
  background: #ececec;
}

.session-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 4px;
}

.session {
  display: flex;
  align-items: stretch;
  border: 1.5px solid var(--ink);
  border-radius: var(--radius);
  background: var(--paper);
  transition: background-color 0.18s ease, box-shadow 0.18s ease;
}

.session:hover {
  background: #fafafa;
  box-shadow: 0 16px 30px -28px rgba(16, 16, 16, 0.5);
}

.session.is-current {
  background: var(--mist);
}

.session__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 0 16px 20px;
  text-align: left;
}

.session__title {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.session__meta {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--fog);
  line-height: 1.5;
}

.session__preview {
  color: var(--fog);
  line-height: 1.6;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  overflow-wrap: anywhere;
}

.session__delete {
  flex: 0 0 auto;
  align-self: center;
  width: 46px;
  height: 46px;
  margin: 0 12px 0 6px;
  display: grid;
  place-items: center;
  border-radius: var(--radius);
  color: var(--fog);
  transition: background-color 0.16s ease, color 0.16s ease;
}

.session__stop {
  flex: 0 0 auto;
  align-self: center;
  width: 46px;
  height: 46px;
  margin-left: 6px;
  display: grid;
  place-items: center;
  border-radius: var(--radius);
  background: var(--ink);
  color: var(--paper);
  transition: transform 0.16s ease;
}

.session__stop:active {
  transform: scale(0.94);
}

.session__delete:hover {
  background: var(--paper);
  color: var(--ink);
}
</style>
