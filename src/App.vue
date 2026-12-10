<script setup>
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
} from 'vue'
import TopBar from './components/TopBar.vue'
import WelcomeHero from './components/WelcomeHero.vue'
import Composer from './components/Composer.vue'
import ChatMessages from './components/ChatMessages.vue'
import MenuDrawer from './components/MenuDrawer.vue'
import Toast from './components/Toast.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import SettingsView from './views/SettingsView.vue'
import HistoryView from './views/HistoryView.vue'
import ProfileView from './views/ProfileView.vue'
import { useChat } from './composables/useChat'
import { greetingFor } from './lib/greeting'
import { welcomeDateLabel } from './lib/format'
import { copyText, openExternal } from './lib/native'
import { MAX_ATTACHMENTS } from './lib/attachments'
import {
  DEFAULT_SETTINGS,
  exportBackup,
  getStorageInfo,
  hasApiConfig,
  loadAppData,
  pickNativeFolder,
  saveAppData,
  useAppStorage,
} from './lib/storage'

const settings = reactive({ ...DEFAULT_SETTINGS })
const storageInfo = reactive(getStorageInfo())
const storageBusy = ref(false)
const ready = ref(false)
const folderChoice = ref(null)
const appConfirm = ref(null)
let lastSystemBackAt = 0
let exitArmed = false
let exitTimer = null

const draft = ref('')
const attachments = ref([])
const view = ref('home')
const drawerOpen = ref(false)
const viewReturn = ref('home')
const now = ref(new Date())

const topBar = ref(null)
const composer = ref(null)

const toast = reactive({
  visible: false,
  message: '',
  actionLabel: '',
  action: null,
})

const toastBottom = ref(196)

let clockTimer = null
let toastTimer = null
let saveTimer = null
let composerObserver = null
let saving = false
let saveQueued = false

const {
  sessions,
  currentId,
  currentSession,
  streaming,
  hydrate,
  snapshot: chatSnapshot,
  send,
  retry,
  regenerate,
  stop,
  openSession: openChatSession,
  newSession,
  removeSession,
  clearSessions,
  replaceAll,
} = useChat({
  getSettings: () => settings,
  onChange: scheduleSave,
  notify,
  openSettings,
})

const userName = computed(() => settings.username.trim() || '某某')
const greeting = computed(() => greetingFor(userName.value, now.value))
const dateLabel = computed(() => welcomeDateLabel(now.value))
const topbarTitle = computed(
  () => currentSession.value?.title?.trim() || 'LINO',
)
const homeInert = computed(
  () =>
    !ready.value ||
    drawerOpen.value ||
    view.value !== 'home' ||
    Boolean(folderChoice.value) ||
    Boolean(appConfirm.value),
)

const folderChoiceMessage = computed(() => {
  const choice = folderChoice.value
  if (!choice) return ''
  return `文件夹里已有 ${choice.incoming} 个会话。确认读取会替换当前 ${choice.current} 个会话；取消则用当前数据覆盖那个文件。`
})

function snapshot() {
  return {
    ...chatSnapshot(),
    settings: { ...settings },
  }
}

function notify(message, options = {}) {
  window.clearTimeout(toastTimer)

  toast.message = message
  toast.actionLabel = options.actionLabel ?? ''
  toast.action = options.action ?? null
  toast.visible = true

  toastTimer = window.setTimeout(
    () => {
      toast.visible = false
    },
    options.duration ?? (toast.action ? 6000 : 2800),
  )
}

function runToastAction() {
  const action = toast.action
  window.clearTimeout(toastTimer)
  toast.visible = false
  toast.action = null
  action?.()
}

function dismissToast() {
  window.clearTimeout(toastTimer)
  toast.visible = false
  toast.action = null
}

function scheduleSave() {
  if (!ready.value) return
  window.clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => {
    void saveNow()
  }, 300)
}

async function saveNow() {
  window.clearTimeout(saveTimer)
  if (!ready.value) return

  if (saving) {
    saveQueued = true
    return
  }

  saving = true
  try {
    await saveAppData(snapshot())
  } catch (error) {
    notify(`保存失败：${error?.message || '请检查本机存储权限'}`)
  } finally {
    saving = false
    if (saveQueued) {
      saveQueued = false
      void saveNow()
    }
  }
}

function refreshStorageInfo() {
  Object.assign(storageInfo, getStorageInfo())
}

function openMenu() {
  drawerOpen.value = true
}

function closeMenu() {
  drawerOpen.value = false
  nextTick(() => topBar.value?.focusMenu())
}

