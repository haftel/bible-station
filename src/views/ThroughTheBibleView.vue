<template>
  <div class="ttb-page">
    <!-- Top Status & Hero Section -->
    <section class="ttb-hero">
      <div class="ttb-container">
        <div class="ttb-top-bar">
          <!-- Always-visible Number of Read-Throughs status counter -->
          <div class="ttb-readthrough-counter" aria-label="Number of read-throughs">
            <span class="ttb-counter-label">Number of read-throughs:</span>
            <span class="ttb-counter-value">{{ readThroughCount }}</span>
          </div>

          <div class="ttb-top-actions">
            <div class="ttb-trans-select-wrap">
              <span class="ttb-trans-sizer" aria-hidden="true">{{ selectedTranslationLabel }}</span>
              <select v-model="selectedTranslation" class="ttb-trans-select" aria-label="Bible Translation">
                <option v-for="t in TRANSLATIONS" :key="t.id" :value="t.id">
                  {{ t.label }}
                </option>
              </select>
              <svg class="ttb-trans-chevron" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </div>

            <router-link to="/notes" class="ttb-action-pill">
              <span>Notes</span>
              <span v-if="studyItemCount" class="ttb-badge-count">{{ studyItemCount }}</span>
            </router-link>

            <button type="button" class="ttb-action-pill" @click="showBookmarks = true">
              <span>Bookmarks</span>
              <span v-if="bookmarks.length" class="ttb-badge-count">{{ bookmarks.length }}</span>
            </button>

            <button type="button" class="ttb-action-pill" @click="showSyncModal = true">
              <span class="ttb-sync-dot" :class="syncDotClass"></span>
              <span>{{ user ? 'Synced' : (isSupabaseConfigured ? 'Sign In to Sync' : 'Local Sync') }}</span>
            </button>

            <button type="button" class="ttb-action-pill" @click="showOnboarding = true">
              Edit Progress
            </button>
          </div>
        </div>

        <div class="ttb-hero-content">
          <h1 class="ttb-title">Through the Bible</h1>
          <p class="ttb-subtitle">
            Read by verse or chapter, follow a plan, and track your progress.
          </p>
        </div>

        <!-- Interactive Overall Progress Card -->
        <div class="ttb-progress-card">
          <div class="ttb-progress-header">
            <div>
              <span class="ttb-progress-kicker">Current Read-Through Progress</span>
              <div class="ttb-progress-headline">
                <span class="ttb-big-percent">{{ overallPercent }}%</span>
                <span class="ttb-progress-counts">
                  {{ totalChaptersRead.toLocaleString() }} / {{ TOTAL_CHAPTERS.toLocaleString() }} chapters • {{ completedBooksCount }} / 66 books
                </span>
              </div>
            </div>

            <button
              type="button"
              class="ttb-continue-btn"
              @click="openChapter(nextRecommendedChapter.book, nextRecommendedChapter.chapter)"
            >
              Continue: {{ nextRecommendedChapter.book.name }} {{ nextRecommendedChapter.chapter }} →
            </button>
          </div>

          <div class="ttb-main-bar-track" role="progressbar" :aria-valuenow="overallPercent" aria-valuemin="0" aria-valuemax="100">
            <div class="ttb-main-bar-fill" :class="{ 'is-complete': TOTAL_CHAPTERS > 0 && totalChaptersRead >= TOTAL_CHAPTERS }" :style="{ width: `${overallPercent}%` }"></div>
          </div>

          <div class="ttb-split-bars">
            <div class="ttb-mini-bar-item">
              <div class="ttb-mini-bar-meta">
                <span>Old Testament</span>
                <span>{{ otProgress.read }} / {{ otProgress.total }} ch ({{ otProgress.percent }}%)</span>
              </div>
              <div class="ttb-mini-track">
                <div class="ttb-mini-fill" :class="{ 'is-complete': otProgress.total > 0 && otProgress.read >= otProgress.total }" :style="{ width: `${otProgress.percent}%` }"></div>
              </div>
            </div>

            <div class="ttb-mini-bar-item">
              <div class="ttb-mini-bar-meta">
                <span>New Testament</span>
                <span>{{ ntProgress.read }} / {{ ntProgress.total }} ch ({{ ntProgress.percent }}%)</span>
              </div>
              <div class="ttb-mini-track">
                <div class="ttb-mini-fill" :class="{ 'is-complete': ntProgress.total > 0 && ntProgress.read >= ntProgress.total }" :style="{ width: `${ntProgress.percent}%` }"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Recently Read History Strip -->
        <div v-if="readingHistory.length > 0" class="ttb-recent-strip">
          <span class="ttb-recent-label">Recently Read:</span>
          <div class="ttb-recent-pills">
            <button
              v-for="item in readingHistory.slice(0, 10)"
              :key="`${item.bookId}:${item.chapter}`"
              type="button"
              class="ttb-recent-pill"
              @click="openHistoryItem(item)"
            >
              {{ item.bookName }} {{ item.chapter }}
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- Section Switcher: Books vs Reading Plans -->
    <section class="ttb-explorer">
      <div class="ttb-container">
        <div class="ttb-section-switch" role="tablist" aria-label="Through the Bible sections">
          <button
            type="button"
            role="tab"
            :aria-selected="activeSection === 'books'"
            class="ttb-section-tab"
            :class="{ active: activeSection === 'books' }"
            @click="activeSection = 'books'"
          >
            Books &amp; Chapters
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="activeSection === 'plans'"
            class="ttb-section-tab"
            :class="{ active: activeSection === 'plans' }"
            @click="activeSection = 'plans'"
          >
            Reading Plans
            <span v-if="plans.length" class="ttb-badge-count">{{ plans.length }}</span>
          </button>
        </div>

        <ReadingPlansPanel
          v-if="activeSection === 'plans'"
          :plans="plans"
          :active-plan="activePlan"
          :completed-chapters="completedChapters"
          :get-plan-stats="getPlanStats"
          :is-chapter-read="isChapterRead"
          :start-premade-plan="startPremadePlan"
          :create-plan="createPlan"
          :set-active-plan="setActivePlan"
          :delete-plan="deletePlan"
          :catch-up-plan="catchUpPlan"
          :toggle-plan-chapter="togglePlanChapter"
          :toggle-plan-day="togglePlanDay"
          :mark-chapter-read="markChapterRead"
          :selected-day-override="selectedPlanDay"
          @open-missed-options="(info) => (missedReadingInfo = info)"
          @open-chapter="({ book, chapter, planContext }) => openChapter(book, chapter, 1, planContext)"
        />

        <template v-else>
        <div class="ttb-explorer-toolbar">
          <div class="ttb-filter-tabs">
            <button type="button" class="ttb-filter-tab" :class="{ active: testamentFilter === 'ALL' }" @click="testamentFilter = 'ALL'">
              All Books (66)
            </button>
            <button type="button" class="ttb-filter-tab" :class="{ active: testamentFilter === 'OT' }" @click="testamentFilter = 'OT'">
              Old Testament (39)
            </button>
            <button type="button" class="ttb-filter-tab" :class="{ active: testamentFilter === 'NT' }" @click="testamentFilter = 'NT'">
              New Testament (27)
            </button>
            <button type="button" class="ttb-filter-tab" :class="{ active: testamentFilter === 'UNCOMPLETED' }" @click="testamentFilter = 'UNCOMPLETED'">
              Uncompleted Books ({{ uncompletedBooksCount }})
            </button>
          </div>

          <input
            v-model="bookSearch"
            type="text"
            class="ttb-book-search"
            placeholder="Search books (e.g. Psalms, Romans)..."
          />
        </div>

        <div v-if="filteredBooks.length" class="ttb-books-grid">
          <div
            v-for="book in filteredBooks"
            :key="book.id"
            class="ttb-book-card"
            :class="{
              'is-complete': isBookCompleted(book.id),
              'is-selected': selectedBook?.id === book.id
            }"
          >
            <div class="ttb-book-card-main" @click="selectBook(book)">
              <div class="ttb-book-card-top">
                <span class="ttb-book-testament">{{ book.testament }}</span>
                <span v-if="isBookCompleted(book.id)" class="ttb-book-done-badge">✓ Complete</span>
              </div>
              <h3 class="ttb-book-card-title">{{ book.name }}</h3>
              <p class="ttb-book-card-meta">
                {{ getBookProgress(book.id).read }} / {{ book.chapters }} chapters
              </p>
              <div class="ttb-book-bar-track">
                <div class="ttb-book-bar-fill" :style="{ width: `${getBookProgress(book.id).percent}%` }"></div>
              </div>
            </div>

            <!-- Expandable Chapter Menu directly on selected book -->
            <div v-if="selectedBook?.id === book.id" class="ttb-book-chapters-panel">
              <div class="ttb-chapters-panel-top">
                <span class="ttb-panel-label">Select a chapter to read or toggle:</span>
                <button
                  type="button"
                  class="ttb-text-action"
                  @click.stop="toggleBookRead(book.id)"
                >
                  {{ isBookCompleted(book.id) ? 'Unmark Book' : 'Mark Book Read' }}
                </button>
              </div>
              <div class="ttb-chapters-grid">
                <div v-for="ch in book.chapters" :key="ch" class="ttb-ch-cell">
                  <button
                    type="button"
                    class="ttb-ch-btn"
                    :class="{ read: isChapterRead(book.id, ch) }"
                    @click.stop="openChapter(book, ch)"
                    :title="`Read ${book.name} ${ch}`"
                  >
                    {{ ch }}
                  </button>
                  <button
                    type="button"
                    class="ttb-ch-check"
                    :class="{ checked: isChapterRead(book.id, ch) }"
                    @click.stop="toggleChapterRead(book.id, ch)"
                    :title="isChapterRead(book.id, ch) ? 'Mark unread' : 'Mark read'"
                    :aria-label="`Toggle ${book.name} chapter ${ch} read`"
                  >
                    ✓
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <p v-else class="ttb-books-empty">
          {{
            testamentFilter === 'UNCOMPLETED' && !bookSearch.trim()
              ? 'All 66 books are completed!'
              : 'No books match your current filter.'
          }}
        </p>
        </template>
      </div>
    </section>

    <!-- Onboarding / Edit Progress Modal -->
    <ThroughTheBibleOnboarding
      v-if="showOnboarding"
      :initial-read-throughs="readThroughCount"
      :initial-chapters="completedChapters"
      :allow-close="onboarded"
      :user="user"
      :is-supabase-configured="isSupabaseConfigured"
      @save="handleOnboardingSave"
      @open-sync="showSyncModal = true"
      @close="showOnboarding = false"
    />

    <!-- Chapter Summary, Historical Context & Dual Reader Modal -->
    <ChapterReaderModal
      v-if="activeReader"
      :book="activeReader.book"
      :chapter="activeReader.chapter"
      :initial-verse="activeReader.verse || 1"
      :translation-id="selectedTranslation"
      v-model:reader-mode="readerMode"
      :is-already-read="isActiveReaderChapterRead"
      :is-in-plan="Boolean(activeReader.planContext)"
      :is-finishing-plan-day="isFinishingActivePlanDay"
      :is-verse-bookmarked-fn="isVerseBookmarked"
      @close="activeReader = null"
      @toggle-bookmark="toggleBookmark"
      @navigate-chapter="({ book, chapter, verse }) => openChapter(book, chapter, verse)"
      @complete-chapter="handleChapterComplete"
    />

    <!-- Missed Reading Plan Popup -->
    <MissedReadingPlanModal
      v-if="missedReadingInfo"
      :info="missedReadingInfo"
      @read-both-today="handleMissedReadBothToday"
      @shift-dates="handleMissedShiftDates"
      @redistribute="handleMissedRedistribute"
      @dismiss="handleMissedDismiss"
    />

    <!-- Bookmarks Drawer -->
    <BookmarksDrawer
      v-if="showBookmarks"
      :bookmarks="bookmarks"
      @close="showBookmarks = false"
      @remove="removeBookmark"
      @open-bookmark="handleOpenBookmark"
    />

    <!-- Sync Account Modal -->
    <SyncAccountModal
      v-if="showSyncModal"
      :is-supabase-configured="isSupabaseConfigured"
      :user="user"
      :sync-status="syncStatus"
      :sync-error="syncError"
      :sign-in-fn="signInWithEmail"
      :sign-up-fn="signUpWithEmail"
      @close="showSyncModal = false"
      @sign-out="signOut"
      @sync-now="handleSyncNow"
    />

    <!-- Bible Completion Celebration Pop-up -->
    <div v-if="showCompletionModal" class="ttb-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="completion-title">
      <div class="ttb-celebration-modal">
        <Trophy class="ttb-celebration-icon" :size="48" aria-hidden="true" />
        <h2 id="completion-title" class="ttb-celebration-title">
          Congratulations! You have completed your read-through of the Bible!
        </h2>
        <p class="ttb-celebration-times">
          Times read: <strong>{{ readThroughCount + 1 }}</strong>
        </p>
        <p class="ttb-celebration-sub">
          Every chapter from Genesis to Revelation is complete. Ready to begin your next journey through God's Word?
        </p>
        <div class="ttb-celebration-actions">
          <button type="button" class="ttb-read-again-btn" @click="startReadAgain">
            Read Again
          </button>
          <button type="button" class="ttb-btn-secondary" @click="showCompletionModal = false">
            Stay Here
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { Trophy } from '@lucide/vue'
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ALL_BOOKS, TOTAL_CHAPTERS, TRANSLATIONS } from '@/utils/bibleApi'
import { useThroughTheBible } from '@/composables/useThroughTheBible'
import { useReadingPlans } from '@/composables/useReadingPlans'
import { useStudyNotes } from '@/composables/useStudyNotes'
import { useSettings } from '@/composables/useSettings'
import {
  chapterKey,
  getMissedReadingInfo,
  getTodayDateString,
  parseChapterKey
} from '@/utils/readingPlanGenerator'
import ThroughTheBibleOnboarding from '@/components/ThroughTheBibleOnboarding.vue'
import ChapterReaderModal from '@/components/ChapterReaderModal.vue'
import BookmarksDrawer from '@/components/BookmarksDrawer.vue'
import SyncAccountModal from '@/components/SyncAccountModal.vue'
import ReadingPlansPanel from '@/components/ReadingPlansPanel.vue'
import MissedReadingPlanModal from '@/components/MissedReadingPlanModal.vue'

