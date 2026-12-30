<template>
  <main class="cm-page">
    <header class="cm-header">
      <div>
        <h1 class="cm-title">Community</h1>
        <p class="cm-subtitle">Read, memorize, and grow together with family, friends, and your church.</p>
      </div>
      <button v-if="isSignedIn" type="button" class="cm-btn ghost" :disabled="isLoading" @click="refresh">
        {{ isLoading ? 'Refreshing…' : 'Refresh' }}
      </button>
    </header>

    <!-- Not configured / signed out -->
    <section v-if="!isSupabaseConfigured" class="cm-card cm-center">
      <h2 class="cm-h2">Community requires cloud sync</h2>
      <p class="cm-muted">Connect Supabase to enable groups and shared collections.</p>
    </section>

    <section v-else-if="!isSignedIn" class="cm-card cm-center">
      <Users :size="34" class="cm-accent-icon" />
      <h2 class="cm-h2">Sign in to join the community</h2>
      <p class="cm-muted">Create or join reading groups, memory groups, and accountability partnerships, and share verse collections.</p>
      <button type="button" class="cm-btn primary" @click="showSyncModal = true">Sign In or Create Account</button>
    </section>

    <template v-else>
      <div v-if="errorMsg" class="cm-banner" :class="{ error: !schemaMissing }">{{ errorMsg }}</div>

      <!-- Display name prompt -->
      <section v-if="!displayName" class="cm-card">
        <h2 class="cm-h2">What should others call you?</h2>
        <p class="cm-muted">Your name is shown to members of groups you join.</p>
        <form class="cm-row" @submit.prevent="saveName">
          <input v-model="nameInput" class="cm-input" type="text" maxlength="40" placeholder="Your name" />
          <button type="submit" class="cm-btn primary" :disabled="!nameInput.trim()">Save</button>
        </form>
      </section>

      <!-- Group Detail -->
      <section v-if="activeGroup" class="cm-card">
        <button type="button" class="cm-back" @click="activeGroupId = null">← All groups</button>
        <div class="cm-detail-head">
          <div>
            <span class="cm-kind-pill">{{ kindLabel(activeGroup.kind) }}</span>
            <h2 class="cm-h2">{{ activeGroup.name }}</h2>
          </div>
          <div class="cm-code-box">
            <span class="cm-muted small">Invite code</span>
            <strong class="cm-code">{{ activeGroup.invite_code }}</strong>
            <div class="cm-row tight">
              <button type="button" class="cm-btn small" @click="copyText(activeGroup.invite_code, 'Code copied')">Copy</button>
              <button type="button" class="cm-btn small" @click="shareInvite(activeGroup)">Share</button>
            </div>
          </div>
        </div>

        <!-- Reading group -->
        <template v-if="activeGroup.kind === 'reading'">
          <div v-if="!activeGroup.plan" class="cm-muted">This group does not have a reading plan.</div>
          <template v-else>
            <div class="cm-plan-head">
              <strong>{{ activeGroup.plan.title }}</strong>
              <span class="cm-muted small">Day {{ groupDayNumber(activeGroup) }} of {{ activeGroup.plan.totalDays }}</span>
            </div>
            <div class="cm-today-box">
              <span class="cm-eyebrow">Today's Reading</span>
              <div class="cm-chapter-list">
                <div v-for="key in todayKeys(activeGroup)" :key="key" class="cm-chapter-row">
                  <label class="cm-check">
                    <input
                      type="checkbox"
                      :checked="isKeyDone(activeGroup, key)"
                      @change="handleToggleChapter(activeGroup, key)"
                    />
                    <span>{{ keyLabel(key) }}</span>
                  </label>
                  <router-link :to="readerLink(key)" class="cm-link">Read →</router-link>
                </div>
                <p v-if="todayKeys(activeGroup).length === 0" class="cm-muted">Rest day — no reading scheduled.</p>
              </div>
            </div>
            <h3 class="cm-h3">Members</h3>
            <ul class="cm-member-list">
              <li v-for="m in activeMembers" :key="m.user_id" class="cm-member-row">
                <span class="cm-avatar">{{ initials(m.display_name) }}</span>
                <div class="cm-member-main">
                  <strong>{{ m.display_name || 'Member' }}<span v-if="m.user_id === user?.id" class="cm-muted small"> (you)</span></strong>
                  <div class="cm-progress-track"><div class="cm-progress-fill" :style="{ width: `${planPercent(activeGroup, m)}%` }"></div></div>
                </div>
                <span class="cm-status" :class="{ done: memberDoneToday(activeGroup, m) }">
                  {{ memberDoneToday(activeGroup, m) ? 'Done today ✓' : 'In progress' }}
                </span>
              </li>
            </ul>
          </template>
        </template>

        <!-- Memory group -->
        <template v-else-if="activeGroup.kind === 'memory'">
          <h3 class="cm-h3">Group Verses</h3>
          <form class="cm-row" @submit.prevent="handleAddGroupVerse">
            <select v-model="verseToAddId" class="cm-input">
              <option value="">Add one of your saved verses…</option>
              <option v-for="v in savedVerses" :key="v.id" :value="v.id">
                {{ v.reference }} ({{ (v.translationId || 'niv2011').toUpperCase() }})
              </option>
            </select>
            <button type="submit" class="cm-btn primary" :disabled="!verseToAddId">Add</button>
          </form>
          <p v-if="!(activeGroup.verses || []).length" class="cm-muted">No verses yet. Add one to get the group started.</p>
          <ul class="cm-verse-list">
            <li v-for="v in activeGroup.verses || []" :key="v.id" class="cm-verse-card">
              <div class="cm-row space">
                <strong>{{ v.reference }} <span class="cm-muted small">{{ (v.translationId || '').toUpperCase() }}</span></strong>
                <div class="cm-row tight">
                  <button type="button" class="cm-btn small" @click="handleImportVerse(v)">Save to My Verses</button>
                  <button
                    v-if="activeGroup.owner_id === user?.id"
                    type="button"
                    class="cm-btn small danger"
                    @click="removeGroupVerse(activeGroup, v.id)"
                  >Remove</button>
                </div>
              </div>
              <p class="cm-scripture">“{{ v.text }}”</p>
              <span class="cm-muted small">Added by {{ v.addedBy }}</span>
            </li>
          </ul>
          <h3 class="cm-h3">Encouragement Board</h3>
          <ul class="cm-member-list">
            <li v-for="m in sortedByMastered" :key="m.user_id" class="cm-member-row">
              <span class="cm-avatar">{{ initials(m.display_name) }}</span>
              <div class="cm-member-main">
                <strong>{{ m.display_name || 'Member' }}<span v-if="m.user_id === user?.id" class="cm-muted small"> (you)</span></strong>
                <span class="cm-muted small">{{ m.progress?.versesMastered || 0 }} verses mastered · {{ m.progress?.currentStreak || 0 }}-day streak</span>
              </div>
            </li>
          </ul>
        </template>

        <!-- Accountability -->
        <template v-else-if="activeGroup.kind === 'accountability'">
          <div v-if="!partner" class="cm-today-box">
            <strong>Waiting for your partner</strong>
            <p class="cm-muted">Share the invite code above with one person to start your partnership.</p>
          </div>
          <div v-else class="cm-partner-grid">
            <div v-for="m in activeMembers" :key="m.user_id" class="cm-partner-card">
              <span class="cm-avatar lg">{{ initials(m.display_name) }}</span>
              <strong>{{ m.user_id === user?.id ? 'You' : (m.display_name || 'Partner') }}</strong>
              <div class="cm-streak"><Flame :size="18" /> {{ m.progress?.currentStreak || 0 }}-day streak</div>
              <span class="cm-status" :class="{ done: activeToday(m) }">
                {{ activeToday(m) ? 'In the Word today ✓' : 'Not yet today' }}
              </span>
              <span class="cm-muted small">
                Today: {{ todayCount(m, 'todayChapters') }} chapters · {{ todayCount(m, 'todayReviews') }} reviews
              </span>
            </div>
          </div>
          <p v-if="partner" class="cm-encourage">{{ partnerEncouragement }}</p>
        </template>

        <div class="cm-row end">
          <button
            v-if="activeGroup.owner_id === user?.id"
            type="button"
            class="cm-btn danger"
            @click="confirmDeleteGroup(activeGroup)"
          >Delete Group</button>
          <button v-else type="button" class="cm-btn danger" @click="confirmLeaveGroup(activeGroup)">Leave Group</button>
        </div>
      </section>

      <!-- Groups overview -->
      <template v-else>
        <section class="cm-card">
          <div class="cm-row space">
            <h2 class="cm-h2">My Groups</h2>
            <div class="cm-row tight">
              <button type="button" class="cm-btn primary" :disabled="!displayName || schemaMissing" @click="panel = panel === 'create' ? '' : 'create'">Create Group</button>
              <button type="button" class="cm-btn" :disabled="!displayName || schemaMissing" @click="panel = panel === 'join' ? '' : 'join'">Join with Code</button>
            </div>
          </div>

          <!-- Create group -->
          <form v-if="panel === 'create'" class="cm-form" @submit.prevent="handleCreateGroup">
            <div class="cm-kind-grid">
              <button
                v-for="k in GROUP_KINDS"
                :key="k.id"
                type="button"
                class="cm-kind-option"
                :class="{ active: newKind === k.id }"
                @click="newKind = k.id"
              >
                <strong>{{ k.label }}</strong>
                <span class="cm-muted small">{{ k.description }}</span>
              </button>
            </div>
            <input v-model="newName" class="cm-input" type="text" maxlength="80" :placeholder="newKind === 'accountability' ? 'e.g. Jared & Sam' : 'Group name (e.g. Smith Family)'" />
            <select v-if="newKind === 'reading'" v-model="newPlanSource" class="cm-input">
              <optgroup v-if="plans.length" label="Your reading plans">
                <option v-for="p in plans" :key="p.id" :value="`mine:${p.id}`">{{ p.title }}</option>
              </optgroup>
              <optgroup label="Pre-made plans (start today)">
                <option v-for="p in PREMADE_PLANS" :key="p.id" :value="`premade:${p.id}`">{{ p.title }}</option>
              </optgroup>
            </select>
            <div class="cm-row end">
              <button type="button" class="cm-btn ghost" @click="panel = ''">Cancel</button>
              <button type="submit" class="cm-btn primary" :disabled="!canCreate || busy">{{ busy ? 'Creating…' : 'Create' }}</button>
            </div>
          </form>

          <!-- Join group -->
          <form v-if="panel === 'join'" class="cm-form" @submit.prevent="handleJoinGroup">
            <input v-model="joinCode" class="cm-input code" type="text" maxlength="6" placeholder="6-character code" />
            <div class="cm-row end">
              <button type="button" class="cm-btn ghost" @click="panel = ''">Cancel</button>
              <button type="submit" class="cm-btn primary" :disabled="joinCode.trim().length < 6 || busy">{{ busy ? 'Joining…' : 'Join' }}</button>
            </div>
          </form>

          <p v-if="groups.length === 0 && !isLoading" class="cm-muted">You haven't joined any groups yet.</p>
          <div class="cm-group-grid">
            <button v-for="g in groups" :key="g.id" type="button" class="cm-group-card" @click="activeGroupId = g.id">
              <span class="cm-kind-pill">{{ kindLabel(g.kind) }}</span>
              <strong class="cm-group-name">{{ g.name }}</strong>
              <span class="cm-muted small">{{ (membersByGroup[g.id] || []).length }} member{{ (membersByGroup[g.id] || []).length === 1 ? '' : 's' }} · Code {{ g.invite_code }}</span>
            </button>
          </div>
        </section>

        <!-- Shared Collections -->
        <section class="cm-card">
          <div class="cm-row space">
            <h2 class="cm-h2">Shared Verse Collections</h2>
            <div class="cm-row tight">
              <button type="button" class="cm-btn primary" :disabled="schemaMissing || savedVerses.length === 0" @click="panel = panel === 'collection' ? '' : 'collection'">Create</button>
              <button type="button" class="cm-btn" :disabled="schemaMissing" @click="panel = panel === 'import' ? '' : 'import'">Import with Code</button>
            </div>
          </div>

          <form v-if="panel === 'collection'" class="cm-form" @submit.prevent="handleCreateCollection">
            <input v-model="collTitle" class="cm-input" type="text" maxlength="80" placeholder="Collection title (e.g. Verses on Peace)" />
            <input v-model="collDesc" class="cm-input" type="text" maxlength="200" placeholder="Description (optional)" />
            <div class="cm-select-list">
              <label v-for="v in savedVerses" :key="v.id" class="cm-check">
                <input v-model="collSelected" type="checkbox" :value="v.id" />
                <span>{{ v.reference }} <span class="cm-muted small">{{ (v.translationId || 'niv2011').toUpperCase() }}</span></span>
              </label>
            </div>
            <div class="cm-row end">
              <button type="button" class="cm-btn ghost" @click="panel = ''">Cancel</button>
              <button type="submit" class="cm-btn primary" :disabled="!collTitle.trim() || collSelected.length === 0 || busy">
                {{ busy ? 'Creating…' : `Create (${collSelected.length})` }}
              </button>
            </div>
          </form>

          <form v-if="panel === 'import'" class="cm-form" @submit.prevent="handleLookupCollection">
            <div class="cm-row">
              <input v-model="importCode" class="cm-input code" type="text" maxlength="6" placeholder="6-character code" />
              <button type="submit" class="cm-btn primary" :disabled="importCode.trim().length < 6 || busy">Find</button>
            </div>
            <div v-if="importPreview" class="cm-today-box">
              <div class="cm-row space">
                <div>
                  <strong>{{ importPreview.title }}</strong>
                  <div class="cm-muted small">
                    {{ (importPreview.verses || []).length }} verses<span v-if="importPreview.owner_name"> · shared by {{ importPreview.owner_name }}</span>
                  </div>
                </div>
                <button type="button" class="cm-btn primary small" @click="importAll(importPreview)">Import All</button>
              </div>
              <p v-if="importPreview.description" class="cm-muted">{{ importPreview.description }}</p>
              <ul class="cm-verse-list">
                <li v-for="(v, idx) in importPreview.verses || []" :key="idx" class="cm-verse-card">
                  <div class="cm-row space">
                    <strong>{{ v.reference }} <span class="cm-muted small">{{ (v.translationId || '').toUpperCase() }}</span></strong>
                    <button type="button" class="cm-btn small" @click="handleImportVerse(v)">Save</button>
                  </div>
                  <p class="cm-scripture">“{{ v.text }}”</p>
                </li>
              </ul>
            </div>
          </form>

          <p v-if="collections.length === 0" class="cm-muted">You haven't shared any collections yet.</p>
          <ul class="cm-verse-list">
            <li v-for="c in collections" :key="c.id" class="cm-verse-card">
              <div class="cm-row space">
                <div>
                  <strong>{{ c.title }}</strong>
                  <div class="cm-muted small">{{ (c.verses || []).length }} verses · Code <strong>{{ c.share_code }}</strong></div>
                </div>
                <div class="cm-row tight">
                  <button type="button" class="cm-btn small" @click="copyText(c.share_code, 'Code copied')">Copy Code</button>
                  <button type="button" class="cm-btn small" @click="shareCollection(c)">Share</button>
                  <button type="button" class="cm-btn small danger" @click="confirmDeleteCollection(c)">Delete</button>
                </div>
              </div>
            </li>
          </ul>
        </section>
      </template>
    </template>

    <div v-if="toast" class="cm-toast">{{ toast }}</div>

    <SyncAccountModal
      v-if="showSyncModal"
      :is-supabase-configured="isSupabaseConfigured"
      :user="memoryUser"
      :sync-status="syncStatus"
      :sync-error="syncError"
      :sign-in-fn="signInWithEmail"
      :sign-up-fn="signUpWithEmail"
      @close="onSyncModalClose"
      @sign-out="signOut"
      @sync-now="pullFromSupabase"
    />
  </main>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { Users, Flame } from '@lucide/vue'
