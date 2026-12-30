<script setup>
import { computed, ref } from 'vue'
import { ArrowRight, Brain, BookOpenText, Users, ChevronLeft, ChevronRight, Copy, Check, Quote } from '@lucide/vue'
import VerseLandscape from '@/components/VerseLandscape.vue'

const tools = [
  { title: 'Through the Bible', icon: BookOpenText, path: '/throughthebible', action: 'Start reading',
    description: 'Follow a reading plan or explore chapter by chapter at your own pace.' },
  { title: 'Scripture Memory', icon: Brain, path: '/memory', action: 'Start practicing',
    description: 'Learn verses by heart with spaced review, word games, and typing exercises.' },
  { title: 'Community', icon: Users, path: '/community', action: 'Join a group',
    description: 'Read together in family plans, memorize with friends, or pair with an accountability partner.' },
]
const translation = 'NIV'
const verses = [
  ['Your word is a lamp for my feet, a light on my path.', 'Psalm 119:105'],
  ['We love because he first loved us.', '1 John 4:19'],
  ['When I am afraid, I put my trust in you.', 'Psalm 56:3'],
  ['For we live by faith, not by sight.', '2 Corinthians 5:7'],
  ['The Lord is my shepherd, I lack nothing.', 'Psalm 23:1'],
]
const index = ref(0)
const verse = computed(() => verses[index.value])
const feedback = ref('')
let timeout
function move(step) {
  feedback.value = ''
  index.value = (index.value + step + verses.length) % verses.length
}
async function copy() {
  const [text, reference] = verse.value
  try {
    await navigator.clipboard.writeText(`${text} — ${reference} (${translation})`)
    feedback.value = 'Copied'
  } catch { feedback.value = 'Copy unavailable' }
  clearTimeout(timeout)
  timeout = setTimeout(() => feedback.value = '', 2200)
}
</script>

<template>
  <div class="home">
    <section class="feature" aria-label="Featured Scripture">
      <VerseLandscape class="scene"/>
      <div class="label"><Quote :size="18" fill="currentColor"/> Featured Scripture</div>
      <div aria-live="polite">
        <blockquote>“{{ verse[0] }}”</blockquote>
        <div class="reference">{{ verse[1] }} <span>{{ translation }}</span></div>
      </div>
      <div class="actions">
        <button aria-label="Previous verse" @click="move(-1)"><ChevronLeft/></button>
        <button aria-label="Next verse" @click="move(1)"><ChevronRight/></button>
        <button class="copy" @click="copy"><Check v-if="feedback === 'Copied'"/><Copy v-else/>
          <span aria-live="polite">{{ feedback || 'Copy verse' }}</span>
        </button>
      </div>
    </section>
    <h1>Explore Bible Station</h1>
    <div class="tools">
      <router-link v-for="tool in tools" :key="tool.path" :to="tool.path">
        <span class="icon"><component :is="tool.icon" :size="29" :stroke-width="1.9"/></span>
        <h2>{{ tool.title }}</h2>
        <p>{{ tool.description }}</p>
        <span class="action">{{ tool.action }} <ArrowRight :size="18"/></span>
      </router-link>
    </div>
  </div>
</template>

<style scoped>
.home { max-width: 1184px; margin: auto; padding: 38px 32px 26px; }
.feature {
  isolation: isolate; position: relative; overflow: hidden; color: white;
  padding: 36px 46px; background: #393f9b; border-radius: 26px;
  box-shadow: 0 8px 24px #242c751a;
}
.scene { position: absolute; inset: 0; width: 100%; height: 100%; z-index: -1; }
.label, .reference, .actions, button, .action { display: flex; align-items: center; gap: 10px; }
.label { text-transform: uppercase; font-size: 12px; font-weight: 700; letter-spacing: 1.7px; color: #e2e4ff; }
.label svg { transform: rotate(180deg); }
blockquote { font: 500 clamp(29px, 3.1vw, 39px)/1.26 var(--scripture-font); letter-spacing: -.7px; margin: 20px 0 16px; max-width: 56%; text-wrap: balance; }
.reference { font-size: 16px; font-weight: 600; }
.reference span { background: #ffffff24; padding: 2px 8px; font-size: 11px; letter-spacing: .7px; border-radius: 6px; }
.actions { margin-top: 29px; }
button { height: 37px; min-width: 37px; justify-content: center; cursor: pointer; color: inherit; border-radius: 24px; background: #ffffff14; border: 1px solid #ffffff50; }
button svg { width: 18px; }
button:hover { background: #ffffff35; }
.copy { padding: 0 15px; font: 600 13px var(--body-font); margin-left: 5px; gap: 8px; }
.copy svg { width: 15px; }
h1, h2 { font: 800 27px/1.25 var(--heading-font); letter-spacing: -.65px; }
h1 { margin: 38px 0 19px; }
.tools { display: grid; grid-template-columns: repeat(3,1fr); gap: 21px; }
a {
  --tint: var(--accent-color);
  display: flex; flex-direction: column; padding: 27px; color: var(--text-main);
  text-decoration: none; border: 1px solid var(--border-color); border-radius: 22px;
  background: var(--card-bg); box-shadow: 0 5px 14px #19233c09;
  transition: box-shadow .2s, border-color .2s;
}
a:nth-child(2) { --tint: var(--secondary-color); }
a:nth-child(3) { --tint: light-dark(#a33b71, #ff9acb); }
a:hover { border-color: var(--tint); box-shadow: var(--shadow-md); }
.icon { display: grid; place-items: center; width: 54px; height: 54px; border-radius: 17px; color: var(--tint); background: color-mix(in srgb, var(--tint) 12%, transparent); }
h2 { margin: 19px 0 8px; font-size: 22px; }
p { font-size: 15.5px; line-height: 1.6; color: var(--text-light); margin: 0 0 25px; }
.action { color: var(--tint); font-weight: 650; font-size: 15px; margin-top: auto; }
@media(max-width: 950px) {
  .tools { gap: 12px; }
  a { padding: 18px; }
  h2 { font-size: 19px; }
  .feature { padding: 30px; }
}
@media(max-width: 760px) {
  .home { padding: 20px 16px; }
  .tools { grid-template-columns: 1fr; }
  a { display: grid; grid-template-columns: auto 1fr; gap: 5px 15px; }
  .icon { grid-row: 1/4; width: 46px; height: 46px; }
  h2, p { margin: 0; }
  p, .action { font-size: 14px; }
  .action { margin-top: 5px; }
  h1 { font-size: 23px; margin: 26px 0 14px; }
  .feature { padding: 24px 22px 172px; background: linear-gradient(#4544a3, #6054b6); }
  .scene { inset: auto 0 0 auto; width: 740px; height: 204px; mask-image: linear-gradient(transparent,black 42%); }
  blockquote { max-width: 100%; font-size: 27px; margin: 16px 0; }
  .actions { margin-top: 18px; }
}
</style>
