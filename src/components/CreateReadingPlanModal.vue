<template>
  <div class="rp-modal-backdrop" @click.self="$emit('close')">
    <div class="rp-modal" role="dialog" aria-modal="true" aria-labelledby="rp-create-title">
      <div class="rp-modal-header">
        <div>
          <h2 id="rp-create-title" class="rp-modal-title">Create a Reading Plan</h2>
          <p class="rp-modal-subtitle">Balance chapters evenly by length — never stopping mid-chapter.</p>
        </div>
        <button type="button" class="rp-close-btn" @click="$emit('close')" aria-label="Close">×</button>
      </div>

      <!-- Mode Switcher -->
      <div class="rp-mode-tabs">
        <button type="button" class="rp-mode-tab" :class="{ active: mode === 'auto' }" @click="mode = 'auto'">
          Automatic Plan
        </button>
        <button type="button" class="rp-mode-tab" :class="{ active: mode === 'custom' }" @click="mode = 'custom'">
          Custom Plan
        </button>
      </div>

      <div class="rp-modal-body">
        <!-- ==================== AUTOMATIC PLAN ==================== -->
        <template v-if="mode === 'auto'">
          <div class="rp-field">
            <label class="rp-label">What would you like to read?</label>
            <div class="rp-segmented">
              <button type="button" :class="{ active: autoSource === 'unread' }" @click="autoSource = 'unread'">
                Unread Chapters ({{ unreadCanonicalCount }})
              </button>
              <button type="button" :class="{ active: autoSource === 'all' }" @click="autoSource = 'all'">
                Full Bible (1,189)
              </button>
            </div>
          </div>

          <div class="rp-field">
            <label class="rp-label">Reading Order</label>
            <div class="rp-segmented rp-segmented-3">
              <button type="button" :class="{ active: autoOrder === 'canonical' }" @click="autoOrder = 'canonical'">
                In Order (Bible)
              </button>
              <button type="button" :class="{ active: autoOrder === 'chronological' }" @click="autoOrder = 'chronological'">
                Chronological
              </button>
              <button type="button" :class="{ active: autoOrder === 'traditional' }" @click="autoOrder = 'traditional'">
                Traditional
              </button>
            </div>
          </div>

          <div class="rp-field">
            <div class="rp-label-row">
              <label for="auto-days-input" class="rp-label">Number of Days</label>
              <span class="rp-hint">Max {{ autoChapters.length }} days</span>
            </div>
            <div class="rp-days-control">
              <input
                id="auto-days-input"
                v-model.number="autoDays"
                type="number"
                min="1"
                :max="Math.max(1, autoChapters.length)"
                class="rp-input rp-days-number"
              />
              <input
                v-model.number="autoDays"
                type="range"
                min="1"
                :max="Math.max(1, Math.min(365, autoChapters.length))"
                class="rp-slider"
              />
            </div>
            <div class="rp-presets">
              <button
                v-for="p in autoPresets"
                :key="p"
                type="button"
                class="rp-preset-chip"
                :class="{ active: autoDays === p }"
                @click="autoDays = p"
              >
                {{ p }}d
              </button>
            </div>
          </div>

          <!-- Live Pace Preview Callout -->
          <div v-if="autoChapters.length > 0" class="rp-pace-card">
            <div class="rp-pace-main">{{ autoPaceText }}</div>
            <div class="rp-pace-meta">
              {{ autoChapters.length.toLocaleString() }} chapters across {{ clampedAutoDays }} days
              • ~{{ autoEstMinutes }} min/day
            </div>
          </div>
          <div v-else class="rp-empty-note">
            You've already read every chapter in the Bible! Switch to "Full Bible" to start a new plan.
          </div>

          <div class="rp-row-2">
            <div class="rp-field">
              <label for="auto-title" class="rp-label">Plan Name</label>
              <input id="auto-title" v-model="autoTitle" type="text" class="rp-input" :placeholder="autoDefaultTitle" />
            </div>
            <div class="rp-field">
              <label for="auto-start" class="rp-label">Start Date</label>
              <input id="auto-start" v-model="startDate" type="date" class="rp-input" />
            </div>
          </div>
        </template>

        <!-- ==================== CUSTOM PLAN ==================== -->
        <template v-else>
          <div class="rp-row-2">
            <div class="rp-field">
              <label for="custom-title" class="rp-label">Plan Name</label>
              <input id="custom-title" v-model="customTitle" type="text" class="rp-input" placeholder="e.g., Gospel of John Study" />
            </div>
            <div class="rp-field">
              <label for="custom-start" class="rp-label">Start Date</label>
              <input id="custom-start" v-model="startDate" type="date" class="rp-input" />
            </div>
          </div>

          <div class="rp-field">
            <div class="rp-label-row">
              <label class="rp-label">Select Books ({{ customSelectedChapters.length }} chapters chosen)</label>
              <div class="rp-subtle-actions">
                <button type="button" class="rp-text-btn" @click="selectBooksPreset('GOSPELS')">Gospels</button>
                <button type="button" class="rp-text-btn" @click="selectBooksPreset('NT')">New Testament</button>
                <button type="button" class="rp-text-btn" @click="customBooks = []">Clear</button>
              </div>
            </div>

            <div class="rp-book-grid">
              <button
                v-for="book in ALL_BOOKS"
                :key="book.id"
                type="button"
                class="rp-book-chip"
                :class="{ selected: customBooks.includes(book.id) }"
                @click="toggleBook(book.id)"
              >
                <span>{{ book.name }}</span>
                <small>{{ book.chapters }}</small>
              </button>
            </div>
          </div>

          <div class="rp-row-2">
            <div class="rp-field">
              <div class="rp-label-row">
                <label for="custom-days" class="rp-label">Number of Days</label>
                <span class="rp-hint">Max {{ Math.max(1, customSelectedChapters.length) }}</span>
              </div>
              <input
                id="custom-days"
                v-model.number="customDays"
                type="number"
                min="1"
                :max="Math.max(1, customSelectedChapters.length)"
                class="rp-input"
              />
            </div>

            <!-- Subtle order menu requested by user -->
            <div class="rp-field">
              <label for="custom-order" class="rp-label">Chapter Order</label>
              <select id="custom-order" v-model="customOrder" class="rp-input">
                <option value="canonical">Bible Order (In Order)</option>
                <option value="chronological">Chronological Order</option>
              </select>
            </div>
          </div>

          <div v-if="customSelectedChapters.length > 0" class="rp-pace-card">
            <div class="rp-pace-main">{{ customPaceText }}</div>
            <div class="rp-pace-meta">
              {{ customSelectedChapters.length }} chapters across {{ clampedCustomDays }} days
              • ~{{ customEstMinutes }} min/day
            </div>
          </div>
          <div v-else class="rp-empty-note">
            Choose one or more books above to build a custom plan (no need to include the whole Bible).
          </div>
        </template>

        <!-- Shared Group Plan Option -->
        <div class="rp-shared-box">
          <label class="rp-shared-toggle">
            <input
              v-model="createAsShared"
              type="checkbox"
              :disabled="!isSignedIn"
            />
            <span>Create as a shared group plan (invite family or friends with a 6-character code)</span>
          </label>
          <p v-if="!isSignedIn" class="rp-hint" style="margin: 0.35rem 0 0;">
            Sign in to create a shared group plan.
          </p>
          <div v-else-if="createAsShared" class="rp-field" style="margin-top: 0.65rem;">
            <label for="shared-group-name" class="rp-label">Group Name</label>
            <input
              id="shared-group-name"
              v-model="sharedGroupName"
              type="text"
              maxlength="80"
              class="rp-input"
              placeholder="e.g., Smith Family Plan (defaults to plan name)"
            />
          </div>
        </div>
      </div>

      <div class="rp-modal-footer">
        <button type="button" class="rp-btn-secondary" @click="$emit('close')">Cancel</button>
        <button
          type="button"
          class="rp-btn-primary"
          :disabled="!canCreate"
          @click="handleCreate"
        >
          Create Plan
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { ALL_BOOKS } from '@/utils/bibleApi'
import { useCommunity } from '@/composables/useCommunity'
import {
  balancePartition,
  chapterKey,
  estimateReadingMinutes,
  formatAverageChaptersText,
  generateTraditionalDays,
  getCanonicalChapters,
  getChapterWeight,
  getChronologicalChapters,
  getTodayDateString,
  getUnreadChapters,
  sortChapters
} from '@/utils/readingPlanGenerator'