import { useCommunity, GROUP_KINDS } from '@/composables/useCommunity'
import { useMemorySync } from '@/composables/useMemorySync'
import { useSettings } from '@/composables/useSettings'
import { useReadingPlans } from '@/composables/useReadingPlans'
import { useThroughTheBible } from '@/composables/useThroughTheBible'
import { useActivity } from '@/composables/useActivity'
import { PREMADE_PLANS } from '@/data/readingPlanData'
import { ALL_BOOKS } from '@/utils/bibleApi'
import { toLocalDateKey } from '@/utils/srs'
import {
  getPlanDays,
  generatePremadePlanDays,
  parseChapterKey,
  getTodayDateString,
  daysBetweenDateStrings
} from '@/utils/readingPlanGenerator'
import SyncAccountModal from '@/components/SyncAccountModal.vue'

const {
  groups, membersByGroup, collections, isLoading, errorMsg, schemaMissing, user, isSignedIn,
  isSupabaseConfigured, initAuth, refresh, myMember, createGroup, joinGroup, leaveGroup, deleteGroup,
  toggleGroupChapter, addGroupVerse, removeGroupVerse, importVerse, createCollection,
  fetchCollectionByCode, deleteCollection, scheduleProgressPush
} = useCommunity()

const {
  savedVerses, user: memoryUser, syncStatus, syncError, initSync, pullFromSupabase,
  signInWithEmail, signUpWithEmail, signOut
} = useMemorySync()
const { displayName, setDisplayName, initSync: initSettingsSync } = useSettings()
const { plans } = useReadingPlans()
const { markChapterRead } = useThroughTheBible()
const { activity } = useActivity()