let homeTouch = null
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

function onHomeTouchStart(event) {
  homeTouch = null

  if (
    !ready.value ||
    view.value !== 'home' ||
    drawerOpen.value ||
    appConfirm.value ||
    folderChoice.value
  ) {
    return
  }

  if (event.touches.length !== 1) return

  const target = event.target
  if (
    target?.closest?.(
      'input, textarea, pre, table, .code-block, .composer__box',
    )
  ) {
    return
  }

  const touch = event.touches[0]
  homeTouch = {
    x: touch.clientX,
    y: touch.clientY,
    horizontal: false,
  }
}

function onHomeTouchMove(event) {
  if (!homeTouch || event.touches.length !== 1) return

  const touch = event.touches[0]
  const dx = touch.clientX - homeTouch.x
  const dy = touch.clientY - homeTouch.y

  if (dx > 9 && dx > Math.abs(dy) * 1.15) {
    homeTouch.horizontal = true
  }
}

function onHomeTouchEnd(event) {
  const start = homeTouch
  homeTouch = null
  if (!start) return

  const touch = event.changedTouches?.[0]
  if (!touch) return

  const dx = touch.clientX - start.x
  const dy = touch.clientY - start.y

  if (
    start.horizontal &&
    dx > 64 &&
    Math.abs(dx) > Math.abs(dy) * 1.35
  ) {
    suppressNextClick()
    openMenu()
  }
}

function cancelHomeTouch() {
  homeTouch = null
}

function openSettings() {
  viewReturn.value = 'profile'
  drawerOpen.value = false
  view.value = 'settings'
}

function openSettingsFromHome() {
  viewReturn.value = 'home'
  drawerOpen.value = false
  view.value = 'settings'
}

function handleSelect(id) {
  drawerOpen.value = false

  if (id === 'settings' || id === 'history' || id === 'profile') {
    viewReturn.value = 'more'
    view.value = id
  }
}

function returnToOrigin() {
  const origin = viewReturn.value

  if (origin === 'profile') {
    view.value = 'profile'
    viewReturn.value = 'more'
    drawerOpen.value = false
    return
  }

  viewReturn.value = 'home'
  view.value = 'home'
  drawerOpen.value = origin === 'more'
}

function backHome() {
  returnToOrigin()
}

function newChat() {
  newSession()
  draft.value = ''
  attachments.value = []
  viewReturn.value = 'home'
  view.value = 'home'
  drawerOpen.value = false
  nextTick(() => composer.value?.focus())
}

function requestNewChat() {
  if (
    !streaming.value &&
    !draft.value.trim() &&
    !attachments.value.length
  ) {
    newChat()
    return
  }

  const parts = []
  if (streaming.value) parts.push('当前回复还在生成，继续会停止生成。')
  if (draft.value.trim()) parts.push('未发送的输入会被清空。')
  if (attachments.value.length) parts.push('已添加的图片或文件会被清空。')

  appConfirm.value = {
    title: '开始新对话？',
    message: parts.join(''),
    confirmText: '新建对话',
    cancelText: '继续当前',
    action: newChat,
  }
}

function requestLeaveChat() {
  if (
    !streaming.value &&
    !draft.value.trim() &&
    !attachments.value.length
  ) {
    newSession()
    draft.value = ''
    attachments.value = []
    return
  }

  const parts = []
  if (streaming.value) parts.push('当前回复还在生成，离开会停止生成。')
  if (draft.value.trim()) parts.push('未发送的输入会被清空。')
  if (attachments.value.length) parts.push('已添加的图片或文件会被清空。')

  appConfirm.value = {
    title: '离开当前对话？',
    message: parts.join(''),
    confirmText: '离开',
    cancelText: '继续当前',
    action: () => {
      newSession()
      draft.value = ''
      attachments.value = []
    },
  }
}

function runAppConfirm() {
  const action = appConfirm.value?.action
  appConfirm.value = null
  action?.()
}

function openSession(id) {
  const stopsOther = streaming.value && id !== currentId.value
  openChatSession(id)
  viewReturn.value = 'home'
  view.value = 'home'
  drawerOpen.value = false
  if (stopsOther) notify('已停止上一个回答')
}

function addAttachments(list) {
  const room = MAX_ATTACHMENTS - attachments.value.length
  if (room <= 0) {
    notify(`最多只能添加 ${MAX_ATTACHMENTS} 个附件`)
    return
  }

  attachments.value.push(...list.slice(0, room))
  if (list.length > room) notify(`最多只能添加 ${MAX_ATTACHMENTS} 个附件`)
}