const {
  onboarded,
  readThroughCount,
  completedChapters,
  bookmarks,
  selectedTranslation,
  readerMode,
  showCompletionModal,
  totalChaptersRead,
  overallPercent,
  completedBooksCount,
  otProgress,
  ntProgress,
  nextRecommendedChapter,
  user,
  syncStatus,
  syncError,
  isSupabaseConfigured,
  initSync,
  pullFromSupabase,
  signInWithEmail,
  signUpWithEmail,
  signOut,
  isChapterRead,
  isBookCompleted,
  getBookProgress,
  markChapterRead,
  toggleChapterRead,
  toggleBookRead,
  completeOnboarding,
  startReadAgain,
  isVerseBookmarked,
  toggleBookmark,
  removeBookmark
} = useThroughTheBible()

const route = useRoute()

const {
  plans,
  activePlan,
  pullFromSupabase: pullPlansFromSupabase,
  maybePullOnResume: pullPlansOnResume,
  getPlanStats,
  startPremadePlan,
  createPlan,
  setActivePlan,
  deletePlan,
  catchUpPlan,
  combineMissedDaysIntoToday,
  shiftPlanDatesForCatchUp,
  redistributeUnreadChapters,
  isChapterCompleteInPlan,
  togglePlanChapter,
  togglePlanDay,
  syncReadFromReader
} = useReadingPlans()