const showSyncModal = ref(false)
const nameInput = ref('')
const activeGroupId = ref(null)
const panel = ref('')
const busy = ref(false)
const toast = ref('')
let toastTimer = null

const newKind = ref('reading')
const newName = ref('')
const newPlanSource = ref(`premade:${PREMADE_PLANS[0].id}`)
const joinCode = ref('')
const verseToAddId = ref('')
const collTitle = ref('')
const collDesc = ref('')
const collSelected = ref([])
const importCode = ref('')
const importPreview = ref(null)

const bookById = new Map(ALL_BOOKS.map((b) => [b.id, b]))

const showToast = (msg) => {
  toast.value = msg
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.value = '' }, 2200)
}

const kindLabel = (kind) => GROUP_KINDS.find((k) => k.id === kind)?.label || kind
const initials = (name) => String(name || '?').trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()

const activeGroup = computed(() => groups.value.find((g) => g.id === activeGroupId.value) || null)
const activeMembers = computed(() => (activeGroup.value ? membersByGroup.value[activeGroup.value.id] || [] : []))
const sortedByMastered = computed(() =>
  [...activeMembers.value].sort((a, b) => (b.progress?.versesMastered || 0) - (a.progress?.versesMastered || 0))
)
const partner = computed(() => activeMembers.value.find((m) => m.user_id !== user.value?.id) || null)

