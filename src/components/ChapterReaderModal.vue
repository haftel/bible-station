<template>
  <div class="ttb-reader-backdrop" @click.self="$emit('close')">
    <div class="ttb-reader-shell" role="dialog" aria-modal="true" :aria-label="`${book.name} ${chapter}`">
      <!-- Top Bar -->
      <header class="ttb-reader-header">
        <div class="ttb-reader-title-group">
          <button type="button" class="ttb-back-btn" @click="$emit('close')">
            {{ isInPlan ? '← Plan' : '← All Books' }}
          </button>
          <div>
            <h2 class="ttb-reader-title">{{ book.name }} {{ chapter }}</h2>
            <span class="ttb-reader-sub">{{ translationLabel }}</span>
          </div>
        </div>

        <div class="ttb-reader-controls">
          <!-- Mode Toggle: Verse-by-Verse vs Full Chapter -->
          <div v-if="stage === 'reading'" class="ttb-mode-toggle" role="group" aria-label="Reader mode">
            <button
              type="button"
              class="ttb-mode-btn"
              :class="{ active: readerMode === 'verse' }"
              @click="$emit('update:readerMode', 'verse')"
            >
              Verse-by-Verse
            </button>
            <button
              type="button"
              class="ttb-mode-btn"
              :class="{ active: readerMode === 'chapter' }"
              @click="$emit('update:readerMode', 'chapter')"
            >
              Full Chapter
            </button>
          </div>

          <button
            v-if="stage === 'reading'"
            type="button"
            class="ttb-guide-pill"
            @click="stage = 'guide'"
            title="View summary & historical context"
          >
            Context
          </button>

          <button type="button" class="ttb-icon-btn" @click="$emit('close')" aria-label="Close reader">✕</button>
        </div>
      </header>

      <!-- Stage 1: Chapter Summary & Historical Context -->
      <div v-if="stage === 'guide'" class="ttb-guide-stage">
        <div class="ttb-guide-cards">
          <div class="ttb-guide-card">
            <span class="ttb-guide-badge">Chapter Summary</span>
            <p class="ttb-guide-text">{{ guide?.summary || 'Loading chapter summary...' }}</p>
          </div>

          <div class="ttb-guide-card">
            <span class="ttb-guide-badge ttb-badge-context">Historical Context</span>
            <p class="ttb-guide-text">{{ guide?.historicalContext || 'Loading historical context...' }}</p>
          </div>
        </div>

        <div class="ttb-guide-actions">
          <div class="ttb-guide-mode-pick">
            <span class="ttb-muted-label">Reading mode:</span>
            <div class="ttb-mode-toggle">
              <button
                type="button"
                class="ttb-mode-btn"
                :class="{ active: readerMode === 'verse' }"
                @click="$emit('update:readerMode', 'verse')"
              >
                Verse-by-Verse
              </button>
              <button
                type="button"
                class="ttb-mode-btn"
                :class="{ active: readerMode === 'chapter' }"
                @click="$emit('update:readerMode', 'chapter')"
              >
                Full Chapter
              </button>
            </div>
          </div>

          <button type="button" class="ttb-start-btn" @click="startReading">
            {{ isAlreadyRead ? 'Read Chapter Again →' : 'Start Reading Chapter →' }}
          </button>
        </div>
      </div>

      <!-- Stage 2: Reading (Loading / Error / Verse-by-Verse / Full Chapter) -->
      <div v-else class="ttb-reading-stage">
        <div v-if="isLoading" class="ttb-reader-state">
          <div class="ttb-spinner"></div>
          <p>Loading {{ book.name }} {{ chapter }}...</p>
        </div>

        <div v-else-if="errorMsg" class="ttb-reader-state ttb-error-state">
          <p>{{ errorMsg }}</p>
          <button type="button" class="ttb-btn-secondary" @click="loadChapter">Try Again</button>
        </div>

        <!-- Verse-by-Verse Reader -->
        <div v-else-if="readerMode === 'verse' && currentVerseObj" class="ttb-verse-stage">
          <div class="ttb-verse-card">
            <div class="ttb-verse-card-top">
              <span class="ttb-verse-ref">{{ book.name }} {{ chapter }}:{{ currentVerseObj.verse }}</span>
              <button
                type="button"
                class="ttb-bookmark-btn"
                :class="{ bookmarked: isBookmarked(currentVerseObj.verse) }"
                @click="handleToggleBookmark(currentVerseObj)"
                :title="isBookmarked(currentVerseObj.verse) ? 'Remove bookmark' : 'Bookmark this verse'"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" :fill="isBookmarked(currentVerseObj.verse) ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
                <span>{{ isBookmarked(currentVerseObj.verse) ? 'Bookmarked' : 'Bookmark' }}</span>
              </button>
            </div>

            <div class="ttb-verse-text-scroll">
              <p class="ttb-verse-text">{{ currentVerseObj.text }}</p>
            </div>

            <div class="ttb-verse-nav-row">
              <button
                type="button"
                class="ttb-arrow-btn"
                :disabled="verseIndex === 0"
                @click="prevVerse"
                aria-label="Previous verse"
              >
                ← Previous
              </button>

              <span class="ttb-key-hint">Use ← → arrow keys</span>

              <button
                v-if="verseIndex < verses.length - 1"
                type="button"
                class="ttb-arrow-btn ttb-arrow-next"
                @click="nextVerse"
                aria-label="Next verse"
              >
                Next →
              </button>
              <button
                v-else
                type="button"
                class="ttb-complete-btn"
                @click="handleCompleteChapter"
              >
                {{ isFinishingPlanDay ? 'Day complete' : 'Complete Chapter ✓' }}
              </button>
            </div>
          </div>

          <!-- Bottom Chapter Progress Bar -->
          <footer class="ttb-chapter-progress-bar">
            <div class="ttb-progress-meta">
              <span>Verse {{ verseIndex + 1 }} of {{ verses.length }}</span>
              <span>{{ chapterProgressPercent }}%</span>
            </div>
            <div class="ttb-progress-track">
              <div class="ttb-progress-fill" :style="{ width: `${chapterProgressPercent}%` }"></div>
            </div>
          </footer>
        </div>

        <!-- Full Chapter Reader -->
        <div v-else-if="readerMode === 'chapter'" class="ttb-full-chapter-stage">
          <div ref="fullScrollEl" class="ttb-full-chapter-scroll" @scroll.passive="onFullChapterScroll">
            <div
              v-for="v in verses"
              :key="v.verse"
              :data-verse="v.verse"
              class="ttb-full-verse-row"
              :class="{ 'is-bookmarked': isBookmarked(v.verse) }"
            >
              <button
                type="button"
                class="ttb-full-verse-num"
                @click="handleToggleBookmark(v)"
                :title="isBookmarked(v.verse) ? 'Bookmarked (click to remove)' : 'Click to bookmark verse'"
              >
                {{ v.verse }}
              </button>
              <span class="ttb-full-verse-text">{{ v.text }}</span>
              <button
                type="button"
                class="ttb-mini-bookmark"
                :class="{ bookmarked: isBookmarked(v.verse) }"
                @click="handleToggleBookmark(v)"
                :aria-label="`Bookmark verse ${v.verse}`"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" :fill="isBookmarked(v.verse) ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
              </button>
            </div>
          </div>

          <footer class="ttb-full-chapter-footer">
            <span class="ttb-muted-small">{{ verses.length }} verses • Click any verse number to bookmark</span>
            <button type="button" class="ttb-complete-btn" @click="handleCompleteChapter">
              {{
                isFinishingPlanDay
                  ? 'Complete day'
                  : (isAlreadyRead ? 'Completed — Next Chapter →' : 'Mark Chapter Complete ✓')
              }}
            </button>
          </footer>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { fetchChapterVerses, TRANSLATIONS } from '@/utils/bibleApi'