const DISMISSED_MISSED_PROMPT_KEY = 'bible_station_dismissed_missed_prompt_v1'

const activeSection = ref(route.query.tab === 'plans' ? 'plans' : 'books')
const selectedPlanDay = ref(null)
const missedReadingInfo = ref(null)
const showOnboarding = ref(!onboarded.value)
const showBookmarks = ref(false)
const showSyncModal = ref(false)
const activeReader = ref(null) // { book, chapter, verse?, planContext? }
const selectedBook = ref(null)
const testamentFilter = ref('ALL')
const bookSearch = ref('')

const selectedTranslationLabel = computed(() => {
  const found = TRANSLATIONS.find(t => t.id === selectedTranslation.value)
  return found ? found.label : selectedTranslation.value
})

const uncompletedBooksCount = computed(() => ALL_BOOKS.length - completedBooksCount.value)

const filteredBooks = computed(() => {
  const q = bookSearch.value.trim().toLowerCase()
  return ALL_BOOKS.filter(b => {
    if (testamentFilter.value === 'UNCOMPLETED') {
      if (isBookCompleted(b.id)) return false
    } else if (testamentFilter.value !== 'ALL' && b.testament !== testamentFilter.value) {
      return false
    }
    if (q && !b.name.toLowerCase().includes(q)) return false
    return true
  })
})

