<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { FILE_ACCEPT, prepareFiles } from '../lib/attachments'

const props = defineProps({
  modelValue: { type: String, default: '' },
  streaming: { type: Boolean, default: false },
  attachments: { type: Array, default: () => [] },
})

const emit = defineEmits([
  'update:modelValue',
  'send',
  'stop',
  'attach',
  'remove-attachment',
  'attach-error',
])

const input = ref(null)
const fileInput = ref(null)
const canSend = computed(
  () =>
    !props.streaming &&
    (props.modelValue.trim().length > 0 || props.attachments.length > 0),
)

function resize() {
  const node = input.value
  if (!node) return
  node.style.height = 'auto'
  node.style.height = `${Math.min(Math.max(node.scrollHeight, 44), 132)}px`
}

function onInput(event) {
  emit('update:modelValue', event.target.value)
  resize()
}

function submit() {
  if (!canSend.value) return
  emit('send', props.modelValue.trim())
}

async function onFiles(event) {
  const files = [...(event.target.files ?? [])]
  event.target.value = ''
  if (!files.length) return

  const result = await prepareFiles(files, props.attachments.length)
  if (result.attachments.length) emit('attach', result.attachments)
  if (result.errors.length) emit('attach-error', result.errors[0])
}

function focus() {
  input.value?.focus()
}

watch(
  () => props.modelValue,
  () => nextTick(resize),
)

onMounted(resize)

defineExpose({ focus })
</script>

<template>
  <div class="composer">
    <div v-if="attachments.length" class="composer__files">
      <div
        v-for="attachment in attachments"
        :key="attachment.id"
        class="composer__file"
        :class="`composer__file--${attachment.kind}`"
        :title="attachment.name"
      >
        <img
          v-if="attachment.kind === 'image'"
          :src="attachment.dataUrl"
          :alt="attachment.name"
        />
        <template v-else>
          <AppIcon name="file" :size="18" />
          <span class="composer__file-name">{{ attachment.name }}</span>
        </template>
        <button
          type="button"
          class="composer__file-remove"
          :aria-label="`移除 ${attachment.name}`"
          @click="emit('remove-attachment', attachment.id)"
        >
          <AppIcon name="close" :size="12" />
        </button>
      </div>
    </div>

    <div class="composer__box" :class="{ 'is-streaming': streaming }">
      <span v-if="streaming" class="composer__pulse" aria-hidden="true"></span>

      <button
        type="button"
        class="composer__attach"
        aria-label="添加图片或文本文件"
        @click="fileInput?.click()"
      >
        <AppIcon name="paperclip" :size="20" />
      </button>

      <textarea
        ref="input"
        class="composer__input"
        rows="1"
        :value="modelValue"
        enterkeyhint="enter"
        :placeholder="streaming ? '正在生成回复…' : '有什么想说的…'"
        aria-label="消息输入"
        @input="onInput"
      ></textarea>

      <button
        v-if="streaming"
        type="button"
        class="composer__send is-stop"
        aria-label="暂停生成"
        @click="emit('stop')"
      >
        <AppIcon name="stop" :size="20" />
      </button>

      <button
        v-else
        type="button"
        class="composer__send"
        :class="{ 'is-ready': canSend }"
        :disabled="!canSend"
        :aria-label="canSend ? '发送消息' : '输入内容或添加附件后可发送'"
        @click="submit"
      >
        <AppIcon name="send" :size="22" />
      </button>
    </div>

    <input
      ref="fileInput"
      class="composer__file-input"
      type="file"
      multiple
      :accept="FILE_ACCEPT"
      @change="onFiles"
    />
  </div>
</template>

<style scoped>
.composer {
  padding: 8px 16px calc(env(safe-area-inset-bottom) + 16px);
}

.composer__files {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding: 0 2px 8px;
  scrollbar-width: none;
}

.composer__files::-webkit-scrollbar {
  display: none;
}

.composer__file {
  position: relative;
  flex: 0 0 auto;
}

