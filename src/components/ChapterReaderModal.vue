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
            v-if="parallelGroups.length > 0 && stage === 'guide'"
            type="button"
            class="ttb-guide-pill"
            @click="showParallelsModal = true"
            title="Compare parallel accounts"
          >
            Parallels
          </button>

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
          <div class="ttb-verse-card" :class="verseHighlightClass(currentVerseObj.verse)">
            <div class="ttb-verse-card-top">
              <div class="ttb-verse-ref-group">
                <span class="ttb-verse-ref">{{ book.name }} {{ chapter }}:{{ currentVerseObj.verse }}</span>
                <button
                  v-if="getNote(book.id, chapter, currentVerseObj.verse)"
                  type="button"
                  class="ttb-note-indicator"
                  @click="openVerseNoteEditor(currentVerseObj)"
                >
                  Note
                </button>
              </div>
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

            <!-- Compact Verse Actions Strip -->
            <div class="ttb-verse-actions-row">
              <button type="button" class="ttb-vact-btn" @click="copyVerses([currentVerseObj])">Copy</button>
              <button type="button" class="ttb-vact-btn" @click="showHighlightPicker = !showHighlightPicker">Highlight</button>
              <button type="button" class="ttb-vact-btn primary" @click="memorizeVerses([currentVerseObj])">Memorize</button>
              <button type="button" class="ttb-vact-btn" @click="shareVerses([currentVerseObj])">Share</button>
              <button type="button" class="ttb-vact-btn" @click="openVerseNoteEditor(currentVerseObj)">
                {{ getNote(book.id, chapter, currentVerseObj.verse) ? 'Edit Note' : 'Add Note' }}
              </button>
              <button type="button" class="ttb-vact-btn" @click="openCompareModal([currentVerseObj.verse])">Compare</button>
              <button type="button" class="ttb-vact-btn" @click="crossRefVerse = currentVerseObj.verse">Cross-Refs</button>
              <button type="button" class="ttb-vact-btn" @click="openReflectionEditor">
                {{ chapterReflection ? 'Edit Reflection' : 'Reflect' }}
              </button>
            </div>

            <div v-if="showHighlightPicker" class="ttb-hl-swatch-bar">
              <button
                v-for="c in HIGHLIGHT_COLORS"
                :key="c.id"
                type="button"
                class="ttb-hl-swatch"
                :style="{ background: c.swatch }"
                :aria-label="`Highlight ${c.label}`"
                @click="applyHighlight([currentVerseObj], c.id)"
              ></button>
              <button
                v-if="getHighlight(book.id, chapter, currentVerseObj.verse)"
                type="button"
                class="ttb-hl-clear"
                @click="clearHighlight([currentVerseObj])"
              >
                Clear
              </button>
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
              :class="[
                { 'is-bookmarked': isBookmarked(v.verse), 'is-selected': selectedVerseNums.includes(v.verse) },
                verseHighlightClass(v.verse)
              ]"
              @click="toggleVerseSelection(v.verse)"
            >
              <button
                type="button"
                class="ttb-full-verse-num"
                @click.stop="handleToggleBookmark(v)"
                :title="isBookmarked(v.verse) ? 'Bookmarked (click to remove)' : 'Click to bookmark verse'"
              >
                {{ v.verse }}
              </button>
              <span class="ttb-full-verse-text">
                {{ v.text }}
                <button
                  v-if="getNote(book.id, chapter, v.verse)"
                  type="button"
                  class="ttb-inline-note-chip"
                  @click.stop="openVerseNoteEditor(v)"
                >
                  Note
                </button>
              </span>
              <button
                type="button"
                class="ttb-mini-bookmark"
                :class="{ bookmarked: isBookmarked(v.verse) }"
                @click.stop="handleToggleBookmark(v)"
                :aria-label="`Bookmark verse ${v.verse}`"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" :fill="isBookmarked(v.verse) ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
              </button>
            </div>

            <!-- Study & Reflection Questions (Opt-In in Settings) -->
            <div v-if="userSettings.showStudyQuestions && studyQuestions.length > 0" class="ttb-study-questions-card">
              <div class="ttb-reflection-head">
                <strong>Study &amp; Reflection Questions</strong>
                <button type="button" class="ttb-vact-btn" @click="openReflectionEditor">Journal Answers</button>
              </div>
              <ol class="ttb-study-q-list">
                <li v-for="(q, idx) in studyQuestions" :key="idx">{{ q }}</li>
              </ol>
            </div>

            <!-- Chapter Reflection Card at Bottom of Chapter -->
            <div class="ttb-reflection-card">
              <div class="ttb-reflection-head">
                <strong>Chapter Reflection</strong>
                <button type="button" class="ttb-vact-btn" @click="openReflectionEditor">
                  {{ chapterReflection ? 'Edit Reflection' : '+ Add Reflection' }}
                </button>
              </div>
              <p v-if="chapterReflection" class="ttb-reflection-body">{{ chapterReflection.text }}</p>
              <p v-else class="ttb-muted-small">Jot down a takeaway or prayer from {{ book.name }} {{ chapter }}.</p>
            </div>
          </div>

          <!-- Floating Multi-Select Verse Action Bar -->
          <div v-if="selectedVerseObjs.length > 0" class="ttb-selection-bar">
            <div class="ttb-selection-top">
              <span class="ttb-selection-label">{{ selectionReferenceLabel }}</span>
              <button type="button" class="ttb-selection-clear" @click="clearSelection">Clear</button>
            </div>
            <div v-if="showHighlightPicker" class="ttb-hl-swatch-bar">
              <button
                v-for="c in HIGHLIGHT_COLORS"
                :key="c.id"
                type="button"
                class="ttb-hl-swatch"
                :style="{ background: c.swatch }"
                :aria-label="`Highlight ${c.label}`"
                @click="applyHighlight(selectedVerseObjs, c.id)"
              ></button>
              <button type="button" class="ttb-hl-clear" @click="clearHighlight(selectedVerseObjs)">Clear</button>
            </div>
            <div class="ttb-selection-actions">
              <button type="button" class="ttb-vact-btn" @click="copyVerses(selectedVerseObjs)">Copy</button>
              <button type="button" class="ttb-vact-btn" @click="bookmarkSelected(selectedVerseObjs)">Bookmark</button>
              <button type="button" class="ttb-vact-btn" @click="showHighlightPicker = !showHighlightPicker">Highlight</button>
              <button type="button" class="ttb-vact-btn primary" @click="memorizeVerses(selectedVerseObjs)">Memorize</button>
              <button type="button" class="ttb-vact-btn" @click="shareVerses(selectedVerseObjs)">Share</button>
              <button type="button" class="ttb-vact-btn" @click="openVerseNoteEditor(selectedVerseObjs[0])">Add Note</button>
              <button type="button" class="ttb-vact-btn" @click="openCompareModal(selectedVerseNums)">Compare</button>
              <button type="button" class="ttb-vact-btn" @click="crossRefVerse = selectedVerseObjs[0].verse">Cross-Refs</button>
            </div>
          </div>

          <footer class="ttb-full-chapter-footer">
            <span class="ttb-muted-small">{{ verses.length }} verses • Tap verses to select, highlight, note, or memorize</span>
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

      <div v-if="toastMessage" class="ttb-reader-toast">{{ toastMessage }}</div>
    </div>

    <NoteEditorModal
      v-if="noteModalState"
      :title="noteModalState.title"
      :verse-preview="noteModalState.versePreview"
      :initial-text="noteModalState.initialText"
      :initial-tags="noteModalState.initialTags"
      :all-tags="studyTags"
      :is-reflection="noteModalState.isReflection"
      @close="noteModalState = null"
      @save="handleSaveNoteModal"
      @delete="handleDeleteNoteModal"
    />

    <CompareTranslationsModal
      v-if="compareVerseNums.length > 0"
      :book="book"
      :chapter="chapter"
      :verses="compareVerseNums"
      :current-translation-id="translationId"
      @close="compareVerseNums = []"
      @memorize="handleMemorizeFromCompare"
    />

    <CrossRefsModal
      v-if="crossRefVerse !== null"
      :book="book"
      :chapter="chapter"
      :verse="crossRefVerse"
      :translation-id="translationId"
      @close="crossRefVerse = null"
      @open-passage="handleOpenRelatedPassage"
    />

    <ParallelPassagesModal
      v-if="showParallelsModal && parallelGroups.length > 0"
      :groups="parallelGroups"
      :current-book-id="book.id"
      :current-chapter="chapter"
      :translation-id="translationId"
      @close="showParallelsModal = false"
      @open-passage="handleOpenRelatedPassage"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { fetchChapterVerses, TRANSLATIONS } from '@/utils/bibleApi'