const props = defineProps({
  completedChapters: { type: Object, default: () => ({}) }
})

const emit = defineEmits(['close', 'create'])

const mode = ref('auto')
const startDate = ref(getTodayDateString())
const { isSignedIn, initAuth } = useCommunity()
const createAsShared = ref(false)
const sharedGroupName = ref('')
onMounted(() => { initAuth() })

// Automatic state
const autoSource = ref('unread')
const autoOrder = ref('canonical')
const autoDays = ref(90)
const autoTitle = ref('')

const unreadCanonicalCount = computed(() => getUnreadChapters(props.completedChapters, 'canonical').length)

const autoChapters = computed(() => {
  if (autoSource.value === 'unread') {
    return getUnreadChapters(props.completedChapters, autoOrder.value)
  }
  return autoOrder.value === 'chronological' ? getChronologicalChapters() : getCanonicalChapters()
})

const clampedAutoDays = computed(() => {
  const max = Math.max(1, autoChapters.value.length)
  const val = parseInt(autoDays.value, 10) || 1
  return Math.min(max, Math.max(1, val))
})

const autoPresets = computed(() => {
  const max = autoChapters.value.length
  return [30, 60, 90, 180, 365].filter(d => d <= max)
})

const autoPaceText = computed(() => formatAverageChaptersText(autoChapters.value.length, clampedAutoDays.value))
const autoAvgWords = computed(() => {
  if (!autoChapters.value.length) return 0
  const total = autoChapters.value.reduce((s, x) => s + getChapterWeight(x.bookId, x.chapter), 0)
  return Math.round(total / clampedAutoDays.value)
})
const autoEstMinutes = computed(() => estimateReadingMinutes(autoAvgWords.value))

