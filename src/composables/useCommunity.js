import { ref, computed } from 'vue'
import { supabase, isSupabaseConfigured } from '@/utils/supabaseClient'
import { useActivity } from '@/composables/useActivity'
import { useMemorySync } from '@/composables/useMemorySync'
import { useSettings } from '@/composables/useSettings'
import { countMasteredVerses, toLocalDateKey } from '@/utils/srs'

export const GROUP_KINDS = [
  { id: 'reading', label: 'Group Reading Plan', short: 'Reading', description: 'Read through a plan together as a family, church, or small group.' },
  { id: 'memory', label: 'Scripture Memory Group', short: 'Memory', description: 'Share verses to memorize and encourage each other’s progress.' },
  { id: 'accountability', label: 'Accountability Partner', short: 'Partner', description: 'A two-person partnership to stay consistent in the Word together.' }
]

const groups = ref([]) // community_groups rows
const membersByGroup = ref({}) // { [groupId]: community_members rows }
const collections = ref([]) // my shared_collections rows
const isLoading = ref(false)
const errorMsg = ref('')
const schemaMissing = ref(false)
const user = ref(null)

let progressTimer = null
let authInit = false

const isMissingSchemaError = (err) => {
  const msg = String(err?.message || err?.details || '').toLowerCase()
  return (
    err?.code === '42P01' ||
    err?.code === 'PGRST202' ||
    err?.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the function') ||
    msg.includes('could not find the table')
  )
}

const handleError = (err, fallback) => {
  if (isMissingSchemaError(err)) {
    schemaMissing.value = true
    errorMsg.value = 'Community features need the latest database update (run supabase/community.sql).'
  } else {
    errorMsg.value = err?.message || fallback
  }
}

const ensureUser = async () => {
  if (!supabase) return null
  if (user.value) return user.value
  const { data: { session } } = await supabase.auth.getSession()
  user.value = session?.user ?? null
  return user.value
}

