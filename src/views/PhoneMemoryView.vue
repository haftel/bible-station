<template>
  <div class="phone-memory-app">
    <!-- Top Mobile App Bar -->
    <header class="app-bar">
      <div class="app-bar-content">
        <div class="passage-info" @click="openVerseSheet" role="button" tabindex="0" title="Tap to change verse">
          <span class="passage-label">Passage</span>
          <div class="active-verse-tag">
            <span class="verse-reference-text">{{ currentRef || 'Select Verse' }}</span>
            <span v-if="inputMode === 'translation' && selectedTranslationAbbr" class="translation-pill">
              {{ selectedTranslationAbbr }}
            </span>
          </div>
        </div>
        <div class="app-bar-actions">
          <button
            type="button"
            class="app-bar-icon-btn"
            @click="showChapterModal = true"
            aria-label="Chapter Memorization"
            title="Chapter Memorization"
          >
            <span>Chapter</span>
          </button>
          <button
            type="button"
            class="app-bar-icon-btn"
            @click="showSavedDrawer = true"
            aria-label="Saved Verses"
            title="Saved Verses"
          >
            <span>Saved</span>
            <span v-if="savedCounts.all" class="app-bar-badge">{{ savedCounts.all }}</span>
          </button>
          <button
            type="button"
            class="app-bar-icon-btn"
            @click="showSyncModal = true"
            aria-label="Cross-Device Sync"
            title="Cross-Device Sync"
          >
            <span class="phone-sync-dot" :class="syncDotClass"></span>
            <span>{{ user ? 'Synced' : 'Sync' }}</span>
          </button>
          <button
            type="button"
            class="change-verse-btn"
            @click="openVerseSheet"
            aria-label="Change verse"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8"/>
              <line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <span>Change</span>
          </button>
        </div>
      </div>

      <!-- Mode Selector Tabs (Thumb Horizontal Scroll) -->
      <nav class="mode-nav" aria-label="Memory modes">
        <div class="mode-nav-track">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            class="mode-nav-btn"
            :class="{ 'is-active': currentTab === tab.id }"
            @click="switchTab(tab.id)"
          >
            {{ tab.label }}
          </button>
        </div>
      </nav>
    </header>

    <!-- Main Content Stage -->
    <main class="app-stage">
      <!-- Smart Scripture Review (Today's Review) -->
      <TodaysReviewCard
        :due-verses="dueVerses"
        :estimated-minutes="estimatedDueMinutes"
        :next-due-date="nextDueDate"
        :total-saved="savedVerses.length"
        compact
        @start-review="openReviewSession"
      />

      <!-- Loading State -->
      <div v-if="isLoading" class="loading-container fade-in">
        <div class="spinner"></div>
        <p class="loading-text">Loading scripture...</p>
      </div>

      <!-- Error State -->
      <div v-else-if="errorMessage && !hasLoadedVerse" class="error-card fade-in">
        <p class="error-msg">{{ errorMessage }}</p>
        <button type="button" class="btn-primary mt-3" @click="openVerseSheet">
          Pick Another Verse
        </button>
      </div>

      <!-- Practice Dashboard -->
      <div v-else-if="hasLoadedVerse" class="practice-card">
        <!-- Verse Reference Subhead -->
        <div class="practice-meta">
          <div class="practice-meta-left">
            <h2 class="practice-ref">{{ currentRef }}</h2>
            <span class="practice-trans">
              {{ inputMode === 'translation' ? selectedTranslationLabel : 'Custom Text' }}
            </span>
          </div>
          <div class="practice-meta-actions">
            <select
              v-if="activeSavedVerse"
              :value="activeSavedVerse.status || 'learning'"
              class="phone-status-select"
              aria-label="Memorization status"
              @change="updateVerseStatus(activeSavedVerse.id, $event.target.value)"
            >
              <option value="learning">Learning</option>
              <option value="maintaining">Maintaining</option>
              <option value="mastered">Mastered</option>
            </select>
            <button
              type="button"
              class="phone-save-btn"
              :class="{ 'is-saved': Boolean(activeSavedVerse) }"
              @click="handleSaveCurrentVerse"
            >
              {{ activeSavedVerse ? 'Saved ✓' : '+ Save' }}
            </button>
          </div>
        </div>

        <!-- 1. Vanish Mode -->
        <section v-show="currentTab === 'vanish'" class="tab-pane fade-in" aria-label="Vanish mode">
          <div class="toolbar-phone">
            <span class="toolbar-label">Hidden:</span>
            <div class="pill-group">
              <button
                v-for="p in [0, 0.25, 0.50, 0.75, 1]"
                :key="p"
                type="button"
                class="pill-btn"
                :class="{ 'is-active': vanishPercent === p }"
                @click="initVanish(p)"
              >
                {{ Math.round(p * 100) }}%
              </button>
            </div>
          </div>
          <p class="mode-tip">Tap any hidden word to reveal it.</p>
          <div class="verse-body">
            <span
              v-for="(item, idx) in vanishWords"
              :key="idx"
              class="vanish-word"
              :class="{ 'is-hidden': !item.revealed }"
              @click="item.revealed = true"
            >
              {{ item.revealed ? item.word : item.blanked }}{{ ' ' }}
            </span>
          </div>
        </section>

        <!-- 2. Fill in the Blanks Mode -->
        <section v-show="currentTab === 'fill'" class="tab-pane fade-in" aria-label="Fill in the blanks mode">
          <div class="toolbar-phone">
            <span class="toolbar-label">Blanks:</span>
            <div class="pill-group">
              <button
                v-for="p in [0.25, 0.50, 0.75, 1]"
                :key="p"
                type="button"
                class="pill-btn"
                :class="{ 'is-active': fillPercent === p }"
                @click="initFill(p)"
              >
                {{ Math.round(p * 100) }}%
              </button>
            </div>
          </div>
          <p class="mode-tip">Fill in the blanks, then tap Check Answers.</p>
          <div class="verse-body">
            <template v-for="(item, idx) in fillWords" :key="idx">
              <template v-if="item.isBlank">
                {{ item.prefix }}<input
                  v-model="item.userVal"
                  type="text"
                  :class="['fill-input-phone', item.statusClass]"
                  :style="{ width: Math.max(3.5, item.width) + 'ch' }"
                  autocapitalize="none"
                  autocomplete="off"
                  autocorrect="off"
                  spellcheck="false"
                  @input="item.statusClass = ''"
                />{{ item.suffix }}{{ ' ' }}
              </template>
              <template v-else>
                {{ item.word }}{{ ' ' }}
              </template>
            </template>
          </div>
          <div class="action-footer">
            <button type="button" class="btn-primary" @click="checkFill">
              Check Answers
            </button>
            <p
              v-if="fillFeedback"
              :class="['feedback-note', fillIsSuccess ? 'note-success' : 'note-error']"
            >
              {{ fillFeedback }}
            </p>
          </div>
        </section>

        <!-- 3. Word Choice Mode -->
        <section v-show="currentTab === 'word-choice'" class="tab-pane fade-in" aria-label="Word choice mode">
          <p class="mode-tip">Tap the correct word for each position to rebuild the verse.</p>

          <!-- Verse progress display -->
          <div class="wc-progress-box">
            <span
              v-for="(slot, idx) in wordChoiceSlots"
              :key="idx"
              class="wc-progress-word"
              :class="{
                'wc-solved': slot.status === 'correct',
                'wc-active': idx === wordChoiceCurrentIndex && slot.status !== 'correct',
                'wc-pending': slot.status === 'pending' && idx !== wordChoiceCurrentIndex
              }"
              @click="setWordChoiceIndex(idx)"
            >
              <template v-if="slot.status === 'correct'">{{ slot.word }}</template>
              <template v-else>
                <span class="wc-blank-indicator">{{ idx === wordChoiceCurrentIndex ? '?' : '—' }}</span>
              </template>
            </span>
          </div>

          <!-- Options for current word -->
          <div v-if="!wordChoiceCompleted && wordChoiceSlots[wordChoiceCurrentIndex]" class="wc-options-phone">
            <p class="wc-prompt">Choose word {{ wordChoiceCurrentIndex + 1 }} of {{ wordChoiceSlots.length }}:</p>
            <div class="wc-options-grid">
              <button
                v-for="(option, optIdx) in wordChoiceSlots[wordChoiceCurrentIndex].options"
                :key="optIdx"
                type="button"
                class="wc-option-chip"
                :class="{
                  'wc-option-error shake': wordChoiceSlots[wordChoiceCurrentIndex].status === 'error' && wordChoiceSlots[wordChoiceCurrentIndex].errorOption === option
                }"
                @click="guessWordChoice(wordChoiceCurrentIndex, option)"
              >
                {{ option }}
              </button>
            </div>
          </div>

          <!-- Completion -->
          <div v-if="wordChoiceCompleted" class="victory-banner fade-in">
            <Trophy class="victory-icon" aria-hidden="true" />
            <p class="victory-text">Perfect! You chose every word correctly.</p>
          </div>

          <div class="action-footer mt-4">
            <button type="button" class="btn-subtle" @click="initWordChoice">
              ↻ Reset
            </button>
          </div>
        </section>

        <!-- 4. First Letter Mode -->
        <section v-show="currentTab === 'first-letter'" class="tab-pane fade-in" aria-label="First letter mode">
          <p class="mode-tip">Read aloud with first-letter hints. Tap a word to peek!</p>
          <div class="verse-body tracking-relaxed">
            <template v-for="(item, idx) in firstLetterWords" :key="idx">
              <span
                class="first-letter-chip"
                :class="{ 'is-revealed': item.revealed }"
                @click="toggleFirstLetterReveal(idx)"
              >
                {{ item.revealed ? item.original : item.masked }}
              </span>{{ ' ' }}
            </template>
          </div>
        </section>

        <!-- 6. Type First Letters Mode -->
        <section v-show="currentTab === 'type-first'" class="tab-pane fade-in" aria-label="Type first letters mode">
          <div class="type-controls-phone">
            <button
              v-if="!typeFirstCompleted"
              type="button"
              class="btn-subtle-sm hint-btn"
              @click="revealNextWordPhone"
            >
              Show Next Word
            </button>
            <button
              v-if="typeFirstCurrentIndex > 0"
              type="button"
              class="btn-subtle-sm"
              @click="resetTypeFirstPhone"
            >
              ↻ Reset
            </button>
          </div>
          <p class="mode-tip">Type the first letter of each word to reveal it.</p>

          <!-- Inline Touch-Focused Type First Box -->
          <div
            ref="phoneTypeFirstBoxRef"
            class="type-box-phone"
            tabindex="0"
            @click="focusPhoneTypeFirstBox"
            @focus="focusPhoneTypeFirstBox"
            @blur="handleTypeFirstBlurPhone"
          >
            <!-- Native invisible input for mobile keyboards -->
            <input
              ref="phoneTypeFirstInputRef"
              type="text"
              class="invisible-input"
              autocapitalize="none"
              autocomplete="off"
              autocorrect="off"
              spellcheck="false"
              inputmode="text"
              aria-label="Type first letters"
              :disabled="typeFirstCompleted"
              @input="handleTypeFirstInput"
              @keydown="handleTypeFirstKeydown"
              @focus="typeFirstBoxFocused = true"
              @blur="typeFirstBoxFocused = false"
            />
            <span
              v-for="(item, idx) in typeFirstWordStates"
              :key="idx"
              :class="[
                'type-first-chip',
                {
                  'chip-correct': item.status === 'correct',
                  'chip-revealed': item.status === 'revealed',
                  'chip-error': item.status === 'error',
                  'chip-pending': item.status === 'pending'
                }
              ]"
            >
              <template v-if="item.status === 'correct' || item.status === 'revealed'">
                {{ item.word }}
              </template>
              <template v-else-if="item.status === 'error'">
                {{ item.errorChar }}
              </template>
            </span>
            <span v-if="!typeFirstCompleted && typeFirstBoxFocused" class="cursor-blink">|</span>
            <div
              v-if="!typeFirstBoxFocused && !typeFirstCompleted && typeFirstCurrentIndex === 0"
              class="type-hint-overlay"
              @click.stop="focusPhoneTypeFirstBox"
            >
              Tap here to open keyboard and start typing…
            </div>
          </div>

          <div v-if="typeFirstCompleted" class="victory-banner fade-in">
            <Trophy class="victory-icon" aria-hidden="true" />
            <p class="victory-text">Perfect! You completed the verse!</p>
          </div>
        </section>

        <!-- 6. Weak Words Mode -->
        <section v-show="currentTab === 'weak-words'" class="tab-pane fade-in" aria-label="Weak Words mode">
          <WeakWordsMode
            :text="currentVerse"
            :weak-words="activeSavedVerse?.weakWords || {}"
            @missed="(w) => recordWeakWord(currentVerseMatchParams, w)"
            @mastered="(w) => recordWeakWordMastered(currentVerseMatchParams, w)"
            @complete="() => recordModeCompleted(currentVerseMatchParams, 'weak-words')"
          />
        </section>
      </div>
    </main>

    <ChapterMemorizerModal
      v-if="showChapterModal"
      :initial-translation="selectedTranslation"
      @close="showChapterModal = false"
      @practice="handlePracticeChapterStage"
    />

    <!-- Bottom Sheet / Drawer for Changing Verse -->
    <teleport to="body">
      <div
        v-if="isSheetOpen"
        class="sheet-backdrop fade-in"
        @click.self="closeVerseSheet"
      >
        <div class="sheet-drawer" role="dialog" aria-modal="true" aria-label="Change Verse">
          <div class="sheet-handle-bar" @click="closeVerseSheet">
            <div class="sheet-handle"></div>
          </div>

          <div class="sheet-header">
            <h3 class="sheet-title">Choose Scripture</h3>
            <button
              type="button"
              class="sheet-close-btn"
              @click="closeVerseSheet"
              aria-label="Close"
            >
              ✕
            </button>
          </div>

          <div class="sheet-body">
            <!-- Source Selector: Translation vs Custom -->
            <div class="sheet-segmented">
              <button
                type="button"
                class="sheet-segment-btn"
                :class="{ 'is-active': inputMode === 'translation' }"
                @click="inputMode = 'translation'"
              >
                Bible Translation
              </button>
              <button
                type="button"
                class="sheet-segment-btn"
                :class="{ 'is-active': inputMode === 'custom' }"
                @click="inputMode = 'custom'"
              >
                Paste Custom Text
              </button>
            </div>

            <!-- Translation Form -->
            <form v-if="inputMode === 'translation'" @submit.prevent="submitVerseSheet">
              <div class="sheet-field">
                <label for="phone-ref-input" class="field-label">Reference</label>
                <input
                  id="phone-ref-input"
                  v-model="referenceInput"
                  type="text"
                  class="sheet-input"
                  placeholder="e.g. John 3:16, Romans 8:28-30, Psalm 23"
                  autocapitalize="sentences"
                  autocomplete="off"
                />
              </div>

              <div class="sheet-field">
                <label for="phone-trans-select" class="field-label">Translation</label>
                <select
                  id="phone-trans-select"
                  v-model="selectedTranslation"
                  class="sheet-select"
                >
                  <option
                    v-for="trans in TRANSLATIONS"
                    :key="trans.id"
                    :value="trans.id"
                  >
                    {{ trans.label }}
                  </option>
                </select>
              </div>

              <div v-if="sheetError" class="sheet-error-banner">
                {{ sheetError }}
              </div>

              <button
                type="submit"
                class="btn-primary sheet-submit-btn"
                :disabled="isLoading"
              >
                <span v-if="isLoading" class="btn-spinner"></span>
                <span>{{ isLoading ? 'Loading…' : 'Load Verse' }}</span>
              </button>
            </form>

            <!-- Custom Text Form -->
            <form v-else @submit.prevent="submitVerseSheet">
              <div class="sheet-field">
                <label for="phone-custom-title" class="field-label">Reference / Title</label>
                <input
                  id="phone-custom-title"
                  v-model="referenceInput"
                  type="text"
                  class="sheet-input"
                  placeholder="e.g. My Favorite Quote, John 3:16"
                  autocomplete="off"
                />
              </div>

              <div class="sheet-field">
                <label for="phone-custom-textarea" class="field-label">Scripture Text</label>
                <textarea
                  id="phone-custom-textarea"
                  v-model="customText"
                  rows="4"
                  class="sheet-textarea"
                  placeholder="Paste or type any scripture or text here…"
                ></textarea>
              </div>

              <div v-if="sheetError" class="sheet-error-banner">
                {{ sheetError }}
              </div>

              <button
                type="submit"
                class="btn-primary sheet-submit-btn"
                :disabled="isLoading"
              >
                <span v-if="isLoading" class="btn-spinner"></span>
                <span>{{ isLoading ? 'Loading…' : 'Use Custom Text' }}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </teleport>

    <ReviewSessionModal
      v-if="showReviewModal"
      :verses="reviewSessionVerses"
      @close="showReviewModal = false"
      @rate="reviewVerse"
    />

    <SavedVersesDrawer
      v-if="showSavedDrawer"
      :verses="savedVerses"
      :counts="savedCounts"
      @close="showSavedDrawer = false"
      @practice="loadSavedVerse"
      @update-status="updateVerseStatus"
      @mark-reviewed="markVerseReviewed"
      @remove="removeSavedVerse"
    />

    <SyncAccountModal
      v-if="showSyncModal"
      :is-supabase-configured="isSupabaseConfigured"
      :user="user"
      :sync-status="syncStatus"
      :sync-error="syncError"
      sync-description="Your saved memory verses, memorization status, and review progress automatically sync across every device signed into this account."
      sign-in-description="Sign in or create an account to sync your saved verses and memorization progress between your computers and phone."
      :sign-in-fn="signInWithEmail"
      :sign-up-fn="signUpWithEmail"
      @close="showSyncModal = false"
      @sign-out="signOut"
      @sync-now="pullFromSupabase"
    />
  </div>
