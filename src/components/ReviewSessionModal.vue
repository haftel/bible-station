<template>
  <div class="rev-backdrop" @click.self="$emit('close')">
    <div class="rev-modal" role="dialog" aria-modal="true" aria-label="Smart Scripture Review">
      <header class="rev-header">
        <div>
          <h2 class="rev-title">Today's Review</h2>
          <span v-if="!isComplete && currentVerse" class="rev-counter">
            Card {{ completedCount + 1 }} of {{ completedCount + queue.length }}
          </span>
        </div>
        <button type="button" class="rev-close" @click="$emit('close')" aria-label="Close review">✕</button>
      </header>

      <div class="rev-progress-track">
        <div class="rev-progress-fill" :style="{ width: `${progressPercent}%` }"></div>
      </div>

      <!-- Session Complete -->
      <div v-if="isComplete" class="rev-complete">
        <div class="rev-complete-icon">✓</div>
        <h3>Review Complete!</h3>
        <p class="rev-complete-sub">
          You reviewed <strong>{{ reviewedCount }}</strong>
          {{ reviewedCount === 1 ? 'verse' : 'verses' }} in this session.
          Every recall strengthens God's Word in your heart.
        </p>
        <button type="button" class="rev-primary-btn" @click="$emit('close')">Done</button>
      </div>

      <!-- Active Card -->
      <div v-else-if="currentVerse" class="rev-body">
        <div class="rev-card-meta">
          <span class="rev-status-pill" :class="`status-${normalizeStatus(currentVerse.status)}`">
            {{ statusLabel(currentVerse.status) }}
          </span>
          <span class="rev-trans-pill">
            {{ currentVerse.inputMode === 'custom' ? 'CUSTOM' : (currentVerse.translationId || 'niv2011').toUpperCase() }}
          </span>
        </div>

        <h3 class="rev-reference">{{ currentVerse.reference }}</h3>

        <div v-if="!revealed" class="rev-prompt-area">
          <p class="rev-instruction">Recite this passage from memory, then reveal to check yourself.</p>

          <p v-if="showHint" class="rev-hint-text">{{ firstLetterHint }}</p>

          <div class="rev-prompt-actions">
            <button type="button" class="rev-secondary-btn" @click="showHint = !showHint">
              {{ showHint ? 'Hide First-Letter Hint' : 'First-Letter Hint' }}
            </button>
            <button type="button" class="rev-primary-btn" @click="revealed = true">
              Reveal Passage
            </button>
          </div>
        </div>

        <div v-else class="rev-answer-area">
          <blockquote class="rev-scripture">“{{ currentVerse.text }}”</blockquote>

          <p class="rev-rate-label">How well did you recall it?</p>

          <div class="rev-rating-grid">
            <button
              v-for="opt in ratingOptions"
              :key="opt.id"
              type="button"
              class="rev-rate-btn"
              :class="`tone-${opt.tone}`"
              @click="handleRate(opt.id)"
            >
              <span class="rev-rate-name">{{ opt.label }}</span>
              <span class="rev-rate-interval">{{ opt.nextLabel }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import {
  REVIEW_RATINGS,
  scheduleReview,
  formatInterval,
  normalizeStatus,
  statusLabel,
  splitScriptureWords
} from '@/utils/srs'

const props = defineProps({
  verses: { type: Array, required: true }
})

const emit = defineEmits(['close', 'rate'])

const queue = ref([...props.verses])
const revealed = ref(false)
const showHint = ref(false)
const completedCount = ref(0)
const reviewedCount = ref(0)

const currentVerse = computed(() => queue.value[0] || null)
const isComplete = computed(() => queue.value.length === 0)

const progressPercent = computed(() => {
  const total = completedCount.value + queue.value.length
  if (total === 0) return 100
  return Math.round((completedCount.value / total) * 100)
})

const firstLetterHint = computed(() => {
  const text = currentVerse.value?.text || ''
  return splitScriptureWords(text)
    .map((word) => {
      const m = word.match(/^([^a-zA-Z0-9]*)([a-zA-Z0-9])(.*)$/)
      if (!m) return word
      const trailingPunct = (m[3].match(/[^a-zA-Z0-9]+$/) || [''])[0]
      return `${m[1]}${m[2]}_${trailingPunct}`
    })
    .join(' ')
})

const ratingOptions = computed(() => {
  const v = currentVerse.value
  if (!v) return []
  return REVIEW_RATINGS.map((r) => {
    const preview = scheduleReview(v.srs, r.id)
    return {
      ...r,
      nextLabel: formatInterval(preview.intervalDays)
    }
  })
})

const handleRate = (rating) => {
  const active = currentVerse.value
  if (!active) return

  emit('rate', active.id, rating)
  reviewedCount.value += 1

  const rest = queue.value.slice(1)
  if (rating === 'again') {
    // Re-queue at the end of this session so the user practices it again
    const updatedSrs = scheduleReview(active.srs, rating)
    queue.value = [...rest, { ...active, srs: updatedSrs, status: 'learning' }]
  } else {
    completedCount.value += 1
    queue.value = rest
  }

  revealed.value = false
  showHint.value = false
}
</script>

<style scoped>
.rev-backdrop {
  position: fixed;
  inset: 0;
  z-index: 250;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.rev-modal {
  width: 100%;
  max-width: 600px;
  max-height: 90vh;
  overflow-y: auto;
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-xl);
  display: flex;
  flex-direction: column;
}

.rev-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.15rem 1.5rem 0.9rem;
}

