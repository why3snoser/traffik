import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Edit3, Trash2, Phone, Key, Calendar, Wifi, WifiOff, ClipboardList, Monitor, Gift, ArrowRight, Copy, Mail, Link2, Unlink, Plus, Import, ImagePlus, Video, Play, Download, Loader2, Trash2 as Trash, MapPin, LayoutList, LayoutGrid, Check, type LucideIcon } from 'lucide-react'
import { useStore } from '@/store'
import { AppleIdEntry } from '@/types'
import { useEffect, useRef, useState, useMemo } from 'react'
import { useT } from '@/i18n'
import PhotoLightbox from '@/components/PhotoLightbox'
import { BottomSheet } from '@/components/BottomSheet'
import { compressImage, compressVideo, downloadDataUrl } from '@/lib/media'

type CopyStatus = 'copied' | 'failed'
const DETAIL_COLUMN = 'w-full max-w-[44rem]'

function LocationCopyRow({ label, value, icon: Icon, status, onCopy, truncate, compact }: {
  label: string
  value: string
  icon: LucideIcon
  status?: CopyStatus
  onCopy: (value: string) => void
  truncate?: boolean
  compact?: boolean
}) {
  const t = useT()
  const feedback = status === 'copied' ? t('locations_copied') : status === 'failed' ? t('locations_copy_failed') : t('locations_copy')

  return (
    <button
      type="button"
      aria-label={`${t('locations_copy')} ${label}`}
      onClick={() => onCopy(value)}
      className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-border bg-bg/60 px-2.5 text-left transition-colors hover:border-accent/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:gap-3 sm:px-3 ${compact ? 'min-h-[3.25rem] py-1.5 sm:min-h-12' : 'min-h-14 py-2'}`}
    >
      <Icon size={15} className="text-text-muted" aria-hidden="true" />
      <span className="min-w-0">
        <span className="block text-[11px] font-medium text-text-muted">{label}</span>
        <span className={`block font-mono text-base text-text sm:text-sm ${truncate ? 'truncate' : '[overflow-wrap:anywhere]'}`}>{value}</span>
      </span>
      <span
        aria-live="polite"
        className={`rounded-md bg-accent/[0.07] px-1.5 py-1 text-[11px] font-medium ${status === 'copied' ? 'text-success' : status === 'failed' ? 'text-danger' : 'text-accent-light'}`}
      >
        {feedback}
      </span>
    </button>
  )
}

export default function AnketaDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const t = useT()
  const {
    anketas, deleteAnketa, assignVkToAnketa, setVkForCity, removeVkFromCity, profile,
    setAppleIdForCity, removeAppleIdFromCity, removeAllAppleIdsFromCities, importAppleIds,
    loadAnketaMedia, addAnketaPhotos, removeAnketaPhoto, setAnketaVideo, removeAnketaVideo,
  } = useStore()
  const [locationLayout, setLocationLayout] = useState<'list' | 'grid'>('list')
  const [copyFeedback, setCopyFeedback] = useState<{ key: string; status: CopyStatus } | null>(null)
  const copyTimer = useRef<number>()
  const copyRequest = useRef(0)
  const copied = copyFeedback?.status === 'copied' ? copyFeedback.key : null
  const [showVkImport, setShowVkImport] = useState(false)
  const [vkRaw, setVkRaw] = useState('')
  const [vkMsg, setVkMsg] = useState('')
  const [manualCityId, setManualCityId] = useState<string | null>(null)
  const [manualVkText, setManualVkText] = useState('')
  const [showPremiumModal, setShowPremiumModal] = useState(false)
  const [selectedCityIdForPremium, setSelectedCityIdForPremium] = useState<string | null>(null)
  const [unlinkStatus, setUnlinkStatus] = useState<'idle' | 'pending' | 'failed'>('idle')
  const [premImportText, setPremImportText] = useState('')
  const [premImportMsg, setPremImportMsg] = useState('')
  const [premAddOpen, setPremAddOpen] = useState(false)
  const [photoViewer, setPhotoViewer] = useState<number | null>(null)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [videoBusy, setVideoBusy] = useState(false)
  const [videoMsg, setVideoMsg] = useState<string | null>(null)
  const photoInputRef = useRef<HTMLInputElement>(null)
  const videoInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (id) loadAnketaMedia(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => () => {
    copyRequest.current++
    window.clearTimeout(copyTimer.current)
  }, [])

  const occupiedAppleEmails = useMemo(() => {
    const emails = new Set<string>()
    anketas.forEach(a => a.cities.forEach(c => { if (c.appleId?.email) emails.add(c.appleId.email) }))
    return emails
  }, [anketas])

  const anketa = anketas.find(a => a.id === id)
  if (!anketa) return <div className="p-8 text-text-muted">{t('not_found')}</div>

  const premiumCity = anketa.cities.find(city => city.id === selectedCityIdForPremium)
  const unlinking = unlinkStatus === 'pending'
  const canConnectPremium = !!premiumCity && !premiumCity.appleId && !unlinking

  const handleAddPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setPhotoBusy(true)
    try {
      const results = await Promise.all(
        Array.from(files).map(f => compressImage(f, 1280, 0.8))
      )
      await addAnketaPhotos(anketa.id, results)
    } catch (e) {
      console.error(e)
    } finally {
      setPhotoBusy(false)
      if (photoInputRef.current) photoInputRef.current.value = ''
    }
  }

  const handleSetVideo = async (file: File | undefined) => {
    if (!file) return
    setVideoBusy(true)
    setVideoMsg(null)
    try {
      const { dataUrl } = await compressVideo(file, 7)
      await setAnketaVideo(anketa.id, dataUrl)
    } catch (e) {
      setVideoMsg(e instanceof Error && e.message === 'VIDEO_TOO_LONG' ? t('video_too_long') : t('video_error'))
    } finally {
      setVideoBusy(false)
      if (videoInputRef.current) videoInputRef.current.value = ''
    }
  }

  const videoSrc = anketa.videos?.[0]

  const copy = async (text: string, key: string) => {
    const request = ++copyRequest.current
    let status: CopyStatus = 'copied'
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      status = 'failed'
    }
    if (request !== copyRequest.current) return
    window.clearTimeout(copyTimer.current)
    setCopyFeedback({ key, status })
    copyTimer.current = window.setTimeout(() => setCopyFeedback(null), 1600)
  }

  const copyStatus = (key: string) => copyFeedback?.key === key ? copyFeedback.status : undefined

  const handleDelete = () => {
    if (confirm(t('delete_anketa_confirm')(anketa.name))) {
      deleteAnketa(anketa.id)
      navigate(`/workers/${anketa.workerId}`)
    }
  }

  const handleVkAssign = async () => {
    const msg = await assignVkToAnketa(anketa.id, vkRaw)
    setVkMsg(msg)
    setVkRaw('')
    setTimeout(() => { setVkMsg(''); setShowVkImport(false) }, 2000)
  }

  const handleManualVk = async (cityId: string) => {
    const lines = manualVkText.trim().split('\n').map(l => l.trim()).filter(Boolean)
    if (lines.length < 2) return
    await setVkForCity(anketa.id, cityId, lines[0], lines[1])
    setManualCityId(null)
    setManualVkText('')
  }

  const openPremiumAccounts = (cityId: string) => {
    setSelectedCityIdForPremium(cityId)
    setUnlinkStatus('idle')
    setShowPremiumModal(true)
  }

  const closePremiumAccounts = () => {
    if (unlinking) return
    setShowPremiumModal(false)
    setSelectedCityIdForPremium(null)
  }

  const handleInstallPremium = async (appleId: AppleIdEntry) => {
    if (!premiumCity || !canConnectPremium || occupiedAppleEmails.has(appleId.email)) return
    await setAppleIdForCity(anketa.id, premiumCity.id, appleId)
    closePremiumAccounts()
  }

  const handleUnlinkAllAppleIds = async () => {
    if (unlinking || !window.confirm(t('subscription_unlink_all_confirm'))) return
    setUnlinkStatus('pending')
    try {
      await removeAllAppleIdsFromCities()
      setUnlinkStatus('idle')
    } catch {
      setUnlinkStatus('failed')
    }
  }

  const handleImportPremium = async () => {
    if (!premImportText.trim()) return
    const count = await importAppleIds(premImportText)
    setPremImportMsg(count > 0 ? t('apple_import_ok')(count) : t('apple_import_fail'))
    if (count > 0) setPremImportText('')
    setTimeout(() => setPremImportMsg(''), 2500)
  }

  const citiesWithVk = anketa.cities.filter(c => c.vk).length
  const isLocationGrid = locationLayout === 'grid'

  return (
    <div className="w-full pb-28 md:px-8 md:pb-8">
      {/* Header */}
      <div className={`mx-auto mb-5 px-4 pt-6 md:px-0 ${DETAIL_COLUMN}`}>
        <div className="flex items-center gap-3 mb-5">
          <button onClick={() => navigate(-1)} className="w-9 h-9 rounded-xl bg-card border border-border flex items-center justify-center text-text-muted hover:text-text hover:border-white/15">
            <ArrowLeft size={18} />
          </button>
          <div className="flex-1" />
          <button onClick={() => navigate(`/anketas/${id}/edit`)} className="w-9 h-9 rounded-xl bg-card border border-border flex items-center justify-center text-text-muted hover:text-text hover:border-white/15">
            <Edit3 size={16} />
          </button>
          <button onClick={handleDelete} className="w-9 h-9 rounded-xl bg-danger/10 border border-danger/20 flex items-center justify-center text-danger">
            <Trash2 size={16} />
          </button>
        </div>

        {/* Avatar + info */}
        <div className="flex items-center gap-4 mb-1">
          <div className="w-16 h-16 rounded-2xl bg-accent-glow border border-accent/20 flex items-center justify-center">
            <span className="text-2xl font-bold gradient-text">{anketa.name.charAt(0)}</span>
          </div>
          <div>
            <div className="flex items-center gap-1">
              <button onClick={() => copy(anketa.name, 'name')} className="text-left">
                <h2 className="design-heading text-xl font-bold text-text break-words">
                  {anketa.name}
                  {copied === 'name' && <span className="text-xs text-success ml-1">✓</span>}
                </h2>
              </button>
              {anketa.age && (
                <>
                  <span className="text-text-muted text-xl">,</span>
                  <button onClick={() => copy(String(anketa.age), 'age')}>
                    <h2 className="design-heading text-xl font-bold text-text break-words">
                      {anketa.age}
                      {copied === 'age' && <span className="text-xs text-success ml-1">✓</span>}
                    </h2>
                  </button>
                </>
              )}
            </div>
            {anketa.telegram && (
              <button onClick={() => copy(anketa.telegram!, 'tg')} className="text-accent-light text-sm font-mono mt-0.5">
                {anketa.telegram} {copied === 'tg' ? '✓' : ''}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center gap-4 px-4 md:px-0">
        {/* VK assign button */}
        <button
          onClick={() => setShowVkImport(true)}
          className={`flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 ${DETAIL_COLUMN}`}
        >
          <div className="flex items-center gap-2.5">
            <ClipboardList size={16} className="text-accent-light" />
            <span className="text-sm font-medium text-text">{t('assign_vk')}</span>
          </div>
          <span className="text-xs text-text-muted bg-bg px-2 py-1 rounded-lg">
            {citiesWithVk}/{anketa.cities.length}
          </span>
        </button>

        {/* Cities */}
        {anketa.cities.length > 0 && (
          <section className={`${DETAIL_COLUMN} ${isLocationGrid ? 'lg:max-w-none' : ''}`}>
            <div className="mb-3 flex items-center justify-between gap-3 px-1">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">{t('cities_header')}</h3>
              <div role="group" aria-label={t('cities_header')} className="hidden items-center gap-1 rounded-xl border border-border bg-card p-1 lg:inline-flex">
                <button
                  type="button"
                  aria-pressed={locationLayout === 'list'}
                  onClick={() => setLocationLayout('list')}
                  className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${locationLayout === 'list' ? 'bg-accent text-bg' : 'text-text-muted hover:text-text'}`}
                >
                  <LayoutList size={14} aria-hidden="true" />
                  {t('locations_list')}
                </button>
                <button
                  type="button"
                  aria-pressed={isLocationGrid}
                  onClick={() => setLocationLayout('grid')}
                  className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${isLocationGrid ? 'bg-accent text-bg' : 'text-text-muted hover:text-text'}`}
                >
                  <LayoutGrid size={14} aria-hidden="true" />
                  {t('locations_grid')}
                </button>
              </div>
            </div>
            <div className={`grid gap-3 ${isLocationGrid ? 'lg:auto-rows-fr lg:grid-cols-[repeat(auto-fit,minmax(23rem,1fr))]' : ''}`}>
              {anketa.cities.map(city => {
                const { vk, appleId } = city
                const blocked = city.status === 'blocked'
                return (
                  <article key={city.id} className={`min-w-0 overflow-hidden rounded-[20px] border border-border bg-card ${isLocationGrid ? 'lg:flex lg:flex-col' : ''}`}>
                    <button
                      type="button"
                      title={city.city}
                      onClick={() => copy(city.city, `city-${city.id}`)}
                      className={`grid min-h-16 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2.5 border-b border-border bg-accent/[0.045] px-3 py-3 text-left transition-colors hover:bg-accent/[0.08] sm:px-4 ${isLocationGrid ? 'lg:h-[4.375rem] lg:shrink-0 lg:items-center' : ''}`}
                    >
                      <span className="grid size-9 place-items-center rounded-xl border border-accent/15 bg-accent/[0.08] text-accent-light">
                        <MapPin size={17} aria-hidden="true" />
                      </span>
                      <span className={`min-w-0 pt-1.5 text-base font-semibold leading-snug text-text [overflow-wrap:anywhere] ${isLocationGrid ? 'lg:line-clamp-2 lg:pt-0' : ''}`}>
                        {city.city}
                      </span>
                      <span className={`flex items-center pt-2.5 ${isLocationGrid ? 'lg:pt-0' : ''}`} aria-hidden="true">
                        {copied === `city-${city.id}` ? (
                          <Check size={16} className="text-success" />
                        ) : blocked ? (
                          <WifiOff size={15} className="text-danger" />
                        ) : (
                          <Wifi size={15} className="text-success" />
                        )}
                      </span>
                    </button>

                    <div className={`grid gap-3 p-3 sm:p-4 ${isLocationGrid ? 'lg:flex lg:flex-1 lg:flex-col' : ''}`}>
                      <section className="min-w-0 rounded-2xl border border-border bg-black/20 p-2.5 sm:p-3">
                        <h4 className="mb-2 flex items-center gap-2 px-0.5 text-xs font-semibold text-text">
                          <Link2 size={14} className="text-text-muted" aria-hidden="true" />
                          {t('locations_linked_data')}
                        </h4>
                        {vk ? (
                          <>
                            <div className="grid gap-2">
                              <LocationCopyRow
                                label={t('locations_login')} value={vk.login} icon={Phone}
                                status={copyStatus(`login-${city.id}`)} onCopy={value => copy(value, `login-${city.id}`)}
                              />
                              <LocationCopyRow
                                label={t('apple_password')} value={vk.password} icon={Key}
                                status={copyStatus(`pass-${city.id}`)} onCopy={value => copy(value, `pass-${city.id}`)}
                              />
                              {vk.userAgent && (
                                <LocationCopyRow
                                  label="User agent" value={vk.userAgent} icon={Monitor} truncate
                                  status={copyStatus(`ua-${city.id}`)} onCopy={value => copy(value, `ua-${city.id}`)}
                                />
                              )}
                            </div>
                            <div className="mt-1 flex justify-end">
                              <button
                                type="button"
                                onClick={() => removeVkFromCity(anketa.id, city.id)}
                                className="min-h-11 px-2 text-xs text-danger hover:text-red-300"
                              >
                                {t('vk_detach')}
                              </button>
                            </div>
                          </>
                        ) : manualCityId === city.id ? (
                          <div className="grid gap-2">
                            <textarea
                              autoFocus
                              value={manualVkText}
                              onChange={e => setManualVkText(e.target.value)}
                              placeholder={`${t('locations_login')}\n${t('apple_password')}`}
                              rows={2}
                              className="w-full resize-none rounded-xl border border-border bg-bg px-3 py-2 font-mono text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleManualVk(city.id)}
                                disabled={manualVkText.trim().split('\n').filter(line => line.trim()).length < 2}
                                className="min-h-11 flex-1 rounded-xl bg-accent py-2 text-xs font-semibold text-bg disabled:opacity-40"
                              >
                                {t('vk_attach_btn')}
                              </button>
                              <button
                                type="button"
                                onClick={() => { setManualCityId(null); setManualVkText('') }}
                                className="min-h-11 px-2.5 text-xs text-text-muted"
                              >
                                {t('cancel')}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-x-2">
                            <span className="text-xs text-text-muted">{t('vk_not_assigned')}</span>
                            <button
                              type="button"
                              onClick={() => { setManualCityId(city.id); setManualVkText('') }}
                              className="min-h-11 text-xs font-medium text-accent-light"
                            >
                              {t('vk_manual')}
                            </button>
                          </div>
                        )}
                      </section>

                      <section className={`min-w-0 rounded-2xl border border-accent/15 bg-accent/[0.035] p-2.5 ${isLocationGrid ? 'lg:mt-auto' : ''}`}>
                        {appleId ? (
                          <>
                            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2">
                              <h4 className="flex items-center gap-2 px-0.5 text-xs font-semibold text-accent-light">
                                <Gift size={14} aria-hidden="true" />
                                {t('subscription_attached')}
                              </h4>
                              <button
                                type="button"
                                onClick={() => openPremiumAccounts(city.id)}
                                className="min-h-10 rounded-lg px-2 text-xs font-medium text-text-muted hover:text-accent-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                              >
                                {t('subscription_accounts')}
                              </button>
                            </div>
                            <div className="grid gap-1.5">
                              <LocationCopyRow
                                label="Email" value={appleId.email} icon={Mail} compact
                                status={copyStatus(`be-${city.id}`)} onCopy={value => copy(value, `be-${city.id}`)}
                              />
                              <LocationCopyRow
                                label={t('apple_password')} value={appleId.password} icon={Key} compact
                                status={copyStatus(`bp-${city.id}`)} onCopy={value => copy(value, `bp-${city.id}`)}
                              />
                              {appleId.mailPassword && (
                                <LocationCopyRow
                                  label={t('subscription_mail_password')} value={appleId.mailPassword} icon={Mail} compact
                                  status={copyStatus(`bmp-${city.id}`)} onCopy={value => copy(value, `bmp-${city.id}`)}
                                />
                              )}
                            </div>
                            <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
                              {appleId.smsLink && (
                                <a
                                  href={appleId.smsLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-3 py-1.5 text-center text-xs font-semibold text-bg transition-colors hover:bg-accent-light sm:min-h-10"
                                >
                                  <Link2 size={14} aria-hidden="true" />
                                  {t('subscription_code')}
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => removeAppleIdFromCity(anketa.id, city.id)}
                                className="min-h-11 rounded-xl px-2 text-xs text-danger hover:text-red-300 sm:min-h-10"
                              >
                                {t('subscription_remove')}
                              </button>
                            </div>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openPremiumAccounts(city.id)}
                            className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-medium text-accent-light ${isLocationGrid ? 'lg:min-h-10' : ''}`}
                          >
                            <Gift size={14} aria-hidden="true" />
                            {t('subscription_add')}
                          </button>
                        )}
                      </section>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        )}

        {/* Birth dates */}
        {anketa.birthDates.length > 0 && (
          <div className={DETAIL_COLUMN}>
            <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-3 px-1">{t('dates_header')}</h3>
            <div className="bg-card border border-border rounded-2xl p-4 flex flex-wrap gap-2">
              {anketa.birthDates.map(d => (
                <button
                  key={d}
                  onClick={() => copy(d, `date-${d}`)}
                  className="flex items-center gap-1.5 bg-bg text-text text-sm px-3 py-1.5 rounded-xl font-mono active:scale-95 transition-transform"
                >
                  <Calendar size={12} className="text-text-muted" />
                  {d}
                  {copied === `date-${d}` && <span className="text-success text-xs">✓</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Notes */}
        {anketa.notes && (
          <div className={DETAIL_COLUMN}>
            <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-3 px-1">{t('notes_header')}</h3>
            <div className="bg-card border border-border rounded-2xl p-4">
              <p className="text-text text-sm whitespace-pre-wrap">{anketa.notes}</p>
            </div>
          </div>
        )}

        {/* Photos */}
        <div className={DETAIL_COLUMN}>
          <div className="flex items-center justify-between mb-3 px-1">
            <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider">{t('photos_header')}</h3>
            {anketa.photos.length > 0 && (
              <span className="text-xs text-text-muted">{anketa.photos.length}</span>
            )}
          </div>

          {anketa.photos.length > 0 && (
            <div className="grid grid-cols-3 gap-2 mb-3">
              {anketa.photos.map((p, i) => (
                <button
                  key={i}
                  onClick={() => setPhotoViewer(i)}
                  className="aspect-square rounded-2xl overflow-hidden bg-card border border-border active:scale-[0.97] transition-transform"
                >
                  <img src={p} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={e => handleAddPhotos(e.target.files)}
          />
          <button
            onClick={() => photoInputRef.current?.click()}
            disabled={photoBusy}
            className="w-full flex items-center justify-center gap-2 border border-dashed border-border rounded-2xl py-3 text-text-muted text-sm hover:border-accent hover:text-accent transition-colors disabled:opacity-40"
          >
            {photoBusy ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}
            {t('photos_add')}
          </button>
        </div>

        {/* Verification video */}
        <div className={DETAIL_COLUMN}>
          <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-3 px-1">{t('video_header')}</h3>

          {videoSrc ? (
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <video src={videoSrc} controls className="w-full aspect-video bg-black/40" />
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-xs text-text-muted flex items-center gap-1.5">
                  <Video size={13} className="text-accent-light" />
                  {t('video_uploaded')}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => downloadDataUrl(videoSrc, `video-${anketa.name}.webm`)}
                    className="flex items-center gap-1.5 text-xs font-semibold text-accent-light px-3 py-1.5 rounded-xl bg-accent/10 border border-accent/20"
                  >
                    <Download size={12} />
                    {t('photo_download')}
                  </button>
                  <button
                    onClick={() => removeAnketaVideo(anketa.id)}
                    className="flex items-center gap-1.5 text-xs font-semibold text-danger px-3 py-1.5 rounded-xl bg-danger/10 border border-danger/20"
                  >
                    <Trash size={12} />
                    {t('video_delete')}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {videoMsg && (
                <div className="bg-danger/10 border border-danger/20 rounded-xl px-4 py-2.5 text-danger text-sm text-center">
                  {videoMsg}
                </div>
              )}
              <input
                ref={videoInputRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={e => handleSetVideo(e.target.files?.[0])}
              />
              <button
                onClick={() => videoInputRef.current?.click()}
                disabled={videoBusy}
                className="w-full flex items-center justify-center gap-2 border border-dashed border-border rounded-2xl py-3 text-text-muted text-sm hover:border-accent hover:text-accent transition-colors disabled:opacity-40"
              >
                {videoBusy ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
                {t('video_add')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* VK Import sheet */}
      <BottomSheet
        open={showVkImport}
        onClose={() => setShowVkImport(false)}
        title={t('vk_attach_title')}
        footer={
          <button
            onClick={handleVkAssign}
            disabled={!vkRaw.trim()}
            className="w-full btn-gradient rounded-2xl py-3.5 font-semibold disabled:opacity-40 shadow-glow"
          >
            {t('vk_assign_random')}
          </button>
        }
      >
        <p className="text-text-muted text-sm mb-4 break-anywhere">
          {t('vk_format_hint')} <span className="font-mono text-xs bg-bg px-1.5 py-0.5 rounded">ID:password:token:useragent</span> — one per line
        </p>
        <textarea
          autoFocus
          value={vkRaw}
          onChange={e => setVkRaw(e.target.value)}
          placeholder={`66639968974:Sjn6OKVGkuNK2F:...\n66835193214:9iZwO4bbAPfq6U:...`}
          rows={6}
          className="w-full glass-light rounded-2xl px-4 py-3 text-text text-xs placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors resize-none font-mono"
        />
        {vkMsg && (
          <div className="bg-success/10 border border-success/20 rounded-xl px-4 py-2.5 mt-3 text-success text-sm text-center">
            {vkMsg}
          </div>
        )}
      </BottomSheet>

      {/* Photo lightbox */}
      {photoViewer !== null && anketa.photos[photoViewer] && (
        <PhotoLightbox
          photos={anketa.photos}
          index={photoViewer}
          onClose={() => setPhotoViewer(null)}
          onDelete={idx => removeAnketaPhoto(anketa.id, idx)}
        />
      )}

      {/* Premium Apple ID selection sheet */}
      <BottomSheet
        open={showPremiumModal}
        onClose={closePremiumAccounts}
        title={t('subscription_accounts')}
      >
        <p className="text-text-muted text-xs mb-3">Tap an email/password to copy. In-use ones are greyed out.</p>

        <div className="mb-3 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setPremAddOpen(o => !o)}
            className="flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-accent/30 bg-accent/15 px-3 py-2.5 text-xs font-semibold text-accent-light"
          >
            <Plus size={13} aria-hidden="true" />
            {premAddOpen ? 'Hide' : 'Add / import accounts'}
          </button>
          <button
            type="button"
            onClick={handleUnlinkAllAppleIds}
            disabled={unlinking}
            className="flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs font-semibold text-danger transition-colors hover:bg-danger/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-danger disabled:opacity-50"
          >
            {unlinking ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <Unlink size={13} aria-hidden="true" />}
            {t(unlinking ? 'subscription_unlinking_all' : 'subscription_unlink_all')}
          </button>
        </div>
        {unlinkStatus === 'failed' && (
          <p role="alert" className="mb-3 text-xs text-danger">{t('subscription_unlink_all_failed')}</p>
        )}
        {premAddOpen && (
          <div className="mb-3 space-y-2">
            <textarea
              autoFocus
              value={premImportText}
              onChange={e => setPremImportText(e.target.value)}
              placeholder={'Paste list:\nEmail: ...\nPassword: ...\nMail password: ...\nGet code link: https://...'}
              rows={4}
              className="w-full bg-card border border-border rounded-2xl px-3 py-2 text-xs text-text placeholder:text-text-muted focus:outline-none focus:border-accent resize-none font-mono"
            />
            {premImportMsg && <p className="text-[11px] text-success px-1">{premImportMsg}</p>}
            <button
              onClick={handleImportPremium}
              disabled={!premImportText.trim()}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-2xl text-xs font-semibold bg-accent text-bg disabled:opacity-40"
            >
              <Import size={13} />
              Import to list
            </button>
          </div>
        )}

        {/* No nested scroller — the sheet itself scrolls. A scroll box inside a
            draggable sheet swallows the touch gesture and traps the finger. */}
        <div className="flex flex-col gap-2">
          {(profile.appleIds ?? []).length === 0 ? (
            <p className="text-text-muted text-sm text-center py-4">The list is empty. Add accounts above.</p>
          ) : (
            (profile.appleIds ?? []).map(appleId => {
              const occupied = occupiedAppleEmails.has(appleId.email)
              const canConnect = canConnectPremium && !occupied
              return (
                <div
                  key={appleId.email}
                  className={`rounded-2xl p-3 border transition-colors ${occupied ? 'bg-black/20 border-border opacity-60' : 'bg-card border-border'}`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded flex-shrink-0 ${occupied ? 'bg-white/10 text-text-muted' : 'bg-accent/15 text-accent-light'}`}>
                        {occupied ? 'In use' : 'Available'}
                      </span>
                      <span className="text-xs font-mono text-text truncate">{appleId.email}</span>
                    </div>
                    <button
                      onClick={() => handleInstallPremium(appleId)}
                      disabled={!canConnect}
                      className={`flex-shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-opacity ${canConnect ? 'bg-accent text-bg' : 'opacity-40'}`}
                    >
                      <ArrowRight size={12} />
                      Connect
                    </button>
                  </div>

                  {/* `max-w-full` + `break-anywhere`: a long email must wrap inside
                      the pill rather than push the card past the phone's width. */}
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={() => copy(appleId.email, `a-${appleId.email}`)}
                      className="flex max-w-full items-center gap-1 px-2 py-1 rounded-lg bg-bg border border-border text-[10px] font-mono text-text text-left break-anywhere"
                    >
                      <Copy size={11} className="flex-shrink-0" /> {appleId.email}
                      {copied === `a-${appleId.email}` && <span className="text-success">✓</span>}
                    </button>
                    <button
                      onClick={() => copy(appleId.password, `ap-${appleId.email}`)}
                      className="flex max-w-full items-center gap-1 px-2 py-1 rounded-lg bg-bg border border-border text-[10px] font-mono text-text-muted text-left break-anywhere"
                    >
                      <Key size={11} className="flex-shrink-0" /> {appleId.password}
                      {copied === `ap-${appleId.email}` && <span className="text-success">✓</span>}
                    </button>
                    {appleId.mailPassword && (
                      <button
                        onClick={() => copy(appleId.mailPassword!, `amp-${appleId.email}`)}
                        className="flex max-w-full items-center gap-1 px-2 py-1 rounded-lg bg-bg border border-border text-[10px] font-mono text-text-muted text-left break-anywhere"
                      >
                        <Mail size={11} className="flex-shrink-0" /> {appleId.mailPassword}
                        {copied === `amp-${appleId.email}` && <span className="text-success">✓</span>}
                      </button>
                    )}
                    {appleId.smsLink && (
                      <a
                        href={appleId.smsLink}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-accent/10 border border-accent/20 text-[10px] font-medium text-accent-light"
                      >
                        <Link2 size={11} /> Get code
                      </a>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>
      </BottomSheet>
    </div>
  )
}
