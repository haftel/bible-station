<template>
  <main class="search-page">
    <header class="search-header">
      <h1 class="search-title">Bible-Wide Search</h1>
      <p class="search-subtitle">Find any passage by keyword or phrase across Scripture or your saved verses.</p>
    </header>

    <!-- Search Form -->
    <form class="search-bar-form" @submit.prevent="runSearch">
      <input
        v-model="queryInput"
        type="search"
        class="search-input"
        placeholder="Search Scripture (e.g. peace that surpasses, do not be afraid)..."
        aria-label="Search Scripture"
      />
      <button type="submit" class="search-submit-btn" :disabled="isSearching">
        {{ isSearching ? 'Searching…' : 'Search' }}
      </button>
    </form>

    <!-- Filters -->
    <section class="search-filters" aria-label="Search filters">
      <div class="filter-group" role="group" aria-label="Testament">
        <button
          v-for="t in testamentOptions"
          :key="t.id"
          type="button"
          class="filter-pill"
          :class="{ active: testament === t.id }"
          @click="testament = t.id; bookId = ''"
        >
          {{ t.label }}
        </button>
      </div>

      <select v-model="bookId" class="filter-select" aria-label="Filter by book">
        <option value="">All Books</option>
        <option v-for="b in filteredBooks" :key="b.id" :value="b.id">{{ b.name }}</option>
      </select>

      <select v-model="translationId" class="filter-select" :disabled="savedOnly" aria-label="Translation">
        <option v-for="t in TRANSLATIONS" :key="t.id" :value="t.id">
          {{ t.abbr }}{{ t.year ? ` (${t.year})` : '' }} — {{ t.name }}
        </option>
      </select>

      <button
        type="button"
        class="filter-pill"
        :class="{ active: exactPhrase }"
        @click="exactPhrase = !exactPhrase"
      >
        Exact Phrase
      </button>

      <button
        type="button"
        class="filter-pill"
        :class="{ active: savedOnly }"
        @click="savedOnly = !savedOnly"
      >
        Saved Verses Only
      </button>
    </section>

    <!-- Example Queries when Idle -->
    <section v-if="!hasSearched && !isSearching" class="search-examples">
      <span class="examples-label">Try searching:</span>
      <div class="examples-row">
        <button
          v-for="ex in exampleQueries"
          :key="ex"
          type="button"
          class="example-chip"
          @click="queryInput = ex; runSearch()"
        >
          “{{ ex }}”
        </button>
      </div>
    </section>

    <!-- Error / Note -->
    <div v-if="errorMsg" class="search-banner error">{{ errorMsg }}</div>
    <div v-else-if="infoNote" class="search-banner">{{ infoNote }}</div>

    <!-- Results Header -->
    <div v-if="hasSearched && !isSearching && !errorMsg" class="search-meta">
      <span v-if="totalMatches === 0">No matching verses found for “{{ lastQuery }}”.</span>
      <span v-else>
        Showing <strong>{{ results.length }}</strong>
        <template v-if="totalMatches > results.length"> of <strong>{{ totalMatches.toLocaleString() }}</strong></template>
        {{ totalMatches === 1 ? 'verse' : 'verses' }} for “{{ lastQuery }}”
      </span>
    </div>

    <!-- Results List -->
    <section v-if="results.length > 0" class="results-list">
      <article v-for="item in results" :key="item.id" class="result-card">
        <div class="result-top">
          <div class="result-ref-group">
            <strong class="result-ref">{{ item.reference }}</strong>
            <span class="result-trans">{{ (item.translationId || translationId).toUpperCase() }}</span>
            <span v-if="item.sourceTag" class="result-source">{{ item.sourceTag }}</span>
          </div>
          <div class="result-actions">
            <router-link
              v-if="item.bookId"
              :to="{ path: '/throughthebible', query: { book: item.bookId, chapter: String(item.chapter), verse: String(item.verse) } }"
              class="res-btn"
            >
              Read
            </router-link>
            <router-link
              :to="{ path: '/memory', query: { ref: item.reference, translation: item.translationId || translationId } }"
              class="res-btn primary"
            >
              Memorize
            </router-link>
            <button type="button" class="res-btn" @click="copyResult(item)">
              {{ copiedId === item.id ? 'Copied ✓' : 'Copy' }}
            </button>
            <button
              v-if="item.bookId"
              type="button"
              class="res-btn"
              @click="openCompare(item)"
            >
              Compare
            </button>
          </div>
        </div>

        <p class="result-text">
          <template v-for="(part, idx) in getHighlighted(item.text)" :key="idx">
            <mark v-if="part.match" class="search-hl">{{ part.text }}</mark>
            <template v-else>{{ part.text }}</template>
          </template>
        </p>
      </article>
    </section>

    <CompareTranslationsModal
      v-if="compareTarget"
      :book="compareTarget.book"
      :chapter="compareTarget.chapter"
      :verses="[compareTarget.verse]"
      :current-translation-id="compareTarget.translationId"
      @close="compareTarget = null"
      @memorize="handleMemorizeFromCompare"
    />
  </main>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ALL_BOOKS, TRANSLATIONS } from '@/utils/bibleApi'
