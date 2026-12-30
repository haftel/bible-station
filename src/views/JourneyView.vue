<template>
  <main class="journey-page">
    <header class="journey-header">
      <div>
        <h1 class="journey-title">Your Journey</h1>
        <p class="journey-subtitle">{{ encouragementMessage }}</p>
      </div>
      <div class="journey-quick-links">
        <router-link to="/throughthebible" class="journey-link-btn">Read Bible</router-link>
        <router-link to="/memory" class="journey-link-btn primary">Practice Memory</router-link>
      </div>
    </header>

    <!-- Headline Stat Cards -->
    <section class="journey-hero-grid" aria-label="Key milestones">
      <article class="stat-card streak-card">
        <div class="stat-icon-wrap streak-icon">
          <Flame :size="22" />
        </div>
        <div class="stat-value">{{ currentStreak }}</div>
        <div class="stat-label">{{ currentStreak === 1 ? 'Day Streak' : 'Day Streak' }}</div>
        <div v-if="longestStreak > currentStreak" class="stat-meta">
          Best streak: {{ longestStreak }} days
        </div>
        <div v-else-if="currentStreak > 0" class="stat-meta">
          Personal best!
        </div>
        <div v-else class="stat-meta">
          Read or review today to start
        </div>
      </article>

      <article class="stat-card">
        <div class="stat-icon-wrap reading-icon">
          <BookOpenText :size="22" />
        </div>
        <div class="stat-value">{{ lifetimeChaptersRead.toLocaleString() }}</div>
        <div class="stat-label">Chapters Read</div>
        <div class="stat-meta">
          {{ totalChaptersRead.toLocaleString() }} in current read-through
        </div>
      </article>

      <article class="stat-card">
        <div class="stat-icon-wrap memory-icon">
          <Sparkles :size="22" />
        </div>
        <div class="stat-value">{{ versesMastered.toLocaleString() }}</div>
        <div class="stat-label">{{ versesMastered === 1 ? 'Verse Mastered' : 'Verses Mastered' }}</div>
        <div class="stat-meta">
          {{ savedVerses.length }} saved {{ savedVerses.length === 1 ? 'passage' : 'passages' }}
        </div>
      </article>
    </section>

    <!-- Bible Completion Card -->
    <section class="journey-card">
      <div class="completion-header">
        <span class="completion-title">Bible Completion</span>
        <span class="completion-pct">{{ overallPercent }}%</span>
      </div>
      <div class="completion-bar" role="progressbar" :aria-valuenow="overallPercent" aria-valuemin="0" aria-valuemax="100">
        <div class="completion-fill" :style="{ width: `${overallPercent}%` }"></div>
      </div>

      <div class="details-list">
        <div class="detail-row">
          <span class="detail-label">Books Completed</span>
          <strong class="detail-value">{{ booksCompletedCount }} / 66</strong>
        </div>
        <div class="detail-row">
          <span class="detail-label">Read Throughs</span>
          <strong class="detail-value">{{ readThroughCount }}</strong>
        </div>
        <div class="detail-row">
          <span class="detail-label">Memory Reviews</span>
          <strong class="detail-value">{{ displayMemoryReviews.toLocaleString() }}</strong>
        </div>
      </div>
    </section>

    <!-- Calm 14-Day Rhythm -->
    <section class="journey-card">
      <div class="rhythm-header">
        <div>
          <h2 class="rhythm-title">Recent Rhythm</h2>
          <p class="rhythm-sub">Last 14 days · Includes 1 automatic grace day per week</p>
        </div>
      </div>
      <div class="rhythm-dots" aria-label="Last 14 days activity">
        <div
          v-for="day in recentDays"
          :key="day.key"
          class="rhythm-day"
          :title="`${day.label}: ${day.chapters} ch, ${day.reviews} reviews`"
        >
          <span
            class="rhythm-dot"
            :class="{ 'is-active': day.active, 'is-today': day.isToday }"
          ></span>
          <span class="rhythm-weekday">{{ day.weekday }}</span>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { Flame, BookOpenText, Sparkles } from '@lucide/vue'
import { useThroughTheBible } from '@/composables/useThroughTheBible'
import { useMemorySync } from '@/composables/useMemorySync'
import { useActivity } from '@/composables/useActivity'
import { TOTAL_CHAPTERS } from '@/utils/bibleApi'
import { countMasteredVerses } from '@/utils/srs'

const {
  readThroughCount,
  totalChaptersRead,
  overallPercent,
  booksCompletedCount,
  initSync: initTtbSync
} = useThroughTheBible()

const {
  savedVerses,
  initSync: initMemorySync
} = useMemorySync()

const {
  totalMemoryReviews,
  currentStreak,
  longestStreak,
  activeToday,
  recentDays,
  initSync: initActivitySync
} = useActivity()

