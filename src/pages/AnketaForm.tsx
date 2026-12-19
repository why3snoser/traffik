import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Ban, Plus, X } from 'lucide-react'
import { useStore } from '@/store'
import { CityEntry } from '@/types'
import { useT } from '@/i18n'

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export default function AnketaForm() {
  const navigate = useNavigate()
  const t = useT()
  const { workerId, id } = useParams<{ workerId?: string; id?: string }>()
  const { anketas, addAnketa, updateAnketa } = useStore()
  const existing = id ? anketas.find(a => a.id === id) : null
  const wId = workerId ?? existing?.workerId ?? ''

  const [name, setName] = useState(existing?.name ?? '')
  const [age, setAge] = useState(existing?.age?.toString() ?? '')
  const [telegram, setTelegram] = useState(existing?.telegram ?? '')
  const [cities, setCities] = useState<CityEntry[]>(
    existing?.cities ?? [{ id: uid(), city: '', status: 'active' }]
  )
  const [cityBulk, setCityBulk] = useState('')
  const [showCityBulk, setShowCityBulk] = useState(false)
  const [birthDates, setBirthDates] = useState<string[]>(existing?.birthDates ?? [])
  const [dateInput, setDateInput] = useState('')
  const [notes, setNotes] = useState(existing?.notes ?? '')

  const addCity = () => setCities([...cities, { id: uid(), city: '', status: 'active' }])
  const removeCity = (cid: string) => setCities(cities.filter(c => c.id !== cid))
  const updateCity = (cid: string, val: string) =>
    setCities(cities.map(c => c.id === cid ? { ...c, city: val } : c))
  const toggleStatus = (cid: string) =>
    setCities(cities.map(c => c.id === cid ? { ...c, status: c.status === 'active' ? 'blocked' : 'active' } : c))

  const handleSave = () => {
    if (!name.trim() || !wId) return
    const data = {
      workerId: wId,
      name: name.trim(),
      age: age ? parseInt(age) : undefined,
      telegram: telegram.trim() || undefined,
      cities: cities.filter(c => c.city.trim()),
      birthDates,
      notes: notes.trim() || undefined,
    }
    if (existing) {
      updateAnketa(existing.id, data)
      navigate(`/anketas/${existing.id}`)
    } else {
      addAnketa(data)
      navigate(`/workers/${wId}`)
    }
  }

  return (
    <div className="pb-32 md:pb-8 w-full max-w-lg mx-auto md:px-0">
      <div className="px-4 pt-6 mb-6">
        <div className="flex items-center gap-3">
          <button aria-label={t('go_back')} onClick={() => navigate(-1)} className="w-9 h-9 rounded-xl bg-card border border-border flex items-center justify-center text-text-muted hover:text-text hover:border-white/15">
            <ArrowLeft size={18} />
          </button>
          <h1 className="design-heading text-xl font-bold text-text flex-1 tracking-tight">
            {existing ? t('form_edit_profile') : t('form_new_profile')}
          </h1>
        </div>
      </div>

      <div className="px-4 flex flex-col gap-5">
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="text-xs font-semibold text-text-muted block mb-2 px-1">{t('form_name')}</label>
            <input autoFocus type="text" value={name} onChange={e => setName(e.target.value)}
              placeholder="Anna"
              className="w-full bg-card border border-border rounded-2xl px-4 py-3 text-text placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors" />
          </div>
          <div className="w-24">
            <label className="text-xs font-semibold text-text-muted block mb-2 px-1">{t('form_age')}</label>
            <input type="number" inputMode="numeric" value={age} onChange={e => setAge(e.target.value)}
              placeholder="25"
              className="w-full bg-card border border-border rounded-2xl px-4 py-3 text-text placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors" />
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-text-muted block mb-2 px-1">Telegram</label>
          <input type="text" value={telegram} onChange={e => setTelegram(e.target.value)}
            placeholder="@username"
            className="w-full bg-card border border-border rounded-2xl px-4 py-3 text-text placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors font-mono" />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2 px-1">
            <label className="text-xs font-semibold text-text-muted">{t('form_cities')}</label>
            <button onClick={() => setShowCityBulk(!showCityBulk)} className="min-h-10 text-xs text-accent-light font-medium">
              {showCityBulk ? t('form_one_by_one') : t('form_bulk_list')}
            </button>
          </div>

          {showCityBulk ? (
            <div className="relative">
              <textarea autoFocus value={cityBulk} onChange={e => setCityBulk(e.target.value)}
                placeholder={'Moscow\nSaint Petersburg\nNovosibirsk\n...one city per line'}
                rows={5}
                className="w-full bg-card border border-border rounded-2xl px-4 py-3 pr-14 text-text placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors resize-none text-sm" />
              <button
                aria-label={t('form_add_city')}
                onClick={() => {
                  const newCities = cityBulk.split('\n').map(l => l.trim()).filter(l => l)
                    .map(name => ({ id: uid(), city: name, status: 'active' as const }))
                  if (newCities.length) { setCities([...cities.filter(c => c.city), ...newCities]); setCityBulk(''); setShowCityBulk(false) }
                }}
                className="absolute right-3 bottom-3 w-9 h-9 rounded-xl btn-gradient flex items-center justify-center">
                <Plus size={16} />
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {cities.map((city, i) => (
                <div key={city.id} className="flex items-center gap-2">
                  <span className="text-text-muted text-sm w-5 text-center flex-shrink-0 tabular-nums">{i + 1}</span>
                  <input type="text" value={city.city} onChange={e => updateCity(city.id, e.target.value)}
                    placeholder={t('form_city_placeholder')}
                    className="flex-1 bg-card border border-border rounded-xl px-3 py-2.5 text-sm text-text placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors" />
                  <button onClick={() => toggleStatus(city.id)} aria-pressed={city.status === 'blocked'}
                    aria-label={t('block_location')} title={t('block_location')}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-text-muted aria-pressed:bg-danger/10 aria-pressed:text-danger">
                    <Ban size={17} />
                  </button>
                  {cities.length > 1 && (
                    <button onClick={() => removeCity(city.id)} className="text-text-muted flex-shrink-0"><X size={14} /></button>
                  )}
                </div>
              ))}
              <button onClick={addCity}
                className="flex items-center justify-center gap-2 border border-dashed border-border rounded-xl py-2.5 text-text-muted text-sm hover:border-accent hover:text-accent transition-colors">
                <Plus size={14} />
                {t('form_add_city')}
              </button>
            </div>
          )}
        </div>

        <div>
          <label className="text-xs font-semibold text-text-muted block mb-2 px-1">{t('form_dates')}</label>
          <p className="mb-2 px-1 text-xs text-text-muted">{t('date_help')} · 07.03.2000</p>
          <div className="relative mb-2">
            <textarea value={dateInput} onChange={e => setDateInput(e.target.value)}
              aria-label={t('form_dates')} placeholder="07.03.2000"
              rows={3}
              className="w-full bg-card border border-border rounded-2xl px-4 py-3 pr-14 text-text placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors font-mono resize-none text-sm" />
            <button
              aria-label={t('add_dates')}
              onClick={() => {
                const lines = dateInput.split('\n').map(l => l.trim()).filter(l => l && !birthDates.includes(l))
                if (lines.length) setBirthDates([...birthDates, ...lines])
                setDateInput('')
              }}
              className="absolute right-3 bottom-3 w-9 h-9 rounded-xl btn-gradient flex items-center justify-center flex-shrink-0">
              <Plus size={16} />
            </button>
          </div>
          {birthDates.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {birthDates.map(d => (
                <span key={d} className="flex items-center gap-1.5 bg-card border border-border text-text text-sm px-3 py-1.5 rounded-xl font-mono">
                  {d}
                  <button onClick={() => setBirthDates(birthDates.filter(x => x !== d))}><X size={12} className="text-text-muted" /></button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="text-xs font-semibold text-text-muted block mb-2 px-1">{t('form_notes')}</label>
          <textarea value={notes} onChange={e => setNotes(e.target.value)}
            placeholder={t('form_notes_placeholder')}
            rows={3}
            className="w-full bg-card border border-border rounded-2xl px-4 py-3 text-text placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors resize-none" />
        </div>

        <button onClick={handleSave} disabled={!name.trim()}
          className="w-full btn-gradient rounded-2xl py-4 font-semibold text-base disabled:opacity-40 active:scale-[0.98] transition-transform">
          {existing ? t('form_save') : t('form_create')}
        </button>
      </div>
    </div>
  )
}