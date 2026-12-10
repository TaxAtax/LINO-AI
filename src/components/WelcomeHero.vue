<script setup>
defineProps({
  greeting: { type: String, required: true },
  dateLabel: { type: String, default: '' },
})
</script>

<template>
  <section class="welcome">
    <p v-if="dateLabel" class="welcome__date">{{ dateLabel }}</p>
    <h1 class="welcome__title">{{ greeting }}</h1>
  </section>
</template>

<style scoped>
.welcome {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  padding: 15vh 24px 0;
  text-align: center;
}

.welcome__date {
  color: var(--fog);
  letter-spacing: 0.02em;
  line-height: 1.5;
}

.welcome__title {
  margin-top: 6px;
  font-size: var(--font-size);
  font-weight: 600;
  letter-spacing: 0.02em;
  line-height: 1.6;
}

@media (max-height: 620px) {
  .welcome {
    padding-top: 10vh;
  }
}

@media (max-height: 520px) {
  .welcome {
    padding-top: 8vh;
  }

  .welcome__date {
    display: none;
  }
}
</style>