const syncDotClass = computed(() => {
  if (!isSupabaseConfigured) return 'dot-local'
  if (syncStatus.value === 'synced') return 'dot-synced'
  if (syncStatus.value === 'syncing') return 'dot-syncing'
  if (syncStatus.value === 'error') return 'dot-error'
  return 'dot-idle'
})

const selectBook = (book) => {
  selectedBook.value = selectedBook.value?.id === book.id ? null : book
}

const isActiveReaderChapterRead = computed(() => {
  if (!activeReader.value) return false
  const ctx = activeReader.value.planContext
  if (ctx) {
    return isChapterCompleteInPlan(ctx.planId, activeReader.value.book.id, activeReader.value.chapter)
  }
  return isChapterRead(activeReader.value.book.id, activeReader.value.chapter)
})

const getRemainingPlanKeys = (ctx, currentBookId, currentChapter) => {
  if (!ctx) return []
  const plan = plans.value.find(p => p.id === ctx.planId)
  if (!plan) return []
  const doneSet = new Set(plan.completedItems || [])
  const currentKey = chapterKey(currentBookId, currentChapter)
  return (ctx.dayKeys || []).filter(k => k !== currentKey && !doneSet.has(k))
}

const isFinishingActivePlanDay = computed(() => {
  if (!activeReader.value?.planContext) return false
  const ctx = activeReader.value.planContext
  const currentKey = chapterKey(activeReader.value.book.id, activeReader.value.chapter)
  if (!(ctx.dayKeys || []).includes(currentKey)) return false
  return getRemainingPlanKeys(ctx, activeReader.value.book.id, activeReader.value.chapter).length === 0
})