</template>

<script setup>
import { Trophy } from '@lucide/vue'
import { ref, computed, nextTick, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useScriptureMemory, TRANSLATIONS } from '@/composables/useScriptureMemory'
import { useMemorySync } from '@/composables/useMemorySync'
import SavedVersesDrawer from '@/components/SavedVersesDrawer.vue'
import SyncAccountModal from '@/components/SyncAccountModal.vue'
import TodaysReviewCard from '@/components/TodaysReviewCard.vue'
import ReviewSessionModal from '@/components/ReviewSessionModal.vue'
import WeakWordsMode from '@/components/WeakWordsMode.vue'
import ChapterMemorizerModal from '@/components/ChapterMemorizerModal.vue'

const route = useRoute()

const {
  inputMode,
  referenceInput,
  selectedTranslation,
  selectedTranslationLabel,
  selectedTranslationAbbr,
  customText,
  isLoading,
  errorMessage,
  hasLoadedVerse,
  currentVerse,
  currentRef,
  currentTab,
  fetchVerse,
  initializeDashboard,

  // Mode 1: Vanish
  vanishPercent,
  vanishWords,
  initVanish,

  // Mode 2: Fill
  fillPercent,
  fillWords,
  fillFeedback,
  fillIsSuccess,
  initFill,
  checkFill,

  // Mode 3: Word Choice
  wordChoiceSlots,
  wordChoiceCurrentIndex,
  wordChoiceCompleted,
  initWordChoice,
  guessWordChoice,
  setWordChoiceIndex,

  // Mode 4: First Letter
  firstLetterWords,
  initFirstLetter,
  toggleFirstLetterReveal,

  // Mode 6: Type First Letters
  typeFirstBoxFocused,
  typeFirstCurrentIndex,
  typeFirstWordStates,
  typeFirstCompleted,
  initTypeFirst,
  handleTypeFirstKeydown,
  handleTypeFirstInput,
  revealCurrentWord
} = useScriptureMemory()