export function useCommunity() {
  const { currentStreak, longestStreak, activity } = useActivity()
  const { savedVerses, saveVerse } = useMemorySync()
  const { displayName } = useSettings()

  const initAuth = async () => {
    await ensureUser()
    if (supabase && !authInit) {
      authInit = true
      supabase.auth.onAuthStateChange((_e, sessionData) => {
        user.value = sessionData?.user ?? null
        if (!user.value) {
          groups.value = []
          membersByGroup.value = {}
          collections.value = []
        }
      })
    }
  }

  const myMember = (groupId) =>
    (membersByGroup.value[groupId] || []).find((m) => m.user_id === user.value?.id) || null

  const buildProgress = (group) => {
    const today = toLocalDateKey()
    const todayEntry = activity.value[today] || {}
    const activeDays = Object.keys(activity.value).filter((k) => {
      const e = activity.value[k]
      return (Number(e?.chapters) || 0) > 0 || (Number(e?.reviews) || 0) > 0
    }).sort()
    const existing = myMember(group.id)?.progress || {}
    return {
      ...existing,
      completedItems: group.kind === 'reading' ? (existing.completedItems || []) : undefined,
      currentStreak: currentStreak.value,
      longestStreak: longestStreak.value,
      versesMastered: countMasteredVerses(savedVerses.value),
      lastActiveDate: activeDays[activeDays.length - 1] || null,
      todayChapters: Number(todayEntry.chapters) || 0,
      todayReviews: Number(todayEntry.reviews) || 0
    }
  }

  const loadMembers = async (groupId) => {
    const { data, error } = await supabase
      .from('community_members')
      .select('*')
      .eq('group_id', groupId)
      .order('joined_at', { ascending: true })
    if (error) throw error
    membersByGroup.value = { ...membersByGroup.value, [groupId]: data || [] }
  }

  const refresh = async () => {
    if (!supabase) return
    const u = await ensureUser()
    if (!u) return
    isLoading.value = true
    errorMsg.value = ''
    try {
      const { data: memberRows, error: mErr } = await supabase
        .from('community_members')
        .select('group_id')
        .eq('user_id', u.id)
      if (mErr) throw mErr
      const ids = (memberRows || []).map((r) => r.group_id)
      if (ids.length) {
        const { data: gRows, error: gErr } = await supabase
          .from('community_groups')
          .select('*')
          .in('id', ids)
          .order('created_at', { ascending: true })
        if (gErr) throw gErr
        groups.value = gRows || []
        await Promise.all(groups.value.map((g) => loadMembers(g.id)))
      } else {
        groups.value = []
        membersByGroup.value = {}
      }

      const { data: cRows, error: cErr } = await supabase
        .from('shared_collections')
        .select('*')
        .eq('owner_id', u.id)
        .order('created_at', { ascending: false })
      if (cErr) throw cErr
      collections.value = cRows || []
      schemaMissing.value = false
      await pushMyProgress()
    } catch (err) {
      handleError(err, 'Could not load community data.')
    } finally {
      isLoading.value = false
    }
  }

  const pushMyProgress = async () => {
    if (!supabase || !user.value || schemaMissing.value) return
    await Promise.all(
      groups.value.map(async (g) => {
        const progress = buildProgress(g)
        const { error } = await supabase
          .from('community_members')
          .update({
            progress,
            display_name: displayName.value || myMember(g.id)?.display_name || 'Member',
            updated_at: new Date().toISOString()
          })
          .eq('group_id', g.id)
          .eq('user_id', user.value.id)
        if (!error) {
          membersByGroup.value = {
            ...membersByGroup.value,
            [g.id]: (membersByGroup.value[g.id] || []).map((m) =>
              m.user_id === user.value.id ? { ...m, progress } : m
            )
          }
        }
      })
    )
  }

  const scheduleProgressPush = () => {
    if (progressTimer) clearTimeout(progressTimer)
    progressTimer = setTimeout(pushMyProgress, 1500)
  }

  const createGroup = async ({ name, kind, plan = null }) => {
    errorMsg.value = ''
    const { data, error } = await supabase.rpc('create_community_group', {
      p_name: name,
      p_kind: kind,
      p_display_name: displayName.value || 'Member',
      p_plan: plan
    })
    if (error) {
      handleError(error, 'Could not create group.')
      throw error
    }
    await refresh()
    return data
  }

  const joinGroup = async (code) => {
    errorMsg.value = ''
    const { data, error } = await supabase.rpc('join_community_group', {
      p_code: code,
      p_display_name: displayName.value || 'Member'
    })
    if (error) {
      handleError(error, 'Could not join group.')
      throw error
    }
    await refresh()
    return data
  }

  const leaveGroup = async (groupId) => {
    const { error } = await supabase
      .from('community_members')
      .delete()
      .eq('group_id', groupId)
      .eq('user_id', user.value.id)
    if (error) throw error
    await refresh()
  }

  const deleteGroup = async (groupId) => {
    const { error } = await supabase.from('community_groups').delete().eq('id', groupId)
    if (error) throw error
    await refresh()
  }

  const toggleGroupChapter = async (group, key) => {
    const me = myMember(group.id)
    if (!me) return false
    const items = new Set(me.progress?.completedItems || [])
    const nowDone = !items.has(key)
    if (nowDone) items.add(key)
    else items.delete(key)
    const progress = { ...buildProgress(group), completedItems: Array.from(items) }
    membersByGroup.value = {
      ...membersByGroup.value,
      [group.id]: (membersByGroup.value[group.id] || []).map((m) =>
        m.user_id === user.value.id ? { ...m, progress } : m
      )
    }
    const { error } = await supabase
      .from('community_members')
      .update({ progress, updated_at: new Date().toISOString() })
      .eq('group_id', group.id)
      .eq('user_id', user.value.id)
    if (error) handleError(error, 'Could not save progress.')
    return nowDone
  }

  const addGroupVerse = async (group, { reference, text, translationId }) => {
    const verses = Array.isArray(group.verses) ? [...group.verses] : []
    const norm = String(reference).trim().toLowerCase()
    if (verses.some((v) => String(v.reference).trim().toLowerCase() === norm && v.translationId === translationId)) {
      return
    }
    verses.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      reference,
      text,
      translationId,
      addedBy: displayName.value || 'Member',
      addedAt: new Date().toISOString()
    })
    const { error } = await supabase
      .from('community_groups')
      .update({ verses, updated_at: new Date().toISOString() })
      .eq('id', group.id)
    if (error) {
      handleError(error, 'Could not add verse.')
      return
    }
    groups.value = groups.value.map((g) => (g.id === group.id ? { ...g, verses } : g))
  }

  const removeGroupVerse = async (group, verseId) => {
    const verses = (group.verses || []).filter((v) => v.id !== verseId)
    const { error } = await supabase
      .from('community_groups')
      .update({ verses, updated_at: new Date().toISOString() })
      .eq('id', group.id)
    if (error) {
      handleError(error, 'Could not remove verse.')
      return
    }
    groups.value = groups.value.map((g) => (g.id === group.id ? { ...g, verses } : g))
  }

  const importVerse = (v) =>
    saveVerse({
      reference: v.reference,
      text: v.text,
      inputMode: v.translationId === 'custom' ? 'custom' : 'translation',
      translationId: v.translationId || 'niv2011'
    })

  const createCollection = async ({ title, description, verses }) => {
    const payload = verses.map((v) => ({
      reference: v.reference,
      text: v.text,
      translationId: v.inputMode === 'custom' ? 'custom' : (v.translationId || 'niv2011')
    }))
    const { data, error } = await supabase.rpc('create_shared_collection', {
      p_title: title,
      p_description: description || '',
      p_owner_name: displayName.value || '',
      p_verses: payload
    })
    if (error) {
      handleError(error, 'Could not create collection.')
      throw error
    }
    await refresh()
    return data
  }

  const fetchCollectionByCode = async (code) => {
    const { data, error } = await supabase.rpc('get_shared_collection', { p_code: code })
    if (error) {
      handleError(error, 'Could not find that collection.')
      throw error
    }
    const row = Array.isArray(data) ? data[0] : data
    if (!row || !row.id) throw new Error('No collection found with that code.')
    return row
  }

  const deleteCollection = async (id) => {
    const { error } = await supabase.from('shared_collections').delete().eq('id', id)
    if (error) throw error
    collections.value = collections.value.filter((c) => c.id !== id)
  }

  const isSignedIn = computed(() => Boolean(user.value))

  return {
    groups,
    membersByGroup,
    collections,
    isLoading,
    errorMsg,
    schemaMissing,
    user,
    isSignedIn,
    isSupabaseConfigured,
    initAuth,
    refresh,
    myMember,
    pushMyProgress,
    scheduleProgressPush,
    createGroup,
    joinGroup,
    leaveGroup,
    deleteGroup,
    toggleGroupChapter,
    addGroupVerse,
    removeGroupVerse,
    importVerse,
    createCollection,
    fetchCollectionByCode,
    deleteCollection
  }
}
