<template>
  <main class="study-page">
    <header class="study-header">
      <div>
        <h1 class="study-title">My Study Bible</h1>
        <p class="study-subtitle">Your personal highlights, verse notes, and chapter reflections.</p>
      </div>
      <router-link to="/throughthebible" class="study-back-btn">← Read Bible</router-link>
    </header>

    <!-- Search & Filters -->
    <section class="study-controls">
      <input
        v-model="searchQuery"
        type="search"
        class="study-search"
        placeholder="Search notes, highlights, reflections, or references…"
      />

      <div class="study-filter-row">
        <div class="study-type-tabs" role="tablist">
          <button
            v-for="tab in typeTabs"
            :key="tab.id"
            type="button"
            class="study-pill"
            :class="{ active: activeType === tab.id }"
            @click="activeType = tab.id"
          >
            {{ tab.label }} ({{ tab.count }})
          </button>
        </div>

        <select v-model="selectedBookId" class="study-select" aria-label="Filter by book">
          <option value="">All Books</option>
          <option v-for="b in usedBooks" :key="b.id" :value="b.id">{{ b.name }}</option>
        </select>

        <select v-if="tags.length > 0" v-model="selectedTag" class="study-select" aria-label="Filter by tag">
          <option value="">All Tags</option>
          <option v-for="t in tags" :key="t" :value="t">#{{ t }}</option>
        </select>

        <select v-if="activeType === 'all' || activeType === 'highlights'" v-model="selectedColor" class="study-select" aria-label="Filter by highlight color">
          <option value="">All Colors</option>
          <option v-for="c in HIGHLIGHT_COLORS" :key="c.id" :value="c.id">{{ c.label }}</option>
        </select>
      </div>
    </section>

    <!-- Results -->
    <section v-if="filteredItems.length === 0" class="study-empty">
      <p>No study items match your filters yet.</p>
      <p class="study-muted">
        Open any chapter in <router-link to="/throughthebible">Read Through the Bible</router-link> and tap verses to highlight, take notes, or write chapter reflections.
      </p>
    </section>

    <section v-else class="study-list">
      <article v-for="item in filteredItems" :key="item.uid" class="study-card">
        <div class="study-card-top">
          <div class="study-card-meta">
            <span v-if="item.kind === 'highlight'" class="study-dot" :class="`hl-${item.color}`"></span>
            <span class="study-kind-pill">{{ item.kindLabel }}</span>
            <strong class="study-ref">{{ item.reference }}</strong>
          </div>
          <div class="study-card-actions">
            <router-link :to="item.readerRoute" class="study-open-link">Open →</router-link>
          </div>
        </div>

        <blockquote v-if="item.verseText" class="study-quote" :class="item.kind === 'highlight' ? `hl-bg-${item.color}` : ''">
          “{{ item.verseText }}”
        </blockquote>

        <p v-if="item.body" class="study-body">{{ item.body }}</p>

        <div v-if="item.tags && item.tags.length" class="study-tags">
          <button
            v-for="t in item.tags"
            :key="t"
            type="button"
            class="study-tag-chip"
            @click="selectedTag = t"
          >
            #{{ t }}
          </button>
        </div>
      </article>
    </section>
  </main>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useStudyNotes, HIGHLIGHT_COLORS } from '@/composables/useStudyNotes'
import { ALL_BOOKS } from '@/utils/bibleApi'

const {
  activeHighlights,
  activeNotes,
  activeReflections,
  tags,
  initSync
} = useStudyNotes()

onMounted(() => {
  initSync()
})

const searchQuery = ref('')
const activeType = ref('all')
const selectedBookId = ref('')
const selectedTag = ref('')
const selectedColor = ref('')

const typeTabs = computed(() => [
  { id: 'all', label: 'All', count: activeHighlights.value.length + activeNotes.value.length + activeReflections.value.length },
  { id: 'highlights', label: 'Highlights', count: activeHighlights.value.length },
  { id: 'notes', label: 'Notes', count: activeNotes.value.length },
  { id: 'reflections', label: 'Reflections', count: activeReflections.value.length }
])

const allItems = computed(() => {
  const items = []
  for (const h of activeHighlights.value) {
    items.push({
      uid: `hl:${h.bookId}:${h.chapter}:${h.verse}`,
      kind: 'highlight',
      kindLabel: 'Highlight',
      color: h.color,
      bookId: h.bookId,
      reference: `${h.bookName} ${h.chapter}:${h.verse}`,
      verseText: h.text,
      body: '',
      tags: [],
      updatedAt: h.updatedAt,
      readerRoute: { path: '/throughthebible', query: { book: h.bookId, chapter: String(h.chapter), verse: String(h.verse) } }
    })
  }
  for (const n of activeNotes.value) {
    items.push({
      uid: `note:${n.bookId}:${n.chapter}:${n.verse}`,
      kind: 'note',
      kindLabel: 'Note',
      color: '',
      bookId: n.bookId,
      reference: `${n.bookName} ${n.chapter}:${n.verse}`,
      verseText: n.verseText || '',
      body: n.text,
      tags: n.tags || [],
      updatedAt: n.updatedAt,
      readerRoute: { path: '/throughthebible', query: { book: n.bookId, chapter: String(n.chapter), verse: String(n.verse) } }
    })
  }
  for (const r of activeReflections.value) {
    items.push({
      uid: `refl:${r.bookId}:${r.chapter}`,
      kind: 'reflection',
      kindLabel: 'Reflection',
      color: '',
      bookId: r.bookId,
      reference: `${r.bookName} ${r.chapter}`,
      verseText: '',
      body: r.text,
      tags: r.tags || [],
      updatedAt: r.updatedAt,
      readerRoute: { path: '/throughthebible', query: { book: r.bookId, chapter: String(r.chapter) } }
    })
  }
  return items.sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))
})