import { searchBible, parseSearchQuery, highlightSnippetParts } from '@/utils/bibleSearch'
import { useMemorySync } from '@/composables/useMemorySync'
import { useThroughTheBible } from '@/composables/useThroughTheBible'
import { useStudyNotes } from '@/composables/useStudyNotes'
import CompareTranslationsModal from '@/components/CompareTranslationsModal.vue'

const router = useRouter()
const { savedVerses } = useMemorySync()
const { bookmarks } = useThroughTheBible()
const { activeHighlights } = useStudyNotes()

const queryInput = ref('')
const lastQuery = ref('')
const testament = ref('all')
const bookId = ref('')
const translationId = ref('niv2011')
const exactPhrase = ref(false)
const savedOnly = ref(false)

const isSearching = ref(false)
const hasSearched = ref(false)
const results = ref([])
const totalMatches = ref(0)
const errorMsg = ref('')
const infoNote = ref('')
const copiedId = ref('')
const compareTarget = ref(null)

const testamentOptions = [
  { id: 'all', label: 'All' },
  { id: 'OT', label: 'Old Testament' },
  { id: 'NT', label: 'New Testament' }
]

const exampleQueries = [
  'the Lord is my shepherd',
  'do not be afraid',
  'faith hope love',
  'shepherd'
]

const filteredBooks = computed(() => {
  if (testament.value === 'all') return ALL_BOOKS
  return ALL_BOOKS.filter((b) => b.testament === testament.value)
})

const parsedLastQuery = computed(() => parseSearchQuery(lastQuery.value, exactPhrase.value))

const getHighlighted = (text) => highlightSnippetParts(text, parsedLastQuery.value)

const runSearch = async () => {
  const q = queryInput.value.trim()
  if (!q) return
  isSearching.value = true
  errorMsg.value = ''
  infoNote.value = ''
  lastQuery.value = q
  try {
    const res = await searchBible({
      query: q,
      testament: testament.value,
      bookId: bookId.value,
      exactPhrase: exactPhrase.value,
      translationId: translationId.value,
      savedOnly: savedOnly.value,
      savedContext: {
        savedVerses: savedVerses.value,
        bookmarks: bookmarks.value,
        highlights: activeHighlights.value
      }
    })
    results.value = res.results
    totalMatches.value = res.totalMatches
    infoNote.value = res.note || ''
    hasSearched.value = true
  } catch (err) {
    errorMsg.value = err.message || 'Search failed. Please try again.'
    results.value = []
    totalMatches.value = 0
    hasSearched.value = true
  } finally {
    isSearching.value = false
  }
}

watch([testament, bookId, translationId, exactPhrase, savedOnly], () => {
  if (hasSearched.value && queryInput.value.trim()) {
    runSearch()
  }
})

const copyResult = async (item) => {
  try {
    await navigator.clipboard.writeText(`“${item.text}” — ${item.reference} (${(item.translationId || translationId.value).toUpperCase()})`)
    copiedId.value = item.id
    setTimeout(() => {
      if (copiedId.value === item.id) copiedId.value = ''
    }, 1800)
  } catch {}
}