const props = defineProps({
  book: { type: Object, required: true },
  chapter: { type: Number, required: true },
  translationId: { type: String, default: 'niv2011' },
  readerMode: { type: String, default: 'verse' },
  isAlreadyRead: { type: Boolean, default: false },
  isVerseBookmarkedFn: { type: Function, required: true },
  initialVerse: { type: Number, default: 1 },
  isInPlan: { type: Boolean, default: false },
  isFinishingPlanDay: { type: Boolean, default: false }
})

const emit = defineEmits(['close', 'complete-chapter', 'toggle-bookmark', 'update:readerMode'])

const stage = ref('guide') // 'guide' | 'reading'
const guide = ref(null)
const verses = ref([])
const verseIndex = ref(0)
const isLoading = ref(false)
const errorMsg = ref('')
const fullScrollEl = ref(null)
// Verse number to restore after a reload of the same chapter (e.g. translation change)
let resumeVerseNum = null
let scrollRaf = null

// Full Chapter: track the top-most visible verse so switching to Verse-by-Verse keeps position
const onFullChapterScroll = () => {
  if (scrollRaf) return
  scrollRaf = requestAnimationFrame(() => {
    scrollRaf = null
    const container = fullScrollEl.value
    if (!container) return
    const containerTop = container.getBoundingClientRect().top
    const rows = container.querySelectorAll('.ttb-full-verse-row')
    for (let i = 0; i < rows.length; i++) {
      const rect = rows[i].getBoundingClientRect()
      // First row whose bottom is below the container's top edge (with a small tolerance)
      if (rect.bottom - containerTop > 8) {
        verseIndex.value = i
        return
      }
    }
  })
}

