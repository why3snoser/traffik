import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

export type SoftProfile = {
  id: string
  name: string
  age?: number | null
  city: string | null
  preset_number?: number | null
  vk_linked?: boolean | null
  premium: boolean
  population?: number | null
}

type Snapshot = {
  profiles: SoftProfile[]
  status: 'loading' | 'ready' | 'unlinked' | 'unavailable'
  premiumIssue: 'loading' | 'setup' | 'unavailable' | null
  marked: Set<string>
  subscriptions: Set<string>
}

export function sortSoftProfiles(profiles: SoftProfile[], marked: Set<string>) {
  return [...profiles].sort((a, b) =>
    Number(Boolean(b.premium || marked.has(b.id))) - Number(Boolean(a.premium || marked.has(a.id)))
    || (b.population ?? 0) - (a.population ?? 0)
    || (a.preset_number ?? Infinity) - (b.preset_number ?? Infinity)
    || a.id.localeCompare(b.id))
}

type PrivateCards = {
  cards: Record<string, { login: string | null; password: string | null; email: string | null }>
  occupied_emails: string[]
}

export async function getSoftOccupiedEmails() {
  const { data: workers, error: workersError } = await supabase.from('soft_profile_snapshots').select('worker_id').limit(1)
  if (workersError) throw workersError
  if (!workers?.length) return new Set<string>()
  const { data, error } = await supabase.rpc('get_soft_occupied_emails')
  if (error) throw error
  return new Set((Array.isArray(data) ? data : []).map((email: string) => email.trim().toLowerCase()))
}

async function getPrivateCards(workerId: string, signal: AbortSignal) {
  const { data, error } = await supabase.rpc('get_soft_profile_cards', {
    p_worker_id: workerId, p_editor_key: null,
  }).abortSignal(signal)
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
  const [lastCheck, setLastCheck] = useState<Date | null>(null)
  const [revision, setRevision] = useState(0)
  const [privateResult, setPrivateResult] = useState<{
    workerId: string
    cards: PrivateCards | null
    issue: 'denied' | 'unavailable' | null
  } | null>(null)
  const privateState = loadPrivateCards && privateResult?.workerId === workerId ? privateResult : null

  useEffect(() => {
    const controller = new AbortController()
    let timer: number | undefined

    async function load() {
      const [{ data, error }, marks, cardsResult] = await Promise.all([
        supabase.from('soft_profile_snapshots').select('profiles').eq('worker_id', workerId)
          .abortSignal(controller.signal).maybeSingle(),
        supabase.from('soft_profile_premium').select('profile_id,subscription_linked').eq('worker_id', workerId)
          .abortSignal(controller.signal),
        loadPrivateCards ? getPrivateCards(workerId, controller.signal) : null,
      ])
      if (controller.signal.aborted) return
      if (loadPrivateCards && cardsResult) {
        setPrivateResult({
          workerId,
          cards: cardsResult.data,
          issue: cardsResult.data ? null : cardsResult.error?.code === '42501' ? 'denied' : 'unavailable',
        })
      }

      setLastCheck(new Date())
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
  }, [workerId, revision, loadPrivateCards])

  function updateMark(profileId: string, marked: boolean, linked?: boolean) {
    setSnapshot(previous => {
      const next = new Set(previous.marked)
      const subscriptions = new Set(previous.subscriptions)
      if (marked) next.add(profileId)
      else next.delete(profileId)
      if (linked === true) subscriptions.add(profileId)
      else if (linked === false || !marked) subscriptions.delete(profileId)
      return { ...previous, marked: next, subscriptions }
    })
    setRevision(value => value + 1)
  }

  async function setPremium(profileId: string, marked: boolean) {
    const { error } = await supabase.rpc('set_soft_profile_premium', {
      p_worker_id: workerId, p_profile_id: profileId, p_marked: marked, p_editor_key: null,
    })
    if (!error) {
      if (!marked) updateEmail(profileId, null)
      updateMark(profileId, marked)
    } else if (error.code === '42501') setRevision(value => value + 1)
    return error
  }

  function updateEmail(profileId: string, email: string | null) {
    setPrivateResult(previous => {
      if (!previous?.cards || previous.workerId !== workerId) return previous
    const oldEmail = previous.cards.cards[profileId]?.email
    const normalizedEmail = email?.trim().toLowerCase()
    const oldStillUsed = oldEmail && Object.entries(previous.cards.cards)
      .some(([id, card]) => id !== profileId && card.email?.trim().toLowerCase() === oldEmail.trim().toLowerCase())
    const occupied_emails = oldEmail && email === null && !oldStillUsed
      ? previous.cards.occupied_emails.filter(value => value !== oldEmail.trim().toLowerCase())
      : normalizedEmail ? [...new Set([...previous.cards.occupied_emails, normalizedEmail])] : previous.cards.occupied_emails
      return {
        ...previous,
        cards: {
          ...previous.cards,
          occupied_emails,
          cards: {
            ...previous.cards.cards,
            [profileId]: { ...(previous.cards.cards[profileId] ?? { login: null, password: null }), email },
          },
        },
      }
    })
  }

  async function setSubscription(profileId: string, email: string) {
    const { error } = await supabase.rpc('set_soft_profile_subscription', {
      p_worker_id: workerId, p_profile_id: profileId, p_editor_key: null, p_email: email,
    })
    if (!error) {
      updateEmail(profileId, email)
      updateMark(profileId, true, true)
    } else if (error.code === '42501' || error.code === '23505') setRevision(value => value + 1)
    return error
  }

  async function unlinkSubscription(profileId: string) {
    const { error } = await supabase.rpc('unlink_soft_profile_subscription', {
      p_worker_id: workerId, p_profile_id: profileId, p_editor_key: null,
    })
    if (!error) {
      updateEmail(profileId, null)
      updateMark(profileId, true, false)
    } else setRevision(value => value + 1)
    return error
  }

  async function unlinkAllSubscriptions() {
    const { error } = await supabase.rpc('unlink_all_soft_profile_subscriptions')
    if (!error) {
      setPrivateResult(previous => previous?.cards ? {
        ...previous,
        cards: {
          ...previous.cards,
          occupied_emails: [],
          cards: Object.fromEntries(Object.entries(previous.cards.cards).map(([id, card]) => [id, { ...card, email: null }])),
        },
      } : previous)
      setSnapshot(previous => ({ ...previous, subscriptions: new Set<string>() }))
      setRevision(value => value + 1)
    }
    return error
  }

  return {
    ...snapshot,
    lastCheck,
    retry: () => {
      setSnapshot(previous => ({ ...previous, status: 'loading' }))
      setRevision(value => value + 1)
    },
    profiles: sortSoftProfiles(snapshot.profiles, snapshot.marked),
    premiumReady: snapshot.premiumIssue === null,
    privateCards: privateState?.cards ?? null,
    access: { issue: privateState?.issue ?? null },
    subscription: { setSubscription, setPremium, unlinkSubscription, unlinkAllSubscriptions },
  }
}