// Mode Navigation Tabs
const tabs = [
  { id: 'vanish', label: 'Vanish' },
  { id: 'fill', label: 'Blanks' },
  { id: 'word-choice', label: 'Word Choice' },
  { id: 'first-letter', label: '1st Letter' },
  { id: 'type-first', label: 'Type 1st' },
  { id: 'weak-words', label: 'Weak Words' }
]

// Bottom Sheet State
const isSheetOpen = ref(false)
const sheetError = ref('')

const openVerseSheet = () => {
  sheetError.value = ''
  isSheetOpen.value = true
}

const closeVerseSheet = () => {
  isSheetOpen.value = false
}

const submitVerseSheet = async () => {
  sheetError.value = ''
  const success = await fetchVerse()
  if (success) {
    saveToStorage()
    closeVerseSheet()
  } else {
    sheetError.value = errorMessage.value
  }
}

// Local Storage Persistence
const STORAGE_KEY = 'biblestation_phone_memory_v1'

const saveToStorage = () => {
  try {
    const data = {
      inputMode: inputMode.value,
      referenceInput: referenceInput.value,
      selectedTranslation: selectedTranslation.value,
      customText: customText.value
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch (e) {
    // Ignore storage errors in private mode
  }
}

const loadFromStorage = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const data = JSON.parse(raw)
      if (data.inputMode) inputMode.value = data.inputMode
      if (data.referenceInput) referenceInput.value = data.referenceInput
      if (data.selectedTranslation) selectedTranslation.value = data.selectedTranslation
      if (data.customText) customText.value = data.customText
    }
  } catch (e) {
    // Ignore storage errors
  }
}