const openChapter = (book, chapter, verse = 1, planContext = null) => {
  activeReader.value = { book, chapter, verse, planContext }
}

const handleOnboardingSave = (payload) => {
  completeOnboarding(payload)
  showOnboarding.value = false
}

const handleChapterComplete = ({ bookId, chapter }) => {
  markChapterRead(bookId, chapter)

  const ctx = activeReader.value?.planContext
  if (ctx) {
    const plan = plans.value.find(p => p.id === ctx.planId)
    if (plan && !(plan.completedItems || []).includes(chapterKey(bookId, chapter))) {
      togglePlanChapter(ctx.planId, bookId, chapter, markChapterRead)
    }

    const updatedPlan = plans.value.find(p => p.id === ctx.planId)
    const doneSet = new Set(updatedPlan?.completedItems || [])
    const currentKey = chapterKey(bookId, chapter)
    const dayKeys = ctx.dayKeys || []
    const curIdx = dayKeys.indexOf(currentKey)

    let nextKey = null
    if (curIdx >= 0) {
      for (let i = curIdx + 1; i < dayKeys.length; i++) {
        if (!doneSet.has(dayKeys[i])) {
          nextKey = dayKeys[i]
          break
        }
      }
    }
    if (!nextKey) {
      nextKey = dayKeys.find(k => k !== currentKey && !doneSet.has(k)) || null
    }

    if (nextKey) {
      const parsed = parseChapterKey(nextKey)
      const nextBook = ALL_BOOKS.find(b => b.id === parsed.bookId)
      if (nextBook) {
        activeReader.value = { book: nextBook, chapter: parsed.chapter, verse: 1, planContext: ctx }
        return
      }
    }

    selectedPlanDay.value = ctx.dayNumber
    activeSection.value = 'plans'
    activeReader.value = null
    return
  }

  // Advance to next chapter or next book automatically
  const idx = ALL_BOOKS.findIndex(b => b.id === bookId)
  const book = ALL_BOOKS[idx]
  if (!book) {
    activeReader.value = null
    return
  }

  if (chapter < book.chapters) {
    activeReader.value = { book, chapter: chapter + 1, verse: 1, planContext: null }
  } else if (idx < ALL_BOOKS.length - 1) {
    const nextBook = ALL_BOOKS[idx + 1]
    activeReader.value = { book: nextBook, chapter: 1, verse: 1, planContext: null }
  } else {
    activeReader.value = null
  }
}

const checkForMissedReadingPlan = () => {
  if (missedReadingInfo.value || !activePlan.value) return
  const info = getMissedReadingInfo(activePlan.value)
  if (!info) return
  const todayKey = `${info.planId}:${getTodayDateString()}`
  try {
    if (localStorage.getItem(DISMISSED_MISSED_PROMPT_KEY) === todayKey) return
  } catch {}
  missedReadingInfo.value = info
}

const handleMissedReadBothToday = () => {
  if (!missedReadingInfo.value) return
  const targetDay = combineMissedDaysIntoToday(missedReadingInfo.value.planId)
  if (typeof targetDay === 'number') selectedPlanDay.value = targetDay
  activeSection.value = 'plans'
  missedReadingInfo.value = null
}

const handleMissedShiftDates = () => {
  if (!missedReadingInfo.value) return
  const targetDay = shiftPlanDatesForCatchUp(missedReadingInfo.value.planId, missedReadingInfo.value.daysBehind)
  if (typeof targetDay === 'number') selectedPlanDay.value = targetDay
  activeSection.value = 'plans'
  missedReadingInfo.value = null
}

const handleMissedRedistribute = () => {
  if (!missedReadingInfo.value) return
  const targetDay = redistributeUnreadChapters(missedReadingInfo.value.planId)
  if (typeof targetDay === 'number') selectedPlanDay.value = targetDay
  activeSection.value = 'plans'
  missedReadingInfo.value = null
}

const handleMissedDismiss = () => {
  if (missedReadingInfo.value) {
    const todayKey = `${missedReadingInfo.value.planId}:${getTodayDateString()}`
    try {
      localStorage.setItem(DISMISSED_MISSED_PROMPT_KEY, todayKey)
    } catch {}
  }
  missedReadingInfo.value = null
}

