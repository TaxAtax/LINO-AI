<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { relativeTime, snippet } from '../lib/format'

const props = defineProps({
  open: { type: Boolean, default: false },
  userName: { type: String, default: '某某' },
  storageLabel: { type: String, default: '应用内存储' },
  streaming: { type: Boolean, default: false },
  streamingId: { type: String, default: null },
  sessions: { type: Array, default: () => [] },
})

const emit = defineEmits(['close', 'select', 'stop', 'open-session'])

const drawer = ref(null)

const initial = computed(() => props.userName.trim().slice(0, 1) || 'A')

const recentSessions = computed(() =>
  [...props.sessions]
    .sort(
      (a, b) =>
        (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0),
    )
    .slice(0, 3),
)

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

  return snippet(last?.content ?? '') || '还没有消息'
}

function isStreaming(session) {
  return Boolean(props.streamingId) && session.id === props.streamingId
}

let swipeStart = null
let clearClickSuppression = null

function suppressNextClick() {
  clearClickSuppression?.()

  const handler = (event) => {
    event.preventDefault()
    event.stopPropagation()
    clearClickSuppression?.()
  }
  const timer = window.setTimeout(() => clearClickSuppression?.(), 400)

  clearClickSuppression = () => {
    window.removeEventListener('click', handler, true)
    window.clearTimeout(timer)
    clearClickSuppression = null
  }

  window.addEventListener('click', handler, true)
}

function onTouchStart(event) {
  swipeStart = null
  if (event.touches.length !== 1) return

  const touch = event.touches[0]
  swipeStart = { x: touch.clientX, y: touch.clientY, horizontal: false }
}

function onTouchMove(event) {
  if (!swipeStart || event.touches.length !== 1) return

  const touch = event.touches[0]
  const dx = touch.clientX - swipeStart.x
  const dy = touch.clientY - swipeStart.y

  if (dx < -9 && Math.abs(dx) > Math.abs(dy) * 1.15) {
    swipeStart.horizontal = true
  }
}

function onTouchEnd(event) {
  const start = swipeStart
  swipeStart = null
  if (!start) return

  const touch = event.changedTouches?.[0]
  if (!touch) return

  const dx = touch.clientX - start.x
  const dy = touch.clientY - start.y

  if (
    start.horizontal &&
    dx < -64 &&
    Math.abs(dx) > Math.abs(dy) * 1.35
  ) {
    suppressNextClick()
    emit('close')
  }
}

function cancelSwipe() {
  swipeStart = null
}

watch(
  () => props.open,
  async (open) => {
    if (!open) return
    await nextTick()
    drawer.value?.focus({ preventScroll: true })
  },
)
</script>

<template>
  <div
    class="drawer-layer"
    :class="{ 'is-open': open }"
    :inert="open ? undefined : true"
  >
    <div class="drawer-scrim" aria-hidden="true" @click="emit('close')"></div>

    <aside
      ref="drawer"
      class="drawer"
      role="dialog"
      aria-modal="true"
      aria-label="更多"
      tabindex="-1"
      @touchstart.passive="onTouchStart"
      @touchmove.passive="onTouchMove"
      @touchend.passive="onTouchEnd"
      @touchcancel.passive="cancelSwipe"
    >
      <div class="drawer__head">
        <button
          type="button"
          class="drawer__profile"
          @click="emit('select', 'profile')"
        >
          <span class="drawer__avatar" aria-hidden="true">{{ initial }}</span>
          <span class="drawer__identity">
            <span class="drawer__name">{{ userName }}</span>
            <span class="drawer__meta">本机用户</span>
          </span>
          <AppIcon class="drawer__profile-chevron" name="chevron" :size="18" />
        </button>

        <button
          type="button"
          class="icon-btn icon-btn--sm"
          aria-label="关闭菜单"
          @click="emit('close')"
        >
          <AppIcon name="close" :size="18" />
        </button>
      </div>

      <div class="drawer__divider" aria-hidden="true"></div>

      <section class="drawer__history">
        <button
          type="button"
          class="drawer__history-head"
          @click="emit('select', 'history')"
        >
          <span class="drawer__history-title">历史记录</span>
          <span class="drawer__history-count">{{ sessions.length }} 个会话</span>
          <AppIcon class="drawer__history-chevron" name="chevron" :size="18" />
        </button>

        <div v-if="recentSessions.length" class="drawer__history-list">
          <button
            v-for="session in recentSessions"
            :key="session.id"
            type="button"
            class="drawer__history-item"
            @click="emit('open-session', session.id)"
          >
            <span class="drawer__history-text">
              <span class="drawer__history-name">
                <span
                  v-if="isStreaming(session)"
                  class="drawer__history-dot"
                  aria-hidden="true"
                ></span>
                <span class="drawer__history-name-text">
                  {{ session.title || '新对话' }}
                </span>
              </span>
              <span class="drawer__history-preview">{{ preview(session) }}</span>
            </span>
            <span class="drawer__history-time">{{ relativeTime(session.updatedAt) }}</span>
          </button>
        </div>

        <p v-else class="drawer__history-empty">还没有历史会话</p>
      </section>

      <div class="drawer__footer">
        <div v-if="streaming" class="drawer__live">
          <span class="drawer__live-label">
            <span class="drawer__live-dot" aria-hidden="true"></span>
            正在生成回复
          </span>
          <button
            type="button"
            class="drawer__stop"
            @click="emit('stop')"
          >
            停止
          </button>
        </div>

        <div class="drawer__storage-row">
          <div class="drawer__note">
            <span class="drawer__storage">{{ storageLabel }}</span>
            <span>数据仅保存在本机</span>
          </div>

          <button
            type="button"
            class="icon-btn icon-btn--sm drawer__settings"
            aria-label="设置"
            @click="emit('select', 'settings')"
          >
            <AppIcon name="settings" :size="20" />
          </button>
        </div>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.drawer-layer {
  position: absolute;
  inset: 0;
  z-index: 50;
  pointer-events: none;
  visibility: hidden;
  transition: visibility 0s linear 0.34s;
}