const canCreate = computed(() => newName.value.trim().length > 0 && (newKind.value !== 'reading' || newPlanSource.value))

// ---------- Reading group helpers ----------
const groupDayNumber = (g) => {
  if (!g?.plan?.startDate) return 1
  const idx = daysBetweenDateStrings(g.plan.startDate, getTodayDateString())
  return Math.min(Math.max(idx + 1, 1), g.plan.totalDays || 1)
}
const todayKeys = (g) => {
  const days = g?.plan?.days || []
  return days[groupDayNumber(g) - 1] || []
}
const isKeyDone = (g, key) => (myMember(g.id)?.progress?.completedItems || []).includes(key)
const keyLabel = (key) => {
  const { bookId, chapter } = parseChapterKey(key)
  return `${bookById.get(bookId)?.name || bookId} ${chapter}`
}
const readerLink = (key) => {
  const { bookId, chapter } = parseChapterKey(key)
  return { path: '/throughthebible', query: { book: bookId, chapter: String(chapter) } }
}
const planPercent = (g, m) => {
  const total = (g.plan?.days || []).reduce((s, d) => s + d.length, 0)
  if (!total) return 0
  return Math.round(((m.progress?.completedItems || []).length / total) * 100)
}
const memberDoneToday = (g, m) => {
  const keys = todayKeys(g)
  if (!keys.length) return true
  const done = new Set(m.progress?.completedItems || [])
  return keys.every((k) => done.has(k))
}

