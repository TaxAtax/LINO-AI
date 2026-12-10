<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { copyText } from '../lib/native'
import { formatFileSize } from '../lib/attachments'
import { renderMarkdown } from '../lib/markdown'

const props = defineProps({
  message: { type: Object, required: true },
  last: { type: Boolean, default: false },
})

const emit = defineEmits(['copy', 'retry', 'regenerate'])

const isAssistant = computed(() => props.message.role === 'assistant')
const isStreaming = computed(() => props.message.status === 'streaming')
const content = computed(() => String(props.message.content ?? ''))
const hasContent = computed(() => content.value.trim().length > 0)
const canRegenerate = computed(
  () =>
    props.last &&
    !isStreaming.value &&
    hasContent.value &&
    props.message.status !== 'error',
)

const renderedHtml = ref('')
let renderTimer = null
let lastRenderAt = 0

function renderNow() {
  lastRenderAt = Date.now()
  renderedHtml.value = hasContent.value ? renderMarkdown(content.value) : ''
}

function scheduleRender() {
  if (!isAssistant.value || !hasContent.value) {
    window.clearTimeout(renderTimer)
    renderedHtml.value = ''
    return
  }

  if (!isStreaming.value) {
    window.clearTimeout(renderTimer)
    renderNow()
    return
  }

  const wait = Math.max(0, 90 - (Date.now() - lastRenderAt))
  window.clearTimeout(renderTimer)
  renderTimer = window.setTimeout(renderNow, wait)
}

watch([content, isAssistant, isStreaming], scheduleRender, { immediate: true })

onBeforeUnmount(() => {
  window.clearTimeout(renderTimer)
})

async function onMarkdownClick(event) {
  const button = event.target.closest('[data-code-copy]')
  if (!button) return

  const block = button.closest('.code-block')
  const code = block?.querySelector('code')?.textContent ?? ''
  if (!code) return

  const ok = await copyText(code)
  button.textContent = ok ? '已复制' : '复制失败'

  window.setTimeout(() => {
    if (button.isConnected) button.textContent = '复制'
  }, 1600)
}
</script>

<template>
  <article class="message" :class="isAssistant ? 'message--assistant' : 'message--user'">
    <div class="message__bubble">
      <template v-if="isAssistant">
        <div
          v-if="isStreaming && !hasContent"
          class="message__typing"
          aria-label="正在生成回复"
        >
          <span></span>
          <span></span>
          <span></span>
        </div>
        <div
          v-else-if="hasContent"
          class="message__markdown"
          :class="{ 'is-streaming': isStreaming }"
          @click="onMarkdownClick"
          v-html="renderedHtml"
        ></div>

        <p v-if="message.status === 'error'" class="message__error">
          <AppIcon name="alert" :size="18" />
          <span>{{ message.error || '生成失败' }}</span>
        </p>
        <p v-if="message.status === 'stopped'" class="message__note">已停止生成</p>
      </template>

      <template v-else>
        <div v-if="message.attachments?.length" class="message__attachments">
          <template v-for="attachment in message.attachments" :key="attachment.id">
            <figure
              v-if="attachment.kind === 'image'"
              class="message__attachment-image"
            >
              <img :src="attachment.dataUrl" :alt="attachment.name" />
            </figure>
            <div v-else class="message__file" :title="attachment.name">
              <AppIcon name="file" :size="18" />
              <span class="message__file-name">{{ attachment.name }}</span>
              <span class="message__file-size">
                {{ formatFileSize(attachment.size) }}
              </span>
            </div>
          </template>
        </div>
        <p v-if="content" class="message__plain">{{ content }}</p>
      </template>
    </div>
    <div
      v-if="isAssistant && !isStreaming && (hasContent || message.status === 'error')"
      class="message__actions"
    >
      <button
        v-if="hasContent"
        type="button"
        class="message__action"
        @click="emit('copy', message)"
      >
        <AppIcon name="copy" :size="17" />
        复制
      </button>
      <button
        v-if="canRegenerate"
        type="button"
        class="message__action"
        @click="emit('regenerate', message.id)"
      >
        <AppIcon name="refresh" :size="17" />
        重新生成
      </button>
      <button
        v-if="message.status === 'error'"
        type="button"
        class="message__action"
        @click="emit('retry', message.id)"
      >
        <AppIcon name="refresh" :size="17" />
        重试
      </button>
    </div>
  </article>
</template>

<style scoped>
.message {
  display: flex;
  flex-direction: column;
  gap: 8px;
  animation: message-in 0.32s cubic-bezier(0.32, 0.72, 0, 1) both;
}