function removeAttachment(id) {
  attachments.value = attachments.value.filter((item) => item.id !== id)
}

function handleAttachError(message) {
  notify(message)
}

async function handleSend() {
  const text = draft.value.trim()
  const files = attachments.value.slice()
  if ((!text && !files.length) || streaming.value) return

  if (!hasApiConfig(settings)) {
    notify('请先在设置里填写 API Key 和接口地址', {
      actionLabel: '去设置',
      action: openSettingsFromHome,
    })
    return
  }

  draft.value = ''
  attachments.value = []
  const sent = await send(text, files)
  if (!sent) {
    draft.value = text
    attachments.value = files
  }
}

function handleStop() {
  stop()
}

function handleRetry(id) {
  void retry(id)
}

function handleRegenerate(id) {
  void regenerate(id)
}

async function handleCopy(message) {
  const ok = await copyText(message.content)
  notify(ok ? '已复制' : '复制失败')
}

function handleLink(href) {
  if (!/^(https?:|mailto:)/i.test(href)) return
  openExternal(href)
}

function handleSaved(next) {
  Object.assign(settings, next)
  returnToOrigin()
  void saveNow()

  if (hasApiConfig(settings)) {
    notify('设置已保存')
  } else {
    notify('设置已保存，但还缺少 API Key 或接口地址，暂时不能对话', {
      duration: 5200,
    })
  }
}

function handleDeleteSession(id) {
  removeSession(id)
  void saveNow()
  notify('会话已删除')
}

function handleClearSessions() {
  clearSessions()
  void saveNow()
  notify('已清空所有对话')
}

async function handlePickFolder() {
  if (storageBusy.value) return
  storageBusy.value = true

  try {
    const result = await pickNativeFolder(snapshot())
    if (!result.ok) {
      if (!result.cancelled) notify(result.error || '选择文件夹失败')
      return
    }

    refreshStorageInfo()

    if (result.loaded) {
      folderChoice.value = {
        data: result.loaded,
        incoming: result.loaded.sessions.length,
        current: sessions.value.length,
      }
      return
    }

    await saveNow()
    notify('数据已保存到本机文件夹')
  } catch (error) {
    notify(error?.message || '选择文件夹失败')
  } finally {
    storageBusy.value = false
  }
}

async function confirmFolderLoad() {
  const choice = folderChoice.value
  if (!choice) return

  Object.assign(settings, choice.data.settings)
  replaceAll(choice.data)
  draft.value = ''
  attachments.value = []
  returnToOrigin()
  folderChoice.value = null
  refreshStorageInfo()
  await saveNow()
  notify('已读取文件夹中的已有数据')
}

async function overwriteFolderData() {
  folderChoice.value = null
  await saveNow()
  notify('已用当前数据覆盖文件夹中的文件')
}

async function handleUseAppStorage() {
  if (storageBusy.value) return
  storageBusy.value = true

  try {
    const result = await useAppStorage(snapshot())
    if (!result.ok) {
      notify(result.error || '切换存储失败')
      return
    }
    refreshStorageInfo()
    notify('已改用应用存储')
  } catch (error) {
    notify(error?.message || '切换存储失败')
  } finally {
    storageBusy.value = false
  }
}

function handleExport() {
  notify(exportBackup(snapshot()) ? '备份已导出' : '导出备份失败')
}

function handleImport(data) {
  Object.assign(settings, data.settings)
  replaceAll(data)
  draft.value = ''
  attachments.value = []
  returnToOrigin()
  void saveNow()
  notify(`已导入 ${data.sessions.length} 个会话`)
}

function onKeydown(event) {
  if (event.key !== 'Escape') return

  if (drawerOpen.value) {
    closeMenu()
    return
  }

  if (view.value !== 'home') backHome()
}

function hasNonRootState() {
  return Boolean(
    drawerOpen.value ||
      view.value !== 'home' ||
      currentSession.value ||
      draft.value.trim() ||
      attachments.value.length ||
      appConfirm.value ||
      folderChoice.value,
  )
}

function ensureBackTrap() {
  if (history.state?.linoBackTrap) return
  exitArmed = false
  history.pushState({ linoBackTrap: true }, '')
}

function installBackTrap() {
  const state =
    history.state && typeof history.state === 'object' ? history.state : {}
  history.replaceState({ ...state, linoRoot: true }, '')
  history.pushState({ linoBackTrap: true }, '')
}