const handleToggleChapter = async (g, key) => {
  const nowDone = await toggleGroupChapter(g, key)
  if (nowDone) {
    const { bookId, chapter } = parseChapterKey(key)
    markChapterRead(bookId, chapter)
  }
}

// ---------- Accountability helpers ----------
const activeToday = (m) => m.progress?.lastActiveDate === toLocalDateKey()
const todayCount = (m, field) => (m.progress?.lastActiveDate === toLocalDateKey() ? m.progress?.[field] || 0 : 0)
const partnerEncouragement = computed(() => {
  if (!partner.value) return ''
  const name = partner.value.display_name || 'your partner'
  if (activeToday(partner.value)) return `${name} has spent time in the Word today. Send them a word of encouragement!`
  return `Consider praying for ${name} today and checking in with them.`
})

// ---------- Actions ----------
const saveName = () => {
  setDisplayName(nameInput.value)
  showToast('Name saved')
}

const buildPlanPayload = () => {
  const [source, id] = newPlanSource.value.split(':')
  const today = getTodayDateString()
  if (source === 'mine') {
    const p = plans.value.find((x) => x.id === id)
    if (!p) return null
    return { title: p.title, totalDays: p.totalDays, startDate: p.startDate || today, days: getPlanDays(p) }
  }
  const def = PREMADE_PLANS.find((x) => x.id === id)
  if (!def) return null
  return { title: def.title, totalDays: def.totalDays, startDate: today, days: generatePremadePlanDays(def.id) }
}

