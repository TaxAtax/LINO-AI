<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import { parseBackup } from '../lib/storage'
import { testConnection } from '../lib/api'

const props = defineProps({
  settings: { type: Object, required: true },
  storageInfo: { type: Object, required: true },
  storageBusy: { type: Boolean, default: false },
})

const emit = defineEmits([
  'back',
  'saved',
  'pick-folder',
  'use-app-storage',
  'export',
  'import',
])

const form = reactive({
  username: props.settings.username ?? '',
  baseUrl: props.settings.baseUrl ?? '',
  apiKey: props.settings.apiKey ?? '',
  model: props.settings.model ?? '',
})

const showKey = ref(false)
const baseUrlError = ref('')
const testing = ref(false)
const testResult = ref(null)
const discardOpen = ref(false)
const importError = ref('')
const fileInput = ref(null)
const pendingImport = ref(null)

const dirty = computed(
  () =>
    form.username !== (props.settings.username ?? '') ||
    form.baseUrl !== (props.settings.baseUrl ?? '') ||
    form.apiKey !== (props.settings.apiKey ?? '') ||
    form.model !== (props.settings.model ?? ''),
)

watch(
  () => [form.username, form.baseUrl, form.apiKey, form.model],
  () => {
    testResult.value = null
  },
)

const importMessage = computed(() => {
  const count = pendingImport.value?.sessions?.length ?? 0
  return `将用备份中的 ${count} 个会话替换本机现有数据，用户名和接口配置也会一并覆盖。`
})

function save() {
  const baseUrl = form.baseUrl.trim()

  if (baseUrl && !/^https?:\/\/\S+$/i.test(baseUrl)) {
    baseUrlError.value = '接口地址需要以 http:// 或 https:// 开头'
    nextTick(() => {
      document.getElementById('base-url')?.focus()
    })
    return
  }

  baseUrlError.value = ''
  testResult.value = null
  emit('saved', {
    username: form.username.trim(),
    baseUrl,
    apiKey: form.apiKey.trim(),
    model: form.model.trim(),
  })
}

function requestBack() {
  if (dirty.value) {
    discardOpen.value = true
    return
  }
  emit('back')
}

function discardAndBack() {
  discardOpen.value = false
  emit('back')
}

function onAppBack(event) {
  if (event.defaultPrevented) return
  if (pendingImport.value || discardOpen.value) return
  if (!dirty.value) return

  event.preventDefault()
  discardOpen.value = true
}

function onEscape(event) {
  if (event.key !== 'Escape') return
  if (pendingImport.value || discardOpen.value) return
  if (!dirty.value) return
  event.preventDefault()
  event.stopPropagation()
  discardOpen.value = true
}

onMounted(() => {
  document.addEventListener('app:back', onAppBack, true)
  document.addEventListener('keydown', onEscape, true)
})

onBeforeUnmount(() => {
  document.removeEventListener('app:back', onAppBack, true)
  document.removeEventListener('keydown', onEscape, true)
})

async function testApi() {
  const baseUrl = form.baseUrl.trim()
  testResult.value = null

  if (baseUrl && !/^https?:\/\/\S+$/i.test(baseUrl)) {
    baseUrlError.value = '接口地址需要以 http:// 或 https:// 开头'
    nextTick(() => {
      document.getElementById('base-url')?.focus()
    })
    return
  }

  if (!baseUrl || !form.apiKey.trim()) {
    testResult.value = {
      ok: false,
      text: '请先填写接口地址和 API Key',
    }
    return
  }

  baseUrlError.value = ''
  testing.value = true

  try {
    await testConnection({
      baseUrl,
      apiKey: form.apiKey,
      model: form.model,
    })
    testResult.value = { ok: true, text: '连接成功，可以开始对话' }
  } catch (error) {
    testResult.value = {
      ok: false,
      text: error?.message || '连接失败，请检查地址和 API Key',
    }
  } finally {
    testing.value = false
  }
}

function triggerImport() {
  importError.value = ''
  fileInput.value?.click()
}

async function onFileChange(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return

  try {
    const text = await file.text()
    pendingImport.value = parseBackup(text)
  } catch (readError) {
    importError.value = readError?.message || '读取备份失败'
  }
}

function confirmImport() {
  if (!pendingImport.value) return
  emit('import', pendingImport.value)
  pendingImport.value = null
}
</script>

