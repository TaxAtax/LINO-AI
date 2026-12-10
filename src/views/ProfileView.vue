<script setup>
import { computed } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import { conversationCount, messageCount } from '../lib/format'

const props = defineProps({
  settings: { type: Object, required: true },
  sessions: { type: Array, default: () => [] },
  storageInfo: { type: Object, required: true },
})

const emit = defineEmits(['back', 'edit'])

const userName = computed(() => props.settings.username.trim() || '某某')
const initial = computed(() => userName.value.slice(0, 1))
const conversations = computed(() => conversationCount(props.sessions))
const messages = computed(() => messageCount(props.sessions))
</script>

<template>
  <div class="view">
    <header class="view__head">
      <button
        type="button"
        class="icon-btn icon-btn--sm"
        aria-label="返回上一页"
        @click="emit('back')"
      >
        <AppIcon name="back" />
      </button>
      <h2 class="view__title">用户信息</h2>
      <span class="head-spacer"></span>
      <button
        type="button"
        class="btn-primary profile__edit"
        @click="emit('edit')"
      >
        编辑
      </button>
    </header>

    <div class="view__body">
      <div class="profile">
        <div class="avatar" aria-hidden="true">{{ initial }}</div>
        <p class="profile__name">{{ userName }}</p>
        <span class="profile__tag">本机用户</span>

        <div class="stats">
          <div class="stat">
            <span class="stat__value">{{ conversations }}</span>
            <span class="stat__label">会话</span>
          </div>
          <span class="stats__divider" aria-hidden="true"></span>
          <div class="stat">
            <span class="stat__value">{{ messages }}</span>
            <span class="stat__label">消息</span>
          </div>
        </div>

        <dl class="profile__list">
          <div class="profile__row">
            <dt>
              <span class="profile__row-icon"><AppIcon name="user" :size="18" /></span>
              用户名
            </dt>
            <dd>{{ settings.username || '未设置' }}</dd>
          </div>
          <div class="profile__row">
            <dt>
              <span class="profile__row-icon"><AppIcon name="link" :size="18" /></span>
              接口地址
            </dt>
            <dd class="profile__ellipsis">{{ settings.baseUrl || '未设置' }}</dd>
          </div>
          <div class="profile__row">
            <dt>
              <span class="profile__row-icon"><AppIcon name="cpu" :size="18" /></span>
              模型
            </dt>
            <dd>{{ settings.model || 'deepseek-chat（默认）' }}</dd>
          </div>
          <div class="profile__row">
            <dt>
              <span class="profile__row-icon"><AppIcon name="key" :size="18" /></span>
              API Key
            </dt>
            <dd>{{ settings.apiKey ? '已保存' : '未设置' }}</dd>
          </div>
          <div class="profile__row">
            <dt>
              <span class="profile__row-icon"><AppIcon name="database" :size="18" /></span>
              数据存储
            </dt>
            <dd>{{ storageInfo.label }}</dd>
          </div>
        </dl>

        <p class="profile__note">
          <AppIcon name="spark" :size="17" />
          会话与配置只保存在本机
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.profile {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 24px;
  text-align: center;
}

.avatar {
  width: 84px;
  height: 84px;
  display: grid;
  place-items: center;
  border-radius: var(--radius);
  background: var(--ink);
  color: var(--paper);
  font-weight: 600;
  box-shadow: 0 0 0 6px var(--mist), 0 20px 34px -26px rgba(16, 16, 16, 0.7);
}

.profile__name {
  margin-top: 18px;
  font-weight: 600;
}

.profile__tag {
  margin-top: 10px;
  padding: 5px 16px;
  border-radius: var(--radius);
  background: var(--mist);
  color: var(--fog);
}

.stats {
  width: 100%;
  margin-top: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 28px;
  padding: 18px 20px;
  border: 1.5px solid var(--ink);
  border-radius: var(--radius);
}

.stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 70px;
}

.stat__value {
  font-weight: 700;
  line-height: 1.2;
}

.stat__label {
  color: var(--fog);
}

.stats__divider {
  width: 1px;
  height: 36px;
  background: var(--mist);
}

.profile__list {
  width: 100%;
  margin-top: 24px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  text-align: left;
}

.profile__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 14px 20px;
  border-radius: var(--radius);
  background: var(--mist);
}

.profile__row dt {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--fog);
  flex: 0 0 auto;
}

.profile__row-icon {
  display: grid;
  place-items: center;
  color: var(--ink);
}

.profile__row dd {
  min-width: 0;
  text-align: right;
  overflow-wrap: anywhere;
}

.profile__note {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 20px;
  color: var(--fog);
  line-height: 1.6;
}

.profile__note svg {
  flex: 0 0 auto;
}

.profile__ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile__edit {
  height: 44px;
  padding: 0 20px;
  flex: 0 0 auto;
}

.head-spacer {
  flex: 1;
}
</style>