// Typing References
const phoneTypeFirstBoxRef = ref(null)
const phoneTypeFirstInputRef = ref(null)

const focusPhoneTypeFirstBox = () => {
  typeFirstBoxFocused.value = true
  phoneTypeFirstInputRef.value?.focus()
}

const handleTypeFirstBlurPhone = (e) => {
  if (e.relatedTarget !== phoneTypeFirstInputRef.value && e.relatedTarget !== phoneTypeFirstBoxRef.value) {
    typeFirstBoxFocused.value = false
  }
}

const revealNextWordPhone = () => {
  revealCurrentWord()
  nextTick(() => {
    focusPhoneTypeFirstBox()
  })
}

const resetTypeFirstPhone = () => {
  initTypeFirst()
  nextTick(() => {
    focusPhoneTypeFirstBox()
  })
}

const switchTab = (tabId) => {
  currentTab.value = tabId
  if (tabId === 'type-first') {
    initTypeFirst()
    nextTick(() => {
      focusPhoneTypeFirstBox()
    })
  }
}

// Auto-blur invisible input on completion so celebration is visible
watch(typeFirstCompleted, (isComplete) => {
  if (isComplete) {
    phoneTypeFirstInputRef.value?.blur()
    typeFirstBoxFocused.value = false
  }
})