.drawer-layer.is-open {
  visibility: visible;
  transition-delay: 0s;
}

.drawer-layer.is-open {
  pointer-events: auto;
}

.drawer-scrim {
  position: absolute;
  inset: 0;
  background: rgba(16, 16, 16, 0.3);
  opacity: 0;
  transition: opacity 0.3s ease;
  -webkit-backdrop-filter: blur(2px);
  backdrop-filter: blur(2px);
}

.drawer-layer.is-open .drawer-scrim {
  opacity: 1;
}

.drawer {
  position: absolute;
  inset: 0 auto 0 0;
  width: min(82%, 330px);
  display: flex;
  flex-direction: column;
  padding: calc(env(safe-area-inset-top) + 24px) 18px
    calc(env(safe-area-inset-bottom) + 24px);
  border-radius: 0 var(--radius) var(--radius) 0;
  background: var(--paper);
  box-shadow: 40px 0 60px -40px rgba(16, 16, 16, 0.5);
  transform: translateX(-102%);
  transition: transform 0.34s cubic-bezier(0.32, 0.72, 0, 1);
  outline: none;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
}

.drawer::-webkit-scrollbar {
  display: none;
}

.drawer-layer.is-open .drawer {
  transform: none;
}

.drawer__head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 2px 16px;
}

.drawer__profile {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px;
  border-radius: var(--radius);
  text-align: left;
  transition: background-color 0.18s ease;
}

.drawer__profile:hover {
  background: var(--mist);
}

.drawer__profile-chevron {
  margin-left: auto;
  flex: 0 0 auto;
  color: var(--fog);
}

.drawer__avatar {
  width: 50px;
  height: 50px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border-radius: var(--radius);
  background: var(--ink);
  color: var(--paper);
  font-weight: 600;
  box-shadow: 0 14px 26px -20px rgba(16, 16, 16, 0.7);
}

.drawer__identity {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.drawer__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}

.drawer__meta {
  color: var(--fog);
  white-space: nowrap;
}

.drawer__divider {
  height: 1px;
  margin: 0 4px 18px;
  background: #ececec;
}

.drawer__history {
  padding: 10px 8px 8px;
  border-radius: var(--radius);
  background: var(--mist);
}

.drawer__history-head {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 8px 10px;
  border-radius: 24px;
  text-align: left;
}

.drawer__history-title {
  flex: 1;
  font-weight: 600;
}

.drawer__history-count {
  flex: 0 0 auto;
  color: var(--fog);
  white-space: nowrap;
}

.drawer__history-chevron {
  flex: 0 0 auto;
  color: var(--fog);
}

.drawer__history-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.drawer__history-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 8px;
  border-radius: 24px;
  text-align: left;
  transition: background-color 0.18s ease;
}

.drawer__history-item:hover {
  background: var(--paper);
}

.drawer__history-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.drawer__history-name {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.drawer__history-name-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}

.drawer__history-dot {
  width: 7px;
  height: 7px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: var(--ink);
  animation: live-pulse 1.1s ease-in-out infinite;
}

.drawer__history-preview {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--fog);
}

.drawer__history-time {
  flex: 0 0 auto;
  color: var(--fog);
  white-space: nowrap;
}

.drawer__history-empty {
  padding: 8px 8px 10px;
  color: var(--fog);
  line-height: 1.6;
}

.drawer__footer {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 0 4px;
}

.drawer__live {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 9px 9px 14px;
  border-radius: var(--radius);
  background: var(--mist);
}

.drawer__live-label {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.drawer__live-dot {
  width: 7px;
  height: 7px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: var(--ink);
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

.drawer__stop {
  flex: 0 0 auto;
  min-height: 44px;
  padding: 0 16px;
  border-radius: var(--radius);
  background: var(--ink);
  color: var(--paper);
  line-height: 1.4;
}

.drawer__storage-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}

.drawer__note {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 0 2px;
  color: var(--fog);
  line-height: 1.6;
}

.drawer__storage {
  color: var(--ink);
  font-weight: 600;
}

.drawer__settings {
  flex: 0 0 auto;
  background: var(--paper);
  box-shadow: 0 10px 20px -16px rgba(16, 16, 16, 0.6);
}

@media (max-width: 380px) {
  .drawer__profile {
    gap: 10px;
  }

  .drawer__profile-chevron {
    display: none;
  }

  .drawer__live {
    flex-direction: column;
    align-items: stretch;
  }

  .drawer__stop {
    width: 100%;
  }
}
</style>
