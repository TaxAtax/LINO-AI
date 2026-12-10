<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import ChatMessage from './ChatMessage.vue'
import { chatDayLabel, dayKey } from '../lib/format'

const props = defineProps({
  session: { type: Object, required: true },
})

const emit = defineEmits(['copy', 'retry', 'regenerate', 'link'])

const scroller = ref(null)
const pinned = ref(true)

const messages = computed(() =>
  Array.isArray(props.session?.messages) ? props.session.messages : [],
)

const lastId = computed(() => messages.value[messages.value.length - 1]?.id ?? null)

const grouped = computed(() => {
  const groups = []

  for (const message of messages.value) {
    const key = dayKey(message.createdAt)
    let group = groups[groups.length - 1]

    if (!group || group.key !== key) {
      group = {
        key,
        label: chatDayLabel(message.createdAt),
        messages: [],
      }
      groups.push(group)
    }

    group.messages.push(message)
  }

  return groups
})

const userCount = computed(
  () => messages.value.filter((message) => message.role === 'user').length,
)

const tailLength = computed(() => {
  const last = messages.value[messages.value.length - 1]
  return last && last.role === 'assistant' ? String(last.content ?? '').length : 0
})

function isAtBottom() {
  const el = scroller.value
  if (!el) return true
  return el.scrollHeight - el.scrollTop - el.clientHeight < 80
}

function onScroll() {
  pinned.value = isAtBottom()
}

function scrollToBottom(behavior = 'auto') {
  const el = scroller.value
  if (!el) return
  el.scrollTo({ top: el.scrollHeight, behavior })
}

async function follow() {
  if (!pinned.value) return
  await nextTick()
  scrollToBottom()
}

watch(
  () => props.session?.id,
  async () => {
    pinned.value = true
    await nextTick()
    scrollToBottom()
  },
)

watch(userCount, async () => {
  pinned.value = true
  await nextTick()
  scrollToBottom('smooth')
})

watch(
  () => messages.value.length,
  follow,
)

watch(tailLength, follow)

onMounted(() => {
  scrollToBottom()
})

function onClick(event) {
  const anchor = event.target.closest('a')
  if (!anchor) return
  const href = anchor.getAttribute('href')
  if (!href) return
  event.preventDefault()
  emit('link', href)
}
</script>

<template>
  <div class="chat">
    <div ref="scroller" class="chat__scroll" @scroll="onScroll" @click="onClick">
      <div class="chat__list">
        <div
          v-for="group in grouped"
          :key="group.key"
          class="chat__group"
        >
          <div class="chat__day">
            <span class="chat__line" aria-hidden="true"></span>
            <span class="chat__day-label">{{ group.label }}</span>
            <span class="chat__line" aria-hidden="true"></span>
          </div>

          <ChatMessage
            v-for="message in group.messages"
            :key="message.id"
            :message="message"
            :last="message.id === lastId"
            @copy="emit('copy', $event)"
            @retry="emit('retry', $event)"
            @regenerate="emit('regenerate', $event)"
          />
        </div>
      </div>
    </div>

    <Transition name="fade">
      <button
        v-if="!pinned"
        type="button"
        class="chat__to-bottom"
        aria-label="回到底部"
        @click="scrollToBottom('smooth')"
      >
        <AppIcon name="arrow-down" :size="20" />
      </button>
    </Transition>
  </div>
</template>

<style scoped>
.chat {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding-top: 24px;
}

.chat::before {
  content: '';
  position: absolute;
  top: 24px;
  right: 0;
  left: 0;
  z-index: 1;
  height: 16px;
  background: linear-gradient(to bottom, var(--paper) 10%, transparent);
  pointer-events: none;
}

.chat::after {
  content: '';
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1;
  height: 18px;
  background: linear-gradient(to top, var(--paper), transparent);
  pointer-events: none;
}

.chat__scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 24px 18px 16px;
  scrollbar-width: none;
}

.chat__scroll::-webkit-scrollbar {
  display: none;
}

.chat__list {
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding: 6px 0 4px;
}

.chat__group {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.chat__day {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--fog);
  line-height: 1.5;
}

.chat__day-label {
  flex: 0 0 auto;
  letter-spacing: 0.02em;
}

.chat__line {
  flex: 1;
  height: 1px;
  background: #e6e6e6;
}

.chat__to-bottom {
  position: absolute;
  right: 18px;
  bottom: 12px;
  z-index: 3;
  width: 46px;
  height: 46px;
  display: grid;
  place-items: center;
  border: 1.5px solid var(--ink);
  border-radius: var(--radius);
  background: var(--paper);
  box-shadow: 0 14px 28px -20px rgba(16, 16, 16, 0.6), 0 8px 18px var(--mist);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(6px);
}
</style>