@keyframes message-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.message--user {
  align-items: flex-end;
}

.message--assistant {
  align-items: flex-start;
}

.message__bubble {
  max-width: 86%;
  padding: 14px 18px;
  border-radius: var(--radius);
  font-size: var(--font-size);
  line-height: 1.7;
}

.message--user .message__bubble {
  max-width: 82%;
  background: var(--ink);
  color: var(--paper);
  box-shadow: 0 18px 34px -26px rgba(16, 16, 16, 0.75);
}

.message__attachments {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.message__attachment-image {
  flex: 1 1 120px;
  max-width: 100%;
  margin: 0;
  overflow: hidden;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.08);
}

.message__attachment-image img {
  display: block;
  width: 100%;
  max-height: 220px;
  object-fit: cover;
}

.message__file {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  padding: 8px 12px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 20px;
}

.message__file-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.message__file-size {
  flex: 0 0 auto;
  color: rgba(255, 255, 255, 0.6);
}

.message__attachments + .message__plain {
  margin-top: 8px;
}

.message--assistant .message__bubble {
  width: 100%;
  max-width: 100%;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

.message__plain {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.message__markdown.is-streaming :deep(> *:last-child:not(pre):not(.code-block))::after {
  content: '';
  display: inline-block;
  width: 3px;
  height: 1.05em;
  margin-left: 3px;
  vertical-align: -0.12em;
  border-radius: 2px;
  background: var(--ink);
  animation: caret-blink 1s steps(1, end) infinite;
}

@keyframes caret-blink {
  0%,
  49% {
    opacity: 1;
  }
  50%,
  100% {
    opacity: 0;
  }
}

.message__typing {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 2px;
}

.message__typing span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ink);
  animation: typing-dot 1.1s ease-in-out infinite;
}

.message__typing span:nth-child(2) {
  animation-delay: 0.16s;
}

.message__typing span:nth-child(3) {
  animation-delay: 0.32s;
}

@keyframes typing-dot {
  0%,
  70%,
  100% {
    opacity: 0.22;
    transform: translateY(0);
  }
  35% {
    opacity: 1;
    transform: translateY(-3px);
  }
}

.message__markdown {
  overflow-wrap: anywhere;
}

.message__markdown :deep(> *:first-child) {
  margin-top: 0;
}

.message__markdown :deep(> *:last-child) {
  margin-bottom: 0;
}

.message__markdown :deep(p) {
  margin: 0 0 10px;
}

.message__markdown :deep(h1),
.message__markdown :deep(h2),
.message__markdown :deep(h3),
.message__markdown :deep(h4),
.message__markdown :deep(h5),
.message__markdown :deep(h6) {
  margin: 14px 0 8px;
  font-size: var(--font-size);
  font-weight: 700;
  line-height: 1.5;
}

.message__markdown :deep(ul),
.message__markdown :deep(ol) {
  margin: 0 0 10px;
  padding-left: 22px;
}

.message__markdown :deep(li) {
  margin: 4px 0;
}

.message__markdown :deep(a) {
  color: var(--ink);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.message__markdown :deep(code) {
  padding: 2px 8px;
  border-radius: var(--radius);
  background: var(--mist);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 14px;
  line-height: 1.6;
}

.message__markdown :deep(.code-block) {
  margin: 14px 0;
  border-radius: var(--radius);
  background: var(--mist);
  overflow: hidden;
}

.message__markdown :deep(.code-block__head) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 16px;
  border-bottom: 1px solid rgba(16, 16, 16, 0.1);
  color: var(--fog);
}

.message__markdown :deep(.code-block__lang) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.message__markdown :deep(.code-block__copy) {
  flex: 0 0 auto;
  min-height: 44px;
  padding: 0 14px;
  display: inline-flex;
  align-items: center;
  border: 1.5px solid rgba(16, 16, 16, 0.22);
  border-radius: var(--radius);
  background: var(--paper);
  color: var(--ink);
  line-height: 1.4;
  transition: background-color 0.16s ease, border-color 0.16s ease;
}

.message__markdown :deep(.code-block__copy:hover) {
  background: var(--paper);
  border-color: var(--ink);
}

.message__markdown :deep(.code-block pre) {
  margin: 0;
  padding: 14px 16px 16px;
  border-radius: 0;
  background: transparent;
  color: var(--ink);
  overflow-x: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(16, 16, 16, 0.22) transparent;
}