const handleQueryParamVerse = async () => {
  if (route.query.ref) {
    referenceInput.value = String(route.query.ref)
    if (route.query.translation) {
      selectedTranslation.value = String(route.query.translation)
    }
    inputMode.value = 'translation'
    await fetchVerse()
    saveToStorage()
    return true
  } else if (route.query.text) {
    customText.value = String(route.query.text)
    inputMode.value = 'custom'
    await fetchVerse()
    saveToStorage()
    return true
  }
  return false
}

// Saved Verses & Cross-Device Sync
const {
  savedVerses,
  savedCounts,
  dueVerses,
  estimatedDueMinutes,
  nextDueDate,
  user,
  syncStatus,
  syncError,
  isSupabaseConfigured,
  initSync,
  pullFromSupabase,
  signInWithEmail,
  signUpWithEmail,
  signOut,
  findMatchingVerse,
  saveVerse,
  removeSavedVerse,
  updateVerseStatus,
  reviewVerse,
  markVerseReviewed,
  recordWeakWord,
  recordWeakWordMastered,
  recordModeCompleted
} = useMemorySync()

const showSavedDrawer = ref(false)
const showSyncModal = ref(false)
const showReviewModal = ref(false)
const showChapterModal = ref(false)
const reviewSessionVerses = ref([])

const handlePracticeChapterStage = async ({ reference, translationId }) => {
  showChapterModal.value = false
  inputMode.value = 'translation'
  referenceInput.value = reference
  selectedTranslation.value = translationId
  await fetchVerse()
  saveToStorage()
}

const openReviewSession = () => {
  if (dueVerses.value.length === 0) return
  reviewSessionVerses.value = [...dueVerses.value]
  showReviewModal.value = true
}

// Initialize on mount
onMounted(async () => {
  initSync()
  loadFromStorage()
  const loadedFromQuery = await handleQueryParamVerse()
  if (!loadedFromQuery) {
    await fetchVerse()
  }
})

watch(() => route.query.ref, async (newRef) => {
  if (newRef) {
    await handleQueryParamVerse()
  }
})

const syncDotClass = computed(() => {
  if (!isSupabaseConfigured) return 'dot-local'
  if (syncStatus.value === 'synced') return 'dot-synced'
  if (syncStatus.value === 'syncing') return 'dot-syncing'
  if (syncStatus.value === 'error') return 'dot-error'
  return 'dot-idle'
})

const currentVerseMatchParams = computed(() => ({
  reference: currentRef.value,
  inputMode: inputMode.value,
  translationId: selectedTranslation.value,
  text: currentVerse.value
}))

const activeSavedVerse = computed(() => {
  if (!hasLoadedVerse.value) return null
  return findMatchingVerse(currentVerseMatchParams.value)
})

const handleSaveCurrentVerse = () => {
  if (!hasLoadedVerse.value) return
  if (activeSavedVerse.value) {
    showSavedDrawer.value = true
    return
  }
  saveVerse(currentVerseMatchParams.value)
}

const loadSavedVerse = (verse) => {
  inputMode.value = verse.inputMode === 'custom' ? 'custom' : 'translation'
  referenceInput.value = verse.reference
  if (verse.inputMode === 'custom') {
    customText.value = verse.text
  } else {
    selectedTranslation.value = verse.translationId || 'niv2011'
  }
  currentRef.value = verse.reference
  currentVerse.value = verse.text
  hasLoadedVerse.value = true
  errorMessage.value = ''
  initializeDashboard()
  saveToStorage()
  showSavedDrawer.value = false
}

watch(fillIsSuccess, (val) => {
  if (val && hasLoadedVerse.value) recordModeCompleted(currentVerseMatchParams.value, 'fill')
})
watch(wordChoiceCompleted, (val) => {
  if (val && hasLoadedVerse.value) recordModeCompleted(currentVerseMatchParams.value, 'word-choice')
})
watch(typeFirstCompleted, (val) => {
  if (val && hasLoadedVerse.value) recordModeCompleted(currentVerseMatchParams.value, 'type-first')
})
</script>