const handleOpenBookmark = (bm) => {
  const book = ALL_BOOKS.find(b => b.id === bm.bookId)
  if (!book) return
  showBookmarks.value = false
  openChapter(book, bm.chapter, bm.verse)
}

const {
  activeHighlights,
  activeNotes,
  activeReflections,
  initSync: initStudySync,
  pullFromSupabase: pullStudyFromSupabase
} = useStudyNotes()

const studyItemCount = computed(
  () => activeHighlights.value.length + activeNotes.value.length + activeReflections.value.length
)

const {
  readingHistory,
  initSync: initSettingsSync,
  pullFromSupabase: pullSettingsFromSupabase
} = useSettings()

const openHistoryItem = (item) => {
  const book = ALL_BOOKS.find(b => b.id === item.bookId)
  if (book) openChapter(book, item.chapter, 1)
}

const handleSyncNow = async () => {
  await Promise.all([pullFromSupabase(), pullPlansFromSupabase(), pullStudyFromSupabase(), pullSettingsFromSupabase()])
}

const onVisibilityOrFocus = () => {
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
  pullPlansOnResume()
  checkForMissedReadingPlan()
}

const openFromQueryIfPresent = () => {
  const qBook = route.query?.book
  const qChap = parseInt(String(route.query?.chapter || ''), 10)
  const qVerse = parseInt(String(route.query?.verse || '1'), 10) || 1
  if (qBook && !Number.isNaN(qChap)) {
    const found = ALL_BOOKS.find(b => b.id === String(qBook).toUpperCase())
    if (found && qChap >= 1 && qChap <= found.chapters) {
      openChapter(found, qChap, qVerse)
    }
  }
}

onMounted(async () => {
  openFromQueryIfPresent()
  await initSync()
  await initStudySync()
  await initSettingsSync()
  if (user.value) {
    await pullPlansFromSupabase()
  }
  checkForMissedReadingPlan()
  if (typeof window !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityOrFocus)
    window.addEventListener('focus', onVisibilityOrFocus)
  }
})

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    document.removeEventListener('visibilitychange', onVisibilityOrFocus)
    window.removeEventListener('focus', onVisibilityOrFocus)
  }
})

watch(user, (u) => {
  if (u) {
    pullPlansFromSupabase()
  }
})

watch(() => route.query.tab, (tab) => {
  if (tab === 'plans') activeSection.value = 'plans'
  else if (tab === 'books') activeSection.value = 'books'
})

watch(onboarded, (isNowOnboarded) => {
  if (isNowOnboarded) {
    showOnboarding.value = false
  }
})
</script>

<style scoped>
.ttb-page {
  min-height: 100%;
  padding-bottom: 4rem;
}

.ttb-section-switch {
  display: inline-flex;
  gap: 0.35rem;
  background: var(--disclaimer-bg);
  padding: 0.3rem;
  border-radius: 999px;
  margin-bottom: 1.5rem;
  border: 1px solid rgba(44, 44, 44, 0.08);
}

.ttb-section-tab {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.55rem 1.25rem;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--text-light);
  font-weight: 600;
  font-size: 0.92rem;
  cursor: pointer;
  transition: all 0.15s ease;
}

.ttb-section-tab.active {
  background: var(--card-bg);
  color: var(--accent-color);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.ttb-container {
  max-width: 1120px;
  margin: 0 auto;
  padding: 0 1.25rem;
}

.ttb-hero {
  background: transparent;
  padding: 1.5rem 0 2rem;
  border-bottom: 1px solid var(--border-color);
}

.ttb-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-bottom: 1.75rem;
}

.ttb-readthrough-counter {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-full);
  padding: 0.45rem 1rem;
  box-shadow: var(--shadow-xs);
}

.ttb-counter-label {
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--text-light);
}

.ttb-counter-value {
  font-size: 1rem;
  font-weight: 700;
  color: var(--accent-color);
  background: rgba(37, 99, 235, 0.1);
  padding: 0.1rem 0.55rem;
  border-radius: var(--radius-full);
}

.ttb-top-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.ttb-trans-select-wrap {
  position: relative;
  display: inline-grid;
  align-items: center;
  max-width: 100%;
}

.ttb-trans-sizer,
.ttb-trans-select {
  grid-area: 1 / 1;
  font-family: inherit;
  font-size: 0.85rem;
  font-weight: 500;
  line-height: 1.25;
  padding: 0.45rem 2rem 0.45rem 0.85rem;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-full);
}

.ttb-trans-sizer {
  visibility: hidden;
  white-space: nowrap;
  pointer-events: none;
  user-select: none;
}

.ttb-trans-select {
  appearance: none;
  -webkit-appearance: none;
  width: 100%;
  min-width: 0;
  background: var(--card-bg);
  color: var(--text-main);
  cursor: pointer;
}

