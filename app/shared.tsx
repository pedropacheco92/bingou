'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CircleHelp, X } from 'lucide-react'
import { siteName } from '../lib/site'

function storage(kind: 'localStorage' | 'sessionStorage') {
  try {
    return window[kind]
  } catch {
    return undefined
  }
}

export function saveIdentity(code: string, token: string) {
  for (const store of [storage('localStorage'), storage('sessionStorage')]) {
    if (!store) continue
    try {
      store.setItem('bingou.' + code, token)
      return
    } catch {
      // O navegador pode bloquear o armazenamento persistente ou atingir a cota.
    }
  }
  throw new Error('Ative o armazenamento do navegador para entrar na sala.')
}

export function sessionKey(code?: string) {
  if (code) {
    const key = 'bingou.' + code
    for (const store of [storage('localStorage'), storage('sessionStorage')]) {
      const saved = store?.getItem(key)
      if (saved && /^[a-f0-9]{48}$/.test(saved)) {
        if (store === storage('sessionStorage')) saveIdentity(code, saved)
        return saved
      }
    }
  }
  const token = Array.from(crypto.getRandomValues(new Uint8Array(24)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')
  if (code && /^[A-Z0-9]{6}$/.test(code)) saveIdentity(code, token)
  return token
}

export function Dialog({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const modal = ref.current!
    modal.showModal()
    return () => modal.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-label={title}
      onClick={(event) => {
        if (event.target === ref.current) close()
      }}
    >
      <div className="dialog-body">
        <div className="between">
          <h2>{title}</h2>
          <button className="icon" onClick={close} aria-label="Fechar">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Header({ children }: { children?: ReactNode }) {
  const [help, setHelp] = useState(false)
  return (
    <header>
      <a className="logo" href="/" aria-label={`${siteName} Início`}>
        <svg
          viewBox="0 0 44 44"
          width="42"
          height="42"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinejoin="round"
        >
          <path
            fill="#ffcf30"
            d="M23 2C25 14 29 19 41 21C29 24 25 28 23 41C20 28 16 24 3 21C16 19 20 14 23 2Z"
          />
          <path d="M20 19v3m6-3v3" strokeLinecap="round" />
        </svg>
        <span>{siteName}</span>
      </a>
      {children ?? (
        <button className="help" onClick={() => setHelp(true)}>
          <CircleHelp size={19} />
          Como jogar
        </button>
      )}
      {help && (
        <Dialog title="Como jogar" close={() => setHelp(false)}>
          <ol className="steps">
            <li>
              <strong>Crie uma sala</strong>Quem cria é o cantador. Escolha o modo e envie o link ou o código
              aos amigos.
            </li>
            <li>
              <strong>Escolha uma cartela</strong>Cada convidado escolhe uma entre quatro cartelas. A estrela
              do centro já vale como marcada.
            </li>
            <li>
              <strong>Acompanhe o sorteio</strong>O cantador sorteia uma bola por vez. Toque nos números que
              já saíram, a menos que o preenchimento automático esteja ligado.
            </li>
            <li>
              <strong>Fim da rodada</strong>A sala anuncia quem completar o objetivo primeiro. No Azarão, vence a
              última cartela sem acertos.
            </li>
          </ol>
          <button className="btn primary" onClick={() => setHelp(false)}>
            Entendi
          </button>
        </Dialog>
      )}
    </header>
  )
}
