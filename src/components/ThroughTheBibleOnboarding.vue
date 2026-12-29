<template>
  <div class="ttb-modal-backdrop" @click.self="$emit('close')">
    <div class="ttb-modal ttb-onboarding-modal" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
      <div class="ttb-modal-header">
        <div>
          <span class="ttb-eyebrow">Welcome to Through the Bible</span>
          <h2 id="onboarding-title" class="ttb-modal-title">Set Up Your Reading Journey</h2>
        </div>
        <button v-if="allowClose" class="ttb-icon-btn" @click="$emit('close')" aria-label="Close">✕</button>
      </div>

      <div class="ttb-modal-body">
        <!-- Quick Actions Banner (Sign In or Start Fresh) -->
        <div
          v-if="!allowClose || (!user && isSupabaseConfigured)"
          class="ttb-quick-actions-banner"
        >
          <div v-if="!allowClose" class="ttb-quick-action-row">
            <span class="ttb-quick-action-label">Just starting?</span>
            <button type="button" class="ttb-quick-btn" @click="handleStartFresh">
              Start fresh
            </button>
          </div>
          <div v-if="!user && isSupabaseConfigured" class="ttb-quick-action-row">
            <span class="ttb-quick-action-label">Already tracking on another device?</span>
            <button type="button" class="ttb-quick-btn ttb-quick-btn-accent" @click="$emit('open-sync')">
              Sign in to sync
            </button>
          </div>
        </div>

        <!-- Step 1: Past Read-Throughs -->
        <section class="ttb-onboard-section">
          <h3 class="ttb-section-heading">1. How many times have you read through the Bible?</h3>
          <p class="ttb-muted-text">If you can recall, enter how many full read-throughs you've completed in the past (leave 0 if this is your first).</p>
          <div class="ttb-count-row">
            <button type="button" class="ttb-stepper-btn" @click="count = Math.max(0, count - 1)" aria-label="Decrease">−</button>
            <input
              v-model.number="count"
              type="number"
              min="0"
              max="999"
              class="ttb-count-input"
              aria-label="Number of previous Bible read-throughs"
            />
            <button type="button" class="ttb-stepper-btn" @click="count = count + 1" aria-label="Increase">+</button>
            <div class="ttb-preset-pills">
              <button
                v-for="preset in [0, 1, 2, 3, 5]"
                :key="preset"
                type="button"
                class="ttb-pill-btn"
                :class="{ active: count === preset }"
                @click="count = preset"
              >
                {{ preset === 0 ? 'First time (0)' : preset }}
              </button>
            </div>
          </div>
        </section>

        <!-- Step 2: Check off Books & Individual Chapters -->
        <section class="ttb-onboard-section">
          <div class="ttb-section-top">
            <div>
              <h3 class="ttb-section-heading">2. Check off what you've read in your current read-through</h3>
              <p class="ttb-muted-text">Check entire books, or open any book's menu to check off individual chapters.</p>
            </div>
            <div class="ttb-onboard-stats">
              <strong>{{ selectedChapterCount }}</strong> / {{ TOTAL_CHAPTERS }} chapters selected
            </div>
          </div>

          <div class="ttb-onboard-toolbar">
            <input
              v-model="search"
              type="text"
              class="ttb-search-input"
              placeholder="Filter books (e.g. Genesis, Psalms, John)..."
            />
            <div class="ttb-testament-tabs">
              <button type="button" class="ttb-tab-btn" :class="{ active: filter === 'ALL' }" @click="filter = 'ALL'">All (66)</button>
              <button type="button" class="ttb-tab-btn" :class="{ active: filter === 'OT' }" @click="filter = 'OT'">Old Testament</button>
              <button type="button" class="ttb-tab-btn" :class="{ active: filter === 'NT' }" @click="filter = 'NT'">New Testament</button>
            </div>
          </div>

          <div class="ttb-book-checklist">
            <div v-for="book in filteredBooks" :key="book.id" class="ttb-check-book">
              <div class="ttb-check-book-row">
                <label class="ttb-checkbox-label">
                  <input
                    type="checkbox"
                    :checked="isBookFullySelected(book)"
                    :indeterminate.prop="isBookPartiallySelected(book)"
                    @change="toggleBook(book)"
                  />
                  <span class="ttb-book-name">{{ book.name }}</span>
                  <span class="ttb-book-ch-count">
                    ({{ (draftChapters[book.id] || []).length }}/{{ book.chapters }} ch)
                  </span>
                </label>

                <button
                  type="button"
                  class="ttb-expand-btn"
                  @click="toggleExpand(book.id)"
                  :aria-expanded="expandedBookId === book.id"
                >
                  {{ expandedBookId === book.id ? 'Hide chapters ▲' : 'Chapters ▼' }}
                </button>
              </div>

              <div v-if="expandedBookId === book.id" class="ttb-chapter-menu">
                <div class="ttb-chapter-menu-actions">
                  <button type="button" class="ttb-text-link" @click="selectAllChapters(book)">Select all {{ book.chapters }}</button>
                  <button type="button" class="ttb-text-link" @click="clearChapters(book)">Clear</button>
                </div>
                <div class="ttb-chapter-grid">
                  <button
                    v-for="ch in book.chapters"
                    :key="ch"
                    type="button"
                    class="ttb-ch-pill"
                    :class="{ selected: isChapterSelected(book.id, ch) }"
                    @click="toggleChapter(book.id, ch)"
                  >
                    {{ ch }}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div class="ttb-modal-footer">
        <button v-if="allowClose" type="button" class="ttb-btn-secondary" @click="$emit('close')">Cancel</button>
        <button type="button" class="ttb-btn-primary" @click="handleSave">
          Save & Start Reading →
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { ALL_BOOKS, TOTAL_CHAPTERS } from '@/utils/bibleApi'

