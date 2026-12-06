import { useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import type { useLiveSoftProfiles } from '@/lib/liveSoftProfiles'
import { useT } from '@/i18n'

export function LiveSoftAccess({ access }: { access: ReturnType<typeof useLiveSoftProfiles>['access'] }) {
  const t = useT()
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState(false)
  const { session, issue } = access

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const fields = new FormData(form)
    setBusy(true)
    setFailure(false)
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: String(fields.get('email')).trim(),
        password: String(fields.get('password')),
      })
      setFailure(Boolean(error))
      if (!error) form.reset()
    } catch {
      setFailure(true)
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    setBusy(true)
    setFailure(false)
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' })
      setFailure(Boolean(error))
    } catch {
      setFailure(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section id="live-soft-access" tabIndex={-1} className="mb-5 scroll-mt-20 rounded-2xl border border-border bg-card p-3 sm:p-4">
      {session === undefined ? (
        <p role="status" className="text-sm text-text-muted">{t('loading')}</p>
      ) : session ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 break-all text-sm text-text-muted">{session.user.email}</p>
          <button type="button" className="workspace-button" disabled={busy} onClick={() => void signOut()}>{t('soft_access_sign_out')}</button>
        </div>
      ) : (
        <form className="grid gap-2" onSubmit={signIn}>
          <p className="text-sm text-text-muted">{t('soft_access_required')}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="min-w-0 text-xs text-text-muted">
              Email
              <input name="email" type="email" autoComplete="username" required className="mt-1 block w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text" />
            </label>
            <label className="min-w-0 text-xs text-text-muted">
              {t('apple_password')}
              <input name="password" type="password" autoComplete="current-password" required className="mt-1 block w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text" />
            </label>
          </div>
          <button type="submit" className="workspace-button justify-self-start" disabled={busy}>{t('soft_access_sign_in')}</button>
        </form>
      )}
      {(failure || issue) && <p role="status" className="mt-2 text-sm text-danger">
        {t(failure ? (session ? 'soft_access_sign_out_failed' : 'soft_access_sign_in_failed') : issue === 'denied' ? 'soft_access_denied' : 'soft_premium_unavailable')}
      </p>}
    </section>
  )
}
