import { ArrowRight, Copy, Key, Link2, Mail } from 'lucide-react'
import type { AppleIdEntry } from '@/types'

export function SubscriptionAccountRow({ appleId, occupied, canConnect, copied, copy, onConnect }: {
  appleId: AppleIdEntry
  occupied: boolean
  canConnect: boolean
  copied: string | null
  copy: (value: string, key: string) => void
  onConnect: (appleId: AppleIdEntry) => void
}) {
  return (
    <div
      className={`rounded-2xl p-3 border transition-colors ${occupied ? 'bg-text/5 border-border opacity-60' : 'bg-card border-border'}`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded flex-shrink-0 ${occupied ? 'bg-white/10 text-text-muted' : 'bg-accent/15 text-accent-light'}`}>
            {occupied ? 'In use' : 'Available'}
          </span>
          <span className="text-xs font-mono text-text truncate">{appleId.email}</span>
        </div>
        <button
          onClick={() => onConnect(appleId)}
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
}