.rev-title {
  margin: 0;
  font-family: var(--heading-font);
  font-size: 1.2rem;
  font-weight: 800;
  color: var(--text-main);
}

.rev-counter {
  font-size: 0.82rem;
  color: var(--text-light);
}

.rev-close {
  border: none;
  background: var(--bg-subtle);
  color: var(--text-light);
  width: 34px;
  height: 34px;
  border-radius: 50%;
  cursor: pointer;
  font-size: 0.95rem;
}

.rev-progress-track {
  height: 4px;
  background: var(--bg-subtle);
  width: 100%;
}

.rev-progress-fill {
  height: 100%;
  background: var(--action-fill);
  transition: width 0.25s ease;
}

.rev-body {
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.rev-card-meta {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.rev-status-pill,
.rev-trans-pill {
  font-size: 0.74rem;
  font-weight: 700;
  padding: 0.2rem 0.6rem;
  border-radius: var(--radius-full);
}

.rev-status-pill.status-learning {
  background: var(--warning-bg);
  color: var(--warning-color);
}

.rev-status-pill.status-maintaining {
  background: color-mix(in srgb, var(--accent-color) 14%, transparent);
  color: var(--accent-color);
}

.rev-status-pill.status-mastered {
  background: var(--success-bg);
  color: var(--success-color);
}

.rev-trans-pill {
  background: var(--bg-subtle);
  color: var(--text-light);
}

.rev-reference {
  margin: 0;
  font-family: var(--heading-font);
  font-size: 1.75rem;
  font-weight: 800;
  color: var(--text-main);
}

.rev-instruction {
  margin: 0;
  color: var(--text-light);
  font-size: 0.95rem;
}

.rev-hint-text {
  margin: 0.75rem 0 0;
  padding: 1rem;
  border-radius: var(--radius-md);
  background: var(--bg-subtle);
  font-family: var(--scripture-font);
  font-size: 1.1rem;
  line-height: 1.7;
  color: var(--text-main);
  letter-spacing: 0.03em;
}

.rev-prompt-actions {
  display: flex;
  gap: 0.75rem;
  margin-top: 1.25rem;
  flex-wrap: wrap;
}

.rev-primary-btn {
  background: var(--action-fill);
  color: #fff;
  border: none;
  border-radius: var(--radius-full);
  padding: 0.7rem 1.4rem;
  font-size: 0.95rem;
  font-weight: 700;
  cursor: pointer;
}

.rev-secondary-btn {
  background: var(--bg-subtle);
  color: var(--text-main);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-full);
  padding: 0.7rem 1.2rem;
  font-size: 0.92rem;
  font-weight: 600;
  cursor: pointer;
}

.rev-scripture {
  margin: 0;
  padding: 1.25rem;
  background: var(--bg-subtle);
  border-radius: var(--radius-md);
  font-family: var(--scripture-font);
  font-size: 1.18rem;
  line-height: 1.75;
  color: var(--text-main);
}

.rev-rate-label {
  margin: 1rem 0 0.5rem;
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--text-light);
}

.rev-rating-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.6rem;
}

@media (max-width: 520px) {
  .rev-rating-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

.rev-rate-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  padding: 0.7rem 0.5rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-color);
  background: var(--elevated);
  cursor: pointer;
  transition: transform var(--transition-fast), border-color var(--transition-fast);
}

.rev-rate-btn:hover {
  transform: translateY(-1px);
}

.rev-rate-name {
  font-weight: 700;
  font-size: 0.92rem;
}

.rev-rate-interval {
  font-size: 0.76rem;
  opacity: 0.82;
}

.rev-rate-btn.tone-error {
  border-color: color-mix(in srgb, var(--error-color) 40%, transparent);
  color: var(--error-color);
  background: var(--error-bg);
}

.rev-rate-btn.tone-warning {
  border-color: color-mix(in srgb, var(--warning-color) 40%, transparent);
  color: var(--warning-color);
  background: var(--warning-bg);
}

.rev-rate-btn.tone-accent {
  border-color: color-mix(in srgb, var(--accent-color) 40%, transparent);
  color: var(--accent-color);
  background: color-mix(in srgb, var(--accent-color) 11%, transparent);
}

.rev-rate-btn.tone-success {
  border-color: color-mix(in srgb, var(--success-color) 40%, transparent);
  color: var(--success-color);
  background: var(--success-bg);
}

.rev-complete {
  padding: 2.25rem 1.5rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.rev-complete-icon {
  width: 54px;
  height: 54px;
  border-radius: 50%;
  background: var(--success-bg);
  color: var(--success-color);
  display: grid;
  place-items: center;
  font-size: 1.6rem;
  font-weight: 800;
}

.rev-complete h3 {
  margin: 0;
  font-family: var(--heading-font);
  font-size: 1.4rem;
  color: var(--text-main);
}

.rev-complete-sub {
  margin: 0 0 0.5rem;
  max-width: 400px;
  color: var(--text-light);
  line-height: 1.55;
}
</style>
