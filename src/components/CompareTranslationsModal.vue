<template>
  <div class="cmp-backdrop" @click.self="$emit('close')">
    <div class="cmp-modal" role="dialog" aria-modal="true" :aria-label="`Compare translations for ${referenceDisplay}`">
      <header class="cmp-header">
        <div>
          <span class="cmp-eyebrow">Translation Comparison</span>
          <h2 class="cmp-title">{{ referenceDisplay }}</h2>
        </div>
        <button type="button" class="cmp-close" @click="$emit('close')" aria-label="Close">✕</button>
      </header>

      <div class="cmp-controls">
        <label class="cmp-diff-toggle">
          <input v-model="highlightDiffs" type="checkbox" />
          <span>Highlight wording differences</span>
        </label>

        <div class="cmp-base-picker" v-if="highlightDiffs">
          <span class="cmp-muted">Compare against:</span>
          <select v-model="baseTranslationId" class="cmp-select">
            <option v-for="t in activeTranslationObjs" :key="t.id" :value="t.id">
              {{ t.abbr }}{{ t.year ? ` (${t.year})` : '' }}
            </option>
          </select>
        </div>
      </div>

      <!-- Translation Selector Pills -->
      <div class="cmp-pills" role="group" aria-label="Translations to compare">
        <button
          v-for="t in TRANSLATIONS"
          :key="t.id"
          type="button"
          class="cmp-pill"
          :class="{ active: selectedIds.includes(t.id) }"
          @click="toggleTranslation(t.id)"
        >
          {{ t.abbr }}{{ t.year === '1984' ? ' ’84' : '' }}
        </button>
      </div>

      <!-- Vertically Stacked Translations -->
      <div class="cmp-list">
        <article v-for="t in activeTranslationObjs" :key="t.id" class="cmp-card">
          <div class="cmp-card-top">
            <div class="cmp-trans-info">
              <strong class="cmp-trans-abbr">{{ t.abbr }}</strong>
              <span class="cmp-trans-name">{{ t.label }}</span>
              <span v-if="highlightDiffs && t.id === baseTranslationId" class="cmp-base-badge">Base</span>
            </div>
            <div class="cmp-card-actions">
              <button
                type="button"
                class="cmp-action-btn"
                :disabled="!loadedTexts[t.id]"
                @click="copyTranslation(t)"
              >
                {{ copiedId === t.id ? 'Copied ✓' : 'Copy' }}
              </button>
              <button
                type="button"
                class="cmp-action-btn primary"
                :disabled="!loadedTexts[t.id]"
                @click="$emit('memorize', { reference: referenceDisplay, translationId: t.id })"
              >
                Memorize
              </button>
            </div>
          </div>

          <p v-if="loadingMap[t.id]" class="cmp-loading">Loading {{ t.abbr }}…</p>
          <p v-else-if="errorMap[t.id]" class="cmp-error">{{ errorMap[t.id] }}</p>
          <p v-else class="cmp-text">
            <template v-if="highlightDiffs && t.id !== baseTranslationId && baseText">
              <template v-for="(tok, idx) in getDiffTokens(t.id)" :key="idx">
                <mark v-if="tok.isDifferent" class="cmp-diff-word">{{ tok.text }}</mark>
                <template v-else>{{ tok.text }}</template>{{ idx < getDiffTokens(t.id).length - 1 ? ' ' : '' }}
              </template>
            </template>
            <template v-else>
              {{ loadedTexts[t.id] }}
            </template>
          </p>
        </article>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { TRANSLATIONS, fetchChapterVerses } from '@/utils/bibleApi'
import { diffVerseWords } from '@/utils/textDiff'

const props = defineProps({
  book: { type: Object, required: true },
  chapter: { type: Number, required: true },
  verses: { type: Array, required: true }, // sorted array of verse numbers, e.g. [16] or [16, 17, 18]
  currentTranslationId: { type: String, default: 'niv2011' }
})

defineEmits(['close', 'memorize'])

const DEFAULT_COMPARE = ['niv2011', 'esv', 'kjv', 'nlt', 'nasb', 'csb']

const selectedIds = ref(
  DEFAULT_COMPARE.includes(props.currentTranslationId)
    ? [...DEFAULT_COMPARE]
    : [props.currentTranslationId, ...DEFAULT_COMPARE.slice(0, 5)]
)
const baseTranslationId = ref(props.currentTranslationId || 'niv2011')
const highlightDiffs = ref(true)
const loadedTexts = ref({})
const loadingMap = ref({})
const errorMap = ref({})
const copiedId = ref('')

const referenceDisplay = computed(() => {
  const nums = [...props.verses].sort((a, b) => a - b)
  if (nums.length === 0) return `${props.book.name} ${props.chapter}`
  if (nums.length === 1) return `${props.book.name} ${props.chapter}:${nums[0]}`
  const isContiguous = nums.every((n, i) => i === 0 || n === nums[i - 1] + 1)
  if (isContiguous) {
    return `${props.book.name} ${props.chapter}:${nums[0]}-${nums[nums.length - 1]}`
  }
  return `${props.book.name} ${props.chapter}:${nums.join(', ')}`
})

const activeTranslationObjs = computed(() =>
  TRANSLATIONS.filter((t) => selectedIds.value.includes(t.id))
)

const baseText = computed(() => loadedTexts.value[baseTranslationId.value] || '')

