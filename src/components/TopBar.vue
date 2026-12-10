<script setup>
import { ref } from 'vue'
import AppIcon from './AppIcon.vue'

defineProps({
  title: { type: String, default: 'LINO' },
})

defineEmits(['menu', 'new-chat'])

const menuButton = ref(null)

defineExpose({
  focusMenu: () => menuButton.value?.focus(),
})
</script>

<template>
  <header class="topbar">
    <button
      ref="menuButton"
      type="button"
      class="icon-btn icon-btn--sm topbar__menu"
      aria-label="打开菜单"
      aria-haspopup="dialog"
      @click="$emit('menu')"
    >
      <AppIcon name="menu" />
    </button>

    <span class="topbar__title">{{ title }}</span>

    <button
      type="button"
      class="icon-btn icon-btn--sm icon-btn--primary topbar__new"
      aria-label="开启新对话"
      @click="$emit('new-chat')"
    >
      <AppIcon name="plus" />
    </button>
  </header>
</template>

<style scoped>
.topbar {
  display: grid;
  grid-template-columns: 46px minmax(0, 1fr) 46px;
  align-items: center;
  gap: 10px;
  padding: calc(env(safe-area-inset-top) + 16px) 20px 0;
}

.topbar__title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: center;
  font-weight: 600;
  letter-spacing: 0.02em;
}

@media (max-height: 520px) {
  .topbar {
    padding-top: calc(env(safe-area-inset-top) + 14px);
  }
}
</style>