import { useStudyNotes, HIGHLIGHT_COLORS } from '@/composables/useStudyNotes'
import { useSettings } from '@/composables/useSettings'
import { getParallelsForChapter } from '@/data/parallelPassages'
import NoteEditorModal from '@/components/NoteEditorModal.vue'
import CompareTranslationsModal from '@/components/CompareTranslationsModal.vue'
import CrossRefsModal from '@/components/CrossRefsModal.vue'
import ParallelPassagesModal from '@/components/ParallelPassagesModal.vue'

const router = useRouter()
const { settings: userSettings, recordChapterVisit } = useSettings()
const {
  tags: studyTags,
  getHighlight,
  setHighlight,
  removeHighlight,
  getNote,
  saveNote,
  deleteNote,
  getReflection,
  saveReflection,
  deleteReflection
} = useStudyNotes()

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

const emit = defineEmits(['close', 'complete-chapter', 'toggle-bookmark', 'update:readerMode', 'navigate-chapter'])

const stage = ref('guide') // 'guide' | 'reading'
const guide = ref(null)
const verses = ref([])
const verseIndex = ref(0)
const isLoading = ref(false)
const errorMsg = ref('')
const fullScrollEl = ref(null)
const selectedVerseNums = ref([])
const showHighlightPicker = ref(false)
const noteModalState = ref(null)
const compareVerseNums = ref([])
const crossRefVerse = ref(null)
const showParallelsModal = ref(false)
const studyQuestions = ref([])
const studyQuestionsCache = {}
const toastMessage = ref('')