const autoDefaultTitle = computed(() => {
  const src = autoSource.value === 'unread' ? 'Unread Chapters' : 'Full Bible'
  const ord = autoOrder.value === 'chronological'
    ? 'Chronological'
    : autoOrder.value === 'traditional'
      ? 'Traditional'
      : 'In Order'
  return `${src} in ${clampedAutoDays.value} Days (${ord})`
})

watch(autoChapters, (list) => {
  if (list.length > 0 && autoDays.value > list.length) {
    autoDays.value = list.length
  }
})

// Custom state
const customTitle = ref('')
const customBooks = ref(['JHN'])
const customDays = ref(21)
const customOrder = ref('canonical')

const toggleBook = (id) => {
  if (customBooks.value.includes(id)) {
    customBooks.value = customBooks.value.filter(b => b !== id)
  } else {
    customBooks.value = [...customBooks.value, id]
  }
}

const selectBooksPreset = (preset) => {
  if (preset === 'GOSPELS') {
    customBooks.value = ['MAT', 'MRK', 'LUK', 'JHN']
    if (!customTitle.value) customTitle.value = 'The Four Gospels'
  } else if (preset === 'NT') {
    customBooks.value = ALL_BOOKS.filter(b => b.testament === 'NT').map(b => b.id)
    if (!customTitle.value) customTitle.value = 'New Testament Reading Plan'
  }
}

const customSelectedChapters = computed(() => {
  const raw = []
  for (const id of customBooks.value) {
    const book = ALL_BOOKS.find(b => b.id === id)
    if (!book) continue
    for (let c = 1; c <= book.chapters; c++) {
      raw.push({ bookId: id, chapter: c })
    }
  }
  return sortChapters(raw, customOrder.value)
})

const clampedCustomDays = computed(() => {
  const max = Math.max(1, customSelectedChapters.value.length)
  const val = parseInt(customDays.value, 10) || 1
  return Math.min(max, Math.max(1, val))
})

const customPaceText = computed(() => formatAverageChaptersText(customSelectedChapters.value.length, clampedCustomDays.value))
const customAvgWords = computed(() => {
  if (!customSelectedChapters.value.length) return 0
  const total = customSelectedChapters.value.reduce((s, x) => s + getChapterWeight(x.bookId, x.chapter), 0)
  return Math.round(total / clampedCustomDays.value)
})
const customEstMinutes = computed(() => estimateReadingMinutes(customAvgWords.value))

