import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, CreditCard as CardIcon } from 'lucide-react'
import { fmtRub, fmtUah, fmtUsd, rubToUsd, usdToUah, type ProfitEntry, type Worker } from '@/types'
import { INTL_LOCALE, useLang, useProfitLabels, useT } from '@/i18n'
import { CARD, CARD_LAST4 } from '@/lib/card'
import { TYPE_META } from '@/components/ProfitCard'
import { VisaLogo } from '@/components/VisaLogo'
import { WorkerRankBadge } from '@/components/WorkerRankBadge'
import { BottomSheet } from '@/components/BottomSheet'

type TransactionListProps = {
  entries: ProfitEntry[]
  workerMap: ReadonlyMap<string, Worker>
  r2u: number
  u2ua: number
  onOpenWorker: (workerId: string) => void
}

const SWAP = { duration: .2 }
const REFUND_TYPES = new Set(['vozvrat', 'vozvrat_yurist'])

type Row = {
  entry: ProfitEntry
  worker?: Worker
  workerTotalUah: number
  usd: number
  uah: number
  date: string
  time: string
}

function TxAvatar({ row, size, layoutId }: { row: Row; size: 'sm' | 'lg'; layoutId: string }) {
  const { Icon } = TYPE_META[row.entry.type] ?? TYPE_META.oplata
  return (
    <motion.span layoutId={layoutId} className={size === 'lg' ? 'workspace-avatar workspace-avatar-profile' : 'workspace-avatar'} aria-hidden="true">
      {row.worker?.avatarUrl ? <img src={row.worker.avatarUrl} alt="" loading="lazy" /> : row.worker ? (
        <WorkerRankBadge totalUah={row.workerTotalUah} size={size === 'lg' ? 22 : 16} />
      ) : <Icon size={size === 'lg' ? 20 : 15} />}
    </motion.span>
  )
}

