<template>
  <div class="rp-panel">
    <!-- Top Header Row -->
    <div class="rp-panel-header">
      <div>
        <h2 class="rp-section-title">Reading Plans</h2>
        <p class="rp-section-subtitle">
          Choose a length-balanced plan or build your own. Checking off chapters also marks them read in Through the Bible.
        </p>
      </div>
      <button type="button" class="rp-create-btn" @click="showCreateModal = true">
        + Create Plan
      </button>
    </div>

    <!-- Active Plan Dashboard -->
    <div v-if="activePlan" class="rp-active-card">
      <div class="rp-active-top">
        <div>
          <span class="rp-kicker">Active Plan • {{ typeLabel(activePlan) }}</span>
          <h3 class="rp-active-title">{{ activePlan.title }}</h3>
          <p v-if="activePlan.description" class="rp-active-desc">{{ activePlan.description }}</p>
        </div>
        <div class="rp-active-stat">
          <div class="rp-big-pct">{{ activeStats.percent }}%</div>
          <div class="rp-stat-sub">
            {{ activeStats.completedChapters }} / {{ activeStats.totalChapters }} ch •
            {{ activeStats.completedDays }} / {{ activeStats.totalDays }} days
          </div>
        </div>
      </div>

      <div class="rp-progress-track">
        <div
          class="rp-progress-fill"
          :class="{ 'is-complete': activeStats.percent >= 100 }"
          :style="{ width: `${activeStats.percent}%` }"
        ></div>
      </div>

      <div class="rp-active-actions">
        <button
          v-if="missedReadingInfo"
          type="button"
          class="rp-missed-options-btn"
          @click="$emit('open-missed-options', missedReadingInfo)"
        >
          Missed Reading Options ({{ missedReadingInfo.missedChapterCount }} unread)
        </button>
        <button
          type="button"
          class="rp-active-delete-btn"
          @click="promptDeletePlan(activePlan)"
        >
          Delete Plan
        </button>
      </div>

      <div v-if="sharedGroupBanner" class="rp-shared-banner">
        <span>Shared group created! Invite code: <strong>{{ sharedGroupBanner.invite_code }}</strong></span>
        <router-link to="/community" class="rp-shared-link">Open Community →</router-link>
      </div>

      <!-- Day Spotlight -->
      <div class="rp-day-spotlight">
        <div class="rp-day-nav">
          <button
            type="button"
            class="rp-day-arrow"
            :disabled="selectedDayNumber <= 1"
            @click="selectedDayNumber = Math.max(1, selectedDayNumber - 1)"
            aria-label="Previous day"
          >
            ‹
          </button>
          <div class="rp-day-heading">
            <span class="rp-day-label">Day {{ selectedDayNumber }} of {{ activeDays.length }}</span>
            <span v-if="selectedDayDate" class="rp-day-date">{{ selectedDayDate }}</span>
            <span class="rp-day-meta">
              • {{ selectedDayKeys.length }} {{ selectedDayKeys.length === 1 ? 'chapter' : 'chapters' }}
            </span>
          </div>
          <button
            type="button"
            class="rp-day-arrow"
            :disabled="selectedDayNumber >= activeDays.length"
            @click="selectedDayNumber = Math.min(activeDays.length, selectedDayNumber + 1)"
            aria-label="Next day"
          >
            ›
          </button>
        </div>

        <div class="rp-day-summary-row">
          <div class="rp-day-summary-text">{{ formatDaySummary(selectedDayKeys) }}</div>
          <button
            v-if="selectedDayKeys.length > 0"
            type="button"
            class="rp-mark-day-btn"
            :class="{ done: isSelectedDayComplete }"
            @click="handleToggleDay(activePlan.id, selectedDayKeys)"
          >
            {{ isSelectedDayComplete ? '✓ Day Completed' : 'Mark Day Complete' }}
          </button>
        </div>

        <div v-if="selectedDayKeys.length > 0" class="rp-chapters-list">
          <div
            v-for="item in selectedDayItems"
            :key="item.key"
            class="rp-chapter-row"
            :class="{ done: item.done }"
          >
            <button
              type="button"
              class="rp-check-btn"
              :class="{ checked: item.done }"
              @click="handleToggleChapter(activePlan.id, item.bookId, item.chapter)"
              :aria-label="`Mark ${item.label} as ${item.done ? 'unread' : 'read'}`"
            >
              <span v-if="item.done">✓</span>
            </button>
            <button type="button" class="rp-chapter-open" @click="openChapterFromPlan(item.bookId, item.chapter)">
              <span class="rp-chapter-name">{{ item.label }}</span>
              <span class="rp-chapter-words">
                ~{{ item.words.toLocaleString() }} words
                <span v-if="item.ttbRead && !item.done" class="rp-ttb-tag">Read in Bible</span>
              </span>
            </button>
            <button type="button" class="rp-read-link" @click="openChapterFromPlan(item.bookId, item.chapter)">
              Read →
            </button>
          </div>
        </div>
        <div v-else class="rp-rest-day">
          No reading scheduled for this day.
        </div>
      </div>

      <!-- Expandable Schedule Browser -->
      <div class="rp-schedule-section">
        <div class="rp-schedule-toolbar">
          <button type="button" class="rp-toggle-schedule" @click="showSchedule = !showSchedule">
            {{ showSchedule ? 'Hide Full Schedule' : 'View Full Schedule' }}
          </button>
          <div v-if="showSchedule" class="rp-jump-wrap">
            <label for="rp-jump-day" class="rp-jump-label">Jump to day:</label>
            <input
              id="rp-jump-day"
              v-model.number="jumpDayInput"
              type="number"
              min="1"
              :max="activeDays.length"
              class="rp-jump-input"
              @keyup.enter="jumpToDay"
            />
            <button type="button" class="rp-jump-btn" @click="jumpToDay">Go</button>
          </div>
        </div>

        <div v-if="showSchedule" class="rp-schedule-list">
          <button
            v-for="row in visibleScheduleRows"
            :key="row.day"
            type="button"
            class="rp-schedule-row"
            :class="{ current: row.day === selectedDayNumber, done: row.allDone }"
            @click="selectedDayNumber = row.day"
          >
            <div class="rp-schedule-day">Day {{ row.day }}</div>
            <div class="rp-schedule-summary">{{ row.summary }}</div>
            <div class="rp-schedule-status">
              {{ row.allDone ? '✓' : `${row.doneCount}/${row.keys.length}` }}
            </div>
          </button>
          <div v-if="activeDays.length > scheduleLimit" class="rp-load-more">
            <button type="button" class="rp-btn-ghost" @click="scheduleLimit += 60">
              Show More Days ({{ activeDays.length - scheduleLimit }} remaining)
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Saved Plans Switcher -->
    <div v-if="plans.length > 1" class="rp-block">
      <h3 class="rp-block-title">My Plans ({{ plans.length }})</h3>
      <div class="rp-saved-grid">
        <div
          v-for="p in plans"
          :key="p.id"
          class="rp-saved-card"
          :class="{ active: activePlan && p.id === activePlan.id }"
        >
          <div class="rp-saved-top">
            <div>
              <div class="rp-saved-title">{{ p.title }}</div>
              <div class="rp-saved-meta">
                {{ getPlanStats(p).percent }}% • {{ getPlanStats(p).completedDays }}/{{ getPlanStats(p).totalDays }} days
              </div>
            </div>
            <button
              type="button"
              class="rp-delete-btn"
              @click="promptDeletePlan(p)"
              aria-label="Delete plan"
              title="Delete plan"
            >
              Delete
            </button>
          </div>
          <div class="rp-mini-track">
            <div class="rp-mini-fill" :style="{ width: `${getPlanStats(p).percent}%` }"></div>
          </div>
          <button
            v-if="activePlan && p.id !== activePlan.id"
            type="button"
            class="rp-switch-btn"
            @click="setActivePlan(p.id)"
          >
            Set as Active
          </button>
          <span v-else class="rp-active-pill">Active</span>
        </div>
      </div>
    </div>

    <!-- Pre-made Plans Catalog -->
    <div class="rp-block">
      <div class="rp-block-header">
        <h3 class="rp-block-title">Pre-made Reading Plans</h3>
        <div class="rp-duration-tabs">
          <button
            v-for="dur in DURATION_TABS"
            :key="dur.key"
            type="button"
            class="rp-duration-tab"
            :class="{ active: selectedDuration === dur.key }"
            @click="selectedDuration = dur.key"
          >
            {{ dur.label }}
          </button>
        </div>
      </div>

      <div class="rp-premade-grid">
        <div v-for="preset in filteredPremadePlans" :key="preset.id" class="rp-premade-card">
          <div class="rp-style-badge">{{ styleBadge(preset.style) }}</div>
          <h4 class="rp-premade-title">{{ preset.title }}</h4>
          <p class="rp-premade-desc">{{ preset.description }}</p>
          <div class="rp-premade-meta">
            {{ preset.totalDays }} days • {{ formatAverageChaptersText(1189, preset.totalDays) }}
          </div>
          <button
            type="button"
            class="rp-start-btn"
            @click="handleStartPremade(preset.id)"
          >
            Start This Plan
          </button>
        </div>
      </div>
    </div>

    <CreateReadingPlanModal
      v-if="showCreateModal"
      :completed-chapters="completedChapters"
      @close="showCreateModal = false"
      @create="handleCreatePlan"
    />

    <!-- Delete Plan Confirmation Modal -->
    <div
      v-if="planToDelete"
      class="rp-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rp-delete-modal-title"
      @click.self="planToDelete = null"
    >
      <div class="rp-confirm-modal">
        <h3 id="rp-delete-modal-title" class="rp-confirm-title">Delete Reading Plan?</h3>
        <p class="rp-confirm-body">
          Are you sure you want to delete <strong>"{{ planToDelete.title }}"</strong>?
          This will remove the plan even if it isn't finished, but chapters already marked read in
          Through the Bible will stay marked read.
        </p>
        <div class="rp-confirm-actions">
          <button type="button" class="rp-btn-ghost" @click="planToDelete = null">
            Cancel
          </button>
          <button type="button" class="rp-confirm-delete-btn" @click="confirmDeletePlan">
            Delete Plan
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { ALL_BOOKS } from '@/utils/bibleApi'
import { PREMADE_PLANS } from '@/data/readingPlanData'
import {
  estimateReadingMinutes,
  formatAverageChaptersText,
  formatDaySummary,
  getChapterWeight,
  getDayWordCount,
  getMissedReadingInfo,
  getPlanDayDate,
  getPlanDays,
  getSuggestedDayNumber,
  parseChapterKey
} from '@/utils/readingPlanGenerator'
import CreateReadingPlanModal from '@/components/CreateReadingPlanModal.vue'
import { useCommunity } from '@/composables/useCommunity'

