<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, default: '确认操作' },
  message: { type: String, default: '' },
  confirmText: { type: String, default: '确认' },
  cancelText: { type: String, default: '取消' },
  inline: { type: Boolean, default: false },
})

const emit = defineEmits(['confirm', 'cancel'])

const cancelButton = ref(null)
const card = ref(null)

function focusableButtons() {
  if (!card.value) return []
  return [...card.value.querySelectorAll('button')].filter(
    (button) => !button.disabled,
  )
}

function onKeydown(event) {
  if (!props.open) return

  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    emit('cancel')
    return
  }

  if (event.key !== 'Tab') return

  const buttons = focusableButtons()
  if (!buttons.length) return

  const first = buttons[0]
  const last = buttons[buttons.length - 1]
  const active = document.activeElement

  if (!card.value?.contains(active)) {
    event.preventDefault()
    first.focus()
    return
  }

  if (event.shiftKey && active === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first.focus()
  }
}

function onSystemBack(event) {
  if (!props.open) return
  event.preventDefault()
  emit('cancel')
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      document.addEventListener('keydown', onKeydown, true)
      await nextTick()
      cancelButton.value?.focus()
    } else {
      document.removeEventListener('keydown', onKeydown, true)
    }
  },
)

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown, true)
  document.removeEventListener('app:back', onSystemBack, true)
})

onMounted(() => {
  document.addEventListener('app:back', onSystemBack, true)
})
</script>

<template>
  <Teleport to=".phone" :disabled="inline">
    <Transition name="dialog">
      <div v-if="open" class="dialog">
        <div class="dialog__scrim" @click="emit('cancel')"></div>
        <div
          ref="card"
          class="dialog__card"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
        >
          <h3 class="dialog__title">{{ title }}</h3>
          <p class="dialog__text">{{ message }}</p>
          <div class="dialog__actions">
            <button
              ref="cancelButton"
              type="button"
              class="btn-ghost dialog__button"
              @click="emit('cancel')"
            >
              {{ cancelText }}
            </button>
            <button
              type="button"
              class="btn-primary dialog__button"
              @click="emit('confirm')"
            >
              {{ confirmText }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.dialog {
  position: absolute;
  inset: 0;
  z-index: 95;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.dialog__scrim {
  position: absolute;
  inset: 0;
  background: rgba(16, 16, 16, 0.35);
  -webkit-backdrop-filter: blur(3px);
  backdrop-filter: blur(3px);
}

.dialog__card {
  position: relative;
  width: 100%;
  max-width: 340px;
  padding: 26px 24px 24px;
  border: 1.5px solid var(--ink);
  border-radius: var(--radius);
  background: var(--paper);
  box-shadow: 0 30px 60px -30px rgba(16, 16, 16, 0.6);
}

.dialog__title {
  font-size: var(--font-size);
  font-weight: 600;
}

.dialog__text {
  margin-top: 12px;
  color: var(--fog);
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.dialog__actions {
  display: flex;
  gap: 12px;
  margin-top: 24px;
}

.dialog__button {
  flex: 1;
  min-width: 0;
  padding: 0 16px;
}

@media (max-width: 340px) {
  .dialog__actions {
    flex-direction: column;
    gap: 10px;
  }
}

.dialog__button:focus-visible {
  outline: none;
  box-shadow: inset 0 0 0 2px var(--ink);
}

.dialog__button.btn-primary:focus-visible {
  box-shadow: inset 0 0 0 2px var(--paper);
}

.dialog-enter-active,
.dialog-leave-active {
  transition: opacity 0.2s ease;
}

.dialog-enter-active .dialog__card,
.dialog-leave-active .dialog__card {
  transition: transform 0.24s cubic-bezier(0.32, 0.72, 0, 1);
}

.dialog-enter-from,
.dialog-leave-to {
  opacity: 0;
}

.dialog-enter-from .dialog__card,
.dialog-leave-to .dialog__card {
  transform: translateY(14px) scale(0.98);
}
</style>