const props = defineProps({
  initialReadThroughs: { type: Number, default: 0 },
  initialChapters: { type: Object, default: () => ({}) },
  allowClose: { type: Boolean, default: false },
  user: { type: Object, default: null },
  isSupabaseConfigured: { type: Boolean, default: false }
})

const emit = defineEmits(['save', 'close', 'open-sync'])

const count = ref(props.initialReadThroughs || 0)
const draftChapters = ref(JSON.parse(JSON.stringify(props.initialChapters || {})))
const search = ref('')
const filter = ref('ALL')
const expandedBookId = ref(null)

const filteredBooks = computed(() => {
  const q = search.value.trim().toLowerCase()
  return ALL_BOOKS.filter(b => {
    if (filter.value !== 'ALL' && b.testament !== filter.value) return false
    if (q && !b.name.toLowerCase().includes(q)) return false
    return true
  })
})

const selectedChapterCount = computed(() => {
  let total = 0
  for (const chs of Object.values(draftChapters.value)) {
    if (Array.isArray(chs)) total += chs.length
  }
  return total
})

const isBookFullySelected = (book) => {
  const chs = draftChapters.value[book.id]
  return Array.isArray(chs) && chs.length >= book.chapters
}

const isBookPartiallySelected = (book) => {
  const chs = draftChapters.value[book.id]
  return Array.isArray(chs) && chs.length > 0 && chs.length < book.chapters
}

const isChapterSelected = (bookId, ch) => {
  const chs = draftChapters.value[bookId]
  return Array.isArray(chs) && chs.includes(ch)
}

const toggleBook = (book) => {
  const next = { ...draftChapters.value }
  if (isBookFullySelected(book)) {
    delete next[book.id]
  } else {
    next[book.id] = Array.from({ length: book.chapters }, (_, i) => i + 1)
  }
  draftChapters.value = next
}

const selectAllChapters = (book) => {
  draftChapters.value = {
    ...draftChapters.value,
    [book.id]: Array.from({ length: book.chapters }, (_, i) => i + 1)
  }
}

