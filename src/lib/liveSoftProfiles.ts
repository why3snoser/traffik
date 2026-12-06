import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

export type SoftProfile = {
  id: string
  name: string
  city: string | null
  preset_number?: number | null
  premium: boolean
}

type Snapshot = {
  profiles: SoftProfile[]
  status: 'loading' | 'ready' | 'unlinked' | 'unavailable'
  premiumReady: boolean
  marked: Set<string>
}

function isSoftProfile(value: unknown): value is SoftProfile {
  if (!value || typeof value !== 'object') return false
  const row = value as Partial<SoftProfile>
  return typeof row.id === 'string' && typeof row.name === 'string' &&
    (row.city === null || typeof row.city === 'string') && typeof row.premium === 'boolean'
}

export function useLiveSoftProfiles(workerId: string) {
  const [snapshot, setSnapshot] = useState<Snapshot>({ profiles: [], status: 'loading', premiumReady: false, marked: new Set() })
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let timer: number | undefined

    async function load() {
      const [{ data, error }, marks] = await Promise.all([
        supabase.from('soft_profile_snapshots').select('profiles').eq('worker_id', workerId)
          .abortSignal(controller.signal).maybeSingle(),
        supabase.from('soft_profile_premium').select('profile_id').eq('worker_id', workerId)
          .abortSignal(controller.signal),
      ])
      if (controller.signal.aborted) return

      const missing = error?.code === '42P01' || error?.code === 'PGRST205'
      setSnapshot(previous => ({
        profiles: error ? previous.profiles : Array.isArray(data?.profiles) ? data.profiles.filter(isSoftProfile) : [],
        status: error ? (missing ? 'unlinked' : 'unavailable') : data ? 'ready' : 'unlinked',
        premiumReady: !marks.error,
        marked: marks.error ? previous.marked : new Set(marks.data?.map(row => row.profile_id) ?? []),
      }))
      timer = window.setTimeout(load, 15_000)
    }

    void load()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [workerId, revision])

  async function setPremium(profileId: string, marked: boolean, editorKey: string) {
    const { error } = await supabase.rpc('set_soft_profile_premium', {
      p_worker_id: workerId, p_profile_id: profileId, p_marked: marked, p_editor_key: editorKey,
    })
    if (error) return error
    setSnapshot(previous => {
      const next = new Set(previous.marked)
      if (marked) next.add(profileId)
      else next.delete(profileId)
      return { ...previous, marked: next }
    })
    setRevision(value => value + 1)
    return null
  }

  return { ...snapshot, setPremium }
}
