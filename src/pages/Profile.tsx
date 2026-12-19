import { allocateGoals } from '@/lib/goalProgress'
import { useState, useEffect, useRef, useMemo } from 'react'
import { Plus, Target, Trash2, Copy, Key, Mail, Link2, Import } from 'lucide-react'
import { useStore } from '@/store'
import { ProfileCardPanel, ProfileOverview, type ProfileIncome } from '@/components/ProfilePanels'
import { GoalShowcaseCard } from '@/components/GoalShowcaseCard'
import { BottomSheet } from '@/components/BottomSheet'
import { SegmentedControl } from '@/components/SegmentedControl'
import { WorkspacePageHeading } from '@/components/WorkspaceNavigation'
import { rubToUsd, usdToUah, fmtUsd, getLevelInfo } from '@/types'
import { useT } from '@/i18n'
import { localDayKey, startOf } from '@/lib/dates'

const CONFETTI_COLORS = ['#e5dccb', '#f5efe2', '#E5C878', '#F0647A', '#ffffff', '#faf6ed']

function Confetti({ active }: { active: boolean }) {
  const particles = useRef(
    Array.from({ length: 48 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      delay: Math.random() * 0.6,
      duration: 1.2 + Math.random() * 1.2,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      size: 4 + Math.random() * 6,
      isCircle: Math.random() > 0.5,
    }))
  ).current

  if (!active) return null
  return (
    <div className="fixed inset-0 pointer-events-none z-[200] overflow-hidden">
      {particles.map(p => (
        <div
          key={p.id}
          className={p.isCircle ? 'absolute rounded-full' : 'absolute rounded-sm'}
          style={{
            left: `${p.left}%`,
            top: 0,
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
            animation: `confettiFall ${p.duration}s ${p.delay}s ease-in forwards`,
          }}
        />
      ))}
    </div>
  )
}

const GOAL_EMOJIS = ['📱', '💻', '🚗', '✈️', '👟', '⌚', '🏠', '🎮', '💎', '🔥']
const GOAL_COLORS = ['#7c5cfc', '#22d3a5', '#fbbf24', '#ff5f7e', '#60a5fa', '#f472b6']