// Full Chapter: scroll so the current verse sits at the top of the scroll area
const scrollFullChapterToCurrentVerse = async () => {
  await nextTick()
  const container = fullScrollEl.value
  if (!container) return
  if (verseIndex.value <= 0) {
    container.scrollTop = 0
    return
  }
  const row = container.querySelectorAll('.ttb-full-verse-row')[verseIndex.value]
  if (!row) return
  const offset = row.getBoundingClientRect().top - container.getBoundingClientRect().top
  container.scrollTop += offset - 8
}

const translationLabel = computed(() => {
  const found = TRANSLATIONS.find(t => t.id === props.translationId)
  return found ? found.label : props.translationId.toUpperCase()
})

const currentVerseObj = computed(() => verses.value[verseIndex.value] || null)

const chapterProgressPercent = computed(() => {
  if (!verses.value.length) return 0
  return Math.round(((verseIndex.value + 1) / verses.value.length) * 100)
})

const isBookmarked = (verseNum) => props.isVerseBookmarkedFn(props.book.id, props.chapter, verseNum)

const loadGuide = async () => {
  try {
    const baseUrl = import.meta.env.BASE_URL || '/'
    const cleanBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
    const res = await fetch(`${cleanBase}data/chapter-guides/${props.book.id}.json`)
    if (res.ok) {
      const data = await res.json()
      guide.value = data[String(props.chapter)] || null
    }
  } catch {
    guide.value = null
  }
}

const loadChapter = async () => {
  isLoading.value = true
  errorMsg.value = ''
  try {
    const result = await fetchChapterVerses(props.book.id, props.chapter, props.translationId)
    verses.value = result.verses
    const wantedVerse = resumeVerseNum ?? props.initialVerse
    resumeVerseNum = null
    const targetIdx = result.verses.findIndex(v => v.verse === wantedVerse)
    verseIndex.value = targetIdx >= 0 ? targetIdx : 0
  } catch (err) {
    errorMsg.value = err.message || 'Could not load chapter text.'
  } finally {
    isLoading.value = false
  }
  if (props.readerMode === 'chapter' && stage.value === 'reading') {
    scrollFullChapterToCurrentVerse()
  }
}

const startReading = () => {
  stage.value = 'reading'
  if (verses.value.length === 0) {
    loadChapter()
  }
}

const prevVerse = () => {
  if (verseIndex.value > 0) {
    verseIndex.value -= 1
  }
}

const nextVerse = () => {
  if (verseIndex.value < verses.value.length - 1) {
    verseIndex.value += 1
  }
}

const handleToggleBookmark = (verseObj) => {
  emit('toggle-bookmark', {
    bookId: props.book.id,
    bookName: props.book.name,
    chapter: props.chapter,
    verse: verseObj.verse,
    text: verseObj.text,
    translation: props.translationId
  })
}

const handleCompleteChapter = () => {
  emit('complete-chapter', {
    bookId: props.book.id,
    chapter: props.chapter
  })
}

const onKeyDown = (e) => {
  if (stage.value !== 'reading' || props.readerMode !== 'verse') return
  if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
  if (e.key === 'ArrowRight') {
    e.preventDefault()
    nextVerse()
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault()
    prevVerse()
  }
}

watch(
  () => [props.book.id, props.chapter, props.translationId],
  (newVal, oldVal) => {
    const sameChapter = oldVal && newVal[0] === oldVal[0] && newVal[1] === oldVal[1]
    if (sameChapter) {
      // Translation change only: keep the reader on the same verse
      resumeVerseNum = currentVerseObj.value?.verse ?? null
      const wasReading = stage.value === 'reading'
      verses.value = []
      if (wasReading) loadChapter()
      return
    }
    resumeVerseNum = null
    stage.value = 'guide'
    verses.value = []
    verseIndex.value = 0
    loadGuide()
  },
  { immediate: true }
)

// Switching modes keeps the same verse: Verse-by-Verse already reads verseIndex,
// Full Chapter needs to scroll that verse into view.
watch(
  () => props.readerMode,
  (mode) => {
    if (mode === 'chapter' && stage.value === 'reading') {
      scrollFullChapterToCurrentVerse()
    }
  }
)