const usedBooks = computed(() => {
  const ids = new Set(allItems.value.map((i) => i.bookId))
  return ALL_BOOKS.filter((b) => ids.has(b.id))
})

const filteredItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return allItems.value.filter((item) => {
    if (activeType.value === 'highlights' && item.kind !== 'highlight') return false
    if (activeType.value === 'notes' && item.kind !== 'note') return false
    if (activeType.value === 'reflections' && item.kind !== 'reflection') return false
    if (selectedBookId.value && item.bookId !== selectedBookId.value) return false
    if (selectedTag.value && !(item.tags || []).includes(selectedTag.value)) return false
    if (selectedColor.value && item.color !== selectedColor.value) return false
    if (q) {
      const hay = `${item.reference} ${item.verseText} ${item.body} ${(item.tags || []).join(' ')}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
})
</script>

<style scoped>
.study-page {
  max-width: 860px;
  margin: 0 auto;
  padding: 2rem 1.25rem 3.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.study-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.study-title {
  margin: 0;
  font-family: var(--heading-font);
  font-size: 2rem;
  font-weight: 800;
  color: var(--text-main);
}

.study-subtitle {
  margin: 0.25rem 0 0;
  color: var(--text-light);
}

.study-back-btn {
  text-decoration: none;
  padding: 0.5rem 1rem;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-color);
  background: var(--card-bg);
  color: var(--text-main);
  font-weight: 700;
  font-size: 0.88rem;
}

.study-controls {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.study-search {
  width: 100%;
  padding: 0.75rem 1rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-color);
  background: var(--card-bg);
  color: var(--text-main);
  font-size: 0.96rem;
  box-sizing: border-box;
}

.study-filter-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.study-type-tabs {
  display: flex;
  gap: 0.35rem;
  flex-wrap: wrap;
}

.study-pill {
  border: 1px solid var(--border-color);
  background: var(--card-bg);
  color: var(--text-light);
  border-radius: var(--radius-full);
  padding: 0.38rem 0.8rem;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}

.study-pill.active {
  background: color-mix(in srgb, var(--accent-color) 14%, transparent);
  border-color: var(--accent-color);
  color: var(--accent-color);
}

.study-select {
  border: 1px solid var(--border-color);
  background: var(--card-bg);
  color: var(--text-main);
  border-radius: var(--radius-full);
  padding: 0.38rem 0.75rem;
  font-size: 0.82rem;
  font-weight: 600;
}

.study-empty {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 2rem 1.5rem;
  text-align: center;
  color: var(--text-main);
}

.study-muted {
  color: var(--text-light);
  font-size: 0.92rem;
}

.study-list {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.study-card {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1.1rem 1.25rem;
  box-shadow: var(--shadow-xs);
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.study-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.study-card-meta {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.study-dot {
  width: 11px;
  height: 11px;
  border-radius: 50%;
}

.study-dot.hl-yellow { background: #eab308; }
.study-dot.hl-green { background: #22c55e; }
.study-dot.hl-blue { background: #3b82f6; }
.study-dot.hl-pink { background: #ec4899; }
.study-dot.hl-purple { background: #a855f7; }

.study-kind-pill {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 0.16rem 0.55rem;
  border-radius: var(--radius-full);
  background: var(--bg-subtle);
  color: var(--text-light);
}

.study-ref {
  font-family: var(--heading-font);
  font-size: 1rem;
  color: var(--text-main);
}

.study-open-link {
  text-decoration: none;
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--accent-color);
}

.study-quote {
  margin: 0;
  padding: 0.65rem 0.85rem;
  border-radius: var(--radius-sm);
  background: var(--bg-subtle);
  font-family: var(--scripture-font);
  font-size: 0.98rem;
  line-height: 1.55;
  color: var(--text-main);
}

.study-quote.hl-bg-yellow { background: color-mix(in srgb, #eab308 22%, transparent); }
.study-quote.hl-bg-green { background: color-mix(in srgb, #22c55e 20%, transparent); }
.study-quote.hl-bg-blue { background: color-mix(in srgb, #3b82f6 20%, transparent); }
.study-quote.hl-bg-pink { background: color-mix(in srgb, #ec4899 20%, transparent); }
.study-quote.hl-bg-purple { background: color-mix(in srgb, #a855f7 20%, transparent); }

.study-body {
  margin: 0;
  color: var(--text-main);
  line-height: 1.55;
  white-space: pre-wrap;
}

.study-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.study-tag-chip {
  border: none;
  background: color-mix(in srgb, var(--accent-color) 12%, transparent);
  color: var(--accent-color);
  border-radius: var(--radius-full);
  padding: 0.2rem 0.55rem;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}
</style>