.ttb-trans-select:hover,
.ttb-trans-select:focus-visible {
  border-color: var(--accent-color);
  outline: none;
}

.ttb-trans-chevron {
  position: absolute;
  right: 0.7rem;
  width: 14px;
  height: 14px;
  color: var(--text-light);
  pointer-events: none;
}

.ttb-action-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.9rem;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-color);
  background: var(--card-bg);
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--text-main);
  cursor: pointer;
}

.ttb-action-pill:hover {
  border-color: var(--accent-color);
  color: var(--accent-color);
}

.ttb-badge-count {
  background: var(--action-fill);
  color: #fff;
  font-size: 0.74rem;
  font-weight: 700;
  padding: 0.08rem 0.45rem;
  border-radius: var(--radius-full);
}

.ttb-sync-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.dot-synced { background: #107565; }
.dot-syncing { background: #f59e0b; }
.dot-error { background: #dc2626; }
.dot-idle, .dot-local { background: #94a3b8; }

.ttb-hero-content {
  text-align: center;
  max-width: 700px;
  margin: 0 auto 1.75rem;
}

.ttb-title {
  font-family: var(--heading-font);
  font-size: clamp(1.8rem, 5vw, 2.25rem);
  font-weight: 800;
  margin: 0 0 0.5rem;
  color: var(--text-main);
  letter-spacing: -0.02em;
}

.ttb-subtitle {
  margin: 0;
  font-size: 1.05rem;
  color: var(--text-light);
  line-height: 1.65;
}

/* Progress Card */
.ttb-progress-card {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-xl);
  padding: 1.5rem 1.75rem;
  box-shadow: var(--shadow-md);
}

.ttb-progress-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1rem;
  margin-bottom: 1rem;
}

.ttb-progress-kicker {
  display: block;
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-light);
  margin-bottom: 0.2rem;
}

.ttb-progress-headline {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.ttb-big-percent {
  font-size: 2rem;
  font-weight: 700;
  color: var(--accent-color);
}

.ttb-progress-counts {
  font-size: 0.95rem;
  color: var(--text-light);
  font-weight: 500;
}

.ttb-continue-btn {
  background: var(--action-fill);
  color: #fff;
  border: none;
  padding: 0.7rem 1.35rem;
  border-radius: var(--radius-md);
  font-weight: 600;
  font-size: 0.95rem;
  cursor: pointer;
  box-shadow: var(--shadow-glow);
}

.ttb-main-bar-track {
  width: 100%;
  height: 14px;
  background: var(--bg-subtle);
  border-radius: var(--radius-full);
  overflow: hidden;
  margin-bottom: 1.15rem;
}

.ttb-main-bar-fill {
  height: 100%;
  background: var(--action-fill);
  border-radius: var(--radius-full);
  transition: width 0.4s ease;
}

.ttb-main-bar-fill.is-complete {
  background: #107565;
}

.ttb-split-bars {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1rem;
}

.ttb-mini-bar-meta {
  display: flex;
  justify-content: space-between;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--text-light);
  margin-bottom: 0.35rem;
}

.ttb-mini-track {
  width: 100%;
  height: 7px;
  background: var(--bg-subtle);
  border-radius: var(--radius-full);
  overflow: hidden;
}

.ttb-mini-fill {
  height: 100%;
  background: var(--action-fill);
  border-radius: var(--radius-full);
  transition: width 0.35s ease;
}

.ttb-mini-fill.is-complete {
  background: #107565;
}

/* Book Explorer */
.ttb-explorer {
  padding-top: 2rem;
}

.ttb-explorer-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.9rem;
  margin-bottom: 1.25rem;
}

.ttb-filter-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.ttb-filter-tab {
  padding: 0.5rem 0.95rem;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-color);
  background: var(--card-bg);
  font-size: 0.88rem;
  font-weight: 500;
  color: var(--text-light);
  cursor: pointer;
}

.ttb-filter-tab.active {
  background: var(--action-fill);
  border-color: var(--accent-color);
  color: #fff;
  font-weight: 600;
}

.ttb-book-search {
  padding: 0.55rem 0.95rem;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-color);
  background: var(--card-bg);
  min-width: 240px;
  font-size: 0.9rem;
}

.ttb-books-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 0.95rem;
  align-items: start;
}

.ttb-books-empty {
  text-align: center;
  padding: 2rem 1rem;
  color: var(--text-light);
  font-size: 0.95rem;
}

.ttb-book-card {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  overflow: hidden;
  transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
}

.ttb-book-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}

.ttb-book-card.is-complete {
  border-color: rgba(22, 163, 74, 0.45);
}