function rearmBackTrap() {
  if (hasNonRootState()) ensureBackTrap()
}

function dispatchAppBack() {
  const event = new CustomEvent('app:back', {
    bubbles: true,
    cancelable: true,
  })
  document.dispatchEvent(event)
  return event.defaultPrevented
}

function showExitHint() {
  exitArmed = true
  window.clearTimeout(exitTimer)
  notify('再按一次退出', { duration: 1500 })
  exitTimer = window.setTimeout(() => {
    exitArmed = false
  }, 2000)
}

function handleAppBack() {
  if (appConfirm.value) {
    appConfirm.value = null
    return true
  }

  if (folderChoice.value) {
    void overwriteFolderData()
    return true
  }

  if (drawerOpen.value) {
    closeMenu()
    return true
  }

  if (view.value !== 'home') {
    backHome()
    return true
  }

  if (currentSession.value) {
    requestLeaveChat()
    return true
  }

  if (draft.value.trim() || attachments.value.length) {
    appConfirm.value = {
      title: '清空未发送的内容？',
      message: '当前输入或附件还没有发送，清空后无法恢复。',
      confirmText: '清空',
      cancelText: '继续编辑',
      action: () => {
        draft.value = ''
        attachments.value = []
      },
    }
    return true
  }

  return false
}

function handleSystemBack() {
  const now = Date.now()
  if (now - lastSystemBackAt < 300) {
    window.setTimeout(rearmBackTrap, 350)
    return
  }
  lastSystemBackAt = now

  if (dispatchAppBack()) {
    rearmBackTrap()
    window.setTimeout(rearmBackTrap, 350)
    return
  }

  if (handleAppBack()) {
    rearmBackTrap()
    window.setTimeout(rearmBackTrap, 350)
    return
  }

  showExitHint()
}

function onPopState() {
  handleSystemBack()
  window.setTimeout(rearmBackTrap, 350)
}

function onWtaBack(event) {
  if (exitArmed && !hasNonRootState()) {
    exitArmed = false
    return
  }

  event.preventDefault()
  handleSystemBack()
}

watch(
  () => [
    drawerOpen.value,
    view.value,
    currentSession.value?.id ?? null,
    Boolean(draft.value.trim()),
    attachments.value.length,
    Boolean(appConfirm.value),
    Boolean(folderChoice.value),
  ],
  () => {
    if (hasNonRootState()) {
      exitArmed = false
      ensureBackTrap()
    }
  },
)

function onVisibilityChange() {
  if (document.visibilityState === 'hidden') void saveNow()
}

function onPageHide() {
  void saveNow()
}

onMounted(async () => {
  installBackTrap()

  clockTimer = window.setInterval(() => {
    now.value = new Date()
  }, 30_000)

  window.addEventListener('keydown', onKeydown)
  window.addEventListener('popstate', onPopState)
  document.addEventListener('wta:back', onWtaBack)
  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('pagehide', onPageHide)

  let loadError = ''

  try {
    const data = await loadAppData()
    Object.assign(settings, data.settings)
    hydrate(data)
  } catch (error) {
    loadError = error?.message || '本机数据读取失败'
    Object.assign(settings, DEFAULT_SETTINGS)
  }

  refreshStorageInfo()
  ready.value = true

  if (loadError) {
    await nextTick()
    notify(`${loadError}，已使用空白数据`, { duration: 6000 })
  } else if (storageInfo.nativeAvailable && storageInfo.mode !== 'file') {
    try {
      if (localStorage.getItem('aichat:folder-hint') !== '1') {
        localStorage.setItem('aichat:folder-hint', '1')
        await nextTick()
        notify('建议把数据保存到本机文件夹，清理应用数据时也不会丢', {
          actionLabel: '去设置',
          action: openSettingsFromHome,
          duration: 7000,
        })
      }
    } catch {
      /* localStorage 不可用时忽略提示 */
    }
  }

  const composerEl = composer.value?.$el
  if (composerEl) {
    const syncToastOffset = () => {
      toastBottom.value = composerEl.offsetHeight + 16
    }

    syncToastOffset()

    if (typeof ResizeObserver !== 'undefined') {
      composerObserver = new ResizeObserver(syncToastOffset)
      composerObserver.observe(composerEl)
    }
  }
})

onBeforeUnmount(() => {
  window.clearInterval(clockTimer)
  window.clearTimeout(toastTimer)
  window.clearTimeout(saveTimer)
  window.clearTimeout(exitTimer)
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('popstate', onPopState)
  document.removeEventListener('wta:back', onWtaBack)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  window.removeEventListener('pagehide', onPageHide)
  composerObserver?.disconnect()
  stop()
})
</script>