const handleCreateGroup = async () => {
  busy.value = true
  try {
    const plan = newKind.value === 'reading' ? buildPlanPayload() : null
    const g = await createGroup({ name: newName.value.trim(), kind: newKind.value, plan })
    newName.value = ''
    panel.value = ''
    if (g?.id) activeGroupId.value = g.id
    showToast('Group created — share the invite code!')
  } catch {} finally {
    busy.value = false
  }
}

const handleJoinGroup = async () => {
  busy.value = true
  try {
    const g = await joinGroup(joinCode.value.trim().toUpperCase())
    joinCode.value = ''
    panel.value = ''
    if (g?.id) activeGroupId.value = g.id
    showToast('Joined group!')
  } catch {} finally {
    busy.value = false
  }
}

const confirmLeaveGroup = async (g) => {
  if (!window.confirm(`Leave "${g.name}"?`)) return
  await leaveGroup(g.id)
  activeGroupId.value = null
}

const confirmDeleteGroup = async (g) => {
  if (!window.confirm(`Delete "${g.name}" for all members? This cannot be undone.`)) return
  await deleteGroup(g.id)
  activeGroupId.value = null
}

const handleAddGroupVerse = async () => {
  const v = savedVerses.value.find((x) => x.id === verseToAddId.value)
  if (!v || !activeGroup.value) return
  await addGroupVerse(activeGroup.value, {
    reference: v.reference,
    text: v.text,
    translationId: v.inputMode === 'custom' ? 'custom' : (v.translationId || 'niv2011')
  })
  verseToAddId.value = ''
  showToast('Verse added to group')
}

const handleImportVerse = (v) => {
  importVerse(v)
  showToast(`${v.reference} saved to your verses`)
}

const importAll = (c) => {
  for (const v of c.verses || []) importVerse(v)
  showToast(`Imported ${(c.verses || []).length} verses`)
}

const handleCreateCollection = async () => {
  busy.value = true
  try {
    const selected = savedVerses.value.filter((v) => collSelected.value.includes(v.id))
    const c = await createCollection({ title: collTitle.value.trim(), description: collDesc.value.trim(), verses: selected })
    collTitle.value = ''
    collDesc.value = ''
    collSelected.value = []
    panel.value = ''
    if (c?.share_code) showToast(`Collection created — code ${c.share_code}`)
  } catch {} finally {
    busy.value = false
  }
}

const handleLookupCollection = async () => {
  busy.value = true
  importPreview.value = null
  try {
    importPreview.value = await fetchCollectionByCode(importCode.value.trim().toUpperCase())
  } catch (err) {
    showToast(err.message || 'Collection not found')
  } finally {
    busy.value = false
  }
}

const confirmDeleteCollection = async (c) => {
  if (!window.confirm(`Delete collection "${c.title}"?`)) return
  await deleteCollection(c.id)
}

const copyText = async (text, msg) => {
  try {
    await navigator.clipboard.writeText(text)
    showToast(msg)
  } catch {}
}

const shareMessage = async (title, text) => {
  if (navigator.share) {
    try {
      await navigator.share({ title, text })
      return
    } catch {}
  }
  await copyText(text, 'Invite message copied')
}

const shareInvite = (g) =>
  shareMessage('Join my Bible Station group', `Join my Bible Station group "${g.name}" with invite code ${g.invite_code} at biblestation.org/community`)