const canCreate = computed(() => {
  if (mode.value === 'auto') return autoChapters.value.length > 0 && clampedAutoDays.value >= 1
  return customSelectedChapters.value.length > 0 && clampedCustomDays.value >= 1
})

const handleCreate = () => {
  if (!canCreate.value) return
  if (mode.value === 'auto') {
    const rawDays = autoOrder.value === 'traditional'
      ? generateTraditionalDays(clampedAutoDays.value, autoChapters.value)
      : balancePartition(autoChapters.value, clampedAutoDays.value)
    const days = rawDays.map(list => list.map(x => chapterKey(x.bookId, x.chapter)))
    const description = autoOrder.value === 'traditional'
      ? `${autoPaceText.value} • OT, NT, and Psalms/Proverbs`
      : `${autoPaceText.value} • Balanced by chapter length`
    const planTitle = autoTitle.value.trim() || autoDefaultTitle.value
    emit('create', {
      title: planTitle,
      description,
      type: 'auto',
      order: autoOrder.value,
      days,
      startDate: startDate.value,
      sharedGroup: createAsShared.value && isSignedIn.value
        ? { name: sharedGroupName.value.trim() || planTitle }
        : null
    })
  } else {
    const days = balancePartition(customSelectedChapters.value, clampedCustomDays.value)
      .map(list => list.map(x => chapterKey(x.bookId, x.chapter)))
    const fallbackTitle = customBooks.value.length === 1
      ? `${ALL_BOOKS.find(b => b.id === customBooks.value[0])?.name || 'Custom'} Study`
      : `Custom Plan (${clampedCustomDays.value} Days)`
    const planTitle = customTitle.value.trim() || fallbackTitle
    emit('create', {
      title: planTitle,
      description: `${customPaceText.value} • ${customOrder.value === 'chronological' ? 'Chronological' : 'Bible order'}`,
      type: 'custom',
      order: customOrder.value,
      days,
      startDate: startDate.value,
      sharedGroup: createAsShared.value && isSignedIn.value
        ? { name: sharedGroupName.value.trim() || planTitle }
        : null
    })
  }
}
</script>

<style scoped>
.rp-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(44, 44, 44, 0.48);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1200;
  padding: 1rem;
}

.rp-modal {
  background: var(--card-bg);
  border: 1px solid rgba(44, 44, 44, 0.12);
  border-radius: 16px;
  width: 100%;
  max-width: 640px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.18);
  overflow: hidden;
}

.rp-modal-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 1.25rem 1.5rem 1rem;
  border-bottom: 1px solid rgba(44, 44, 44, 0.08);
}

.rp-modal-title {
  font-family: var(--heading-font);
  font-size: 1.45rem;
  margin: 0;
  color: var(--text-main);
}

.rp-modal-subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.875rem;
  color: var(--text-light);
}

.rp-close-btn {
  background: transparent;
  border: none;
  font-size: 1.65rem;
  line-height: 1;
  color: var(--text-light);
  cursor: pointer;
  padding: 0 0.25rem;
}

.rp-mode-tabs {
  display: flex;
  gap: 0.5rem;
  padding: 0.85rem 1.5rem 0;
}

.rp-mode-tab {
  flex: 1;
  padding: 0.6rem 0.9rem;
  border-radius: 10px;
  border: 1px solid rgba(44, 44, 44, 0.14);
  background: var(--bg-color);
  color: var(--text-light);
  font-weight: 600;
  font-size: 0.9rem;
  cursor: pointer;
  transition: all 0.15s ease;
}

.rp-mode-tab.active {
  background: var(--action-fill);
  color: #fff;
  border-color: var(--accent-color);
}

.rp-modal-body {
  padding: 1.25rem 1.5rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.rp-field {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.rp-label-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}

.rp-label {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-main);
}

.rp-hint {
  font-size: 0.78rem;
  color: var(--text-light);
}

.rp-segmented {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.45rem;
}

.rp-segmented.rp-segmented-3 {
  grid-template-columns: repeat(3, 1fr);
}