const loadTranslation = async (tid) => {
  if (loadedTexts.value[tid] || loadingMap.value[tid]) return
  loadingMap.value = { ...loadingMap.value, [tid]: true }
  errorMap.value = { ...errorMap.value, [tid]: '' }
  try {
    const res = await fetchChapterVerses(props.book.id, props.chapter, tid)
    const wantedSet = new Set(props.verses)
    const joined = res.verses
      .filter((v) => wantedSet.has(v.verse))
      .map((v) => (props.verses.length > 1 ? `${v.verse} ${v.text}` : v.text))
      .join(' ')
    loadedTexts.value = { ...loadedTexts.value, [tid]: joined || '(Verse not found in this translation)' }
  } catch (err) {
    errorMap.value = { ...errorMap.value, [tid]: err.message || 'Could not load translation.' }
  } finally {
    loadingMap.value = { ...loadingMap.value, [tid]: false }
  }
}

const loadAllSelected = () => {
  for (const tid of selectedIds.value) {
    loadTranslation(tid)
  }
}

const toggleTranslation = (tid) => {
  if (selectedIds.value.includes(tid)) {
    if (selectedIds.value.length <= 1) return
    selectedIds.value = selectedIds.value.filter((id) => id !== tid)
    if (baseTranslationId.value === tid) {
      baseTranslationId.value = selectedIds.value[0]
    }
  } else {
    selectedIds.value = [...selectedIds.value, tid]
    loadTranslation(tid)
  }
}

const getDiffTokens = (tid) => {
  const txt = loadedTexts.value[tid] || ''
  return diffVerseWords(baseText.value, txt)
}

const copyTranslation = async (t) => {
  const txt = loadedTexts.value[t.id]
  if (!txt) return
  try {
    await navigator.clipboard.writeText(`“${txt}” — ${referenceDisplay.value} (${t.abbr})`)
    copiedId.value = t.id
    setTimeout(() => {
      if (copiedId.value === t.id) copiedId.value = ''
    }, 1800)
  } catch {}
}

onMounted(loadAllSelected)
watch(() => props.verses, () => {
  loadedTexts.value = {}
  loadAllSelected()
})
</script>

<style scoped>
.cmp-backdrop {
  position: fixed;
  inset: 0;
  z-index: 260;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.cmp-modal {
  width: 100%;
  max-width: 720px;
  max-height: 90vh;
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-xl);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.cmp-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 1.25rem 1.5rem 0.75rem;
}

.cmp-eyebrow {
  display: block;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--accent-color);
}

.cmp-title {
  margin: 0.1rem 0 0;
  font-family: var(--heading-font);
  font-size: 1.35rem;
  font-weight: 800;
  color: var(--text-main);
}

.cmp-close {
  border: none;
  background: var(--bg-subtle);
  color: var(--text-light);
  width: 34px;
  height: 34px;
  border-radius: 50%;
  cursor: pointer;
}

.cmp-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  padding: 0 1.5rem 0.75rem;
}

.cmp-diff-toggle {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--text-main);
  cursor: pointer;
}

.cmp-base-picker {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.cmp-muted {
  font-size: 0.84rem;
  color: var(--text-light);
}

.cmp-select {
  border: 1px solid var(--border-color);
  background: var(--elevated);
  color: var(--text-main);
  border-radius: var(--radius-sm);
  padding: 0.3rem 0.55rem;
  font-size: 0.85rem;
}

.cmp-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  padding: 0 1.5rem 0.9rem;
  border-bottom: 1px solid var(--border-color);
}

.cmp-pill {
  border: 1px solid var(--border-color);
  background: var(--bg-subtle);
  color: var(--text-light);
  border-radius: var(--radius-full);
  padding: 0.25rem 0.65rem;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}

.cmp-pill.active {
  background: color-mix(in srgb, var(--accent-color) 16%, transparent);
  border-color: var(--accent-color);
  color: var(--accent-color);
}

.cmp-list {
  flex: 1;
  overflow-y: auto;
  padding: 1rem 1.5rem 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.cmp-card {
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 1rem 1.15rem;
  background: var(--elevated);
}

.cmp-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-bottom: 0.55rem;
}

.cmp-trans-info {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.cmp-trans-abbr {
  font-family: var(--heading-font);
  font-size: 0.95rem;
  color: var(--accent-color);
}

.cmp-trans-name {
  font-size: 0.82rem;
  color: var(--text-light);
}

.cmp-base-badge {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.12rem 0.45rem;
  border-radius: var(--radius-full);
  background: var(--bg-subtle);
  color: var(--text-light);
}

.cmp-card-actions {
  display: flex;
  gap: 0.4rem;
}

.cmp-action-btn {
  border: 1px solid var(--border-color);
  background: var(--card-bg);
  color: var(--text-main);
  border-radius: var(--radius-full);
  padding: 0.28rem 0.75rem;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.cmp-action-btn.primary {
  background: var(--action-fill);
  color: #fff;
  border-color: transparent;
}

.cmp-text {
  margin: 0;
  font-family: var(--scripture-font);
  font-size: 1.05rem;
  line-height: 1.65;
  color: var(--text-main);
}

.cmp-diff-word {
  background: color-mix(in srgb, #f59e0b 28%, transparent);
  color: inherit;
  border-radius: 4px;
  padding: 0.02rem 0.2rem;
}

.cmp-loading {
  margin: 0;
  color: var(--text-light);
  font-size: 0.9rem;
}

.cmp-error {
  margin: 0;
  color: var(--error-color);
  font-size: 0.9rem;
}
</style>
