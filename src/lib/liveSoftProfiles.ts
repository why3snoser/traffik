import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

export type SoftProfile = {
  id: string
  name: string
  city: string | null
  preset_number?: number | null
  vk_linked?: boolean | null
  premium: boolean
}

type Snapshot = {
  profiles: SoftProfile[]
  status: 'loading' | 'ready' | 'unlinked' | 'unavailable'
  premiumIssue: 'loading' | 'setup' | 'unavailable' | null
  marked: Set<string>
  subscriptions: Set<string>
}

type PrivateCards = {
  cards: Record<string, { login: string | null; password: string | null; email: string | null }>
  occupied_emails: string[]
}

let sessionEditorKey = ''

async function getPrivateCards(workerId: string, editorKey: string, signal?: AbortSignal) {
  const request = supabase.rpc('get_soft_profile_cards', { p_worker_id: workerId, p_editor_key: editorKey })
  const { data, error } = await (signal ? request.abortSignal(signal) : request)
  return { data: data as unknown as PrivateCards | null, error }
}

function isSoftProfile(value: unknown): value is SoftProfile {
  if (!value || typeof value !== 'object') return false
  const row = value as Partial<SoftProfile>
  return typeof row.id === 'string' && typeof row.name === 'string' &&
    (row.city === null || typeof row.city === 'string') && typeof row.premium === 'boolean'
}

export function useLiveSoftProfiles(workerId: string, loadPrivateCards = false) {
  const [snapshot, setSnapshot] = useState<Snapshot>({
    profiles: [], status: 'loading', premiumIssue: 'loading', marked: new Set(), subscriptions: new Set(),
  })
  const [revision, setRevision] = useState(0)
  const [editorKey, setEditorKey] = useState(loadPrivateCards ? sessionEditorKey : '')
  const [privateCards, setPrivateCards] = useState<PrivateCards | null>(null)

  function forgetEditorKey() {
    sessionEditorKey = ''
    setEditorKey('')
    setPrivateCards(null)
  }

  useEffect(() => {
    const controller = new AbortController()
    let timer: number | undefined

    async function load() {
      const [{ data, error }, marks, privateResult] = await Promise.all([
        supabase.from('soft_profile_snapshots').select('profiles').eq('worker_id', workerId)
          .abortSignal(controller.signal).maybeSingle(),
        supabase.from('soft_profile_premium').select('profile_id,subscription_linked').eq('worker_id', workerId)
          .abortSignal(controller.signal),
        editorKey ? getPrivateCards(workerId, editorKey, controller.signal) : null,
      ])
      if (controller.signal.aborted) return
      if (privateResult?.error?.code === '42501') forgetEditorKey()
      else if (privateResult?.data) setPrivateCards(privateResult.data)

      const missing = error?.code === '42P01' || error?.code === 'PGRST205'
      const premiumCode = marks.error?.code
      const setupRequired = premiumCode === '42P01' || premiumCode === 'PGRST205' || premiumCode === '42703' || premiumCode === 'PGRST204'
      setSnapshot(previous => ({
        profiles: error ? previous.profiles : Array.isArray(data?.profiles) ? data.profiles.filter(isSoftProfile) : [],
        status: error ? (missing ? 'unlinked' : 'unavailable') : data ? 'ready' : 'unlinked',
        premiumIssue: marks.error ? (setupRequired ? 'setup' : 'unavailable') : null,
        marked: marks.error ? previous.marked : new Set(marks.data?.map(row => row.profile_id) ?? []),
        subscriptions: marks.error ? previous.subscriptions : new Set(marks.data?.filter(row => row.subscription_linked).map(row => row.profile_id) ?? []),
      }))
      timer = window.setTimeout(load, 15_000)
    }

    void load()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [workerId, revision, editorKey])

  function updateMark(profileId: string, marked: boolean, linked?: boolean) {
    setSnapshot(previous => {
      const next = new Set(previous.marked)
      const subscriptions = new Set(previous.subscriptions)
      if (marked) next.add(profileId)
      else next.delete(profileId)
      if (linked) subscriptions.add(profileId)
      else if (!marked) subscriptions.delete(profileId)
      return { ...previous, marked: next, subscriptions }
    })
    setRevision(value => value + 1)
  }

  async function unlock(key: string) {
    const { data, error } = await getPrivateCards(workerId, key)
    if (!error && data) {
      sessionEditorKey = key
      setEditorKey(key)
      setPrivateCards(data)
    }
    return error
  }

  async function setPremium(profileId: string, marked: boolean) {
    const { error } = await supabase.rpc('set_soft_profile_premium', {
      p_worker_id: workerId, p_profile_id: profileId, p_marked: marked, p_editor_key: editorKey,
    })
    if (!error) {
      if (!marked) updateEmail(profileId, null)
      updateMark(profileId, marked)
    } else if (error.code === '42501') forgetEditorKey()
    return error
  }

  function updateEmail(profileId: string, email: string | null) {
    setPrivateCards(previous => {
      if (!previous) return previous
      return {
        ...previous,
        cards: {
          ...previous.cards,
          [profileId]: { ...(previous.cards[profileId] ?? { login: null, password: null }), email },
        },
      }
    })
  }

  async function setSubscription(profileId: string, email: string) {
    const { error } = await supabase.rpc('set_soft_profile_subscription', {
      p_worker_id: workerId, p_profile_id: profileId, p_editor_key: editorKey, p_email: email,
    })
    if (!error) {
      updateEmail(profileId, email)
      updateMark(profileId, true, true)
    } else if (error.code === '42501') forgetEditorKey()
    else if (error.code === '23505') setRevision(value => value + 1)
    return error
  }

  return { ...snapshot, premiumReady: snapshot.premiumIssue === null, privateCards, subscription: { unlock, setSubscription, setPremium } }
}