onMounted(() => {
  initTtbSync()
  initMemorySync()
  initActivitySync()
})

const lifetimeChaptersRead = computed(() => {
  return (readThroughCount.value || 0) * TOTAL_CHAPTERS + (totalChaptersRead.value || 0)
})

const versesMastered = computed(() => countMasteredVerses(savedVerses.value))

const displayMemoryReviews = computed(() => {
  const fromVerses = savedVerses.value.reduce((sum, v) => sum + (Number(v.reviewCount) || 0), 0)
  return Math.max(totalMemoryReviews.value || 0, fromVerses)
})

const encouragementMessage = computed(() => {
  if (currentStreak.value >= 14) return 'Steady faithfulness in Scripture — keep going at your own pace.'
  if (currentStreak.value >= 3) return 'You are building a meaningful daily rhythm in the Word.'
  if (activeToday.value) return 'Great work spending time in Scripture today.'
  return 'Every chapter read and every verse recalled matters — welcome back.'
})
</script>

<style scoped>
.journey-page {
  max-width: 860px;
  margin: 0 auto;
  padding: 2rem 1.25rem 3.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.journey-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.journey-title {
  margin: 0;
  font-family: var(--heading-font);
  font-size: 2rem;
  font-weight: 800;
  color: var(--text-main);
}

.journey-subtitle {
  margin: 0.3rem 0 0;
  color: var(--text-light);
  font-size: 0.98rem;
}

.journey-quick-links {
  display: flex;
  gap: 0.6rem;
}

.journey-link-btn {
  text-decoration: none;
  padding: 0.55rem 1.05rem;
  border-radius: var(--radius-full);
  font-size: 0.88rem;
  font-weight: 700;
  border: 1px solid var(--border-color);
  background: var(--card-bg);
  color: var(--text-main);
}

.journey-link-btn.primary {
  background: var(--action-fill);
  color: #fff;
  border-color: transparent;
}

.journey-hero-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
}

@media (max-width: 680px) {
  .journey-hero-grid {
    grid-template-columns: 1fr;
  }
}

.stat-card {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1.35rem 1.25rem;
  box-shadow: var(--shadow-sm);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.35rem;
}

.stat-icon-wrap {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  margin-bottom: 0.35rem;
}

.streak-icon {
  background: color-mix(in srgb, #f97316 14%, transparent);
  color: #ea580c;
}

.reading-icon {
  background: color-mix(in srgb, var(--accent-color) 14%, transparent);
  color: var(--accent-color);
}

.memory-icon {
  background: color-mix(in srgb, var(--secondary-color) 14%, transparent);
  color: var(--secondary-color);
}

.stat-value {
  font-family: var(--heading-font);
  font-size: 2.15rem;
  font-weight: 800;
  line-height: 1.05;
  color: var(--text-main);
}

.stat-label {
  font-weight: 700;
  font-size: 0.95rem;
  color: var(--text-main);
}

.stat-meta {
  font-size: 0.82rem;
  color: var(--text-light);
}

.journey-card {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1.5rem;
  box-shadow: var(--shadow-sm);
}

.completion-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 0.65rem;
}

.completion-title {
  font-family: var(--heading-font);
  font-weight: 800;
  font-size: 1.1rem;
  color: var(--text-main);
}

.completion-pct {
  font-family: var(--heading-font);
  font-weight: 800;
  font-size: 1.25rem;
  color: var(--accent-color);
}

.completion-bar {
  height: 12px;
  border-radius: var(--radius-full);
  background: var(--bg-subtle);
  overflow: hidden;
  margin-bottom: 1.25rem;
}

.completion-fill {
  height: 100%;
  background: var(--action-fill);
  border-radius: var(--radius-full);
  transition: width 0.35s ease;
}

.details-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  border-top: 1px solid var(--border-color);
  padding-top: 1rem;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.98rem;
}

.detail-label {
  color: var(--text-light);
}

.detail-value {
  font-family: var(--heading-font);
  font-weight: 800;
  color: var(--text-main);
}

.rhythm-title {
  margin: 0;
  font-family: var(--heading-font);
  font-size: 1.1rem;
  font-weight: 800;
  color: var(--text-main);
}

.rhythm-sub {
  margin: 0.2rem 0 1rem;
  font-size: 0.85rem;
  color: var(--text-light);
}

.rhythm-dots {
  display: grid;
  grid-template-columns: repeat(14, 1fr);
  gap: 0.4rem;
}

.rhythm-day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
}

.rhythm-dot {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--bg-subtle);
  border: 2px solid transparent;
}

.rhythm-dot.is-active {
  background: var(--secondary-color);
}

.rhythm-dot.is-today {
  border-color: var(--accent-color);
}

.rhythm-weekday {
  font-size: 0.72rem;
  color: var(--text-light);
  font-weight: 600;
}
</style>