export function TransactionList({ entries, workerMap, r2u, u2ua, onOpenWorker }: TransactionListProps) {
  const t = useT()
  const locale = INTL_LOCALE[useLang()]
  const profitLabels = useProfitLabels()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const rows = useMemo(() => entries.map(entry => {
    const date = new Date(entry.createdAt)
    const usd = rubToUsd(entry.myShare, r2u)
    const worker = workerMap.get(entry.workerId)
    return {
      entry, worker, usd, uah: usdToUah(usd, u2ua),
      workerTotalUah: usdToUah(rubToUsd(worker?.totalProfit ?? 0, r2u), u2ua),
      date: date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }),
      time: date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }),
    }
  }), [entries, workerMap, r2u, u2ua, locale])
  const selected = rows.find(row => row.entry.id === selectedId)

  return (
    <>
      <div className="workspace-table-shell">
        <table className="workspace-table transaction-table" aria-label={t('fin_history')}>
          <thead>
            <tr>
              <th scope="col" className="table-wide">{t('ticket_id')}</th>
              <th scope="col">{t('finance_member')}</th>
              <th scope="col" className="table-narrow-hide">{t('finance_date')}</th>
              <th scope="col" className="table-wide">{t('dashboard_record_count')}</th>
              <th scope="col" className="num table-wide">{t('finance_amount')}</th>
              <th scope="col" className="num">{t('finance_share')}</th>
            </tr>
          </thead>
          <tbody className="content-sequence">
            {rows.map(row => {
              const label = profitLabels[row.entry.type]
              return (
                <tr key={row.entry.id} className="transaction-row" onClick={() => setSelectedId(row.entry.id)}>
                  <td className="table-wide"><b>#{row.entry.id.replace(/-/g, '').slice(0, 8).toUpperCase()}</b></td>
                  <td>
                    <button type="button" onClick={event => { event.stopPropagation(); setSelectedId(row.entry.id) }} className="worker-directory-link transaction-open">
                      <TxAvatar row={row} size="sm" layoutId={`tx-icon-${row.entry.id}`} />
                      <span><strong>{row.worker?.name || label}</strong><small>{label}</small><small className="transaction-mobile-date">{row.date}</small></span>
                    </button>
                  </td>
                  <td className="table-narrow-hide">{row.date} <small>{row.time}</small></td>
                  <td className="table-wide"><span className="transaction-type" data-refund={REFUND_TYPES.has(row.entry.type) || undefined}>{label}</span></td>
                  <td className="num table-wide">{fmtRub(row.entry.amount)}</td>
                  <td className="num"><b>{fmtUsd(row.usd)}</b><small className="block">{fmtUah(row.uah)}</small></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <BottomSheet open={Boolean(selected)} onClose={() => setSelectedId(null)}
        title={selected ? profitLabels[selected.entry.type] : undefined} sideOnDesktop>
        {selected && <TransactionDetail row={selected} label={profitLabels[selected.entry.type]} onOpenWorker={onOpenWorker} />}
      </BottomSheet>
    </>
  )
}

function TransactionDetail({
  row,
  label,
  onOpenWorker,
}: {
  row: Row
  label: string
  onOpenWorker: (workerId: string) => void
}) {
  const t = useT()
  const locale = INTL_LOCALE[useLang()]
  const { color } = TYPE_META[row.entry.type] ?? TYPE_META.oplata
  const isRefund = REFUND_TYPES.has(row.entry.type)
  const shortId = row.entry.id.replace(/-/g, '').slice(0, 8).toUpperCase()

  return (
    <motion.div key="detail" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={SWAP}>
      <div className="mb-4 flex items-start justify-between">
        <motion.div layoutId={`tx-${row.entry.id}`} className="flex items-center">
          <TxAvatar row={row} size="lg" layoutId={`tx-icon-${row.entry.id}`} />
        </motion.div>

      </div>

      <div className="flex items-start justify-between gap-3 border-b border-dashed border-border pb-4">
        <div className="min-w-0 space-y-1">
          <motion.p layoutId={`tx-name-${row.entry.id}`} className="truncate text-sm font-semibold text-text">
            {row.worker ? row.worker.name : label}
          </motion.p>
          <motion.p layoutId={`tx-type-${row.entry.id}`} className="truncate text-xs text-text-muted">
            {label}
          </motion.p>
        </div>
        <div className="flex-shrink-0 text-right">
          <motion.p
            layoutId={`tx-amount-${row.entry.id}`}
            className={`text-lg font-bold tabular-nums ${isRefund ? '' : 'text-success'}`}
            style={isRefund ? { color } : undefined}
          >
            +{fmtUsd(row.usd)}
          </motion.p>
          <p className="text-xs tabular-nums text-text-muted">{fmtUah(row.uah)}</p>
        </div>
      </div>

      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }}>
        <div className="mt-4 space-y-2 text-xs text-text-muted">
          <div className="flex justify-between gap-3">
            <span className="flex-shrink-0">{t('ticket_id')}</span>
            <span className="font-mono text-right text-text">#{shortId}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="flex-shrink-0">{t('ticket_datetime')}</span>
            <span className="text-right tabular-nums text-text">{row.date}, {row.time}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="flex-shrink-0">{t('profit_sum_short')}</span>
            <span className="text-right tabular-nums text-text">{row.entry.amount.toLocaleString(locale)} ₽</span>
          </div>
          {row.entry.note && (
            <div className="flex justify-between gap-3">
              <span className="flex-shrink-0">{t('profit_note_label')}</span>
              <span className="max-w-[60%] break-words text-right text-text">{row.entry.note}</span>
            </div>
          )}
        </div>

        <div className="mt-4 border-t border-dashed border-border pt-4">
          <p className="text-xs font-medium text-text">{t('fin_paid_via')(CARD.brand)}</p>
          <div className="mt-2 flex items-center gap-2">
            <CardIcon className="h-4 w-4 text-accent-light" />
            <p className="text-sm tabular-nums text-text">•••• {CARD_LAST4}</p>
            <span className="ml-auto text-text-muted">
              <VisaLogo />
            </span>
          </div>
        </div>

        {row.worker && (
          <button
            onClick={() => onOpenWorker(row.worker!.id)}
            className="group mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-border/70 bg-text/5 py-3 sm:py-2.5 text-sm font-semibold text-accent-light"
          >
            {row.worker.name}
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
          </button>
        )}
      </motion.div>
    </motion.div>
  )
}