const shareCollection = (c) =>
  shareMessage('Bible Station verse collection', `Join my Bible Station verse collection "${c.title}": ${c.share_code} (biblestation.org/community)`)

const onSyncModalClose = async () => {
  showSyncModal.value = false
  await initAuth()
  await refresh()
}

onMounted(async () => {
  initSync()
  initSettingsSync()
  await initAuth()
  await refresh()
})

watch(memoryUser, async () => {
  await initAuth()
  await refresh()
})

watch([activity, savedVerses], () => {
  if (isSignedIn.value && groups.value.length) scheduleProgressPush()
}, { deep: true })
</script>

<style scoped>
.cm-page { max-width: 900px; margin: 0 auto; padding: 2rem 1.25rem 3.5rem; display: flex; flex-direction: column; gap: 1.25rem; }
.cm-header { display: flex; align-items: flex-end; justify-content: space-between; gap: 1rem; flex-wrap: wrap; }
.cm-title { margin: 0; font-family: var(--heading-font); font-size: 2rem; font-weight: 800; color: var(--text-main); }
.cm-subtitle { margin: 0.25rem 0 0; color: var(--text-light); }
.cm-card { background: var(--card-bg); border: 1px solid var(--border-color); border-radius: var(--radius-lg); padding: 1.35rem 1.5rem; box-shadow: var(--shadow-xs); display: flex; flex-direction: column; gap: 0.9rem; }
.cm-center { align-items: center; text-align: center; }
.cm-accent-icon { color: var(--accent-color); }
.cm-h2 { margin: 0; font-family: var(--heading-font); font-size: 1.2rem; font-weight: 800; color: var(--text-main); }
.cm-h3 { margin: 0.5rem 0 0; font-family: var(--heading-font); font-size: 1rem; font-weight: 800; color: var(--text-main); }
.cm-muted { margin: 0; color: var(--text-light); font-size: 0.92rem; }
.cm-muted.small, .small { font-size: 0.8rem; }
.cm-row { display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; }
.cm-row.tight { gap: 0.35rem; }
.cm-row.space { justify-content: space-between; }
.cm-row.end { justify-content: flex-end; }
.cm-input { flex: 1; min-width: 180px; padding: 0.6rem 0.85rem; border-radius: var(--radius-sm); border: 1px solid var(--border-color); background: var(--elevated); color: var(--text-main); font-size: 0.95rem; }
.cm-input.code { text-transform: uppercase; letter-spacing: 0.2em; font-weight: 700; max-width: 220px; }
.cm-btn { border: 1px solid var(--border-color); background: var(--elevated); color: var(--text-main); border-radius: var(--radius-full); padding: 0.5rem 1rem; font-size: 0.88rem; font-weight: 700; cursor: pointer; white-space: nowrap; }
.cm-btn.primary { background: var(--action-fill); color: #fff; border-color: transparent; }
.cm-btn.ghost { background: transparent; }
.cm-btn.danger { background: var(--error-bg); color: var(--error-color); border-color: transparent; }
.cm-btn.small { padding: 0.3rem 0.7rem; font-size: 0.78rem; }
.cm-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.cm-banner { padding: 0.85rem 1rem; border-radius: var(--radius-md); background: var(--warning-bg); color: var(--warning-color); font-size: 0.92rem; }
.cm-banner.error { background: var(--error-bg); color: var(--error-color); }
.cm-form { display: flex; flex-direction: column; gap: 0.7rem; padding: 1rem; border-radius: var(--radius-md); background: var(--bg-subtle); border: 1px solid var(--border-color); }
.cm-kind-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.5rem; }
.cm-kind-option { text-align: left; display: flex; flex-direction: column; gap: 0.25rem; padding: 0.8rem 0.9rem; border-radius: var(--radius-md); border: 1px solid var(--border-color); background: var(--card-bg); color: var(--text-main); cursor: pointer; }
.cm-kind-option.active { border-color: var(--accent-color); box-shadow: inset 0 0 0 1px var(--accent-color); }
.cm-group-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 0.75rem; }
.cm-group-card { text-align: left; display: flex; flex-direction: column; gap: 0.35rem; padding: 1rem; border-radius: var(--radius-md); border: 1px solid var(--border-color); background: var(--elevated); color: var(--text-main); cursor: pointer; }
.cm-group-card:hover { border-color: var(--accent-color); }
.cm-group-name { font-family: var(--heading-font); font-size: 1.05rem; }
.cm-kind-pill { align-self: flex-start; font-size: 0.7rem; font-weight: 700; padding: 0.15rem 0.55rem; border-radius: var(--radius-full); background: color-mix(in srgb, var(--accent-color) 14%, transparent); color: var(--accent-color); }
.cm-back { align-self: flex-start; border: none; background: none; color: var(--accent-color); font-weight: 700; cursor: pointer; padding: 0; }
.cm-detail-head { display: flex; justify-content: space-between; gap: 1rem; flex-wrap: wrap; align-items: flex-start; }
.cm-code-box { display: flex; flex-direction: column; align-items: flex-end; gap: 0.25rem; }
.cm-code { font-family: var(--heading-font); font-size: 1.4rem; letter-spacing: 0.2em; color: var(--accent-color); }
.cm-plan-head { display: flex; justify-content: space-between; align-items: baseline; gap: 0.5rem; color: var(--text-main); }
.cm-today-box { padding: 1rem; border-radius: var(--radius-md); background: var(--bg-subtle); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 0.5rem; color: var(--text-main); }
.cm-eyebrow { font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent-color); }
.cm-chapter-list { display: flex; flex-direction: column; gap: 0.4rem; }
.cm-chapter-row { display: flex; justify-content: space-between; align-items: center; }
.cm-check { display: flex; align-items: center; gap: 0.5rem; color: var(--text-main); cursor: pointer; font-size: 0.94rem; }
.cm-check input { width: 18px; height: 18px; accent-color: var(--accent-color); }
.cm-link { color: var(--accent-color); font-weight: 700; font-size: 0.85rem; text-decoration: none; }
.cm-member-list, .cm-verse-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.6rem; }
.cm-member-row { display: flex; align-items: center; gap: 0.75rem; color: var(--text-main); }
.cm-member-main { flex: 1; display: flex; flex-direction: column; gap: 0.3rem; }
.cm-avatar { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; background: color-mix(in srgb, var(--accent-color) 16%, transparent); color: var(--accent-color); font-weight: 800; font-size: 0.85rem; flex-shrink: 0; }
.cm-avatar.lg { width: 52px; height: 52px; font-size: 1.1rem; }
.cm-progress-track { height: 8px; border-radius: var(--radius-full); background: var(--bg-subtle); overflow: hidden; }
.cm-progress-fill { height: 100%; background: var(--action-fill); }
.cm-status { font-size: 0.78rem; font-weight: 700; padding: 0.2rem 0.6rem; border-radius: var(--radius-full); background: var(--bg-subtle); color: var(--text-light); white-space: nowrap; }
.cm-status.done { background: var(--success-bg); color: var(--success-color); }
.cm-verse-card { padding: 0.9rem 1rem; border-radius: var(--radius-md); border: 1px solid var(--border-color); background: var(--elevated); display: flex; flex-direction: column; gap: 0.4rem; color: var(--text-main); }
.cm-scripture { margin: 0; font-family: var(--scripture-font); line-height: 1.55; color: var(--text-main); }
.cm-select-list { max-height: 240px; overflow-y: auto; display: flex; flex-direction: column; gap: 0.4rem; padding: 0.5rem; background: var(--card-bg); border-radius: var(--radius-sm); border: 1px solid var(--border-color); }
.cm-partner-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 0.75rem; }
.cm-partner-card { display: flex; flex-direction: column; align-items: center; gap: 0.4rem; padding: 1.1rem; border-radius: var(--radius-md); border: 1px solid var(--border-color); background: var(--elevated); color: var(--text-main); text-align: center; }
.cm-streak { display: flex; align-items: center; gap: 0.3rem; color: var(--accent-color); font-weight: 800; }
.cm-encourage { margin: 0; color: var(--text-main); font-style: italic; text-align: center; }
.cm-toast { position: fixed; bottom: 1.5rem; left: 50%; transform: translateX(-50%); background: var(--text-main); color: var(--card-bg); padding: 0.55rem 1.1rem; border-radius: var(--radius-full); font-weight: 700; font-size: 0.88rem; box-shadow: var(--shadow-md); z-index: 300; }
</style>
