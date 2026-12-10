import { createApp } from 'vue'
import App from './App.vue'
import './style.css'

function blockGesture(event) {
  event.preventDefault()
}

function blockMultiTouch(event) {
  if (event.touches.length > 1) event.preventDefault()
}

function blockContextMenu(event) {
  const target = event.target?.closest?.(
    'input, textarea, .message__plain, .message__markdown',
  )
  if (!target) event.preventDefault()
}

document.addEventListener('gesturestart', blockGesture, { passive: false })
document.addEventListener('gesturechange', blockGesture, { passive: false })
document.addEventListener('gestureend', blockGesture, { passive: false })
document.addEventListener('touchstart', blockMultiTouch, { passive: false })
document.addEventListener('touchmove', blockMultiTouch, { passive: false })
document.addEventListener('contextmenu', blockContextMenu)

createApp(App).mount('#app')