const props = defineProps({
  plans: { type: Array, default: () => [] },
  activePlan: { type: Object, default: null },
  completedChapters: { type: Object, default: () => ({}) },
  getPlanStats: { type: Function, required: true },
  isChapterRead: { type: Function, required: true },
  startPremadePlan: { type: Function, required: true },
  createPlan: { type: Function, required: true },
  setActivePlan: { type: Function, required: true },
  deletePlan: { type: Function, required: true },
  catchUpPlan: { type: Function, required: true },
  togglePlanChapter: { type: Function, required: true },
  togglePlanDay: { type: Function, required: true },
  markChapterRead: { type: Function, required: true },
  selectedDayOverride: { type: Number, default: null }
})

const emit = defineEmits(['open-chapter', 'open-missed-options'])

const BOOK_BY_ID = Object.fromEntries(ALL_BOOKS.map(b => [b.id, b]))
const DURATION_TABS = [
  { key: 'year', label: '1 Year (365d)' },
  { key: '6mo', label: '6 Months (180d)' },
  { key: '2mo', label: '2 Months (60d)' }
]

const showCreateModal = ref(false)
const selectedDuration = ref('year')
const selectedDayNumber = ref(1)
const showSchedule = ref(false)
const scheduleLimit = ref(60)
const jumpDayInput = ref(1)
const planToDelete = ref(null)
const sharedGroupBanner = ref(null)
const { createGroup: createCommunityGroup } = useCommunity()

