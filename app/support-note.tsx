'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, X } from 'lucide-react'

export function SupportNote({
  url,
  code,
  round,
  finished,
  participating,
}: {
  url: string
  code: string
  round: number
  finished: boolean
  participating: boolean
}) {
  const previous = useRef<{ round: number; finished: boolean; participating: boolean }>(undefined)
  const progress = useRef({ count: 0, lastRound: 0 })
  const [shownAt, setShownAt] = useState<number>()

  useEffect(() => {
    const before = previous.current
    previous.current = { round, finished, participating }
    if (!finished || before?.round !== round || before.finished || !before.participating) return
    const key = 'bingou.support.' + code
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
      if (
        Number.isInteger(saved?.count) &&
        Number.isInteger(saved?.lastRound) &&
        saved.lastRound >= progress.current.lastRound
      )
        progress.current = saved
    } catch {
      // Se o armazenamento falhar, mantém a contagem enquanto esta aba estiver aberta.
    }
    if (progress.current.lastRound >= round || progress.current.count >= 3) return
    progress.current = { count: progress.current.count + 1, lastRound: round }
    try {
      localStorage.setItem(key, JSON.stringify(progress.current))
    } catch {
      // A contagem em memória ainda permite dispensar o convite.
    }
    if (progress.current.count === 3) setShownAt(round)
  }, [code, round, finished, participating])

  if (!finished || shownAt !== round) return null

  const dismiss = () => setShownAt(undefined)
  return (
    <aside className="panel support-note" aria-labelledby="support-heading">
      <div className="support-heading">
        <span aria-hidden="true">☕</span>
        <h2 id="support-heading">Curtindo o Bingou?</h2>
      </div>
      <button
        type="button"
        className="icon support-close"
        onClick={dismiss}
        aria-label="Fechar convite de apoio"
      >
        <X size={20} />
      </button>
      <p>
        Que bom ter você aqui! O jogo é grátis e sem anúncios. Se quiser, uma doação ajuda a manter o site no
        ar.
      </p>
      <div className="support-actions">
        <a className="btn primary" href={url} target="_blank" rel="noopener noreferrer" onClick={dismiss}>
          Apoiar via Pix <ArrowUpRight size={18} />
        </a>
        <button type="button" onClick={dismiss}>
          Agora não
        </button>
      </div>
    </aside>
  )
}