.composer__file--image {
  width: 56px;
  height: 56px;
  overflow: hidden;
  border-radius: 18px;
  border: 1.5px solid var(--ink);
  background: var(--mist);
}

.composer__file--image img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.composer__file--text {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 210px;
  height: 52px;
  padding: 0 34px 0 12px;
  border: 1.5px solid var(--ink);
  border-radius: 20px;
  background: var(--paper);
  color: var(--ink);
}

.composer__file-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.composer__file-remove {
  position: absolute;
  top: 3px;
  right: 3px;
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--ink);
  color: var(--paper);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
}

.composer__attach {
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border-radius: var(--radius);
  color: rgba(255, 255, 255, 0.68);
  transition: background-color 0.18s ease, color 0.18s ease;
}

.composer__attach:hover {
  background: rgba(255, 255, 255, 0.12);
  color: var(--paper);
}

.composer__file-input {
  display: none;
}

.composer__box {
  position: relative;
  display: flex;
  align-items: flex-end;
  gap: 10px;
  min-height: 76px;
  padding: 16px 16px 16px 22px;
  border-radius: var(--radius);
  background: var(--ink);
  box-shadow: 0 26px 50px -30px rgba(16, 16, 16, 0.75), 0 16px 34px var(--mist);
  transition: box-shadow 0.2s ease;
}

.composer__box:focus-within {
  box-shadow: 0 0 0 4px var(--mist), 0 26px 50px -30px rgba(16, 16, 16, 0.75);
}

.composer__box.is-streaming {
  box-shadow: 0 0 0 4px var(--mist), 0 26px 50px -30px rgba(16, 16, 16, 0.75);
}

.composer__pulse {
  position: absolute;
  top: 8px;
  left: 22px;
  right: 22px;
  height: 2px;
  overflow: hidden;
  border-radius: 2px;
}

.composer__pulse::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  width: 38%;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.5);
  animation: composer-pulse 1.5s ease-in-out infinite;
}

@keyframes composer-pulse {
  0% {
    left: -38%;
  }
  100% {
    left: 100%;
  }
}

.composer__input {
  display: block;
  flex: 1 1 auto;
  min-width: 0;
  height: 44px;
  max-height: 132px;
  padding: 8px 0;
  border: 0;
  outline: none;
  resize: none;
  background: transparent;
  color: var(--paper);
  font-size: var(--font-size);
  line-height: 1.55;
  caret-color: var(--paper);
  transition: height 0.12s ease;
}

.composer__input::placeholder {
  color: rgba(255, 255, 255, 0.5);
}

.composer__send {
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border-radius: var(--radius);
  background: rgba(255, 255, 255, 0.14);
  color: rgba(255, 255, 255, 0.5);
  transition: background-color 0.18s ease, color 0.18s ease,
    transform 0.18s ease, box-shadow 0.18s ease;
}

.composer__send.is-ready {
  background: var(--paper);
  color: var(--ink);
  box-shadow: 0 10px 22px -14px rgba(0, 0, 0, 0.9);
}

.composer__send.is-ready:active {
  transform: scale(0.92);
}

.composer__send.is-stop {
  background: var(--paper);
  color: var(--ink);
  box-shadow: 0 10px 22px -14px rgba(0, 0, 0, 0.9);
}

.composer__send.is-stop:active {
  transform: scale(0.94);
}

.composer__send:disabled {
  cursor: default;
}

@media (max-height: 520px) {
  .composer {
    padding: 6px 14px calc(env(safe-area-inset-bottom) + 10px);
  }

  .composer__box {
    min-height: 68px;
    padding: 12px 14px 12px 18px;
    gap: 8px;
  }

  .composer__attach {
    width: 44px;
    height: 44px;
  }

  .composer__files {
    gap: 8px;
    padding-bottom: 6px;
  }

  .composer__pulse {
    top: 6px;
    left: 18px;
    right: 18px;
  }

  .composer__input {
    height: 44px;
    max-height: 88px;
    padding: 8px 0;
  }
}
</style>