const missedReadingInfo = computed(() =>
  props.activePlan ? getMissedReadingInfo(props.activePlan) : null
)

const filteredPremadePlans = computed(() =>
  PREMADE_PLANS.filter(p => p.durationKey === selectedDuration.value)
)

const activeDays = computed(() => getPlanDays(props.activePlan))
const activeStats = computed(() => props.getPlanStats(props.activePlan))
const activeCompletedSet = computed(() => new Set(props.activePlan?.completedItems || []))

watch(
  () => props.selectedDayOverride,
  (val) => {
    if (typeof val === 'number' && val >= 1) {
      selectedDayNumber.value = val
      jumpDayInput.value = val
    }
  }
)

watch(
  () => props.activePlan?.id,
  () => {
    if (props.activePlan) {
      selectedDayNumber.value = getSuggestedDayNumber(props.activePlan)
      jumpDayInput.value = selectedDayNumber.value
      scheduleLimit.value = Math.max(60, selectedDayNumber.value + 15)
    }
  },
  { immediate: true }
)

const selectedDayKeys = computed(() => {
  const idx = selectedDayNumber.value - 1
  return activeDays.value[idx] || []
})

const selectedDayDate = computed(() =>
  getPlanDayDate(props.activePlan?.startDate, selectedDayNumber.value)
)