<template>
  <div class="view">
    <header class="view__head">
      <button
        type="button"
        class="icon-btn icon-btn--sm"
        aria-label="返回上一页"
        @click="requestBack"
      >
        <AppIcon name="back" />
      </button>
      <h2 class="view__title">设置</h2>
      <span class="head-spacer"></span>
      <button
        type="submit"
        form="settings-form"
        class="btn-primary save-btn"
      >
        保存
      </button>
    </header>

    <div class="view__body">
      <p class="lede">
        填写你自己的接口信息，之后就能和 AI 对话。内容只保存在本机。
      </p>

      <form id="settings-form" class="form" novalidate @submit.prevent="save">
        <div class="section-head">
          <span class="section-index">01</span>
          <h3 class="section-title">接口配置</h3>
        </div>

        <div class="field">
          <label class="field__label" for="username">用户名</label>
          <input
            id="username"
            v-model="form.username"
            class="text-input"
            type="text"
            maxlength="24"
            placeholder="怎么称呼你"
            autocomplete="nickname"
          />
          <p class="field__hint">用于欢迎词，留空时显示为「某某」。</p>
        </div>

        <div class="field">
          <label class="field__label" for="base-url">接口地址</label>
          <input
            id="base-url"
            v-model="form.baseUrl"
            class="text-input"
            type="url"
            inputmode="url"
            placeholder="https://api.deepseek.com/v1"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            @input="baseUrlError = ''"
          />
          <p v-if="baseUrlError" class="field__error" role="alert">
            {{ baseUrlError }}
          </p>
          <p class="field__hint">
            填写服务商提供的接口地址，例如 https://api.deepseek.com/v1。
          </p>
        </div>

        <div class="field">
          <label class="field__label" for="api-key">API Key</label>
          <div class="input-wrap">
            <input
              id="api-key"
              v-model="form.apiKey"
              class="text-input text-input--key"
              :type="showKey ? 'text' : 'password'"
              placeholder="sk-…"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
            />
            <button
              type="button"
              class="reveal"
              :aria-label="showKey ? '隐藏 API Key' : '显示 API Key'"
              :aria-pressed="showKey"
              @click="showKey = !showKey"
            >
              <AppIcon :name="showKey ? 'eye-off' : 'eye'" :size="20" />
            </button>
          </div>
          <p class="field__hint">
            服务商提供的访问密钥，只保存在本机，不会上传。
          </p>
        </div>

        <div class="field">
          <label class="field__label" for="model">模型（选填）</label>
          <input
            id="model"
            v-model="form.model"
            class="text-input"
            type="text"
            placeholder="deepseek-chat"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
          />
          <p class="field__hint">不填则使用服务商的默认模型。</p>
        </div>

        <div class="test-row">
          <button
            type="button"
            class="btn-ghost test-btn"
            :disabled="testing"
            @click="testApi"
          >
            <AppIcon name="refresh" :size="18" />
            {{ testing ? '测试中…' : '测试连接' }}
          </button>
        </div>

        <p
          v-if="testResult"
          class="test-result"
          :class="{ 'is-error': !testResult.ok }"
          role="status"
        >
          {{ testResult.text }}
        </p>
      </form>

      <section class="storage-card">
        <div class="storage-card__head">
          <span class="storage-card__icon">
            <AppIcon name="database" :size="22" />
          </span>
          <div class="storage-card__heading">
            <div class="storage-card__title-row">
              <span class="section-index">02</span>
              <h3 class="section-title">数据存储</h3>
            </div>
            <p class="storage-card__mode">{{ storageInfo.label }}</p>
          </div>
        </div>

        <p class="storage-card__detail">{{ storageInfo.detail }}</p>
        <p class="storage-card__hint">
          会话、消息和配置都只保存在本机，不会上传到服务器。
        </p>

        <div class="storage-card__actions">
          <button
            v-if="storageInfo.nativeAvailable"
            type="button"
            class="btn-ghost action-btn action-btn--wide"
            :disabled="storageBusy"
            @click="emit('pick-folder')"
          >
            <AppIcon name="folder" :size="18" />
            {{ storageInfo.mode === 'file' ? '更换本机文件夹' : '选择本机文件夹' }}
          </button>

          <button
            v-if="storageInfo.mode === 'file'"
            type="button"
            class="btn-ghost action-btn action-btn--wide"
            :disabled="storageBusy"
            @click="emit('use-app-storage')"
          >
            <AppIcon name="database" :size="18" />
            改为应用内保存
          </button>

          <button
            type="button"
            class="btn-ghost action-btn"
            :disabled="storageBusy"
            @click="emit('export')"
          >
            <AppIcon name="download" :size="18" />
            导出备份
          </button>

          <button
            type="button"
            class="btn-ghost action-btn"
            :disabled="storageBusy"
            @click="triggerImport"
          >
            <AppIcon name="upload" :size="18" />
            导入备份
          </button>
        </div>

        <p v-if="importError" class="form-error" role="alert">{{ importError }}</p>

        <input
          ref="fileInput"
          class="file-input"
          type="file"
          accept="application/json,.json"
          @change="onFileChange"
        />
      </section>
    </div>

    <ConfirmDialog
      :open="Boolean(pendingImport)"
      title="导入备份"
      :message="importMessage"
      confirm-text="覆盖并导入"
      @confirm="confirmImport"
      @cancel="pendingImport = null"
    />

    <ConfirmDialog
      :open="discardOpen"
      title="放弃未保存的修改？"
      message="返回后，本次修改的用户名、接口地址、API Key 和模型都不会保存。"
      confirm-text="放弃修改"
      cancel-text="继续编辑"
      @confirm="discardAndBack"
      @cancel="discardOpen = false"
    />
  </div>