<style scoped>
/* Mobile App Root Container */
.phone-memory-app {
  min-height: 100dvh;
  background-color: var(--bg-color);
  color: var(--text-main);
  display: flex;
  flex-direction: column;
  padding-bottom: env(safe-area-inset-bottom, 16px);
  font-family: var(--body-font);
}

/* App Bar & Sticky Header */
.app-bar {
  position: sticky;
  top: 0;
  z-index: 40;
  background-color: var(--elevated);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border-color);
}

.app-bar-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.6rem 1rem 0.45rem;
  gap: 0.75rem;
}

.passage-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
  cursor: pointer;
}

.passage-label {
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: var(--text-light);
  text-transform: uppercase;
  margin-bottom: 0.1rem;
}

.verse-reference-text {
  font-family: var(--heading-font);
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--text-main);
  letter-spacing: -0.01em;
  line-height: 1.2;
}

.active-verse-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.85rem;
  color: var(--text-main);
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.translation-pill {
  background-color: var(--disclaimer-bg);
  color: var(--accent-color);
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.1rem 0.35rem;
  border-radius: var(--radius-sm, 6px);
  letter-spacing: 0.02em;
}

.change-verse-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.85rem;
  background-color: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-full, 9999px);
  color: var(--accent-color);
  font-size: 0.82rem;
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  cursor: pointer;
  transition: all 0.15s ease;
  flex-shrink: 0;
}

.change-verse-btn:active {
  transform: scale(0.96);
  background-color: var(--disclaimer-bg);
}

/* Thumb Mode Switcher (Horizontal Scrollable Strip) */
.mode-nav {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
  padding: 0.35rem 0.75rem 0.65rem;
}

.mode-nav::-webkit-scrollbar {
  display: none;
}

.mode-nav-track {
  display: flex;
  gap: 0.35rem;
  width: max-content;
}

.mode-nav-btn {
  padding: 0.5rem 0.95rem;
  border-radius: var(--radius-full, 9999px);
  border: none;
  background: transparent;
  color: var(--text-light);
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
  min-height: 38px;
}

.mode-nav-btn.is-active {
  background: var(--action-fill);
  color: #ffffff;
  box-shadow: 0 2px 8px rgba(37, 99, 235, 0.25);
}

/* Stage / Viewport */
.app-stage {
  flex: 1;
  padding: 0.85rem;
  display: flex;
  flex-direction: column;
}

/* Loading & Error States */
.loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 3rem 1rem;
  gap: 1rem;
}

.spinner {
  width: 36px;
  height: 36px;
  border: 3px solid rgba(37, 99, 235, 0.2);
  border-top-color: var(--accent-color);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.loading-text {
  font-size: 0.92rem;
  color: var(--text-light);
  font-weight: 500;
}

.error-card {
  background: var(--card-bg);
  border: 1px solid var(--error-bg);
  border-radius: var(--radius-lg, 14px);
  padding: 1.5rem;
  text-align: center;
}

.error-msg {
  color: var(--error-color);
  font-size: 0.95rem;
  line-height: 1.4;
}

/* Practice Card */
.practice-card {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg, 14px);
  padding: 1.25rem 1rem;
  box-shadow: 0 4px 16px -2px rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  flex: 1;
}

.practice-meta {
  border-bottom: 1px solid var(--border-color);
  padding-bottom: 0.75rem;
  margin-bottom: 1rem;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}

.practice-ref {
  font-family: var(--heading-font);
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--text-main);
  margin: 0;
  letter-spacing: -0.01em;
}

.practice-trans {
  font-size: 0.76rem;
  color: var(--text-light);
  font-weight: 500;
}

.tab-pane {
  display: flex;
  flex-direction: column;
  flex: 1;
}

/* Toolbars & Pills */
.toolbar-phone {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.65rem;
}

.toolbar-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-light);
}

.pill-group {
  display: flex;
  gap: 0.35rem;
  flex-wrap: wrap;
}

.pill-btn {
  padding: 0.35rem 0.65rem;
  border-radius: var(--radius-full, 9999px);
  border: 1px solid var(--border-color);
  background: var(--bg-color);
  color: var(--text-main);
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.pill-btn.is-active {
  background: var(--action-fill);
  border-color: var(--accent-color);
  color: #ffffff;
}

.mode-tip {
  font-size: 0.8rem;
  color: var(--text-light);
  margin: 0 0 0.85rem;
  font-style: italic;
}

/* Scripture Display Body */
.verse-body {
  font-family: var(--scripture-font);
  font-size: 1.15rem;
  line-height: 1.7;
  color: var(--text-main);
  padding: 0.5rem 0;
  flex: 1;
}

.tracking-relaxed {
  letter-spacing: 0.04em;
}

/* Mode 1: Vanish */
.vanish-word {
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  border-radius: 4px;
  padding: 0 2px;
  transition: background-color 0.15s ease;
}

.vanish-word.is-hidden {
  color: var(--text-light);
  background-color: rgba(37, 99, 235, 0.08);
}

.vanish-word:active {
  background-color: rgba(37, 99, 235, 0.18);
}

/* Mode 2: Fill in the Blanks */
.fill-input-phone {
  display: inline-block;
  padding: 0.2rem 0.4rem;
  margin: 0 0.2rem;
  font-family: var(--scripture-font);
  font-size: 16px; /* Crucial: 16px prevents iOS browser zoom on focus */
  border: 1.5px solid var(--border-color);
  border-radius: var(--radius-sm, 6px);
  background: var(--card-bg);
  color: var(--text-main);
  text-align: center;
  transition: all 0.15s ease;
}

.fill-input-phone:focus {
  outline: none;
  border-color: var(--accent-color);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
}

.fill-correct {
  border-color: var(--success-color) !important;
  background-color: var(--success-bg) !important;
  color: var(--success-color) !important;
}

.fill-incorrect {
  border-color: var(--error-color) !important;
  background-color: var(--error-bg) !important;
  color: var(--error-color) !important;
}

/* Mode 3: Word Choice */
.wc-progress-box {
  background: var(--bg-color);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md, 10px);
  padding: 0.85rem;
  min-height: 60px;
  font-family: var(--scripture-font);
  font-size: 1.1rem;
  line-height: 1.9;
  margin-bottom: 1.25rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  align-items: center;
}