const openCompare = (item) => {
  const book = ALL_BOOKS.find((b) => b.id === item.bookId)
  if (!book) return
  compareTarget.value = {
    book,
    chapter: item.chapter,
    verse: item.verse,
    translationId: item.translationId || translationId.value
  }
}

const handleMemorizeFromCompare = ({ reference, translationId: tid }) => {
  compareTarget.value = null
  router.push({ path: '/memory', query: { ref: reference, translation: tid } })
}
</script>

<style scoped>
.search-page {
  max-width: 880px;
  margin: 0 auto;
  padding: 2rem 1.25rem 3.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.search-title {
  margin: 0;
  font-family: var(--heading-font);
  font-size: 2rem;
  font-weight: 800;
  color: var(--text-main);
}

.search-subtitle {
  margin: 0.25rem 0 0;
  color: var(--text-light);
}

.search-bar-form {
  display: flex;
  gap: 0.6rem;
}

.search-input {
  flex: 1;
  padding: 0.8rem 1rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-color);
  background: var(--card-bg);
  color: var(--text-main);
  font-size: 1rem;
}

.search-submit-btn {
  border: none;
  background: var(--action-fill);
  color: #fff;
  border-radius: var(--radius-md);
  padding: 0 1.4rem;
  font-size: 0.96rem;
  font-weight: 700;
  cursor: pointer;
}

.search-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.filter-group {
  display: flex;
  gap: 0.3rem;
}

.filter-pill {
  border: 1px solid var(--border-color);
  background: var(--card-bg);
  color: var(--text-light);
  border-radius: var(--radius-full);
  padding: 0.38rem 0.8rem;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}

.filter-pill.active {
  background: color-mix(in srgb, var(--accent-color) 14%, transparent);
  border-color: var(--accent-color);
  color: var(--accent-color);
}

.filter-select {
  border: 1px solid var(--border-color);
  background: var(--card-bg);
  color: var(--text-main);
  border-radius: var(--radius-full);
  padding: 0.38rem 0.75rem;
  font-size: 0.82rem;
  font-weight: 600;
  max-width: 240px;
}

.search-examples {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.examples-label {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--text-light);
}

.examples-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.example-chip {
  border: 1px solid var(--border-color);
  background: var(--bg-subtle);
  color: var(--text-main);
  border-radius: var(--radius-full);
  padding: 0.4rem 0.85rem;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
}

.example-chip:hover {
  border-color: var(--accent-color);
  color: var(--accent-color);
}

.search-banner {
  padding: 0.85rem 1rem;
  border-radius: var(--radius-md);
  background: var(--bg-subtle);
  color: var(--text-main);
  font-size: 0.92rem;
}

.search-banner.error {
  background: var(--error-bg);
  color: var(--error-color);
}

.search-meta {
  font-size: 0.9rem;
  color: var(--text-light);
}

.results-list {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.result-card {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1.1rem 1.25rem;
  box-shadow: var(--shadow-xs);
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.result-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.result-ref-group {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.result-ref {
  font-family: var(--heading-font);
  font-size: 1.05rem;
  color: var(--text-main);
}

.result-trans,
.result-source {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 0.14rem 0.5rem;
  border-radius: var(--radius-full);
  background: var(--bg-subtle);
  color: var(--text-light);
}

.result-source {
  background: color-mix(in srgb, var(--secondary-color) 16%, transparent);
  color: var(--secondary-color);
}

.result-actions {
  display: flex;
  gap: 0.35rem;
  flex-wrap: wrap;
}

.res-btn {
  text-decoration: none;
  border: 1px solid var(--border-color);
  background: var(--elevated);
  color: var(--text-main);
  border-radius: var(--radius-full);
  padding: 0.28rem 0.72rem;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.res-btn.primary {
  background: var(--action-fill);
  color: #fff;
  border-color: transparent;
}

.result-text {
  margin: 0;
  font-family: var(--scripture-font);
  font-size: 1.05rem;
  line-height: 1.65;
  color: var(--text-main);
}

.search-hl {
  background: color-mix(in srgb, #f59e0b 30%, transparent);
  color: inherit;
  border-radius: 4px;
  padding: 0.02rem 0.18rem;
  font-weight: 700;
}
</style>