</template>

<style scoped>
.lede {
  margin: 8px 0 4px;
  color: var(--fog);
  line-height: 1.7;
}

.form {
  display: flex;
  flex-direction: column;
}

.section-title {
  margin: 0;
  font-size: var(--font-size);
  font-weight: 600;
  letter-spacing: 0.01em;
}

.section-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 20px;
}

.section-head::after {
  content: '';
  flex: 1;
  height: 1px;
  background: #ececec;
}

.section-index {
  color: var(--fog);
  letter-spacing: 0.04em;
  font-variant-numeric: tabular-nums;
}

.head-spacer {
  flex: 1;
}

.view__body {
  padding-bottom: calc(env(safe-area-inset-bottom) + 28px);
}

.field {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 22px;
}

.field__label {
  font-size: var(--font-size);
}

.field__hint {
  color: var(--fog);
  line-height: 1.6;
}

.field__error {
  margin-top: -2px;
  color: var(--alert);
  line-height: 1.6;
}

.test-row {
  margin-top: 22px;
}

.test-btn {
  width: 100%;
  height: 52px;
  justify-content: center;
}

.test-btn:disabled {
  opacity: 0.55;
  cursor: default;
}

.test-result {
  margin-top: 10px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.test-result.is-error {
  color: var(--alert);
}

.input-wrap {
  position: relative;
}

.text-input {
  width: 100%;
  height: 56px;
  padding: 0 22px;
  border: 1.5px solid var(--ink);
  border-radius: var(--radius);
  outline: none;
  background: var(--paper);
  font-size: var(--font-size);
  transition: box-shadow 0.18s ease, background-color 0.18s ease;
}

.text-input:focus {
  box-shadow: 0 0 0 5px var(--mist);
}

.text-input--key {
  padding-right: 64px;
}

.reveal {
  position: absolute;
  top: 50%;
  right: 6px;
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border-radius: var(--radius);
  transform: translateY(-50%);
  transition: background-color 0.16s ease;
}

.reveal:hover {
  background: var(--mist);
}

.form-error {
  margin-top: 18px;
  color: var(--alert);
  line-height: 1.5;
}

.save-btn {
  height: 44px;
  padding: 0 20px;
  flex: 0 0 auto;
}

.storage-card {
  margin-top: 34px;
  padding: 20px 18px;
  border: 1.5px solid var(--ink);
  border-radius: var(--radius);
  background: var(--paper);
  box-shadow: 0 18px 36px -32px rgba(16, 16, 16, 0.4), 0 10px 24px var(--mist);
}

.storage-card__head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.storage-card__icon {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  border-radius: var(--radius);
  background: var(--mist);
}

.storage-card__heading {
  min-width: 0;
  flex: 1;
}

.storage-card__title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.storage-card__mode {
  margin-top: 2px;
  color: var(--fog);
}

.storage-card__detail {
  margin-top: 14px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.storage-card__hint {
  margin-top: 10px;
  color: var(--fog);
  line-height: 1.6;
}

.storage-card__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 18px;
}

.action-btn {
  width: 100%;
  height: 52px;
  justify-content: flex-start;
  padding: 0 16px;
}

.action-btn--wide {
  grid-column: 1 / -1;
}

.action-btn:disabled {
  opacity: 0.55;
  cursor: default;
}

@media (max-width: 340px) {
  .storage-card__actions {
    grid-template-columns: 1fr;
  }

  .action-btn--wide {
    grid-column: auto;
  }
}

.file-input {
  display: none;
}
</style>