const selectedDayWords = computed(() => getDayWordCount(selectedDayKeys.value))
const selectedDayMinutes = computed(() => estimateReadingMinutes(selectedDayWords.value))

const selectedDayItems = computed(() =>
  selectedDayKeys.value.map(key => {
    const { bookId, chapter } = parseChapterKey(key)
    const book = BOOK_BY_ID[bookId]
    return {
      key,
      bookId,
      chapter,
      label: `${book?.name || bookId} ${chapter}`,
      words: getChapterWeight(bookId, chapter),
      done: activeCompletedSet.value.has(key),
      ttbRead: props.isChapterRead(bookId, chapter)
    }
  })
)

const isSelectedDayComplete = computed(() =>
  selectedDayKeys.value.length > 0 && selectedDayKeys.value.every(k => activeCompletedSet.value.has(k))
)

const visibleScheduleRows = computed(() => {
  const limit = Math.min(activeDays.value.length, scheduleLimit.value)
  const rows = []
  for (let i = 0; i < limit; i++) {
    const keys = activeDays.value[i] || []
    const doneCount = keys.filter(k => activeCompletedSet.value.has(k)).length
    rows.push({
      day: i + 1,
      keys,
      doneCount,
      allDone: keys.length > 0 && doneCount === keys.length,
      summary: formatDaySummary(keys)
    })
  }
  return rows
})

const jumpToDay = () => {
  const d = Math.min(activeDays.value.length, Math.max(1, parseInt(jumpDayInput.value, 10) || 1))
  selectedDayNumber.value = d
  if (d > scheduleLimit.value) scheduleLimit.value = d + 15
}

const typeLabel = (plan) => {
  if (plan.type === 'premade') return 'Pre-made Plan'
  if (plan.type === 'auto') return 'Automatic Plan'
  return 'Custom Plan'
}

const styleBadge = (style) => {
  if (style === 'chronological') return 'Chronological'
  if (style === 'traditional') return 'Traditional'
  return 'In Order'
}

const openChapterFromPlan = (bookId, chapter) => {
  const book = BOOK_BY_ID[bookId]
  if (book) {
    emit('open-chapter', {
      book,
      chapter,
      planContext: props.activePlan
        ? {
            planId: props.activePlan.id,
            dayNumber: selectedDayNumber.value,
            dayKeys: [...selectedDayKeys.value]
          }
        : null
    })
  }
}

const handleToggleChapter = (planId, bookId, chapter) => {
  props.togglePlanChapter(planId, bookId, chapter, props.markChapterRead)
}

const handleToggleDay = (planId, dayKeys) => {
  props.togglePlanDay(planId, dayKeys, props.markChapterRead)
}

const handleStartPremade = (presetId) => {
  props.startPremadePlan(presetId)
}

const handleCreatePlan = async (payload) => {
  const { sharedGroup, ...planPayload } = payload
  props.createPlan(planPayload)
  showCreateModal.value = false
  if (sharedGroup) {
    try {
      const created = await createCommunityGroup({
        name: sharedGroup.name || planPayload.title,
        kind: 'reading',
        plan: {
          title: planPayload.title,
          totalDays: planPayload.days.length,
          startDate: planPayload.startDate,
          days: planPayload.days
        }
      })
      if (created?.invite_code) {
        sharedGroupBanner.value = created
      }
    } catch (err) {
      console.error('Could not create shared reading group:', err)
    }
  }
}

const promptDeletePlan = (plan) => {
  planToDelete.value = plan
}

const confirmDeletePlan = () => {
  if (!planToDelete.value) return
  props.deletePlan(planToDelete.value.id)
  planToDelete.value = null
}