.wc-progress-word {
  display: inline-block;
  cursor: pointer;
  padding: 0.15rem 0.25rem;
  border-radius: 4px;
  transition: all 0.15s ease;
  user-select: none;
  -webkit-user-select: none;
}

.wc-solved {
  color: var(--success-color);
  font-weight: 600;
}

.wc-active {
  background-color: rgba(37, 99, 235, 0.15);
  border: 1.5px solid var(--accent-color);
  color: var(--accent-color);
  font-weight: 600;
}

.wc-pending {
  color: var(--text-light);
}

.wc-blank-indicator {
  font-weight: 700;
  font-size: 0.95em;
}

.wc-options-phone {
  margin-top: 0.5rem;
}

.wc-prompt {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--text-light);
  margin: 0 0 0.65rem;
  text-align: center;
}

.wc-options-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  justify-content: center;
}

.wc-option-chip {
  padding: 0.6rem 1.1rem;
  background: var(--card-bg);
  border: 1.5px solid var(--border-color);
  border-radius: var(--radius-full, 9999px);
  font-family: var(--scripture-font);
  font-size: 1.05rem;
  color: var(--text-main);
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  transition: all 0.15s ease;
  min-height: 44px;
}

.wc-option-chip:active {
  transform: scale(0.95);
  background-color: var(--disclaimer-bg);
}

.wc-option-error {
  border-color: var(--error-color) !important;
  background-color: var(--error-bg) !important;
  color: var(--error-color) !important;
}

.chip-error {
  border-color: var(--error-color) !important;
  background-color: var(--error-bg) !important;
  color: var(--error-color) !important;
}

/* Mode 4: First Letter */
.first-letter-chip {
  display: inline-block;
  cursor: pointer;
  padding: 0.15rem 0.35rem;
  border-radius: 4px;
  background: var(--disclaimer-bg);
  border-bottom: 1.5px solid var(--border-color);
  margin-bottom: 0.25rem;
  user-select: none;
  -webkit-user-select: none;
  transition: all 0.15s ease;
}

.first-letter-chip.is-revealed {
  background: rgba(37, 99, 235, 0.12);
  border-bottom-color: var(--accent-color);
  color: var(--accent-color);
  font-weight: 600;
}

/* Modes 5 & 6: Type Full & Type First Letters */
.type-controls-phone {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.65rem;
}

.type-box-phone {
  position: relative;
  background: var(--bg-color);
  border: 1.5px solid var(--border-color);
  border-radius: var(--radius-md, 10px);
  padding: 1.15rem 1rem;
  min-height: 150px;
  font-family: var(--scripture-font);
  font-size: 1.2rem;
  line-height: 1.8;
  cursor: text;
  outline: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.type-box-phone:focus-within {
  border-color: var(--accent-color);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.invisible-input {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
  font-size: 16px;
  z-index: 2;
}

.type-hint-overlay {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: var(--text-light);
  font-family: var(--body-font);
  font-size: 0.9rem;
  text-align: center;
  width: 85%;
  pointer-events: none;
}

.cursor-blink {
  font-weight: bold;
  color: var(--accent-color);
  animation: cursorBlink 0.9s infinite;
  margin-left: 1px;
}

@keyframes cursorBlink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0; }
}

.type-char-correct {
  color: var(--success-color);
  font-weight: 600;
}

.type-char-error {
  color: #ffffff;
  background-color: #991b1b;
  border-radius: 2px;
  padding: 0 1px;
}

.type-char-future {
  color: var(--text-light);
}

.type-char-punct {
  color: var(--text-light);
}

.hidden {
  opacity: 0;
}

/* Type First Chips */
.type-first-chip {
  display: inline-block;
  margin-right: 0.45rem;
  margin-bottom: 0.25rem;
}

.chip-correct {
  color: var(--success-color);
  font-weight: 600;
}

.chip-revealed {
  color: var(--accent-color);
  font-style: italic;
  font-weight: 600;
}

.chip-error {
  color: #ffffff;
  background-color: #991b1b;
  border-radius: 2px;
  padding: 0 4px;
}

.chip-pending {
  width: 20px;
  height: 2px;
  background: #d4d4d8;
  vertical-align: middle;
}

