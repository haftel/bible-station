<template>
  <div class="ww-panel">
    <div class="ww-toolbar">
      <div class="ww-info">
        <span v-if="hasTrackedWeakWords" class="ww-badge">
          Focusing on {{ blankIndices.size }} weak {{ blankIndices.size === 1 ? 'word' : 'words' }}
        </span>
        <span v-else class="ww-hint">
          No weak words recorded for this verse yet — practicing key words to get started.
        </span>
      </div>
      <div class="ww-actions">
        <button type="button" class="ww-btn primary" @click="checkAnswers">Check Answers</button>
        <button type="button" class="ww-btn" @click="resetChallenge">Reset</button>
      </div>
    </div>

    <div class="ww-passage">
      <template v-for="(token, idx) in tokens" :key="idx">
        <span v-if="blankIndices.has(idx)" class="ww-blank-wrap">
          <span v-if="token.lead">{{ token.lead }}</span>
          <input
            v-model="answers[idx]"
            type="text"
            class="ww-input"
            :class="statuses[idx]"
            :style="{ width: `${Math.max(4, token.core.length + 2)}ch` }"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            @keydown.enter.prevent="checkAnswers"
          />
          <span v-if="token.trail">{{ token.trail }}</span>
        </span>
        <span v-else class="ww-word">{{ token.raw }}</span>{{ ' ' }}
      </template>
    </div>

    <p v-if="feedback" class="ww-feedback" :class="allCorrect ? 'success' : 'warn'">
      {{ feedback }}
    </p>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { splitScriptureWords } from '@/utils/srs'

const props = defineProps({
  text: { type: String, required: true },
  weakWords: { type: Object, default: () => ({}) }
})

const emit = defineEmits(['missed', 'mastered', 'complete'])

const normalize = (w) => String(w || '').toLowerCase().replace(/[^a-z0-9]/g, '')

const tokens = computed(() => {
  return splitScriptureWords(props.text)
    .map((raw) => {
      const m = raw.match(/^([^a-zA-Z0-9]*)([a-zA-Z0-9'’-]+)([^a-zA-Z0-9]*)$/)
      if (!m) return { raw, lead: '', core: raw, trail: '', norm: normalize(raw) }
      return { raw, lead: m[1], core: m[2], trail: m[3], norm: normalize(m[2]) }
    })
})

const hasTrackedWeakWords = computed(() => {
  const map = props.weakWords || {}
  return tokens.value.some((t) => (map[t.norm] || 0) > 0)
})

const blankIndices = computed(() => {
  const map = props.weakWords || {}
  const scored = tokens.value
    .map((t, idx) => ({ idx, norm: t.norm, misses: map[t.norm] || 0, len: t.norm.length }))
    .filter((item) => item.len >= 2)

  const weak = scored.filter((item) => item.misses > 0).sort((a, b) => b.misses - a.misses)
  if (weak.length > 0) {
    return new Set(weak.slice(0, Math.max(3, Math.ceil(tokens.value.length * 0.45))).map((x) => x.idx))
  }

  // Fallback: pick substantive words (>= 4 chars)
  const fallback = scored.filter((item) => item.len >= 4)
  const pickCount = Math.max(2, Math.min(8, Math.ceil(fallback.length * 0.35)))
  const step = Math.max(1, Math.floor(fallback.length / pickCount))
  const chosen = new Set()
  for (let i = 0; i < fallback.length && chosen.size < pickCount; i += step) {
    chosen.add(fallback[i].idx)
  }
  return chosen
})

const answers = ref({})
const statuses = ref({})
const feedback = ref('')
const allCorrect = ref(false)

const resetChallenge = () => {
  answers.value = {}
  statuses.value = {}
  feedback.value = ''
  allCorrect.value = false
}

watch(() => props.text, resetChallenge)

const checkAnswers = () => {
  let correctCount = 0
  let total = blankIndices.value.size
  const nextStatuses = {}

  for (const idx of blankIndices.value) {
    const expected = tokens.value[idx]?.norm || ''
    const given = normalize(answers.value[idx] || '')
    if (given && given === expected) {
      nextStatuses[idx] = 'is-correct'
      correctCount += 1
      emit('mastered', expected)
    } else {
      nextStatuses[idx] = 'is-wrong'
      if (expected) emit('missed', expected)
    }
  }

  statuses.value = nextStatuses
  if (total > 0 && correctCount === total) {
    allCorrect.value = true
    feedback.value = 'Great work! You nailed every weak word.'
    emit('complete')
  } else {
    allCorrect.value = false
    feedback.value = `${correctCount} of ${total} correct — keep going!`
  }
}
</script>

<style scoped>
.ww-panel {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.ww-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.ww-badge {
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--accent-color);
  background: color-mix(in srgb, var(--accent-color) 12%, transparent);
  padding: 0.28rem 0.7rem;
  border-radius: var(--radius-full);
}

.ww-hint {
  font-size: 0.85rem;
  color: var(--text-light);
}

.ww-actions {
  display: flex;
  gap: 0.5rem;
}

.ww-btn {
  border: 1px solid var(--border-color);
  background: var(--elevated);
  color: var(--text-main);
  border-radius: var(--radius-full);
  padding: 0.45rem 1rem;
  font-size: 0.86rem;
  font-weight: 700;
  cursor: pointer;
}

.ww-btn.primary {
  background: var(--action-fill);
  color: #fff;
  border-color: transparent;
}

.ww-passage {
  padding: 1.25rem;
  border-radius: var(--radius-md);
  background: var(--bg-subtle);
  font-family: var(--scripture-font);
  font-size: 1.18rem;
  line-height: 2.1;
  color: var(--text-main);
}

.ww-blank-wrap {
  display: inline-flex;
  align-items: baseline;
}

.ww-input {
  border: 1.5px solid var(--border-color);
  border-radius: 6px;
  background: var(--card-bg);
  color: var(--text-main);
  font-family: var(--scripture-font);
  font-size: 16px;
  padding: 0.1rem 0.35rem;
  text-align: center;
}

.ww-input.is-correct {
  border-color: var(--success-color);
  background: var(--success-bg);
  color: var(--success-color);
}

.ww-input.is-wrong {
  border-color: var(--error-color);
  background: var(--error-bg);
  color: var(--error-color);
}

.ww-feedback {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 700;
}

.ww-feedback.success { color: var(--success-color); }
.ww-feedback.warn { color: var(--warning-color); }
</style>