watch(stage, (s) => {
  if (s === 'reading' && props.readerMode === 'chapter' && verses.value.length) {
    scrollFullChapterToCurrentVerse()
  }
})

let previousBodyOverflow = ''

onMounted(() => {
  previousBodyOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  window.addEventListener('keydown', onKeyDown)
})

onUnmounted(() => {
  document.body.style.overflow = previousBodyOverflow
  window.removeEventListener('keydown', onKeyDown)
})
</script>

<style scoped>
.ttb-reader-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.6);
  backdrop-filter: blur(5px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  z-index: 1000;
  overscroll-behavior: contain;
}

.ttb-reader-shell {
  background: var(--bg-color);
  border-radius: var(--radius-xl, 20px);
  box-shadow: var(--shadow-xl);
  width: 100%;
  max-width: 820px;
  max-height: 92vh;
  max-height: 92dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--border-color);
  overscroll-behavior: contain;
}

.ttb-reader-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  padding: 1.1rem 1.5rem;
  background: var(--card-bg);
  border-bottom: 1px solid var(--border-color);
}

.ttb-reader-title-group {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.ttb-back-btn {
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-full);
  padding: 0.4rem 0.85rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-main);
  cursor: pointer;
}

.ttb-reader-title {
  margin: 0;
  font-size: 1.3rem;
  font-family: var(--heading-font);
  color: var(--text-main);
}

.ttb-reader-sub {
  font-size: 0.8rem;
  color: var(--text-light);
}

.ttb-reader-controls {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.ttb-mode-toggle {
  display: inline-flex;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-full);
  padding: 3px;
}

.ttb-mode-btn {
  border: none;
  background: transparent;
  padding: 0.35rem 0.8rem;
  border-radius: var(--radius-full);
  font-size: 0.82rem;
  font-weight: 500;
  color: var(--text-light);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.ttb-mode-btn.active {
  background: var(--card-bg);
  color: var(--accent-color);
  font-weight: 600;
  box-shadow: var(--shadow-xs);
}

.ttb-guide-pill {
  border: 1px solid var(--border-color);
  background: var(--card-bg);
  border-radius: var(--radius-full);
  padding: 0.38rem 0.8rem;
  font-size: 0.82rem;
  font-weight: 500;
  color: var(--text-main);
  cursor: pointer;
}

.ttb-icon-btn {
  width: 34px;
  height: 34px;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-color);
  background: transparent;
  cursor: pointer;
  color: var(--text-light);
  font-size: 1rem;
}

/* Guide Stage */
.ttb-guide-stage {
  padding: 1.75rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.ttb-guide-cards {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.15rem;
}

.ttb-guide-card {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1.35rem 1.5rem;
  box-shadow: var(--shadow-sm);
}

.ttb-guide-badge {
  display: inline-block;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  padding: 0.25rem 0.65rem;
  border-radius: var(--radius-full);
  background: rgba(37, 99, 235, 0.1);
  color: var(--accent-color);
  margin-bottom: 0.7rem;
}

.ttb-badge-context {
  background: rgba(22, 163, 74, 0.1);
  color: var(--secondary-color);
}

.ttb-guide-text {
  margin: 0;
  font-size: 1.02rem;
  line-height: 1.7;
  color: var(--text-main);
}

.ttb-guide-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1rem;
  padding-top: 0.5rem;
}

.ttb-guide-mode-pick {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.ttb-muted-label {
  font-size: 0.88rem;
  color: var(--text-light);
}

.ttb-start-btn {
  background: var(--action-fill);
  color: #fff;
  border: none;
  padding: 0.8rem 1.65rem;
  border-radius: var(--radius-md);
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  box-shadow: var(--shadow-glow);
}

/* Reading Stage */
.ttb-reading-stage {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.ttb-reader-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 3rem 1.5rem;
  color: var(--text-light);
  gap: 1rem;
}

.ttb-spinner {
  width: 30px;
  height: 30px;
  border: 3px solid var(--border-color);
  border-top-color: var(--accent-color);
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Verse-by-Verse */
.ttb-verse-stage {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 1.5rem;
  gap: 1rem;
  overflow: hidden;
}

.ttb-verse-card {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-xl);
  padding: 1.75rem 2.25rem;
  box-shadow: var(--shadow-md);
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.ttb-verse-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1rem;
  flex-shrink: 0;
}

.ttb-verse-ref {
  font-weight: 700;
  font-size: 0.95rem;
  color: var(--accent-color);
  background: rgba(37, 99, 235, 0.08);
  padding: 0.3rem 0.85rem;
  border-radius: var(--radius-full);
}

.ttb-bookmark-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.4rem 0.85rem;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-color);
  background: var(--bg-color);
  color: var(--text-light);
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
}

