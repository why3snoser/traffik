import { MemoryCover, MemoryProgress } from './MemoryCover'
import { GoalWhiteHeart } from './GoalWhiteHeart'
import { BUSINKA_GOAL_ID, getGoalMedia, goalImageError } from '@/lib/goalImage'
import { allocateGoals, currentGoal, goalAmounts, type GoalProgress } from '@/lib/goalProgress'
import { Avatar } from '@/components/Avatar'
import { playSound, setSoundsEnabled, soundsEnabled } from '@/lib/uiSounds'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownLeft, ArrowRight, ArrowUpRight, CreditCard as CardIcon, Settings, Volume2, VolumeX } from 'lucide-react'
import { CreditCard } from '@/components/CreditCard'
import { MiniSpark } from '@/components/DashboardCharts'
import { LanguageSelector } from '@/components/LanguageSelector'
import { SegmentedControl } from '@/components/SegmentedControl'
import { INTL_LOCALE, useLang, useProfitLabels, useT } from '@/i18n'
import { fmtUah, fmtUsd, rubToUsd, usdToUah, type getLevelInfo, type ProfitEntry, type UserProfile } from '@/types'
import './ProfilePanels.css'

export type ProfileIncome = {
  totalUsd: number
  totalUah: number
  monthUsd: number
  todayUsd: number
  monthCount: number
  daily: number[]
}

function ProfileGoalPreview({ item, onOpen }: { item: GoalProgress; onOpen: (id: string) => void }) {
  const t = useT()
  const { goal, percent } = item
  const { imageUrl } = getGoalMedia(goal)
  const { saved, target } = goalAmounts(item)
  const amount = t('goal_saved_of')(saved, target)
  const album = goal.id === BUSINKA_GOAL_ID

  return (
    <section className="dashboard-panel profile-goal-preview" data-memory={album || undefined}>
      <button type="button" className="profile-goal-open" onClick={() => onOpen(goal.id)}
        aria-label={[t('goal_open'), goal.title, amount, percent + '%'].join(' · ')}>
        {album ? <MemoryCover imageUrl={imageUrl} /> : (
          <span className="profile-goal-icon" aria-hidden="true">
            {imageUrl ? <img src={imageUrl} alt="" className="size-full rounded-[inherit] object-contain" onError={goalImageError} /> : goal.emoji}
          </span>
        )}
        <span className="profile-goal-text">
          <span>{t('dashboard_goal')}</span>
          <strong>{goal.title}{album && <GoalWhiteHeart />}</strong>
        </span>
        {album && (
          <>
            <span className="memory-sum">
              <span>{t('goal_collected')}</span>
              <span><b>{saved}</b> / {target}</span>
            </span>
            <MemoryProgress percent={percent} />
          </>
        )}
        <ArrowUpRight size={19} aria-hidden="true" />
      </button>
      {!album && (
        <>
          <div className="profile-level-label">
            <span>{amount}</span>
            <strong>{percent}%</strong>
          </div>
          <div className="profile-progress-track" role="progressbar" aria-label={goal.title} aria-valuenow={percent}>
            <span style={{ width: percent + '%' }} />
          </div>
        </>
      )}
    </section>
  )
}

