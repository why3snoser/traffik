import { useT } from '@/i18n'
import { getWorkerRank } from '@/types'
import './WorkerRankBadge.css'

const ranks = {
  1: { numeral: 'I', color: 'text-text-muted' },
  2: { numeral: 'II', color: 'text-success' },
  3: { numeral: 'III', color: 'text-warning' },
} as const

export function WorkerRankBadge({ totalUah, size = 17 }: { totalUah: number; size?: number }) {
  const t = useT()
  const rank = getWorkerRank(totalUah)
  const { numeral, color } = ranks[rank]
  const label = `${t('worker_rank')} ${numeral}`

  return (
    <span
      className={`worker-rank-badge ${color}`}
      data-rank={rank}
      role="img"
      aria-label={label}
      title={label}
      style={{ width: size, height: size }}
    >
      <span className="worker-rank-badge-glyph" aria-hidden="true" />
    </span>
  )
}