.ttb-book-card.is-selected {
  grid-column: 1 / -1;
  border-color: var(--accent-color);
  box-shadow: var(--shadow-lg);
}

.ttb-book-card-main {
  padding: 1.05rem 1.15rem;
  cursor: pointer;
}

.ttb-book-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.35rem;
}

.ttb-book-testament {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--text-light);
  letter-spacing: 0.05em;
}

.ttb-book-done-badge {
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--success-color);
  background: var(--success-bg);
  padding: 0.12rem 0.5rem;
  border-radius: var(--radius-full);
}

.ttb-book-card-title {
  margin: 0 0 0.25rem;
  font-size: 1.08rem;
  font-family: var(--heading-font);
  color: var(--text-main);
}

.ttb-book-card-meta {
  margin: 0 0 0.6rem;
  font-size: 0.83rem;
  color: var(--text-light);
}

.ttb-book-bar-track {
  width: 100%;
  height: 5px;
  background: var(--bg-subtle);
  border-radius: var(--radius-full);
  overflow: hidden;
}

.ttb-book-bar-fill {
  height: 100%;
  background: var(--action-fill);
  border-radius: var(--radius-full);
  transition: width 0.25s ease;
}

.ttb-book-card.is-complete .ttb-book-bar-fill {
  background: #107565;
}

/* Expanded Chapters Panel */
.ttb-book-chapters-panel {
  background: var(--bg-subtle);
  border-top: 1px solid var(--border-color);
  padding: 1rem 1.15rem 1.2rem;
}

.ttb-chapters-panel-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.75rem;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.ttb-panel-label {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-main);
}

.ttb-text-action {
  background: none;
  border: none;
  color: var(--accent-color);
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
}

.ttb-chapters-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(66px, 1fr));
  gap: 0.45rem;
}

.ttb-ch-cell {
  display: flex;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--card-bg);
}

.ttb-ch-btn {
  flex: 1;
  border: none;
  background: transparent;
  padding: 0.45rem 0.25rem;
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--text-main);
  cursor: pointer;
}

.ttb-ch-btn.read {
  background: rgba(22, 163, 74, 0.12);
  color: var(--success-color);
}

.ttb-ch-check {
  width: 24px;
  border: none;
  border-left: 1px solid var(--border-color);
  background: var(--bg-color);
  color: var(--text-light);
  font-size: 0.75rem;
  cursor: pointer;
}

.ttb-ch-check.checked {
  background: #107565;
  color: #fff;
}

/* Completion Celebration Pop-up */
.ttb-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.65);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  z-index: 1100;
}

.ttb-celebration-modal {
  background: var(--card-bg);
  border-radius: var(--radius-xl);
  padding: 2.25rem 2rem;
  max-width: 480px;
  width: 100%;
  text-align: center;
  box-shadow: var(--shadow-xl);
  border: 1px solid var(--border-color);
}

.ttb-celebration-icon {
  color: var(--secondary-color);
  margin-bottom: 0.75rem;
}

.ttb-celebration-title {
  margin: 0 0 0.75rem;
  font-family: var(--heading-font);
  font-size: 1.55rem;
  color: var(--text-main);
  line-height: 1.3;
}

.ttb-celebration-times {
  font-size: 1.15rem;
  color: var(--accent-color);
  margin: 0 0 0.75rem;
}

.ttb-celebration-sub {
  margin: 0 0 1.5rem;
  color: var(--text-light);
  font-size: 0.95rem;
  line-height: 1.6;
}

.ttb-celebration-actions {
  display: flex;
  justify-content: center;
  gap: 0.75rem;
}

.ttb-read-again-btn {
  background: #107565;
  color: #fff;
  border: none;
  padding: 0.75rem 1.65rem;
  border-radius: var(--radius-md);
  font-weight: 600;
  font-size: 1rem;
  cursor: pointer;
}

.ttb-btn-secondary {
  background: var(--bg-color);
  border: 1px solid var(--border-color);
  padding: 0.75rem 1.25rem;
  border-radius: var(--radius-md);
  font-weight: 500;
  cursor: pointer;
}
/* Recently Read Strip */
.ttb-recent-strip {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  margin-top: 1rem;
  flex-wrap: wrap;
}

.ttb-recent-label {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--text-light);
}

.ttb-recent-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.ttb-recent-pill {
  border: 1px solid var(--border-color);
  background: var(--card-bg);
  color: var(--text-main);
  border-radius: var(--radius-full);
  padding: 0.3rem 0.75rem;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.ttb-recent-pill:hover {
  border-color: var(--accent-color);
  color: var(--accent-color);
}
</style>