const handleCatchUp = (planId) => {
  const targetDay = props.catchUpPlan(planId)
  if (typeof targetDay === 'number') {
    selectedDayNumber.value = targetDay
    jumpDayInput.value = targetDay
  }
}
</script>

<style scoped>
.rp-panel {
  display: flex;
  flex-direction: column;
  gap: 1.75rem;
}

.rp-panel-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1rem;
  flex-wrap: wrap;
}

.rp-section-title {
  font-family: var(--heading-font);
  font-size: 1.65rem;
  margin: 0;
  color: var(--text-main);
}

.rp-section-subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.92rem;
  color: var(--text-light);
}

.rp-create-btn {
  background: var(--action-fill);
  color: #fff;
  border: none;
  border-radius: 999px;
  padding: 0.65rem 1.25rem;
  font-weight: 600;
  font-size: 0.9rem;
  cursor: pointer;
}

.rp-active-card {
  background: var(--card-bg);
  border: 1px solid rgba(44, 44, 44, 0.1);
  border-radius: 16px;
  padding: 1.5rem;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.04);
}

.rp-active-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  flex-wrap: wrap;
}

.rp-kicker {
  font-size: 0.78rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--accent-color);
}

.rp-active-title {
  font-family: var(--heading-font);
  font-size: 1.45rem;
  margin: 0.2rem 0;
  color: var(--text-main);
}

.rp-active-desc {
  margin: 0;
  font-size: 0.88rem;
  color: var(--text-light);
}

.rp-active-stat {
  text-align: right;
}

.rp-big-pct {
  font-family: var(--heading-font);
  font-size: 1.85rem;
  font-weight: 700;
  color: var(--accent-color);
  line-height: 1.1;
}

.rp-stat-sub {
  font-size: 0.82rem;
  color: var(--text-light);
}

.rp-progress-track {
  height: 10px;
  background: var(--disclaimer-bg);
  border-radius: 999px;
  overflow: hidden;
  margin: 1rem 0 1.25rem;
}

.rp-progress-fill {
  height: 100%;
  background: var(--action-fill);
  border-radius: 999px;
  transition: width 0.25s ease;
}

.rp-progress-fill.is-complete {
  background: #107565;
}

.rp-active-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.6rem;
  margin-bottom: 1rem;
}

.rp-catchup-btn {
  padding: 0.42rem 0.95rem;
  border-radius: 999px;
  border: 1px solid var(--accent-color);
  background: rgba(61, 107, 110, 0.1);
  color: var(--accent-color);
  font-weight: 600;
  font-size: 0.82rem;
  cursor: pointer;
}

.rp-catchup-btn:hover {
  background: var(--action-fill);
  color: #fff;
}

.rp-active-delete-btn {
  padding: 0.42rem 0.9rem;
  border-radius: 999px;
  border: 1px solid rgba(160, 73, 73, 0.35);
  background: transparent;
  color: var(--error-color);
  font-weight: 600;
  font-size: 0.82rem;
  cursor: pointer;
}

.rp-active-delete-btn:hover {
  background: rgba(160, 73, 73, 0.08);
  border-color: var(--error-color);
}

.rp-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: rgba(20, 20, 20, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.rp-confirm-modal {
  width: 100%;
  max-width: 440px;
  background: var(--bg-color);
  border: 1px solid rgba(44, 44, 44, 0.12);
  border-radius: 16px;
  padding: 1.5rem;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.2);
}

.rp-confirm-title {
  font-family: var(--heading-font);
  font-size: 1.3rem;
  margin: 0 0 0.6rem;
  color: var(--text-main);
}

.rp-confirm-body {
  margin: 0 0 1.25rem;
  font-size: 0.92rem;
  line-height: 1.55;
  color: var(--text-light);
}

.rp-confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.6rem;
}

.rp-confirm-delete-btn {
  padding: 0.45rem 1.05rem;
  border-radius: 999px;
  border: none;
  background: #a04949;
  color: #fff;
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
}

.rp-confirm-delete-btn:hover {
  background: #873a3a;
}

.rp-day-spotlight {
  background: var(--bg-color);
  border: 1px solid rgba(44, 44, 44, 0.08);
  border-radius: 12px;
  padding: 1rem 1.15rem;
}