const parallelGroups = computed(() => getParallelsForChapter(props.book.id, props.chapter))

const loadStudyQuestions = async () => {
  if (!userSettings.value.showStudyQuestions) {
    studyQuestions.value = []
    return
  }
  try {
    let bookQ = studyQuestionsCache[props.book.id]
    if (!bookQ) {
      const baseUrl = import.meta.env.BASE_URL || '/'
      const cleanBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
      const res = await fetch(`${cleanBase}data/study-questions/${props.book.id}.json`)
      bookQ = res.ok ? await res.json() : {}
      studyQuestionsCache[props.book.id] = bookQ
    }
    studyQuestions.value = bookQ[String(props.chapter)] || []
  } catch {
    studyQuestions.value = []
  }
}

const handleOpenRelatedPassage = ({ book: targetBook, chapter: targetChapter, verse: targetVerse }) => {
  crossRefVerse.value = null
  showParallelsModal.value = false
  clearSelection()
  emit('navigate-chapter', { book: targetBook, chapter: targetChapter, verse: targetVerse || 1 })
}
let toastTimer = null

const showToast = (msg) => {
  toastMessage.value = msg
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toastMessage.value = '' }, 2000)
}

const translationAbbr = computed(() => {
  const found = TRANSLATIONS.find(t => t.id === props.translationId)
  return found ? found.abbr : props.translationId.toUpperCase()
})

const chapterReflection = computed(() => getReflection(props.book.id, props.chapter))

const selectedVerseObjs = computed(() => {
  const set = new Set(selectedVerseNums.value)
  return verses.value.filter(v => set.has(v.verse))
})

const formatSelectionReference = (nums) => {
  const sorted = [...nums].sort((a, b) => a - b)
  if (sorted.length === 0) return ''
  if (sorted.length === 1) return `${props.book.name} ${props.chapter}:${sorted[0]}`
  const isContiguous = sorted.every((n, i) => i === 0 || n === sorted[i - 1] + 1)
  if (isContiguous) return `${props.book.name} ${props.chapter}:${sorted[0]}-${sorted[sorted.length - 1]}`
  return `${props.book.name} ${props.chapter}:${sorted.join(', ')}`
}

const selectionReferenceLabel = computed(() => formatSelectionReference(selectedVerseNums.value))

const toggleVerseSelection = (vNum) => {
  if (selectedVerseNums.value.includes(vNum)) {
    selectedVerseNums.value = selectedVerseNums.value.filter(n => n !== vNum)
  } else {
    selectedVerseNums.value = [...selectedVerseNums.value, vNum].sort((a, b) => a - b)
  }
  if (selectedVerseNums.value.length === 0) showHighlightPicker.value = false
}

const clearSelection = () => {
  selectedVerseNums.value = []
  showHighlightPicker.value = false
}

const verseHighlightClass = (vNum) => {
  const hl = getHighlight(props.book.id, props.chapter, vNum)
  return hl ? `ttb-hl-${hl.color}` : ''
}