export function ProfileOverview({ profile, income, operationCount, levelInfo, dark, setDark, onOpenCard, onEditRates, onOpenGoal }: {
  profile: UserProfile
  income: ProfileIncome
  operationCount: number
  levelInfo: ReturnType<typeof getLevelInfo>
  dark: boolean
  setDark: (dark: boolean, button: HTMLElement) => void
  onOpenCard: () => void
  onEditRates: () => void
  onOpenGoal: (id: string) => void
}) {
  const t = useT()
  const [soundOn, setSoundOn] = useState(soundsEnabled)
  const SoundIcon = soundOn ? Volume2 : VolumeX
  const { rubToUsd: r2u, usdToUah: u2ua } = profile.settings
  const active = currentGoal(allocateGoals(profile.goals, income.totalUsd))
  const levelProgress = Math.round(Math.max(0, Math.min(1, levelInfo.progress)) * 100)

  return (
    <div className="profile-overview-grid">
      <div className="profile-overview-column">
        <section className="dashboard-panel profile-personal">
          <header className="profile-personal-head">
            <Avatar editable avatarKey="account:self" className="profile-initials" />
            <div className="profile-personal-title">
              <h2>{profile.name}</h2>
              <p>{t('level_label')} {levelInfo.level}</p>
            </div>
            <button type="button" className="workspace-button" onClick={onOpenCard}>
              <CardIcon size={16} aria-hidden="true" />{t('card_tab')}
            </button>
          </header>
          <dl className="profile-overview-stats">
            <div><dt>{t('fin_total_income')}</dt><dd>{fmtUsd(income.totalUsd)}</dd><dd>{fmtUah(income.totalUah)}</dd></div>
            <div><dt>{t('stats_this_month')}</dt><dd>{fmtUsd(income.monthUsd)}</dd><dd>{fmtUah(usdToUah(income.monthUsd, u2ua))}</dd></div>
            <div><dt>{t('dashboard_record_count')}</dt><dd>{operationCount}</dd></div>
          </dl>
          <div className="profile-level">
            <div className="profile-level-label">
              <span>{levelInfo.currentXp.toLocaleString()} ₴</span>
              <span>{levelInfo.neededXp.toLocaleString()} ₴ {t('level_to_next')(levelInfo.level + 1)}</span>
            </div>
            <div className="profile-progress-track" role="progressbar" aria-label={t('level_label')} aria-valuenow={levelProgress}>
              <span style={{ width: `${levelProgress}%` }} />
            </div>
          </div>
        </section>
        {active && <ProfileGoalPreview item={active} onOpen={onOpenGoal} />}
      </div>

      <div className="profile-overview-column">
        <section className="dashboard-panel profile-appearance">
          <header className="dashboard-panel-head">
            <h2>{t('profile_nav_appearance')}</h2>
            <button type="button" className="profile-icon-button" aria-pressed={soundOn}
              title={t('ui_sounds')} aria-label={t('ui_sounds')}
              onClick={() => {
                setSoundsEnabled(!soundOn)
                setSoundOn(!soundOn)
              }}>
              <SoundIcon size={17} aria-hidden="true" />
            </button>
          </header>
          <div className="profile-setting-row">
            <p>{t('profile_theme')}</p>
            <SegmentedControl value={dark ? 'dark' : 'light'} onChange={(value, button) => setDark(value === 'dark', button)} label={t('profile_theme')}
              options={[{ value: 'light', label: t('profile_light') }, { value: 'dark', label: t('profile_dark') }]} />
          </div>
          <div className="profile-setting-row">
            <p>{t('profile_language')}</p>
            <div className="design-language relative z-30"><LanguageSelector /></div>
          </div>
        </section>
        <section className="dashboard-panel profile-rates">
          <header className="dashboard-panel-head">
            <h2>{t('settings_title')}</h2>
            <div className="dashboard-panel-actions">
              <button type="button" className="profile-icon-button" onClick={() => { playSound('open'); onEditRates() }} aria-label={t('settings_title')}>
                <Settings size={17} aria-hidden="true" />
              </button>
            </div>
          </header>
          <dl className="profile-rates-list">
            <div><dt>USD / RUB</dt><dd>{r2u.toLocaleString()} ₽</dd></div>
            <div><dt>USD / UAH</dt><dd>{u2ua.toLocaleString()} ₴</dd></div>
          </dl>
        </section>
      </div>
    </div>
  )
}

export function ProfileCardPanel({ income, profits, rubRate, uahRate }: {
  income: ProfileIncome
  profits: readonly ProfitEntry[]
  rubRate: number
  uahRate: number
}) {
  const t = useT()
  const locale = INTL_LOCALE[useLang()]
  const labels = useProfitLabels()
  const dateFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' })
  const recent = useMemo(
    () => profits.filter(profit => Number.isFinite(Date.parse(profit.createdAt)))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 4),
    [profits],
  )

  return (
    <div className="profile-card-workspace">
      <div className="profile-card-grid">
        <section className="dashboard-panel profile-card-stage">
          <header className="dashboard-panel-head"><h2><CardIcon size={17} aria-hidden="true" />{t('card_tab')}</h2></header>
          <div className="profile-card-art">
            <CreditCard balancePrimary={fmtUsd(income.totalUsd)} balanceSecondary={fmtUah(income.totalUah)} />
          </div>
        </section>
        <section className="dashboard-panel profile-card-income">
          <header className="dashboard-panel-head"><h2>{t('stats_this_month')}</h2></header>
          <p className="profile-card-total">{fmtUsd(income.monthUsd)}</p>
          <p className="profile-card-converted">{fmtUah(usdToUah(income.monthUsd, uahRate))}</p>
          {income.daily.some(value => value !== 0) && (
            <div className="profile-card-spark">
              <MiniSpark values={income.daily} stretch />
              <span>{t('range_days')(income.daily.length)}</span>
            </div>
          )}
          <dl className="profile-card-breakdown">
            <div><dt>{t('stats_today')}</dt><dd>{fmtUsd(income.todayUsd)}</dd></div>
            <div><dt>{t('dashboard_record_count')}</dt><dd>{income.monthCount}</dd></div>
          </dl>
        </section>
      </div>

      <section className="dashboard-panel profile-card-activity">
        <header className="dashboard-panel-head">
          <h2>{t('profile_card_activity')}</h2>
          <div className="dashboard-panel-actions">
            <Link to="/finance" className="workspace-button">
              {t('fin_history')} <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </header>
        {recent.length ? (
          <ul className="profile-recent">
            {recent.map(entry => {
              const Icon = entry.myShare >= 0 ? ArrowDownLeft : ArrowUpRight
              return (
                <li key={entry.id}>
                  <span className="profile-recent-icon"><Icon size={16} aria-hidden="true" /></span>
                  <span className="profile-recent-title">{labels[entry.type]}</span>
                  <time dateTime={entry.createdAt}>{dateFormat.format(new Date(entry.createdAt))}</time>
                  <strong>{fmtUsd(rubToUsd(entry.myShare, rubRate))}</strong>
                </li>
              )
            })}
          </ul>
        ) : <p className="profile-card-converted">{t('fin_empty')}</p>}
      </section>
    </div>
  )
}