<template>
  <div class="phone">
    <div
      class="home"
      :inert="homeInert ? true : undefined"
      @touchstart.passive="onHomeTouchStart"
      @touchmove.passive="onHomeTouchMove"
      @touchend.passive="onHomeTouchEnd"
      @touchcancel.passive="cancelHomeTouch"
    >
      <TopBar :title="topbarTitle" @menu="openMenu" @new-chat="requestNewChat" />

      <ChatMessages
        v-if="currentSession"
        :session="currentSession"
        @copy="handleCopy"
        @retry="handleRetry"
        @regenerate="handleRegenerate"
        @link="handleLink"
      />
      <WelcomeHero
        v-else
        :greeting="greeting"
        :date-label="dateLabel"
      />

      <Composer
        ref="composer"
        v-model="draft"
        :streaming="streaming"
        :attachments="attachments"
        @send="handleSend"
        @stop="handleStop"
        @attach="addAttachments"
        @remove-attachment="removeAttachment"
        @attach-error="handleAttachError"
      />
    </div>

    <MenuDrawer
      :open="drawerOpen"
      :user-name="userName"
      :storage-label="storageInfo.label"
      :streaming="streaming"
      :streaming-id="streaming ? currentId : null"
      :sessions="sessions"
      @close="closeMenu"
      @select="handleSelect"
      @stop="handleStop"
      @open-session="openSession"
    />

    <Transition name="view">
      <SettingsView
        v-if="view === 'settings'"
        :settings="settings"
        :storage-info="storageInfo"
        :storage-busy="storageBusy"
        @back="backHome"
        @saved="handleSaved"
        @pick-folder="handlePickFolder"
        @use-app-storage="handleUseAppStorage"
        @export="handleExport"
        @import="handleImport"
      />
      <HistoryView
        v-else-if="view === 'history'"
        :sessions="sessions"
        :current-id="currentId"
        :streaming-id="streaming ? currentId : null"
        @back="backHome"
        @open="openSession"
        @delete="handleDeleteSession"
        @clear="handleClearSessions"
        @new-chat="requestNewChat"
        @stop="handleStop"
      />
      <ProfileView
        v-else-if="view === 'profile'"
        :settings="settings"
        :sessions="sessions"
        :storage-info="storageInfo"
        @back="backHome"
        @edit="openSettings"
      />
    </Transition>

    <Toast
      :visible="toast.visible"
      :message="toast.message"
      :action-label="toast.actionLabel"
      :bottom-offset="toastBottom"
      @action="runToastAction"
      @close="dismissToast"
    />

    <ConfirmDialog
      v-if="ready"
      inline
      :open="Boolean(folderChoice)"
      title="文件夹中已有数据"
      :message="folderChoiceMessage"
      confirm-text="读取备份"
      cancel-text="覆盖文件"
      @confirm="confirmFolderLoad"
      @cancel="overwriteFolderData"
    />

    <ConfirmDialog
      v-if="ready"
      inline
      :open="Boolean(appConfirm)"
      :title="appConfirm?.title || ''"
      :message="appConfirm?.message || ''"
      :confirm-text="appConfirm?.confirmText || '确认'"
      :cancel-text="appConfirm?.cancelText || '取消'"
      @confirm="runAppConfirm"
      @cancel="appConfirm = null"
    />

    <Transition name="splash">
      <div v-if="!ready" class="splash">
        <span class="splash__brand">LINO AI</span>
        <span class="splash__line" aria-hidden="true"></span>
        <span class="splash__text">正在读取本机数据</span>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.home {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.splash {
  position: absolute;
  inset: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: var(--paper);
}

.splash__brand {
  font-weight: 700;
  letter-spacing: 0.06em;
}

.splash__line {
  width: 46px;
  height: 2px;
  background: var(--ink);
  transform-origin: left center;
  animation: splash-line 1.4s ease-in-out infinite;
}

@keyframes splash-line {
  0%,
  100% {
    transform: scaleX(0.25);
    opacity: 0.35;
  }
  50% {
    transform: scaleX(1);
    opacity: 1;
  }
}

.splash__text {
  color: var(--fog);
}

.splash-enter-active,
.splash-leave-active {
  transition: opacity 0.2s ease;
}

.splash-enter-from,
.splash-leave-to {
  opacity: 0;
}
</style>