.rp-day-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.rp-day-arrow {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  border: 1px solid rgba(44, 44, 44, 0.16);
  background: var(--card-bg);
  font-size: 1.25rem;
  line-height: 1;
  cursor: pointer;
}

.rp-day-arrow:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.rp-day-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: center;
  gap: 0.4rem;
  text-align: center;
}

.rp-day-label {
  font-weight: 700;
  color: var(--text-main);
}

.rp-day-date {
  font-size: 0.86rem;
  color: var(--accent-color);
  font-weight: 600;
}

.rp-day-meta {
  font-size: 0.82rem;
  color: var(--text-light);
}

.rp-day-summary-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
  margin: 0.85rem 0 0.75rem;
}

.rp-day-summary-text {
  font-family: Georgia, serif;
  font-size: 1.02rem;
  color: var(--text-main);
}

.rp-mark-day-btn {
  padding: 0.45rem 0.95rem;
  border-radius: 999px;
  border: 1px solid var(--accent-color);
  background: var(--card-bg);
  color: var(--accent-color);
  font-weight: 600;
  font-size: 0.82rem;
  cursor: pointer;
}

.rp-mark-day-btn.done {
  background: #107565;
  border-color: var(--secondary-color);
  color: #fff;
}

.rp-chapters-list {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.rp-chapter-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  background: var(--card-bg);
  border: 1px solid rgba(44, 44, 44, 0.08);
  border-radius: 10px;
  padding: 0.65rem 0.85rem;
}

.rp-chapter-row.done {
  background: rgba(90, 122, 104, 0.08);
}

.rp-check-btn {
  width: 26px;
  height: 26px;
  border-radius: 999px;
  border: 2px solid rgba(44, 44, 44, 0.25);
  background: var(--card-bg);
  color: #fff;
  font-size: 0.85rem;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}

.rp-check-btn.checked {
  background: #107565;
  border-color: var(--secondary-color);
}

.rp-chapter-open {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  text-align: left;
}

.rp-chapter-name {
  font-family: Georgia, serif;
  font-size: 0.98rem;
  font-weight: 600;
  color: var(--text-main);
}

.rp-chapter-row.done .rp-chapter-name {
  text-decoration: line-through;
  color: var(--text-light);
}

.rp-chapter-words {
  font-size: 0.78rem;
  color: var(--text-light);
  display: flex;
  gap: 0.45rem;
  align-items: center;
}

.rp-ttb-tag {
  background: rgba(61, 107, 110, 0.12);
  color: var(--accent-color);
  border-radius: 999px;
  padding: 0.05rem 0.45rem;
  font-size: 0.7rem;
  font-weight: 600;
}

.rp-read-link {
  background: none;
  border: none;
  color: var(--accent-color);
  font-weight: 600;
  font-size: 0.84rem;
  cursor: pointer;
}

.rp-rest-day {
  font-size: 0.9rem;
  color: var(--text-light);
  font-style: italic;
}

.rp-schedule-section {
  margin-top: 1rem;
}

.rp-schedule-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.65rem;
}

.rp-toggle-schedule {
  background: none;
  border: none;
  color: var(--accent-color);
  font-weight: 600;
  font-size: 0.86rem;
  cursor: pointer;
  padding: 0;
}

.rp-jump-wrap {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.rp-jump-label {
  font-size: 0.82rem;
  color: var(--text-light);
}

.rp-jump-input {
  width: 68px;
  padding: 0.25rem 0.45rem;
  border-radius: 6px;
  border: 1px solid rgba(44, 44, 44, 0.2);
}

.rp-jump-btn {
  padding: 0.28rem 0.65rem;
  border-radius: 6px;
  border: none;
  background: var(--action-fill);
  color: #fff;
  font-size: 0.8rem;
  cursor: pointer;
}

.rp-schedule-list {
  margin-top: 0.75rem;
  max-height: 300px;
  overflow-y: auto;
  border: 1px solid rgba(44, 44, 44, 0.08);
  border-radius: 10px;
  background: var(--card-bg);
}

.rp-schedule-row {
  width: 100%;
  display: grid;
  grid-template-columns: 72px 1fr auto;
  align-items: center;
  gap: 0.6rem;
  padding: 0.55rem 0.85rem;
  border: none;
  border-bottom: 1px solid rgba(44, 44, 44, 0.06);
  background: var(--card-bg);
  text-align: left;
  cursor: pointer;
}

.rp-schedule-row.current {
  background: rgba(61, 107, 110, 0.1);
}

.rp-schedule-row.done .rp-schedule-summary {
  color: var(--text-light);
  text-decoration: line-through;
}

.rp-schedule-day {
  font-weight: 600;
  font-size: 0.82rem;
  color: var(--text-main);
}

.rp-schedule-summary {
  font-size: 0.84rem;
  color: var(--text-main);
}

.rp-schedule-status {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--secondary-color);
}