export default function Profile({ dark, setDark }: { dark: boolean; setDark: (dark: boolean, button: HTMLElement) => void }) {
  const t = useT()
  const [section, setSection] = useState<'overview' | 'balance' | 'goals'>('overview')
  const { profile, profits, anketas, addGoal, deleteGoal, updateSettings, addAppleId, importAppleIds, removeAppleId, setOpenedGoalId } = useStore()
  const { rubToUsd: r2u, usdToUah: u2ua } = profile.settings

  const [showAddGoal, setShowAddGoal] = useState(false)
  const [goalTitle, setGoalTitle] = useState('')
  const [goalAmount, setGoalAmount] = useState('')
  const [goalEmoji, setGoalEmoji] = useState('📱')
  const [goalColor, setGoalColor] = useState('#7c5cfc')
  const [goalImageUrl, setGoalImageUrl] = useState('')
  const [goalImagePos, setGoalImagePos] = useState('center top')
  const [goalDesc, setGoalDesc] = useState('')
  const [showSettings, setShowSettings] = useState(false)
  const [rubRate, setRubRate] = useState(String(r2u))
  const [uahRate, setUahRate] = useState(String(u2ua))
  const [showConfetti, setShowConfetti] = useState(false)
  const previousCompleted = useRef<Set<string> | null>(null)
  const [savingRates, setSavingRates] = useState(false)
  const [rateError, setRateError] = useState<'rub' | 'uah' | 'save' | null>(null)
  const rubInput = useRef<HTMLInputElement>(null)
  const uahInput = useRef<HTMLInputElement>(null)
  const [newAppleEmail, setNewAppleEmail] = useState('')
  const [newApplePassword, setNewApplePassword] = useState('')
  const [appleImportText, setAppleImportText] = useState('')
  const [appleImportMsg, setAppleImportMsg] = useState('')
  const [copied, setCopied] = useState<string | null>(null)

  const copy = (text: string, key: string) => {
    navigator.clipboard.writeText(text)
    setCopied(key)
    setTimeout(() => setCopied(null), 1500)
  }

  // Emails currently bound to some city — these accounts are "busy"
  const occupiedEmails = useMemo(() => {
    const set = new Set<string>()
    anketas.forEach(a => a.cities.forEach(c => { if (c.appleId?.email) set.add(c.appleId.email) }))
    return set
  }, [anketas])

  const today = +startOf('day')
  const monthStart = +startOf('month')
  const income = useMemo<ProfileIncome>(() => {
    const dailyRub = new Map<string, number>()
    let totalRub = 0
    let todayRub = 0
    let monthRub = 0
    let monthCount = 0
    for (const profit of profits) {
      const date = new Date(profit.createdAt)
      totalRub += profit.myShare
      if (!Number.isFinite(date.getTime())) continue
      if (+date >= today) todayRub += profit.myShare
      if (+date >= monthStart) {
        monthRub += profit.myShare
        monthCount += 1
      }
      const key = localDayKey(date)
      dailyRub.set(key, (dailyRub.get(key) ?? 0) + profit.myShare)
    }

    const totalUsd = rubToUsd(totalRub, r2u)
    return {
      totalUsd,
      totalUah: usdToUah(totalUsd, u2ua),
      todayUsd: rubToUsd(todayRub, r2u),
      monthUsd: rubToUsd(monthRub, r2u),
      monthCount,
      daily: Array.from({ length: 7 }, (_, index) => {
        const day = new Date(today)
        day.setDate(day.getDate() + index - 6)
        return rubToUsd(dailyRub.get(localDayKey(day)) ?? 0, r2u)
      }),
    }
  }, [profits, today, monthStart, r2u, u2ua])
  const { totalUsd } = income
  const queue = useMemo(() => allocateGoals(profile.goals, totalUsd), [profile.goals, totalUsd])
  const levelInfo = getLevelInfo(income.totalUah)

  useEffect(() => {
    const before = previousCompleted.current
    const completed = new Set(queue.filter(item => item.reached).map(item => item.goal.id))
    previousCompleted.current = completed
    if (before && [...completed].some(id => !before.has(id))
      && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) setShowConfetti(true)
  }, [queue])

  useEffect(() => {
    if (!showConfetti) return
    const timeout = setTimeout(() => setShowConfetti(false), 2400)
    return () => clearTimeout(timeout)
  }, [showConfetti])

  const handleAddGoal = () => {
    const target = Number(goalAmount.replace(',', '.'))
    if (!goalTitle.trim() || !Number.isSafeInteger(Math.round(target * 100)) || target < 0.01) return
    addGoal({ title: goalTitle.trim(), emoji: goalEmoji, targetAmount: target, savedAmount: 0, color: goalColor, imageUrl: goalImageUrl.trim() || undefined, imagePosition: goalImageUrl.trim() ? goalImagePos : undefined, description: goalDesc.trim() || undefined })
    setGoalTitle(''); setGoalAmount(''); setGoalImageUrl(''); setGoalImagePos('center 40%'); setGoalDesc(''); setShowAddGoal(false)
  }

  const openRates = () => {
    setRubRate(String(r2u))
    setUahRate(String(u2ua))
    setRateError(null)
    setShowSettings(true)
  }

  const handleSaveSettings = async () => {
    if (savingRates) return
    const r = Number(rubRate)
    const u = Number(uahRate)
    const invalidRub = !Number.isFinite(r) || r <= 0
    if (invalidRub || !Number.isFinite(u) || u <= 0) {
      setRateError(invalidRub ? 'rub' : 'uah')
      const field = invalidRub ? rubInput : uahInput
      field.current?.focus()
      return
    }
    setSavingRates(true)
    setRateError(null)
    try {
      if (await updateSettings({ rubToUsd: r, usdToUah: u })) setShowSettings(false)
      else setRateError('save')
    } catch {
      setRateError('save')
    } finally {
      setSavingRates(false)
    }
  }

  const handleAddAppleId = async () => {
    if (!newAppleEmail.trim() || !newApplePassword.trim()) return
    await addAppleId({ email: newAppleEmail.trim(), password: newApplePassword.trim() })
    setNewAppleEmail('')
    setNewApplePassword('')
  }

  const handleImportAppleIds = async () => {
    if (!appleImportText.trim()) return
    const count = await importAppleIds(appleImportText)
    setAppleImportMsg(count > 0 ? t('apple_import_ok')(count) : t('apple_import_fail'))
    if (count > 0) setAppleImportText('')
    setTimeout(() => setAppleImportMsg(''), 2500)
  }

  return (
    <div className="design-wide pb-28 md:pb-9">
      <Confetti active={showConfetti} />
      <WorkspacePageHeading title={t('nav_profile')} status={fmtUsd(totalUsd)} />
      <SegmentedControl value={section} onChange={setSection} label={t('nav_profile')} options={[
        { value: 'overview', label: t('profile_nav_overview') },
        { value: 'balance', label: t('card_tab') },
        { value: 'goals', label: t('goals_header') },
      ]} />

      {section === 'overview' && (
        <ProfileOverview profile={profile} income={income} operationCount={profits.length} levelInfo={levelInfo}
          dark={dark} setDark={setDark} onOpenCard={() => setSection('balance')}
          onEditRates={openRates} onOpenGoal={setOpenedGoalId} />
      )}

      {section === 'balance' && (
        <ProfileCardPanel income={income} profits={profits} rubRate={r2u} uahRate={u2ua} />
      )}

      {section === 'goals' && (
        <section className="dashboard-panel profile-sections">
          <header className="dashboard-panel-head">
            <h2><Target size={15} aria-hidden="true" />{t('goals_header')}</h2>
            <div className="dashboard-panel-actions">
              <button type="button" onClick={() => setShowAddGoal(true)} className="workspace-button workspace-button-primary">
                <Plus size={15} aria-hidden="true" />{t('goals_add')}
              </button>
            </div>
          </header>
          {profile.goals.length === 0 ? (
            <p className="worker-directory-empty">{t('goals_empty')}</p>
          ) : (
            <div>
              <p className="mb-4 text-sm text-text-muted">{t('dashboard_goal_hint')}</p>
              <div className="profile-goal-grid">
                {queue.map(item => (
                  <GoalShowcaseCard
                    key={item.goal.id}
                    item={item}
                    onDelete={deleteGoal}
                    onOpen={() => setOpenedGoalId(item.goal.id)}
                  />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Add goal sheet */}
      <BottomSheet
        open={showAddGoal}
        onClose={() => setShowAddGoal(false)}
        title={t('new_goal')}
        centerOnDesktop
        footer={
          <button onClick={handleAddGoal} disabled={!goalTitle.trim() || !(Number(goalAmount.replace(',', '.')) >= 0.01)} className="w-full btn-gradient rounded-2xl py-3.5 font-semibold disabled:opacity-40 shadow-glow">{t('goal_add_btn')}</button>
        }
      >
        <div className="flex flex-col gap-4">
          {/* Grid, not wrap — ten 40px pills plus gaps overflow a 360px sheet
              and reflow into a ragged second row. */}
          <div className="grid grid-cols-5 gap-2">
            {GOAL_EMOJIS.map(e => (
              <button key={e} onClick={() => setGoalEmoji(e)} className={`h-11 rounded-xl text-xl flex items-center justify-center transition-all ${goalEmoji === e ? 'bg-accent-glow border border-accent/40 scale-105' : 'bg-card border border-border'}`}>{e}</button>
            ))}
          </div>
          <input type="text" value={goalTitle} onChange={e => setGoalTitle(e.target.value)} placeholder={t('goal_name_placeholder')} className="w-full bg-card border border-border rounded-2xl px-4 py-3 text-text placeholder:text-text-muted focus:outline-none focus:border-accent" />
          <input type="text" value={goalDesc} onChange={e => setGoalDesc(e.target.value)} placeholder={t('goal_desc_placeholder')} className="w-full bg-card border border-border rounded-2xl px-4 py-3 text-text placeholder:text-text-muted focus:outline-none focus:border-accent text-sm" />
          <input type="url" value={goalImageUrl} onChange={e => setGoalImageUrl(e.target.value)} placeholder={t('goal_image_placeholder')} className="w-full bg-card border border-border rounded-2xl px-4 py-3 text-text placeholder:text-text-muted focus:outline-none focus:border-accent text-sm" />
          {goalImageUrl.trim() && (
            <div>
              <p className="text-xs text-text-muted mb-2">{t('goal_photo_focus')}</p>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  'left top',    'center top',    'right top',
                  'left center', 'center center', 'right center',
                  'left bottom', 'center bottom', 'right bottom',
                ].map(val => {
                  const icons: Record<string, string> = {
                    'left top': '↖', 'center top': '↑', 'right top': '↗',
                    'left center': '←', 'center center': '·', 'right center': '→',
                    'left bottom': '↙', 'center bottom': '↓', 'right bottom': '↘',
                  }
                  return (
                    <button key={val} onClick={() => setGoalImagePos(val)}
                      className={`py-2.5 rounded-xl text-base font-bold transition-all ${goalImagePos === val ? 'btn-gradient' : 'glass-light text-text-muted hover:text-text'}`}>
                      {icons[val]}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
          <div className="relative">
            <input type="number" inputMode="decimal" value={goalAmount} onChange={e => setGoalAmount(e.target.value)} placeholder={t('goal_amount_placeholder')} className="w-full bg-card border border-border rounded-2xl px-4 py-3 text-text placeholder:text-text-muted focus:outline-none focus:border-accent pr-8" />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-text-muted">$</span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {GOAL_COLORS.map(c => (
              <button key={c} onClick={() => setGoalColor(c)} className={`w-9 h-9 rounded-full transition-all ${goalColor === c ? 'scale-110 ring-2 ring-white/40' : ''}`} style={{ backgroundColor: c }} />
            ))}
          </div>
        </div>
      </BottomSheet>

      {/* Settings sheet */}
      <BottomSheet
        open={showSettings}
        onClose={() => { if (!savingRates) setShowSettings(false) }}
        title={t('settings_title')}
        footer={
          <>
            {rateError === 'save' && <p role="alert" className="mb-2 text-sm text-danger">{t('rate_failed')}</p>}
            <button disabled={savingRates} aria-busy={savingRates} onClick={handleSaveSettings} className="w-full btn-gradient rounded-2xl py-3.5 font-semibold shadow-glow">{savingRates ? t('loading') : t('settings_save')}</button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="rub_usd" className="text-xs text-text-muted mb-2 block">{t('settings_rub_usd')}</label>
            <input ref={rubInput} id="rub_usd" aria-label={t('settings_rub_usd')} aria-invalid={rateError === 'rub'} disabled={savingRates} step="any" type="number" inputMode="decimal" value={rubRate} onChange={e => { setRateError(null); setRubRate(e.target.value) }} className="w-full bg-card border border-border rounded-2xl px-4 py-3 text-text focus:outline-none focus:border-accent" />
            {rateError === 'rub' && <p role="alert" className="mt-2 text-sm text-danger">{t('positive_rate')}</p>}
          </div>
          <div>
            <label htmlFor="usd_uah" className="text-xs text-text-muted mb-2 block">{t('settings_usd_uah')}</label>
            <input ref={uahInput} id="usd_uah" aria-label={t('settings_usd_uah')} aria-invalid={rateError === 'uah'} disabled={savingRates} step="any" type="number" inputMode="decimal" value={uahRate} onChange={e => { setRateError(null); setUahRate(e.target.value) }} className="w-full bg-card border border-border rounded-2xl px-4 py-3 text-text focus:outline-none focus:border-accent" />
            {rateError === 'uah' && <p role="alert" className="mt-2 text-sm text-danger">{t('positive_rate')}</p>}
          </div>

          {/* Apple ID Management */}
          <div>
            <label className="text-xs text-text-muted mb-2 block">{t('apple_title')}</label>
            {/* No inner scroll box: a nested scroller inside a draggable sheet
                traps the touch gesture. The sheet itself is the one scroller. */}
            <div className="bg-card border border-border rounded-2xl p-3 mb-3">
              {(profile.appleIds ?? []).length === 0 ? (
                <p className="text-xs text-text-muted text-center py-2">{t('apple_empty')}</p>
              ) : (
                <div className="space-y-2">
                  {(profile.appleIds ?? []).map(appleId => {
                    const occupied = occupiedEmails.has(appleId.email)
                    return (
                      <div key={appleId.email} className={`rounded-xl p-2 ${occupied ? 'bg-black/20 opacity-60' : 'bg-bg'}`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${occupied ? 'bg-white/10 text-text-muted' : 'bg-accent/15 text-accent-light'}`}>
                                {occupied ? t('apple_busy') : t('apple_free')}
                              </span>
                              <span className="text-[10px] text-text-muted truncate">{occupied ? t('apple_bound_city') : t('apple_available')}</span>
                            </div>
                            <p className="text-xs font-mono text-text mt-1 truncate" title={appleId.email}>{appleId.email}</p>
                          </div>
                          <button
                            onClick={() => removeAppleId(appleId.email)}
                            aria-label="Remove"
                            className="flex-shrink-0 w-9 h-9 -mr-1 rounded-lg flex items-center justify-center text-text-muted hover:text-danger transition-colors"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>

                        {/* Copy / open actions */}
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          <button
                            onClick={() => copy(appleId.email, `a-${appleId.email}`)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-card border border-border text-[10px] font-medium text-text-muted hover:text-text"
                          >
                            <Copy size={11} /> Email
                            {copied === `a-${appleId.email}` && <span className="text-success">✓</span>}
                          </button>
                          <button
                            onClick={() => copy(appleId.password, `ap-${appleId.email}`)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-card border border-border text-[10px] font-medium text-text-muted hover:text-text"
                          >
                            <Key size={11} /> {t('apple_password')}
                            {copied === `ap-${appleId.email}` && <span className="text-success">✓</span>}
                          </button>
                          {appleId.mailPassword && (
                            <button
                              onClick={() => copy(appleId.mailPassword!, `amp-${appleId.email}`)}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-card border border-border text-[10px] font-medium text-text-muted hover:text-text"
                            >
                              <Mail size={11} /> {t('apple_mail')}
                              {copied === `amp-${appleId.email}` && <span className="text-success">✓</span>}
                            </button>
                          )}
                          {appleId.smsLink && (
                            <a
                              href={appleId.smsLink}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-accent/10 border border-accent/20 text-[10px] font-medium text-accent-light"
                            >
                              <Link2 size={11} /> {t('apple_code')}
                            </a>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Import list of accounts */}
            <div className="space-y-2 mb-3">
              <textarea
                value={appleImportText}
                onChange={e => setAppleImportText(e.target.value)}
                placeholder={t('apple_import_placeholder')}
                rows={3}
                className="w-full bg-card border border-border rounded-2xl px-3 py-2 text-xs text-text placeholder:text-text-muted focus:outline-none focus:border-accent resize-none font-mono"
              />
              {appleImportMsg && <p className="text-[11px] text-success px-1">{appleImportMsg}</p>}
              <button
                onClick={handleImportAppleIds}
                disabled={!appleImportText.trim()}
                className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-2xl text-xs font-semibold bg-accent/20 border border-accent/40 text-accent-light disabled:opacity-40 transition-all"
              >
                <Import size={12} />
                {t('apple_import_btn')}
              </button>
            </div>

            {/* Add new Apple ID manually */}
            <div className="space-y-2">
              <input
                type="email"
                value={newAppleEmail}
                onChange={e => setNewAppleEmail(e.target.value)}
                placeholder="Email"
                className="w-full bg-card border border-border rounded-2xl px-3 py-2.5 text-xs text-text placeholder:text-text-muted focus:outline-none focus:border-accent"
              />
              <input
                type="password"
                value={newApplePassword}
                onChange={e => setNewApplePassword(e.target.value)}
                placeholder={t('apple_password')}
                className="w-full bg-card border border-border rounded-2xl px-3 py-2.5 text-xs text-text placeholder:text-text-muted focus:outline-none focus:border-accent"
              />
              <button
                onClick={handleAddAppleId}
                disabled={!newAppleEmail.trim() || !newApplePassword.trim()}
                className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-2xl text-xs font-semibold bg-accent/20 border border-accent/40 text-accent-light disabled:opacity-40 transition-all"
              >
                <Plus size={12} />
                {t('apple_add_btn')}
              </button>
            </div>
          </div>
        </div>
      </BottomSheet>
    </div>
  )
}