const clearChapters = (book) => {
  const next = { ...draftChapters.value }
  delete next[book.id]
  draftChapters.value = next
}

const toggleChapter = (bookId, ch) => {
  const next = { ...draftChapters.value }
  const set = new Set(next[bookId] || [])
  if (set.has(ch)) {
    set.delete(ch)
  } else {
    set.add(ch)
  }
  if (set.size === 0) {
    delete next[bookId]
  } else {
    next[bookId] = Array.from(set).sort((a, b) => a - b)
  }
  draftChapters.value = next
}

const toggleExpand = (bookId) => {
  expandedBookId.value = expandedBookId.value === bookId ? null : bookId
}

const handleSave = () => {
  emit('save', {
    previousReadThroughs: Math.max(0, parseInt(count.value, 10) || 0),
    initialCompletedChapters: draftChapters.value
  })
}

const handleStartFresh = () => {
  emit('save', {
    previousReadThroughs: 0,
    initialCompletedChapters: {}
  })
}
</script>

<style scoped>
.ttb-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  z-index: 1000;
}

.ttb-onboarding-modal {
  background: var(--card-bg);
  border-radius: var(--radius-xl, 20px);
  box-shadow: var(--shadow-xl);
  width: 100%;
  max-width: 740px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--border-color);
}

.ttb-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 1.5rem 1.75rem 1rem;
  border-bottom: 1px solid var(--border-color);
}

.ttb-eyebrow {
  display: inline-block;
  font-size: 0.78rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--accent-color);
  margin-bottom: 0.25rem;
}

.ttb-modal-title {
  margin: 0;
  font-size: 1.5rem;
  font-family: var(--heading-font);
  color: var(--text-main);
}

.ttb-icon-btn {
  background: transparent;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-full);
  width: 34px;
  height: 34px;
  cursor: pointer;
  color: var(--text-light);
  font-size: 1rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ttb-modal-body {
  padding: 1.25rem 1.75rem;
  overflow-y: auto;
  flex: 1;
}

.ttb-quick-actions-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1.25rem;
  padding: 0.85rem 1.1rem;
  margin-bottom: 1.35rem;
  background: var(--disclaimer-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
}

.ttb-quick-action-row {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.ttb-quick-action-label {
  font-size: 0.9rem;
  font-weight: 500;
  color: var(--text-main);
}

.ttb-quick-btn {
  padding: 0.38rem 0.85rem;
  border-radius: var(--radius-full, 9999px);
  border: 1px solid var(--border-color);
  background: var(--card-bg);
  color: var(--text-main);
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.2s, background 0.2s;
}

.ttb-quick-btn:hover {
  border-color: var(--accent-color);
  color: var(--accent-color);
}

.ttb-quick-btn-accent {
  background: var(--action-fill);
  border-color: var(--accent-color);
  color: #ffffff;
}

.ttb-quick-btn-accent:hover {
  opacity: 0.92;
  color: #ffffff;
}

.ttb-onboard-section + .ttb-onboard-section {
  margin-top: 1.75rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--border-color);
}

.ttb-section-heading {
  margin: 0 0 0.35rem;
  font-size: 1.08rem;
  color: var(--text-main);
}

.ttb-muted-text {
  margin: 0 0 0.9rem;
  font-size: 0.9rem;
  color: var(--text-light);
}

.ttb-count-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
}

.ttb-stepper-btn {
  width: 38px;
  height: 38px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-color);
  background: var(--bg-subtle);
  font-size: 1.2rem;
  cursor: pointer;
  color: var(--text-main);
}

.ttb-count-input {
  background: var(--bg-color);
  width: 72px;
  height: 38px;
  text-align: center;
  font-size: 1rem;
  font-weight: 600;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  color: var(--text-main);
}

.ttb-preset-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-left: 0.25rem;
}

