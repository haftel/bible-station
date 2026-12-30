<template>
  <div class="cm-backdrop" @click.self="$emit('close')">
    <div class="cm-modal" role="dialog" aria-modal="true" aria-label="Chapter Memorization">
      <header class="cm-header">
        <div>
          <span class="cm-eyebrow">Progressive Learning</span>
          <h2 class="cm-title">Chapter Memorization</h2>
        </div>
        <button type="button" class="cm-close" @click="$emit('close')" aria-label="Close">✕</button>
      </header>

      <div class="cm-pickers">
        <select v-model="selectedBookId" class="cm-select" aria-label="Book">
          <option v-for="b in ALL_BOOKS" :key="b.id" :value="b.id">{{ b.name }}</option>
        </select>
        <select v-model.number="selectedChapter" class="cm-select" aria-label="Chapter">
          <option v-for="c in chapterCount" :key="c" :value="c">Chapter {{ c }}</option>
        </select>
        <select v-model="selectedTranslation" class="cm-select" aria-label="Translation">
          <option v-for="t in TRANSLATIONS" :key="t.id" :value="t.id">{{ t.abbr }}</option>
        </select>
      </div>

      <div v-if="isLoading" class="cm-state">Loading chapter verses…</div>
      <div v-else-if="errorMsg" class="cm-state error">{{ errorMsg }}</div>

      <div v-else-if="verses.length > 0" class="cm-body">
        <div class="cm-stage-head">
          <div>
            <strong>Stage {{ currentStage }} of {{ verses.length }}</strong>
            <span class="cm-stage-ref"> · {{ stageReference }}</span>
          </div>
          <span class="cm-pct">{{ Math.round((currentStage / verses.length) * 100) }}%</span>
        </div>

        <div class="cm-bar">
          <div class="cm-bar-fill" :style="{ width: `${(currentStage / verses.length) * 100}%` }"></div>
        </div>

        <p class="cm-helper">
          Learn progressively: master verse 1, then verses 1–2, then 1–3, until you know the whole chapter!
        </p>

        <div class="cm-preview">
          <p v-for="v in stageVerses" :key="v.verse" class="cm-verse-line">
            <sup class="cm-vnum">{{ v.verse }}</sup> {{ v.text }}
          </p>
        </div>

        <div class="cm-controls">
          <button
            type="button"
            class="cm-btn"
            :disabled="currentStage <= 1"
            @click="setStage(currentStage - 1)"
          >
            ← Prev Stage
          </button>

          <button type="button" class="cm-btn primary" @click="practiceCurrentStage">
            Practice {{ stageReference }} →
          </button>

          <button
            type="button"
            class="cm-btn"
            :disabled="currentStage >= verses.length"
            @click="setStage(currentStage + 1)"
          >
            Next Stage →
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { ALL_BOOKS, TRANSLATIONS, fetchChapterVerses } from '@/utils/bibleApi'

const STORAGE_KEY = 'bible_station_chapter_mem_v1'

const props = defineProps({
  initialTranslation: { type: String, default: 'niv2011' }
})

const emit = defineEmits(['close', 'practice'])

const selectedBookId = ref('PSA')
const selectedChapter = ref(23)
const selectedTranslation = ref(props.initialTranslation || 'niv2011')
const verses = ref([])
const currentStage = ref(1)
const isLoading = ref(false)
const errorMsg = ref('')

const savedStages = ref({})

const loadSavedStages = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) savedStages.value = JSON.parse(raw) || {}
  } catch {}
}

const persistStage = (bookId, ch, stage) => {
  const key = `${bookId}:${ch}`
  savedStages.value = { ...savedStages.value, [key]: stage }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedStages.value))
  } catch {}
}

const selectedBook = computed(() => ALL_BOOKS.find((b) => b.id === selectedBookId.value) || ALL_BOOKS[0])
const chapterCount = computed(() => selectedBook.value?.chapters || 1)

const stageVerses = computed(() => verses.value.slice(0, currentStage.value))

const stageReference = computed(() => {
  const name = selectedBook.value.name
  if (currentStage.value <= 1) return `${name} ${selectedChapter.value}:1`
  return `${name} ${selectedChapter.value}:1-${currentStage.value}`
})