const applyHighlight = (vObjs, color) => {
  for (const v of vObjs) {
    setHighlight({
      bookId: props.book.id,
      bookName: props.book.name,
      chapter: props.chapter,
      verse: v.verse,
      text: v.text,
      color
    })
  }
  showHighlightPicker.value = false
  clearSelection()
  showToast('Highlight saved')
}

const clearHighlight = (vObjs) => {
  for (const v of vObjs) {
    removeHighlight(props.book.id, props.chapter, v.verse)
  }
  showHighlightPicker.value = false
  clearSelection()
  showToast('Highlight removed')
}

const formatVersesShareText = (vObjs) => {
  const refLabel = formatSelectionReference(vObjs.map(v => v.verse))
  const body = vObjs.length === 1
    ? vObjs[0].text
    : vObjs.map(v => `${v.verse} ${v.text}`).join(' ')
  return `“${body}” — ${refLabel} (${translationAbbr.value})`
}

const copyVerses = async (vObjs) => {
  if (!vObjs.length) return
  try {
    await navigator.clipboard.writeText(formatVersesShareText(vObjs))
    showToast('Copied to clipboard')
  } catch {
    showToast('Could not copy')
  }
  clearSelection()
}

const shareVerses = async (vObjs) => {
  if (!vObjs.length) return
  const text = formatVersesShareText(vObjs)
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title: formatSelectionReference(vObjs.map(v => v.verse)), text })
      clearSelection()
      return
    } catch {}
  }
  await copyVerses(vObjs)
}

const bookmarkSelected = (vObjs) => {
  for (const v of vObjs) {
    handleToggleBookmark(v)
  }
  clearSelection()
  showToast('Bookmarks updated')
}

const memorizeVerses = (vObjs) => {
  if (!vObjs.length) return
  const sorted = [...vObjs].sort((a, b) => a.verse - b.verse)
  const nums = sorted.map(v => v.verse)
  const isContiguous = nums.every((n, i) => i === 0 || n === nums[i - 1] + 1)
  const refStr = isContiguous
    ? formatSelectionReference(nums)
    : `${props.book.name} ${props.chapter}:${nums[0]}`
  clearSelection()
  emit('close')
  router.push({
    path: '/memory',
    query: { ref: refStr, translation: props.translationId }
  })
}

const handleMemorizeFromCompare = ({ reference, translationId: tid }) => {
  compareVerseNums.value = []
  emit('close')
  router.push({
    path: '/memory',
    query: { ref: reference, translation: tid }
  })
}

const openVerseNoteEditor = (vObj) => {
  const existing = getNote(props.book.id, props.chapter, vObj.verse)
  noteModalState.value = {
    isReflection: false,
    verseObj: vObj,
    title: `${props.book.name} ${props.chapter}:${vObj.verse}`,
    versePreview: vObj.text,
    initialText: existing?.text || '',
    initialTags: existing?.tags || []
  }
}

const openReflectionEditor = () => {
  const existing = chapterReflection.value
  noteModalState.value = {
    isReflection: true,
    title: `${props.book.name} ${props.chapter}`,
    versePreview: '',
    initialText: existing?.text || '',
    initialTags: existing?.tags || []
  }
}

const handleSaveNoteModal = ({ text, tags }) => {
  if (!noteModalState.value) return
  if (noteModalState.value.isReflection) {
    saveReflection({
      bookId: props.book.id,
      bookName: props.book.name,
      chapter: props.chapter,
      text,
      tags
    })
    showToast('Reflection saved')
  } else {
    const vObj = noteModalState.value.verseObj
    saveNote({
      bookId: props.book.id,
      bookName: props.book.name,
      chapter: props.chapter,
      verse: vObj.verse,
      verseText: vObj.text,
      text,
      tags
    })
    showToast('Note saved')
  }
  noteModalState.value = null
  clearSelection()
}

const handleDeleteNoteModal = () => {
  if (!noteModalState.value) return
  if (noteModalState.value.isReflection) {
    deleteReflection(props.book.id, props.chapter)
    showToast('Reflection deleted')
  } else {
    deleteNote(props.book.id, props.chapter, noteModalState.value.verseObj.verse)
    showToast('Note deleted')
  }
  noteModalState.value = null
}

