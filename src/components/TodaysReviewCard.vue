<template>
  <section v-if="totalSaved > 0" class="srs-card" :class="{ 'is-compact': compact }">
    <div class="srs-header">
      <div class="srs-title-wrap">
        <span class="srs-eyebrow">Smart Scripture Review</span>
        <h2 class="srs-title">Today's Review</h2>
        <p v-if="dueVerses.length > 0" class="srs-subtitle">
          <strong>{{ dueVerses.length }}</strong>
          {{ dueVerses.length === 1 ? 'verse' : 'verses' }} due
          · Approximately {{ estimatedMinutes }} {{ estimatedMinutes === 1 ? 'minute' : 'minutes' }}
        </p>
        <p v-else class="srs-subtitle srs-caught-up">
          All caught up for today!
          <span v-if="nextDueLabel"> Next review {{ nextDueLabel }}.</span>
        </p>
      </div>

      <button
        v-if="dueVerses.length > 0"
        type="button"
        class="srs-start-btn"
        @click="$emit('start-review')"
      >
        Start Review →
      </button>
    </div>

    <ul v-if="dueVerses.length > 0" class="srs-due-list">
      <li v-for="verse in previewVerses" :key="verse.id" class="srs-due-row">
        <span class="srs-ref">{{ verse.reference }}</span>
        <span class="srs-status-pill" :class="`status-${normalizeStatus(verse.status)}`">
          {{ statusLabel(verse.status) }}
        </span>
      </li>
      <li v-if="dueVerses.length > maxPreview" class="srs-more-row">
        + {{ dueVerses.length - maxPreview }} more due
      </li>
    </ul>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { normalizeStatus, statusLabel } from '@/utils/srs'

const props = defineProps({
  dueVerses: { type: Array, default: () => [] },
  estimatedMinutes: { type: Number, default: 0 },
  nextDueDate: { type: Date, default: null },
  totalSaved: { type: Number, default: 0 },
  compact: { type: Boolean, default: false }
})

defineEmits(['start-review'])

const maxPreview = computed(() => (props.compact ? 4 : 5))
const previewVerses = computed(() => props.dueVerses.slice(0, maxPreview.value))

const nextDueLabel = computed(() => {
  if (!props.nextDueDate) return ''
  const diffMs = props.nextDueDate.getTime() - Date.now()
  if (diffMs <= 0) return 'soon'
  const hours = Math.round(diffMs / (3600 * 1000))
  if (hours < 24) return hours <= 1 ? 'in about an hour' : `in ${hours} hours`
  const days = Math.round(hours / 24)
  if (days === 1) return 'tomorrow'
  return `in ${days} days`
})
</script>

<style scoped>
.srs-card {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1.25rem 1.5rem;
  margin-bottom: 1.5rem;
  box-shadow: var(--shadow-sm);
}

.srs-card.is-compact {
  padding: 1rem 1.1rem;
  margin-bottom: 1rem;
}

.srs-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.srs-eyebrow {
  display: block;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--accent-color);
  margin-bottom: 0.15rem;
}

.srs-title {
  margin: 0;
  font-family: var(--heading-font);
  font-size: 1.25rem;
  font-weight: 800;
  color: var(--text-main);
}

.srs-subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.92rem;
  color: var(--text-light);
}

.srs-caught-up {
  color: var(--secondary-color);
  font-weight: 600;
}

.srs-start-btn {
  background: var(--action-fill);
  color: #fff;
  border: none;
  border-radius: var(--radius-full);
  padding: 0.65rem 1.25rem;
  font-size: 0.92rem;
  font-weight: 700;
  cursor: pointer;
  box-shadow: var(--shadow-sm);
  transition: transform var(--transition-fast), box-shadow var(--transition-fast);
}

.srs-start-btn:hover {
  transform: translateY(-1px);
  box-shadow: var(--shadow-glow);
}

.srs-due-list {
  list-style: none;
  margin: 0.95rem 0 0;
  padding: 0.85rem 0 0;
  border-top: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.srs-due-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  font-size: 0.92rem;
}

.srs-ref {
  font-weight: 600;
  color: var(--text-main);
}

.srs-status-pill {
  font-size: 0.75rem;
  font-weight: 700;
  padding: 0.18rem 0.6rem;
  border-radius: var(--radius-full);
}

.srs-status-pill.status-learning {
  background: var(--warning-bg);
  color: var(--warning-color);
}

.srs-status-pill.status-maintaining {
  background: color-mix(in srgb, var(--accent-color) 14%, transparent);
  color: var(--accent-color);
}

.srs-status-pill.status-mastered {
  background: var(--success-bg);
  color: var(--success-color);
}

.srs-more-row {
  font-size: 0.84rem;
  color: var(--text-light);
  padding-top: 0.15rem;
}
</style>
