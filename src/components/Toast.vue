<script setup>
import AppIcon from './AppIcon.vue'

defineProps({
  visible: { type: Boolean, default: false },
  message: { type: String, default: '' },
  actionLabel: { type: String, default: '' },
  bottomOffset: { type: Number, default: null },
})

const emit = defineEmits(['action', 'close'])
</script>

<template>
  <Transition name="toast">
    <div
      v-if="visible"
      class="toast"
      role="status"
      aria-live="polite"
      :style="bottomOffset != null ? { bottom: `${bottomOffset}px` } : undefined"
    >
      <span class="toast__message">{{ message }}</span>
      <button
        v-if="actionLabel"
        type="button"
        class="toast__action"
        @click="emit('action')"
      >
        {{ actionLabel }}
      </button>
      <button
        type="button"
        class="toast__close"
        aria-label="关闭提示"
        @click="emit('close')"
      >
        <AppIcon name="close" :size="16" />
      </button>
    </div>
  </Transition>
</template>

<style scoped>
.toast {
  position: absolute;
  left: 50%;
  bottom: calc(env(safe-area-inset-bottom) + 158px);
  z-index: 70;
  display: flex;
  align-items: center;
  gap: 10px;
  width: max-content;
  max-width: calc(100% - 44px);
  padding: 8px 10px 8px 18px;
  border: 1.5px solid var(--ink);
  border-radius: var(--radius);
  background: var(--paper);
  color: var(--ink);
  line-height: 1.5;
  text-align: left;
  box-shadow: 0 20px 40px -26px rgba(16, 16, 16, 0.45), 0 10px 24px var(--mist);
  transform: translateX(-50%);
}

.toast__message {
  flex: 1;
  min-width: 0;
}

.toast__action {
  flex: 0 0 auto;
  min-height: 44px;
  padding: 0 4px;
  display: inline-flex;
  align-items: center;
  color: var(--ink);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.toast__close {
  width: 44px;
  height: 44px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border-radius: var(--radius);
  color: var(--ink);
  transition: background-color 0.16s ease;
}

.toast__close:hover {
  background: var(--mist);
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.2s ease, transform 0.22s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 10px);
}
</style>
