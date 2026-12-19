import { useRef, useState } from 'react'
import { Camera, UserRound } from 'lucide-react'
import { useT } from '@/i18n'
import { useStore } from '@/store'
import { compressImage } from '@/lib/media'
import { BottomSheet } from './BottomSheet'

export function syncAvatarKey(workerId: string, name: string) {
  return 'sync:' + workerId + ':' + name.trim().toLowerCase()
}

function Portrait({ url }: { url?: string }) {
  const [failed, setFailed] = useState('')
  if (!url || failed === url) return <UserRound aria-hidden="true" size="55%" strokeWidth={1.6} />
  return <img src={url} alt="" className="size-full rounded-[inherit] object-cover" onError={() => setFailed(url)} />
}

export function AvatarField({ value, onChange, onBusy }: {
  value: string
  onChange: (url: string) => void
  onBusy: (busy: boolean) => void
}) {
  const t = useT()
  const picker = useRef<HTMLInputElement>(null)
  const [invalid, setInvalid] = useState(false)

  async function select(file: File) {
    onBusy(true)
    setInvalid(false)
    try {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
        throw new Error('Invalid avatar')
      }
      const thumbnail = await compressImage(file, 256, 0.86)
      if (thumbnail.length > 450000) throw new Error('Avatar too large')
      onChange(thumbnail)
    } catch {
      setInvalid(true)
    } finally {
      onBusy(false)
    }
  }

  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-3">
        <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-text/5"><Portrait url={value} /></span>
        <input hidden ref={picker} type="file" accept="image/png,image/jpeg,image/webp" onChange={event => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void select(file)
        }} />
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="workspace-button" onClick={() => picker.current?.click()}>
            <Camera size={16} /> {t('avatar_pick')}
          </button>
          {value && <button type="button" className="min-h-10 text-sm text-text-muted"
            onClick={() => { onChange(''); setInvalid(false) }}>{t('avatar_clear')}</button>}
        </div>
      </div>
      {invalid && <p className="text-sm text-danger" role="alert">{t('avatar_file_error')}</p>}
      {!value.startsWith('data:') && (
        <input type="url" value={value} onChange={e => { onChange(e.target.value); setInvalid(false) }}
          aria-label={t('avatar_url_placeholder')} placeholder={t('avatar_optional_placeholder')}
          className="w-full glass-light rounded-2xl px-4 py-3 text-text placeholder:text-text-muted text-sm" />
      )}
    </div>
  )
}

export function AvatarEditor({ avatarKey, failedPhoto, onClose }: { avatarKey: string; failedPhoto?: string; onClose: () => void }) {
  const t = useT()
  const save = useStore(s => s.setAvatar)
  const [value, setValue] = useState(() => failedPhoto ?? useStore.getState().profile.workerAvatars?.[avatarKey] ?? '')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(!!failedPhoto)
  async function submit() {
    if (busy) return
    setBusy(true)
    try {
      if (await save(avatarKey, value.trim())) onClose()
      else setFailed(true)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <BottomSheet open onClose={() => { if (!busy) onClose() }} title={t('avatar_title')} maxWidth="md" centerOnDesktop
      footer={<button type="button" disabled={busy} onClick={submit} className="w-full btn-gradient rounded-2xl py-3.5 font-semibold">
        {busy ? t('loading') : t('save')}
      </button>}>
      <fieldset disabled={busy}>
        <AvatarField value={value} onChange={url => { setValue(url); setFailed(false) }} onBusy={setBusy} />
        {failed && <p className="mt-3 text-sm text-danger" role="alert">{t('avatar_save_error')}</p>}
      </fieldset>
    </BottomSheet>
  )
}

export function Avatar({ avatarKey, editable = false, className = '' }: {
  avatarKey: string
  editable?: boolean
  className?: string
}) {
  const t = useT()
  const url = useStore(s => s.profile.workerAvatars?.[avatarKey])
  const [open, setOpen] = useState(false)
  if (!editable) return <Portrait url={url} />
  return (
    <>
      <button type="button" aria-label={t('avatar_edit')} title={t('avatar_edit')}
        className={'relative grid shrink-0 place-items-center bg-text/5 ' + className} onClick={() => setOpen(true)}>
        <Portrait url={url} />
        <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-text text-bg">
          <Camera size={12} />
        </span>
      </button>
      {open && <AvatarEditor avatarKey={avatarKey} onClose={() => setOpen(false)} />}
    </>
  )
}