const loadChapter = async () => {
  isLoading.value = true
  errorMsg.value = ''
  try {
    const res = await fetchChapterVerses(selectedBookId.value, selectedChapter.value, selectedTranslation.value)
    verses.value = res.verses
    const key = `${selectedBookId.value}:${selectedChapter.value}`
    const stored = Number(savedStages.value[key]) || 1
    currentStage.value = Math.max(1, Math.min(stored, res.verses.length))
  } catch (err) {
    errorMsg.value = err.message || 'Could not load chapter.'
    verses.value = []
  } finally {
    isLoading.value = false
  }
}

const setStage = (next) => {
  const clamped = Math.max(1, Math.min(next, verses.value.length))
  currentStage.value = clamped
  persistStage(selectedBookId.value, selectedChapter.value, clamped)
}

const practiceCurrentStage = () => {
  persistStage(selectedBookId.value, selectedChapter.value, currentStage.value)
  emit('practice', {
    reference: stageReference.value,
    translationId: selectedTranslation.value
  })
}

watch(selectedBookId, () => {
  if (selectedChapter.value > chapterCount.value) {
    selectedChapter.value = 1
  }
  loadChapter()
})

watch([selectedChapter, selectedTranslation], loadChapter)

onMounted(() => {
  loadSavedStages()
  loadChapter()
})
</script>

<style scoped>
.cm-backdrop {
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

.cm-modal {
  width: 100%;
  max-width: 640px;
  max-height: 90vh;
  overflow-y: auto;
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-xl);
  padding: 1.35rem 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.cm-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.cm-eyebrow {
  display: block;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--accent-color);
}

.cm-title {
  margin: 0.1rem 0 0;
  font-family: var(--heading-font);
  font-size: 1.35rem;
  font-weight: 800;
  color: var(--text-main);
}

.cm-close {
  border: none;
  background: var(--bg-subtle);
  color: var(--text-light);
  width: 34px;
  height: 34px;
  border-radius: 50%;
  cursor: pointer;
}

.cm-pickers {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.cm-select {
  border: 1px solid var(--border-color);
  background: var(--elevated);
  color: var(--text-main);
  border-radius: var(--radius-sm);
  padding: 0.45rem 0.7rem;
  font-size: 0.9rem;
  font-weight: 600;
}

.cm-state {
  padding: 1.5rem 0;
  text-align: center;
  color: var(--text-light);
}

.cm-state.error { color: var(--error-color); }

.cm-body {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.cm-stage-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  color: var(--text-main);
}

.cm-stage-ref {
  color: var(--accent-color);
  font-weight: 700;
}

.cm-pct {
  font-weight: 800;
  color: var(--accent-color);
}

.cm-bar {
  height: 8px;
  border-radius: var(--radius-full);
  background: var(--bg-subtle);
  overflow: hidden;
}

.cm-bar-fill {
  height: 100%;
  background: var(--action-fill);
  transition: width 0.25s ease;
}

.cm-helper {
  margin: 0;
  font-size: 0.86rem;
  color: var(--text-light);
}

.cm-preview {
  max-height: 280px;
  overflow-y: auto;
  padding: 1rem 1.15rem;
  border-radius: var(--radius-md);
  background: var(--bg-subtle);
  font-family: var(--scripture-font);
  font-size: 1.04rem;
  line-height: 1.65;
  color: var(--text-main);
}

.cm-verse-line {
  margin: 0 0 0.5rem;
}

.cm-verse-line:last-child { margin-bottom: 0; }

.cm-vnum {
  font-family: var(--body-font);
  font-weight: 700;
  color: var(--accent-color);
  margin-right: 0.25rem;
}

.cm-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.cm-btn {
  border: 1px solid var(--border-color);
  background: var(--elevated);
  color: var(--text-main);
  border-radius: var(--radius-full);
  padding: 0.55rem 1rem;
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;
}

.cm-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.cm-btn.primary {
  background: var(--action-fill);
  color: #fff;
  border-color: transparent;
}
</style>