const openCompareModal = (nums) => {
  compareVerseNums.value = [...nums].sort((a, b) => a - b)
}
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
    clearSelection()
    recordChapterVisit(props.book.id, props.book.name, props.chapter)
    const shouldShowGuide = userSettings.value.autoShowChapterGuide !== false
    stage.value = shouldShowGuide ? 'guide' : 'reading'
    verses.value = []
    verseIndex.value = 0
    loadGuide()
    loadStudyQuestions()
    if (!shouldShowGuide) {
      loadChapter()
    }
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

/* Verse Actions, Highlights & Reflections */
.ttb-verse-ref-group {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.ttb-note-indicator,
.ttb-inline-note-chip {
  border: none;
  background: color-mix(in srgb, var(--accent-color) 14%, transparent);
  color: var(--accent-color);
  border-radius: var(--radius-full);
  padding: 0.14rem 0.5rem;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
  margin-left: 0.35rem;
}

.ttb-verse-actions-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  padding: 0.65rem 0 0.25rem;
  border-top: 1px solid var(--border-color);
}

.ttb-vact-btn {
  border: 1px solid var(--border-color);
  background: var(--elevated);
  color: var(--text-main);
  border-radius: var(--radius-full);
  padding: 0.32rem 0.72rem;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.ttb-vact-btn.primary {
  background: var(--action-fill);
  color: #fff;
  border-color: transparent;
}

.ttb-hl-swatch-bar {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.45rem 0;
}

.ttb-hl-swatch {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid var(--card-bg);
  box-shadow: 0 0 0 1px var(--border-color);
  cursor: pointer;
}

.ttb-hl-clear {
  border: 1px solid var(--border-color);
  background: transparent;
  color: var(--text-light);
  border-radius: var(--radius-full);
  padding: 0.2rem 0.6rem;
  font-size: 0.75rem;
  cursor: pointer;
}

.ttb-full-verse-row {
  cursor: pointer;
  border-radius: var(--radius-sm);
  padding: 0.35rem 0.5rem;
  transition: background 0.15s ease, box-shadow 0.15s ease;
}

.ttb-full-verse-row.is-selected {
  box-shadow: inset 0 0 0 2px var(--accent-color);
  background: color-mix(in srgb, var(--accent-color) 8%, transparent);
}

.ttb-hl-yellow { background: color-mix(in srgb, #eab308 22%, transparent) !important; }
.ttb-hl-green { background: color-mix(in srgb, #22c55e 20%, transparent) !important; }
.ttb-hl-blue { background: color-mix(in srgb, #3b82f6 20%, transparent) !important; }
.ttb-hl-pink { background: color-mix(in srgb, #ec4899 20%, transparent) !important; }
.ttb-hl-purple { background: color-mix(in srgb, #a855f7 20%, transparent) !important; }

.ttb-selection-bar {
  background: var(--elevated);
  border-top: 1px solid var(--border-color);
  padding: 0.65rem 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.ttb-selection-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ttb-selection-label {
  font-weight: 700;
  font-size: 0.86rem;
  color: var(--accent-color);
}

.ttb-selection-clear {
  border: none;
  background: transparent;
  color: var(--text-light);
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.ttb-selection-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.ttb-study-questions-card {
  margin-top: 1.5rem;
  padding: 1rem 1.15rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-color);
  background: var(--elevated);
}

.ttb-study-q-list {
  margin: 0.5rem 0 0;
  padding-left: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  color: var(--text-main);
  font-size: 0.94rem;
  line-height: 1.55;
}

.ttb-reflection-card {
  margin-top: 1.5rem;
  padding: 1rem 1.15rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-color);
  background: var(--bg-subtle);
}

.ttb-reflection-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.4rem;
  color: var(--text-main);
}

.ttb-reflection-body {
  margin: 0;
  color: var(--text-main);
  line-height: 1.55;
  white-space: pre-wrap;
}

.ttb-verse-text {
  font-family: var(--reader-font-family, var(--scripture-font));
  font-size: var(--reader-font-size, 1.3rem);
  line-height: var(--reader-line-height, 1.75);
}

.ttb-full-verse-text {
  font-family: var(--reader-font-family, var(--scripture-font));
  font-size: var(--reader-font-size, 1.12rem);
  line-height: var(--reader-line-height, 1.7);
}

.ttb-reader-toast {
  position: absolute;
  bottom: 4.5rem;
  left: 50%;
  transform: translateX(-50%);
  background: var(--text-main);
  color: var(--card-bg);
  padding: 0.45rem 1rem;
  border-radius: var(--radius-full);
  font-size: 0.85rem;
  font-weight: 700;
  box-shadow: var(--shadow-md);
  z-index: 20;
}
</style>
