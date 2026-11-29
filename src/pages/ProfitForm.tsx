import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Calculator } from 'lucide-react'
import { useStore } from '@/store'
import { ProfitType, PROFIT_PERCENTS, calcMyShare, rubToUsd, usdToUah, fmtUsd, fmtUah } from '@/types'
import { useT } from '@/i18n'

const TYPES: ProfitType[] = ['oplata', 'perevod', 'iks', 'vozvrat', 'vozvrat_yurist']

export default function ProfitForm() {
  const navigate = useNavigate()
  const t = useT()
  const { id: workerId } = useParams<{ id: string }>()
  const { addProfit, workers, anketas, profile } = useStore()
  const { rubToUsd: r2u, usdToUah: u2ua } = profile.settings

  const worker = workers.find(w => w.id === workerId)
  const myAnketas = anketas.filter(a => a.workerId === workerId)

  const [amount, setAmount] = useState('')
  const [type, setType] = useState<ProfitType>('oplata')
  const [note, setNote] = useState('')
  const [anketaId, setAnketaId] = useState('')

  const amountNum = parseFloat(amount.replace(',', '.')) || 0
  const myShareRub = calcMyShare(amountNum, type)
  const myShareUsd = rubToUsd(myShareRub, r2u)
  const myShareUah = usdToUah(myShareUsd, u2ua)

  const handleSave = () => {
    /* `!amountNum` only rejects exactly 0 — `-5000` is truthy and sailed through,
       and `calcMyShare` is a plain multiply, so a stray leading minus subtracted
       from the worker total *and* recomputed the profile level downward.
       `!(x > 0)` rather than `x <= 0` so NaN is caught too. */
    if (!(amountNum > 0) || !workerId) return
    addProfit(workerId, amountNum, type, note || undefined, anketaId || undefined)
    navigate(`/workers/${workerId}`)
  }

  const TYPE_LABELS: Record<ProfitType, string> = {
    oplata: t('type_oplata'),
    perevod: t('type_perevod'),
    iks: t('type_iks'),
    vozvrat: t('type_vozvrat'),
    vozvrat_yurist: t('type_vozvrat_yurist'),
  }

  return (
    <div className="pb-28 md:pb-8 w-full max-w-lg mx-auto md:px-0">
      <div className="px-4 pt-6 mb-6">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="w-9 h-9 rounded-xl bg-card border border-border flex items-center justify-center text-text-muted hover:text-text hover:border-white/15">
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="design-heading text-xl font-bold text-text tracking-tight">{t('add_profit_btn')}</h1>
            {worker && <p className="text-text-muted text-sm">{worker.emoji} {worker.name}</p>}
          </div>
        </div>
      </div>

      <div className="px-4 flex flex-col gap-5">
        <div>
          <label className="text-xs font-semibold text-text-muted uppercase tracking-wider block mb-2 px-1">{t('profit_amount_label')}</label>
          <div className="relative">
            <input autoFocus type="number" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)}
              placeholder="0"
              className="w-full bg-card border border-border rounded-2xl px-4 py-4 text-2xl font-bold text-text placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors pr-12 tabular-nums" />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-text-muted font-medium">₽</span>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-text-muted uppercase tracking-wider block mb-2 px-1">{t('profit_type_label')}</label>
          <div className="flex flex-col gap-2">
            {TYPES.map(tp => (
              <button key={tp} onClick={() => setType(tp)}
                className={`flex items-center justify-between px-4 py-3 rounded-2xl border transition-all ${type === tp ? 'bg-accent-glow border-accent/40 text-text' : 'bg-card border-border text-text-muted hover:border-white/15'}`}>
                <span className="text-sm font-medium">{TYPE_LABELS[tp]}</span>
                <span className={`text-sm font-bold tabular-nums ${type === tp ? 'text-accent-light' : ''}`}>
                  {PROFIT_PERCENTS[tp] * 100}%
                </span>
              </button>
            ))}
          </div>
        </div>

        {amountNum > 0 && (
          <div className="rounded-2xl p-4" style={{ background: 'rgba(245,239,226,0.07)', border: '1px solid rgba(245,239,226,0.2)' }}>
            <div className="flex items-center gap-2 mb-3">
              <Calculator size={16} className="text-accent-light" />
              <span className="text-sm font-semibold text-text">{t('profit_my_share')}</span>
            </div>
            <div className="flex flex-col gap-1.5 text-sm">
              <div className="flex justify-between text-text-muted">
                <span>{t('profit_sum_short')}</span>
                <span className="tabular-nums">{amountNum.toLocaleString('en-US')} ₽</span>
              </div>
              <div className="flex justify-between text-text-muted">
                <span>× {PROFIT_PERCENTS[type] * 100}% ÷ 2</span>
                <span className="tabular-nums">{myShareRub.toLocaleString('en-US', { maximumFractionDigits: 0 })} ₽</span>
              </div>
              <div className="h-px bg-white/10 my-1" />
              <div className="flex justify-between">
                <span className="text-text font-semibold">{t('profit_total')}</span>
                <div className="text-right">
                  <span className="text-accent-light font-bold text-lg tabular-nums">{fmtUsd(myShareUsd)}</span>
                  <p className="text-text-muted text-xs tabular-nums">{fmtUah(myShareUah)}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {myAnketas.length > 0 && (
          <div>
            <label className="text-xs font-semibold text-text-muted uppercase tracking-wider block mb-2 px-1">{t('profit_anketa_label')}</label>
            <select value={anketaId} onChange={e => setAnketaId(e.target.value)}
              className="w-full bg-card border border-border rounded-2xl px-4 py-3 text-text focus:outline-none focus:border-accent transition-colors">
              <option value="">{t('profit_no_anketa')}</option>
              {myAnketas.map(a => (
                <option key={a.id} value={a.id}>{a.name}{a.age ? `, ${a.age}` : ''}</option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="text-xs font-semibold text-text-muted uppercase tracking-wider block mb-2 px-1">{t('profit_note_label')}</label>
          <input type="text" value={note} onChange={e => setNote(e.target.value)}
            placeholder={t('profit_note_placeholder')}
            className="w-full bg-card border border-border rounded-2xl px-4 py-3 text-text placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors" />
        </div>

        <button onClick={handleSave} disabled={!(amountNum > 0)}
          className="w-full btn-gradient rounded-2xl py-4 font-semibold text-base disabled:opacity-40 active:scale-[0.98] transition-transform">
          {amountNum > 0 ? t('profit_save')(fmtUsd(myShareUsd)) : t('profit_enter')}
        </button>
      </div>
    </div>
  )
}