.ttb-bookmark-btn.bookmarked {
  color: var(--warning-color);
  background: var(--warning-bg);
  border-color: #f59e0b;
}

.ttb-verse-text-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  padding-right: 0.25rem;
  margin-bottom: 1rem;
  display: flex;
  align-items: center;
}

.ttb-verse-text {
  font-family: var(--scripture-font);
  font-size: 1.48rem;
  line-height: 1.75;
  color: var(--text-main);
  margin: auto 0;
}

.ttb-verse-nav-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding-top: 1rem;
  border-top: 1px solid var(--border-color);
  flex-shrink: 0;
}

.ttb-arrow-btn {
  padding: 0.6rem 1.2rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-color);
  background: var(--bg-color);
  font-weight: 600;
  font-size: 0.92rem;
  color: var(--text-main);
  cursor: pointer;
}

.ttb-arrow-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.ttb-arrow-next {
  background: var(--action-fill);
  border-color: var(--accent-color);
  color: #fff;
}

.ttb-key-hint {
  font-size: 0.8rem;
  color: var(--text-light);
}

.ttb-complete-btn {
  padding: 0.65rem 1.35rem;
  border-radius: var(--radius-md);
  border: none;
  background: #107565;
  color: #fff;
  font-weight: 600;
  font-size: 0.95rem;
  cursor: pointer;
}

/* Bottom Progress Bar */
.ttb-chapter-progress-bar {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 0.85rem 1.15rem;
}

.ttb-progress-meta {
  display: flex;
  justify-content: space-between;
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--text-light);
  margin-bottom: 0.45rem;
}

.ttb-progress-track {
  width: 100%;
  height: 8px;
  background: var(--bg-subtle);
  border-radius: var(--radius-full);
  overflow: hidden;
}

.ttb-progress-fill {
  height: 100%;
  background: var(--action-fill);
  border-radius: var(--radius-full);
  transition: width 0.25s ease;
}

/* Full Chapter Mode */
.ttb-full-chapter-stage {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.ttb-full-chapter-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 1.5rem 2rem;
  background: var(--card-bg);
}

.ttb-full-verse-row {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0.45rem 0.6rem;
  border-radius: var(--radius-md);
  transition: background 0.15s ease;
}

.ttb-full-verse-row:hover {
  background: var(--bg-subtle);
}

.ttb-full-verse-row.is-bookmarked {
  background: var(--warning-bg);
}

.ttb-full-verse-num {
  min-width: 28px;
  height: 24px;
  border: none;
  background: transparent;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--accent-color);
  cursor: pointer;
  padding-top: 0.2rem;
  text-align: right;
}

.ttb-full-verse-text {
  flex: 1;
  font-family: var(--scripture-font);
  font-size: 1.14rem;
  line-height: 1.75;
  color: var(--text-main);
}

.ttb-mini-bookmark {
  background: transparent;
  border: none;
  color: var(--text-light);
  opacity: 0.35;
  cursor: pointer;
  padding: 0.25rem;
}

.ttb-full-verse-row:hover .ttb-mini-bookmark,
.ttb-mini-bookmark.bookmarked {
  opacity: 1;
}

.ttb-mini-bookmark.bookmarked {
  color: var(--warning-color);
}

.ttb-full-chapter-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  padding: 1rem 1.5rem;
  background: var(--bg-color);
  border-top: 1px solid var(--border-color);
}

.ttb-muted-small {
  font-size: 0.84rem;
  color: var(--text-light);
}

@media (max-width: 640px) {
  .ttb-reader-backdrop {
    padding: 0.5rem;
  }
  .ttb-reader-shell {
    max-height: 94dvh;
    border-radius: var(--radius-lg);
  }
  .ttb-reader-header {
    padding: 0.85rem 1rem;
  }
  .ttb-verse-stage {
    padding: 0.85rem;
    gap: 0.75rem;
  }
  .ttb-verse-card {
    padding: 1.15rem 1.1rem;
  }
  .ttb-verse-text {
    font-size: 1.22rem;
    line-height: 1.68;
  }
  .ttb-key-hint {
    display: none;
  }
  .ttb-full-chapter-scroll {
    padding: 1rem 1.1rem;
  }
}
</style>