/* Victory Banner */
.victory-banner {
  background: var(--success-bg);
  border: 1px solid rgba(22, 101, 52, 0.2);
  border-radius: var(--radius-md, 10px);
  padding: 0.85rem 1rem;
  margin-top: 1rem;
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.victory-icon {
  color: var(--success-color);
  flex-shrink: 0;
}

.victory-text {
  margin: 0;
  color: var(--success-color);
  font-weight: 600;
  font-size: 0.95rem;
}

/* Actions & Buttons */
.action-footer {
  margin-top: 1rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}

.btn-primary {
  width: 100%;
  padding: 0.85rem 1.25rem;
  background: var(--action-fill);
  color: #ffffff;
  border: none;
  border-radius: var(--radius-md, 10px);
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(37, 99, 235, 0.2);
  transition: all 0.15s ease;
  min-height: 48px;
}

.btn-primary:active {
  transform: scale(0.98);
  opacity: 0.9;
}

.btn-subtle {
  padding: 0.6rem 1.2rem;
  background: transparent;
  color: var(--accent-color);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-full, 9999px);
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-subtle-sm {
  padding: 0.35rem 0.75rem;
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-full, 9999px);
  color: var(--text-light);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-subtle-sm.hint-btn {
  color: var(--accent-color);
  border-color: rgba(37, 99, 235, 0.3);
}

.feedback-note {
  font-size: 0.88rem;
  font-weight: 600;
  margin: 0.35rem 0 0;
  text-align: center;
}

.note-success {
  color: var(--success-color);
}

.note-error {
  color: var(--error-color);
}

/* Bottom Sheet Modal Styles */
.sheet-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  z-index: 1000;
  display: flex;
  align-items: flex-end;
}

.sheet-drawer {
  background: var(--card-bg);
  width: 100%;
  max-height: 85vh;
  border-radius: 20px 20px 0 0;
  padding: 0.5rem 1.25rem env(safe-area-inset-bottom, 20px);
  display: flex;
  flex-direction: column;
  animation: slideUp 0.28s cubic-bezier(0.16, 1, 0.3, 1);
  overflow-y: auto;
}

@keyframes slideUp {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}

.sheet-handle-bar {
  display: flex;
  justify-content: center;
  padding: 0.45rem 0 0.85rem;
  cursor: pointer;
}

.sheet-handle {
  width: 36px;
  height: 4px;
  background: var(--border-color);
  border-radius: 2px;
}

.sheet-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1rem;
}

.sheet-title {
  margin: 0;
  font-family: var(--heading-font);
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--accent-color);
}

.sheet-close-btn {
  background: transparent;
  border: none;
  font-size: 1.15rem;
  color: var(--text-light);
  cursor: pointer;
  padding: 0.25rem 0.5rem;
}

.sheet-segmented {
  display: flex;
  background: var(--bg-color);
  padding: 0.25rem;
  border-radius: var(--radius-md, 10px);
  margin-bottom: 1rem;
}

.sheet-segment-btn {
  flex: 1;
  padding: 0.55rem;
  border: none;
  border-radius: var(--radius-sm, 6px);
  background: transparent;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-light);
  cursor: pointer;
  transition: all 0.15s ease;
}

.sheet-segment-btn.is-active {
  background: var(--card-bg);
  color: var(--accent-color);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
}

.sheet-field {
  margin-bottom: 0.85rem;
}

.field-label {
  display: block;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--text-main);
  margin-bottom: 0.3rem;
}

.sheet-input,
.sheet-select,
.sheet-textarea {
  width: 100%;
  padding: 0.7rem 0.85rem;
  font-size: 16px; /* 16px prevents iOS zoom */
  border: 1.5px solid var(--border-color);
  border-radius: var(--radius-sm, 6px);
  background: var(--card-bg);
  color: var(--text-main);
  box-sizing: border-box;
}

.sheet-input:focus,
.sheet-select:focus,
.sheet-textarea:focus {
  outline: none;
  border-color: var(--accent-color);
}

.sheet-error-banner {
  background: var(--error-bg);
  color: var(--error-color);
  padding: 0.55rem 0.75rem;
  border-radius: var(--radius-sm, 6px);
  font-size: 0.82rem;
  margin-bottom: 0.85rem;
}

.sheet-submit-btn {
  margin-top: 0.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
}

.btn-spinner {
  width: 18px;
  height: 18px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

/* Animations */
.fade-in {
  animation: fadeIn 0.25s ease forwards;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}

.shake {
  animation: shake 0.4s ease;
}

@keyframes shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-4px); }
  50% { transform: translateX(4px); }
  75% { transform: translateX(-4px); }
}

/* Saved Verses & Cross-Device Sync */
.app-bar-actions {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-shrink: 0;
}

.app-bar-icon-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.4rem 0.65rem;
  border-radius: 9999px;
  border: 1px solid var(--border-color);
  background: var(--card-bg);
  color: var(--text-main);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.app-bar-badge {
  background: var(--action-fill);
  color: #ffffff;
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.05rem 0.38rem;
  border-radius: 9999px;
}

.phone-sync-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  display: inline-block;
}

.dot-local { background: var(--text-light); }
.dot-idle { background: #94a3b8; }
.dot-synced { background: #107565; }
.dot-syncing { background: #f59e0b; }
.dot-error { background: #dc2626; }

.practice-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  flex-wrap: wrap;
}

.practice-meta-left {
  min-width: 0;
}

.practice-meta-actions {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.phone-status-select {
  padding: 0.28rem 0.55rem;
  border-radius: 9999px;
  border: 1px solid var(--border-color);
  background: var(--bg-color);
  color: var(--text-main);
  font-size: 0.75rem;
  font-weight: 600;
}

.phone-save-btn {
  padding: 0.3rem 0.7rem;
  border-radius: 9999px;
  border: 1px solid var(--accent-color);
  background: transparent;
  color: var(--accent-color);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.phone-save-btn.is-saved {
  background: #107565;
  border-color: var(--secondary-color);
  color: #ffffff;
}
</style>