.rp-segmented button {
  padding: 0.55rem 0.75rem;
  border-radius: 8px;
  border: 1px solid rgba(44, 44, 44, 0.14);
  background: var(--card-bg);
  color: var(--text-main);
  font-size: 0.86rem;
  font-weight: 500;
  cursor: pointer;
}

.rp-segmented button.active {
  background: rgba(61, 107, 110, 0.12);
  border-color: var(--accent-color);
  color: var(--accent-color);
  font-weight: 600;
}

.rp-days-control {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.rp-days-number {
  width: 92px;
  text-align: center;
}

.rp-slider {
  flex: 1;
  accent-color: var(--accent-color);
}

.rp-presets {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
}

.rp-preset-chip {
  padding: 0.3rem 0.65rem;
  border-radius: 999px;
  border: 1px solid rgba(44, 44, 44, 0.14);
  background: var(--card-bg);
  font-size: 0.8rem;
  cursor: pointer;
}

.rp-preset-chip.active {
  background: #107565;
  color: #fff;
  border-color: var(--secondary-color);
}

.rp-pace-card {
  background: var(--disclaimer-bg);
  border: 1px solid rgba(61, 107, 110, 0.25);
  border-radius: 12px;
  padding: 0.9rem 1rem;
}

.rp-pace-main {
  font-family: var(--heading-font);
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--accent-color);
}

.rp-pace-meta {
  font-size: 0.82rem;
  color: var(--text-light);
  margin-top: 0.2rem;
}

.rp-empty-note {
  padding: 0.85rem 1rem;
  background: var(--disclaimer-bg);
  border-radius: 10px;
  font-size: 0.85rem;
  color: var(--text-light);
}

.rp-row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.85rem;
}

.rp-input {
  width: 100%;
  padding: 0.55rem 0.75rem;
  border-radius: 8px;
  border: 1px solid rgba(44, 44, 44, 0.18);
  font-family: inherit;
  font-size: 0.9rem;
  color: var(--text-main);
  background: var(--card-bg);
  box-sizing: border-box;
}

.rp-input:focus {
  outline: none;
  border-color: var(--accent-color);
}

.rp-subtle-actions {
  display: flex;
  gap: 0.6rem;
}

.rp-text-btn {
  background: none;
  border: none;
  color: var(--accent-color);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  padding: 0;
}

.rp-book-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(128px, 1fr));
  gap: 0.4rem;
  max-height: 200px;
  overflow-y: auto;
  padding: 0.35rem;
  border: 1px solid rgba(44, 44, 44, 0.1);
  border-radius: 10px;
  background: var(--bg-color);
}

.rp-book-chip {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.4rem 0.6rem;
  border-radius: 8px;
  border: 1px solid rgba(44, 44, 44, 0.12);
  background: var(--card-bg);
  color: var(--text-main);
  font-size: 0.78rem;
  cursor: pointer;
  text-align: left;
}

.rp-book-chip small {
  color: var(--text-light);
  font-size: 0.72rem;
}

.rp-book-chip.selected {
  background: var(--action-fill);
  border-color: var(--accent-color);
  color: #fff;
}

.rp-book-chip.selected small {
  color: rgba(255, 255, 255, 0.85);
}

.rp-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.65rem;
  padding: 0.95rem 1.5rem 1.15rem;
  border-top: 1px solid rgba(44, 44, 44, 0.08);
  background: var(--bg-color);
}

.rp-btn-secondary {
  padding: 0.6rem 1.1rem;
  border-radius: 999px;
  border: 1px solid rgba(44, 44, 44, 0.18);
  background: var(--card-bg);
  color: var(--text-main);
  font-weight: 600;
  cursor: pointer;
}

.rp-btn-primary {
  padding: 0.6rem 1.3rem;
  border-radius: 999px;
  border: none;
  background: var(--action-fill);
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}

.rp-btn-primary:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

@media (max-width: 600px) {
  .rp-row-2 {
    grid-template-columns: 1fr;
  }
}
.rp-shared-box {
  margin-top: 1rem;
  padding: 0.9rem 1rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-color);
  background: var(--bg-subtle);
}

.rp-shared-toggle {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--text-main);
  cursor: pointer;
}

.rp-shared-toggle input {
  width: 18px;
  height: 18px;
  accent-color: var(--accent-color);
}
</style>
