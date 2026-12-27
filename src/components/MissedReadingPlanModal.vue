<template>
  <div
    class="mrp-backdrop"
    role="dialog"
    aria-modal="true"
    aria-labelledby="mrp-title"
    @click.self="handleDismiss"
  >
    <div class="mrp-modal">
      <button type="button" class="mrp-close" aria-label="Close" @click="handleDismiss">✕</button>

      <div class="mrp-kicker">{{ info.planTitle }}</div>
      <h2 id="mrp-title" class="mrp-title">{{ titleText }}</h2>
      <p class="mrp-subtitle">
        You have {{ info.missedPastKeys.length }} unread
        {{ info.missedPastKeys.length === 1 ? 'chapter' : 'chapters' }}
        from before today. Choose how you'd like to continue:
      </p>

      <div class="mrp-options">
        <button type="button" class="mrp-option" @click="emit('read-both-today')">
          <div class="mrp-option-num">1</div>
          <div class="mrp-option-body">
            <div class="mrp-option-title">Read both days today</div>
            <div class="mrp-option-sub">
              Read {{ info.combinedTodayChapterCount }}
              {{ info.combinedTodayChapterCount === 1 ? 'chapter' : 'chapters' }}
              today to get right back on schedule.
            </div>
          </div>
          <span class="mrp-option-arrow">→</span>
        </button>

        <button type="button" class="mrp-option" @click="emit('shift-dates')">
          <div class="mrp-option-num">2</div>
          <div class="mrp-option-body">
            <div class="mrp-option-title">"Catch up" by shifting plan dates</div>
            <div class="mrp-option-sub">
              {{
                info.daysBehind === 1
                  ? 'Shift your reading plan dates forward by 1 day.'
                  : `Shift your reading plan dates forward by ${info.daysBehind} days.`
              }}
            </div>
          </div>
          <span class="mrp-option-arrow">→</span>
        </button>

        <button type="button" class="mrp-option" @click="emit('redistribute')">
          <div class="mrp-option-num">3</div>
          <div class="mrp-option-body">
            <div class="mrp-option-title">Redistribute unread chapters</div>
            <div class="mrp-option-sub">
              Spread remaining chapters evenly across your {{ info.remainingDaysCount }}
              remaining {{ info.remainingDaysCount === 1 ? 'day' : 'days' }}
              ({{ info.redistributedAverageText }}).
            </div>
          </div>
          <span class="mrp-option-arrow">→</span>
        </button>
      </div>

      <button type="button" class="mrp-later-btn" @click="handleDismiss">
        Decide Later
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  info: { type: Object, required: true }
})

const emit = defineEmits(['read-both-today', 'shift-dates', 'redistribute', 'dismiss'])

const titleText = computed(() =>
  props.info.missedYesterdayCompletely
    ? "It looks like you missed yesterday's reading plan"
    : "It looks like you didn't finish yesterday's reading plan"
)

const handleDismiss = () => emit('dismiss')
</script>

<style scoped>
.mrp-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.mrp-modal {
  position: relative;
  width: 100%;
  max-width: 500px;
  background: var(--bg-color, #fafafa);
  border: 1px solid var(--border-color, rgba(44, 44, 44, 0.12));
  border-radius: 18px;
  padding: 1.75rem 1.65rem 1.25rem;
  box-shadow: 0 20px 55px rgba(0, 0, 0, 0.22);
}

.mrp-close {
  position: absolute;
  top: 0.9rem;
  right: 0.9rem;
  width: 32px;
  height: 32px;
  border-radius: 999px;
  border: 1px solid var(--border-color, rgba(44, 44, 44, 0.14));
  background: transparent;
  color: var(--text-light);
  cursor: pointer;
}

.mrp-kicker {
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--accent-color);
  margin-bottom: 0.35rem;
}

.mrp-title {
  font-family: var(--heading-font);
  font-size: 1.4rem;
  line-height: 1.25;
  margin: 0 0 0.5rem;
  color: var(--text-main);
  padding-right: 1.75rem;
}

.mrp-subtitle {
  margin: 0 0 1.2rem;
  font-size: 0.92rem;
  line-height: 1.5;
  color: var(--text-light);
}

.mrp-options {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

.mrp-option {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  width: 100%;
  text-align: left;
  padding: 0.9rem 1rem;
  background: var(--card-bg, #fff);
  border: 1px solid var(--border-color, rgba(44, 44, 44, 0.1));
  border-radius: 13px;
  cursor: pointer;
  transition: border-color 0.15s ease, transform 0.1s ease;
}

.mrp-option:hover {
  border-color: var(--accent-color);
  transform: translateY(-1px);
}

.mrp-option-num {
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background: rgba(61, 107, 110, 0.12);
  color: var(--accent-color);
  font-weight: 700;
  font-size: 0.95rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.mrp-option-body {
  flex: 1;
  min-width: 0;
}

.mrp-option-title {
  font-weight: 700;
  font-size: 0.95rem;
  color: var(--text-main);
  margin-bottom: 0.15rem;
}

.mrp-option-sub {
  font-size: 0.84rem;
  line-height: 1.4;
  color: var(--text-light);
}

.mrp-option-arrow {
  color: var(--text-light);
  font-weight: 600;
}

.mrp-later-btn {
  width: 100%;
  margin-top: 0.85rem;
  padding: 0.65rem;
  background: transparent;
  border: none;
  color: var(--text-light);
  font-weight: 600;
  font-size: 0.88rem;
  cursor: pointer;
}

.mrp-later-btn:hover {
  color: var(--text-main);
}
</style>
