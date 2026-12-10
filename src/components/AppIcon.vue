<script setup>
defineProps({
  name: { type: String, required: true },
  size: { type: Number, default: 22 },
})
</script>

<template>
  <svg
    class="app-icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <g v-if="name === 'menu'">
      <path d="M4 7.25h16" />
      <path d="M4 12h11.5" />
      <path d="M4 16.75h7" />
    </g>
    <g v-else-if="name === 'plus'">
      <path d="M12 5.5v13" />
      <path d="M5.5 12h13" />
    </g>
    <g v-else-if="name === 'close'">
      <path d="M6.5 6.5l11 11" />
      <path d="M17.5 6.5l-11 11" />
    </g>
    <g v-else-if="name === 'chevron'">
      <path d="M9.5 5.5L16 12l-6.5 6.5" />
    </g>
    <g v-else-if="name === 'clock'">
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 7.25v5.1l3.4 2" />
    </g>
    <g v-else-if="name === 'user'">
      <circle cx="12" cy="8.4" r="3.5" />
      <path d="M5.4 19.6c1.1-3.5 3.6-5.3 6.6-5.3s5.5 1.8 6.6 5.3" />
    </g>
    <g v-else-if="name === 'settings'">
      <path d="M4 8h7.5" />
      <path d="M17.5 8h2.5" />
      <circle cx="14.5" cy="8" r="2.1" />
      <path d="M4 16h2.5" />
      <path d="M12 16h8" />
      <circle cx="8.5" cy="16" r="2.1" />
    </g>
    <g v-else-if="name === 'back'">
      <path d="M19 12H5.5" />
      <path d="M11 18.5L4.5 12l6.5-6.5" />
    </g>
    <g v-else-if="name === 'send'">
      <path d="M12 19V5.5" />
      <path d="M6.2 11.3L12 5.5l5.8 5.8" />
    </g>
    <g v-else-if="name === 'stop'">
      <path d="M9.2 7.5v9" stroke-width="2.6" />
      <path d="M14.8 7.5v9" stroke-width="2.6" />
    </g>
    <g v-else-if="name === 'trash'">
      <path d="M4.5 7h15" />
      <path d="M9.5 7V4.8h5V7" />
      <path d="M6.6 7l.9 12.2h9l.9-12.2" />
      <path d="M10.3 11v4.6" />
      <path d="M13.7 11v4.6" />
    </g>
    <g v-else-if="name === 'copy'">
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
      <path d="M15.5 5.5h-9a2 2 0 0 0-2 2v9" />
    </g>
    <g v-else-if="name === 'refresh'">
      <path d="M20 12a8 8 0 1 1-2.4-5.7" />
      <path d="M20 4.5V10h-5.5" />
    </g>
    <g v-else-if="name === 'download'">
      <path d="M12 4v11" />
      <path d="M7.2 10.2L12 15l4.8-4.8" />
      <path d="M5 20h14" />
    </g>
    <g v-else-if="name === 'upload'">
      <path d="M12 20V9" />
      <path d="M7.2 13.8L12 9l4.8 4.8" />
      <path d="M5 4h14" />
    </g>
    <g v-else-if="name === 'folder'">
      <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
    </g>
    <g v-else-if="name === 'check'">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </g>
    <g v-else-if="name === 'alert'">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.8v5" />
      <path d="M12 16.2h.01" stroke-width="2.2" />
    </g>
    <g v-else-if="name === 'arrow-down'">
      <path d="M12 5v14" />
      <path d="M6 13l6 6 6-6" />
    </g>
    <g v-else-if="name === 'database'">
      <ellipse cx="12" cy="6" rx="7" ry="3" />
      <path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6" />
      <path d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" />
    </g>
    <g v-else-if="name === 'spark'">
      <path d="M12 3.5c.8 4.9 3.6 7.7 8.5 8.5-4.9.8-7.7 3.6-8.5 8.5-.8-4.9-3.6-7.7-8.5-8.5 4.9-.8 7.7-3.6 8.5-8.5z" />
    </g>
    <g v-else-if="name === 'link'">
      <path d="M10.2 13.8a4 4 0 0 0 5.6 0l2.4-2.4a4 4 0 0 0-5.6-5.6l-1.4 1.4" />
      <path d="M13.8 10.2a4 4 0 0 0-5.6 0l-2.4 2.4a4 4 0 0 0 5.6 5.6l1.4-1.4" />
    </g>
    <g v-else-if="name === 'cpu'">
      <rect x="7.5" y="7.5" width="9" height="9" rx="2" />
      <path d="M10 4v3.5M14 4v3.5M10 16.5V20M14 16.5V20M4 10h3.5M4 14h3.5M16.5 10H20M16.5 14H20" />
    </g>
    <g v-else-if="name === 'key'">
      <circle cx="8" cy="12" r="3.2" />
      <path d="M11.2 12H20" />
      <path d="M17 12v3" />
      <path d="M20 12v2" />
    </g>
    <g v-else-if="name === 'search'">
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </g>
    <g v-else-if="name === 'paperclip'">
      <path d="M8.5 12.5l6.2-6.2a3.4 3.4 0 0 1 4.8 4.8l-7.3 7.3a5.1 5.1 0 0 1-7.2-7.2l7-7" />
    </g>
    <g v-else-if="name === 'file'">
      <path d="M6 3.5h7l5 5v12H6z" />
      <path d="M13 3.5v5h5" />
    </g>
    <g v-else-if="name === 'eye'">
      <path d="M2.75 12S6.2 6.4 12 6.4 21.25 12 21.25 12 17.8 17.6 12 17.6 2.75 12 2.75 12Z" />
      <circle cx="12" cy="12" r="2.6" />
    </g>
    <g v-else-if="name === 'eye-off'">
      <path d="M2.75 12S6.2 6.4 12 6.4 21.25 12 21.25 12 17.8 17.6 12 17.6 2.75 12 2.75 12Z" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M4.5 4.5l15 15" />
    </g>
  </svg>
</template>

<style scoped>
.app-icon {
  display: block;
}
</style>