.message__markdown :deep(.code-block pre code) {
  display: block;
  padding: 0;
  border-radius: 0;
  background: transparent;
  color: inherit;
  white-space: pre;
  overflow-wrap: normal;
  word-break: normal;
  tab-size: 2;
}

.message__markdown :deep(.hljs-comment),
.message__markdown :deep(.hljs-quote) {
  color: #7b7b7b;
  font-style: italic;
}

.message__markdown :deep(.hljs-keyword),
.message__markdown :deep(.hljs-selector-tag),
.message__markdown :deep(.hljs-literal),
.message__markdown :deep(.hljs-doctag) {
  color: #a33a2b;
}

.message__markdown :deep(.hljs-string),
.message__markdown :deep(.hljs-regexp),
.message__markdown :deep(.hljs-addition),
.message__markdown :deep(.hljs-attribute) {
  color: #2f6b4a;
}

.message__markdown :deep(.hljs-number),
.message__markdown :deep(.hljs-symbol),
.message__markdown :deep(.hljs-bullet) {
  color: #8a5a1f;
}

.message__markdown :deep(.hljs-title),
.message__markdown :deep(.hljs-name),
.message__markdown :deep(.hljs-selector-id),
.message__markdown :deep(.hljs-selector-class) {
  color: #2d5f8f;
}

.message__markdown :deep(.hljs-type),
.message__markdown :deep(.hljs-built_in),
.message__markdown :deep(.hljs-class .hljs-title) {
  color: #6a3f8f;
}

.message__markdown :deep(.hljs-tag),
.message__markdown :deep(.hljs-attr),
.message__markdown :deep(.hljs-property),
.message__markdown :deep(.hljs-meta),
.message__markdown :deep(.hljs-punctuation),
.message__markdown :deep(.hljs-operator) {
  color: #5f5f5f;
}

.message__markdown :deep(.hljs-deletion) {
  color: var(--alert);
}

.message__markdown :deep(.hljs-emphasis) {
  font-style: italic;
}

.message__markdown :deep(.hljs-strong) {
  font-weight: 700;
}

.message__markdown :deep(.code-block pre)::-webkit-scrollbar {
  height: 4px;
}

.message__markdown :deep(.code-block pre)::-webkit-scrollbar-thumb {
  border-radius: 4px;
  background: rgba(16, 16, 16, 0.22);
}

.message__markdown :deep(pre) {
  margin: 14px 0;
  padding: 16px;
  border-radius: var(--radius);
  background: var(--mist);
  color: var(--ink);
  overflow-x: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(16, 16, 16, 0.22) transparent;
}

.message__markdown :deep(pre)::-webkit-scrollbar {
  height: 4px;
}

.message__markdown :deep(pre code) {
  padding: 0;
  background: transparent;
  color: inherit;
  line-height: 1.6;
  white-space: pre;
}

.message__markdown :deep(blockquote) {
  margin: 10px 0;
  padding-left: 14px;
  border-left: 3px solid var(--ink);
  color: var(--fog);
}

.message__markdown :deep(table) {
  display: block;
  width: 100%;
  margin: 12px 0;
  border-collapse: collapse;
  overflow-x: auto;
}

.message__markdown :deep(th),
.message__markdown :deep(td) {
  padding: 8px 10px;
  border: 1px solid #dcdcdc;
  text-align: left;
}

.message__markdown :deep(th) {
  background: var(--mist);
}

.message__markdown :deep(hr) {
  margin: 16px 0;
  border: 0;
  border-top: 1px solid #dcdcdc;
}

.message__markdown :deep(img) {
  max-width: 100%;
  border-radius: var(--radius);
}

.message__error {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 10px 0 0;
  padding: 10px 14px;
  border-radius: var(--radius);
  background: var(--mist);
  color: var(--alert);
  line-height: 1.6;
}

.message__error svg {
  flex: 0 0 auto;
  margin-top: 3px;
}

.message__note {
  margin: 8px 0 0;
  color: var(--fog);
  line-height: 1.5;
}

.message__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 0 2px;
}

.message__action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 12px;
  border-radius: var(--radius);
  color: var(--fog);
  line-height: 1.5;
  transition: color 0.16s ease, background-color 0.16s ease;
}

.message__action:hover {
  background: var(--mist);
  color: var(--ink);
}

@media (prefers-reduced-motion: reduce) {
  .message {
    animation: none;
  }

  .message__markdown.is-streaming :deep(> *:last-child)::after,
  .message__typing span {
    animation: none;
  }
}
</style>