.ttb-pill-btn {
  padding: 0.4rem 0.75rem;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-color);
  background: var(--bg-color);
  font-size: 0.85rem;
  cursor: pointer;
  color: var(--text-main);
}

.ttb-pill-btn.active {
  background: var(--action-fill);
  border-color: var(--accent-color);
  color: #fff;
  font-weight: 600;
}

.ttb-section-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  flex-wrap: wrap;
}

.ttb-onboard-stats {
  background: var(--bg-subtle);
  padding: 0.4rem 0.85rem;
  border-radius: var(--radius-full);
  font-size: 0.85rem;
  color: var(--text-main);
  border: 1px solid var(--border-color);
}

.ttb-onboard-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-bottom: 0.9rem;
}

.ttb-search-input {
  background: var(--bg-color);
  color: var(--text-main);
  flex: 1;
  min-width: 200px;
  padding: 0.55rem 0.85rem;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  font-size: 0.92rem;
}

.ttb-testament-tabs {
  display: flex;
  gap: 0.35rem;
}

.ttb-tab-btn {
  padding: 0.5rem 0.8rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-color);
  background: var(--bg-color);
  font-size: 0.84rem;
  cursor: pointer;
  color: var(--text-light);
}

.ttb-tab-btn.active {
  background: var(--action-fill);
  border-color: var(--accent-color);
  color: #fff;
  font-weight: 600;
}

.ttb-book-checklist {
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  max-height: 290px;
  overflow-y: auto;
  background: var(--bg-color);
}

.ttb-check-book {
  border-bottom: 1px solid var(--border-color);
}

.ttb-check-book:last-child {
  border-bottom: none;
}

.ttb-check-book-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.6rem 0.9rem;
}

.ttb-checkbox-label {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  cursor: pointer;
  flex: 1;
}

.ttb-checkbox-label input[type="checkbox"] {
  width: 17px;
  height: 17px;
  accent-color: var(--accent-color);
  cursor: pointer;
}

.ttb-book-name {
  font-weight: 500;
  color: var(--text-main);
}

.ttb-book-ch-count {
  font-size: 0.82rem;
  color: var(--text-light);
}

.ttb-expand-btn {
  background: transparent;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  padding: 0.28rem 0.6rem;
  font-size: 0.8rem;
  color: var(--text-light);
  cursor: pointer;
}

.ttb-expand-btn:hover {
  color: var(--accent-color);
  border-color: var(--accent-color);
}

.ttb-chapter-menu {
  background: var(--bg-subtle);
  padding: 0.75rem 0.9rem 0.9rem;
  border-top: 1px dashed var(--border-color);
}

.ttb-chapter-menu-actions {
  display: flex;
  gap: 0.9rem;
  margin-bottom: 0.55rem;
}

.ttb-text-link {
  background: none;
  border: none;
  padding: 0;
  color: var(--accent-color);
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.ttb-chapter-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.ttb-ch-pill {
  min-width: 34px;
  height: 30px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-color);
  background: var(--card-bg);
  font-size: 0.82rem;
  cursor: pointer;
  color: var(--text-main);
}

.ttb-ch-pill.selected {
  background: #107565;
  border-color: var(--secondary-color);
  color: #fff;
  font-weight: 600;
}

.ttb-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  padding: 1rem 1.75rem;
  border-top: 1px solid var(--border-color);
  background: var(--bg-color);
}

.ttb-btn-primary {
  background: var(--action-fill);
  color: #fff;
  border: none;
  padding: 0.65rem 1.35rem;
  border-radius: var(--radius-md);
  font-weight: 600;
  font-size: 0.95rem;
  cursor: pointer;
}

.ttb-btn-secondary {
  background: var(--card-bg);
  color: var(--text-main);
  border: 1px solid var(--border-color);
  padding: 0.65rem 1.15rem;
  border-radius: var(--radius-md);
  font-weight: 500;
  font-size: 0.95rem;
  cursor: pointer;
}
</style>