.rp-load-more {
  padding: 0.65rem;
  text-align: center;
}

.rp-btn-ghost {
  background: transparent;
  border: 1px solid rgba(44, 44, 44, 0.16);
  border-radius: 999px;
  padding: 0.4rem 0.9rem;
  font-size: 0.82rem;
  cursor: pointer;
}

.rp-block {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.rp-block-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.rp-block-title {
  font-family: var(--heading-font);
  font-size: 1.25rem;
  margin: 0;
  color: var(--text-main);
}

.rp-saved-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 0.85rem;
}

.rp-saved-card {
  background: var(--card-bg);
  border: 1px solid rgba(44, 44, 44, 0.1);
  border-radius: 12px;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.rp-saved-card.active {
  border-color: var(--accent-color);
}

.rp-saved-top {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
}

.rp-saved-title {
  font-weight: 600;
  color: var(--text-main);
}

.rp-saved-meta {
  font-size: 0.8rem;
  color: var(--text-light);
}

.rp-delete-btn {
  background: none;
  border: none;
  color: var(--error-color);
  font-size: 0.78rem;
  cursor: pointer;
  align-self: flex-start;
}

.rp-mini-track {
  height: 6px;
  background: var(--disclaimer-bg);
  border-radius: 999px;
  overflow: hidden;
}

.rp-mini-fill {
  height: 100%;
  background: var(--action-fill);
}

.rp-switch-btn {
  align-self: flex-start;
  border: 1px solid var(--accent-color);
  background: var(--card-bg);
  color: var(--accent-color);
  border-radius: 999px;
  padding: 0.3rem 0.75rem;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.rp-active-pill {
  align-self: flex-start;
  background: rgba(61, 107, 110, 0.12);
  color: var(--accent-color);
  border-radius: 999px;
  padding: 0.2rem 0.65rem;
  font-size: 0.75rem;
  font-weight: 600;
}

.rp-duration-tabs {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
}

.rp-duration-tab {
  padding: 0.4rem 0.9rem;
  border-radius: 999px;
  border: 1px solid rgba(44, 44, 44, 0.14);
  background: var(--card-bg);
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--text-light);
  cursor: pointer;
}

.rp-duration-tab.active {
  background: var(--action-fill);
  border-color: var(--accent-color);
  color: #fff;
}

.rp-premade-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 1rem;
}

.rp-premade-card {
  background: var(--card-bg);
  border: 1px solid rgba(44, 44, 44, 0.1);
  border-radius: 14px;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.rp-style-badge {
  align-self: flex-start;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  background: var(--disclaimer-bg);
  color: var(--accent-color);
}

.rp-premade-title {
  font-family: var(--heading-font);
  font-size: 1.18rem;
  margin: 0;
  color: var(--text-main);
}

.rp-premade-desc {
  margin: 0;
  font-size: 0.86rem;
  color: var(--text-light);
  line-height: 1.45;
  flex: 1;
}

.rp-premade-meta {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--secondary-color);
}

.rp-start-btn {
  margin-top: 0.35rem;
  padding: 0.55rem 1rem;
  border-radius: 999px;
  border: none;
  background: var(--action-fill);
  color: #fff;
  font-weight: 600;
  font-size: 0.86rem;
  cursor: pointer;
}
.rp-missed-options-btn {
  border: 1px solid var(--accent-color);
  background: color-mix(in srgb, var(--accent-color) 12%, transparent);
  color: var(--accent-color);
  border-radius: var(--radius-full);
  padding: 0.42rem 0.9rem;
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
}

.rp-shared-banner {
  margin-top: 0.75rem;
  padding: 0.7rem 0.95rem;
  border-radius: var(--radius-md);
  background: var(--success-bg);
  color: var(--success-color);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  font-size: 0.88rem;
}

.rp-shared-link {
  color: inherit;
  font-weight: 800;
  text-decoration: underline;
}
</style>
