'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  CircleCheck,
  CircleX,
  ChevronDown,
  ChevronRight,
  Copy,
  Dices,
  History,
  Link2,
  RefreshCcw,
  Share2,
  Star,
  Trophy,
  Users,
  WifiOff,
} from 'lucide-react'
import { connection } from './connection'
import dynamic from 'next/dynamic'
import { Dialog, Header, sessionKey } from './shared'
import {
  defaultTarget,
  maxTarget,
  modeGoal,
  modes,
  validTarget,
  patterns,
  positions,
  winningPattern,
  type Action,
  type Mode,
  type Snapshot,
} from '../lib/rules'
import { siteName } from '../lib/site'
import { applyUpdate } from '../lib/sync'
import './room.css'
import { Footer } from './footer'
import { SupportNote } from './support-note'

type Play = (action: Action) => void
type Controls = { state: Snapshot; play: Play }
type Popup = 'share' | 'history' | 'reset' | 'modes' | 'players' | null
type Open = (popup: Popup) => void
const colors = ['#ffcf30', '#ff92bd', '#67dec1', '#bda6ff']
const modeKeys = Object.keys(modes) as Mode[]
const QRCodeSVG = dynamic(() => import('qrcode.react').then((mod) => mod.QRCodeSVG), { ssr: false })

export function Room({ code, supportUrl }: { code: string; supportUrl?: string }) {
  const [state, setState] = useState<Snapshot>()
  const [failure, setFailure] = useState('')
  const [connected, setConnected] = useState(false)
  const [message, setMessage] = useState('')
  const [popup, open] = useState<Popup>(null)
  const socket = useRef<ReturnType<typeof connection> | null>(null)
  const drawing = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  function notify(text: string) {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = setTimeout(() => setMessage(''), 2600)
  }

  useEffect(() => {
    const client = connection()
    socket.current = client
    let token: string
    try {
      token = sessionKey(code)
    } catch {
      setFailure('Ative o armazenamento do navegador para entrar na sala.')
      return
    }
    let currentRound: number | undefined
    client.on('connect', () => {
      client.timeout(10_000).emit('join', code, token, (error, result) => {
        if (error || result.retry) {
          notify('Conexão instável. Reconectando à sala…')
          if (client.connected) client.io.engine.close()
          return
        }
        if (result.error) {
          setFailure(result.error)
          client.disconnect()
        }
      })
    })
    function updateRound(round: number) {
      if (currentRound !== undefined && currentRound !== round) {
        open(null)
        notify('Rodada ' + round + ' iniciada!')
      }
      currentRound = round
    }
    client.on('state', (data) => {
      updateRound(data.round)
      setConnected(true)
      setState(data)
    })
    client.on('u', (change, winners) => {
      if (change && typeof change === 'object' && 'round' in change) updateRound(change.round)
      setState((previous) => previous && applyUpdate(previous, change, winners))
    })
    client.on('disconnect', () => setConnected(false))
    client.on('connect_error', () => notify('Tentando conectar à sala…'))
    client.on('expired', () => setFailure('A sala expirou por inatividade.'))
    client.connect()
    const resume = () => {
      if (!client.connected && !client.active) client.connect()
    }
    window.addEventListener('pageshow', resume)
    return () => {
      window.removeEventListener('pageshow', resume)
      client.removeAllListeners()
      client.disconnect()
      clearTimeout(timer.current)
    }
  }, [code])

  function play(action: Action) {
    const client = socket.current
    if (!client?.connected || !state || !connected) return notify('Aguarde a reconexão.')
    if (action.type === 'draw') {
      if (drawing.current) return
      drawing.current = true
    }
    const input = action.type === 'draw' ? 0 : action.type === 'mark' ? action.number : action
    client.timeout(6000).emit('play', state.round, input, (err, result) => {
      if (action.type === 'draw') drawing.current = false
      if (err) notify('Conexão instável. Confira a sala antes de tentar de novo.')
      else if (result.error) notify(result.error)
    })
  }

  if (failure || !state)
    return (
      <>
        <Header />
        <main className="status stack">
          <h1>{failure ? 'Ops!' : 'Entrando na sala…'}</h1>
          {failure && <p>{failure}</p>}
          <a className="btn" href="/">
            Voltar ao início
          </a>
          {message && <p role="status">{message}</p>}
        </main>
      </>
    )

  const { players, host, card, drawn, mode, winners, offers } = state
  const count = players.filter((p) => p.online).length
  const finished = winners.length > 0
  const choosing = !host && !card && !finished && !(mode === 'unlucky' && drawn.length)
  return (
    <>
      <Header>
        <button className="help" onClick={() => open('share')}>
          <Share2 size={18} />
          Convidar
        </button>
      </Header>
      <main className={'room ' + (host ? 'host' : 'guest')}>
        <div className="between room-title">
          <h1>
            Sala <span>{code}</span>
          </h1>
          <button className="inline people" onClick={() => open('players')}>
            <Users size={18} />
            {count} {count === 1 ? 'jogador' : 'jogadores'}
            <ChevronRight size={16} />
          </button>
        </div>
        {(!connected || !state.hostOnline) && (
          <div className="notice inline" role="status">
            <WifiOff size={18} />
            {connected ? 'O cantador está desconectado.' : 'Reconectando…'}
          </div>
        )}
        {finished && (
          <div className="panel winning stack" role="status">
            <Trophy size={37} />
            <h2>{winners.length > 1 ? 'Empate!' : winners[0] === state.name ? 'Você ganhou!' : siteName}</h2>
            <p>
              {winners.join(' e ')} {winners.length > 1 ? 'venceram' : 'venceu'} no modo {modes[mode][0]}!
            </p>
            {host ? (
              <button className="btn primary" onClick={() => play({ type: 'reset' })}>
                <RefreshCcw size={19} />
                Nova rodada
              </button>
            ) : (
              <small>Aguarde o cantador iniciar a próxima rodada.</small>
            )}
          </div>
        )}
        {supportUrl && (
          <SupportNote
            url={supportUrl}
            code={code}
            round={state.round}
            finished={finished}
            participating={host || !!card}
          />
        )}
        {host ? (
          <Host state={state} play={play} open={open} />
        ) : choosing && offers ? (
          <Choose state={state} play={play} />
        ) : card ? (
          <Player state={state} play={play} open={open} notify={notify} />
        ) : (
          !finished && (
            <p className="panel">O Azarão já começou. Aguarde a próxima rodada para escolher sua cartela.</p>
          )
        )}
      </main>
      <Footer inRoom />
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
      {popup === 'share' && <Invite code={code} close={() => open(null)} />}
      {popup === 'history' && (
        <Dialog title="Ordem do sorteio" close={() => open(null)}>
          <p>Da bola mais recente à primeira.</p>
          <div className="history">
            {drawn.toReversed().map((n) => (
              <Ball key={n} n={n} />
            ))}
          </div>
        </Dialog>
      )}
      {popup === 'players' && (
        <Dialog title="Jogadores" close={() => open(null)}>
          {!players.length && <p>Ainda não há jogadores com cartela. Envie o link para seus amigos!</p>}
          <div className="roster">
            {players.map((p) => (
              <div key={p.name} className="between">
                <strong>{p.name}</strong>
                <small>{p.online ? 'Online' : 'Desconectado'}</small>
              </div>
            ))}
          </div>
          <button className="btn primary" onClick={() => open('share')}>
            <Link2 /> Convidar amigos
          </button>
        </Dialog>
      )}
      {popup === 'reset' && (
        <Dialog title="Começar nova rodada?" close={() => open(null)}>
          <p>
            A rodada {state.round} vai terminar sem vencedor. Vamos limpar os números sorteados e as
            marcações. Todos continuam na mesma sala, com as mesmas cartelas.
          </p>
          <button
            className="btn primary"
            onClick={() => {
              play({ type: 'reset' })
              open(null)
            }}
          >
            Começar nova rodada
          </button>
          <button className="link" onClick={() => open(null)}>
            Cancelar
          </button>
        </Dialog>
      )}
      {popup === 'modes' && <ModeDialog state={state} play={play} close={() => open(null)} />}
    </>
  )
}

function ModeDialog({ state, play, close }: Controls & { close: () => void }) {
  const [editingTarget, setEditingTarget] = useState(false)
  const [target, setTarget] = useState(String(state.target ?? defaultTarget))
  const count = Number(target)
  const error =
    target === ''
      ? 'Digite quantos números são necessários para ganhar.'
      : validTarget(count)
        ? ''
        : `Digite um número inteiro de 1 a ${maxTarget}.`

  return (
    <Dialog title={editingTarget ? 'Qualquer posição' : 'Modo de jogo'} close={close}>
      {editingTarget ? (
        <form
          className="stack"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            if (error) return
            play({ type: 'mode', mode: 'count', target: count })
            close()
          }}
        >
          <p>A estrela do centro fica de fora da contagem.</p>
          <div className="target-field">
            <label>
              Números para ganhar
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={maxTarget}
                step={1}
                required
                aria-invalid={!!error}
                aria-describedby={error ? 'target-error' : undefined}
                value={target}
                onChange={(event) => setTarget(event.target.value)}
              />
            </label>
            <p id="target-error" className="error" aria-live="polite">
              {error}
            </p>
          </div>
          <button className="btn primary" disabled={!!error}>
            Usar este modo
          </button>
          <button className="link" type="button" onClick={() => setEditingTarget(false)}>
            Voltar aos modos
          </button>
        </form>
      ) : (
        <div className="modes">
          {modeKeys.map((key) => (
            <button
              key={key}
              className="inline mode"
              aria-pressed={state.mode === key}
              onClick={() => {
                if (key === 'count') {
                  setEditingTarget(true)
                  return
                }
                play({ type: 'mode', mode: key })
                close()
              }}
            >
              <Pattern mode={key} target={state.target} />
              <span>
                <strong>{modes[key][0]}</strong>
                <small>{modes[key][1]}</small>
              </span>
              {state.mode === key && <Check size={19} />}
            </button>
          ))}
        </div>
      )}
    </Dialog>
  )
}

function Invite({ code, close }: { code: string; close: () => void }) {
  const url = location.origin + '/' + code
  const [copied, setCopied] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      field.current?.select()
      setCopied(document.execCommand('copy'))
    }
  }
  return (
    <Dialog title="Convidar amigos" close={close}>
      <div className="invite stack">
        <p>
          {/^192\.168\.|^10\.|^172\.(1[6-9]|2\d|3[01])\./.test(location.hostname)
            ? 'Na mesma rede Wi-Fi, use o link ou aponte a câmera para o código.'
            : 'Compartilhe o link ou peça para apontarem a câmera para o código.'}
        </p>
        <QRCodeSVG value={url} size={164} fgColor="#1d1c29" />
        <h2>{code}</h2>
        <input
          aria-label="Link da sala"
          ref={field}
          value={url}
          readOnly
          onFocus={(event) => event.target.select()}
        />
        <button className="btn primary" onClick={copy}>
          {copied ? (
            <>
              <Check />
              Link copiado!
            </>
          ) : (
            <>
              <Copy size={20} />
              Copiar link
            </>
          )}
        </button>
        {typeof navigator.share === 'function' && (
          <button
            className="btn"
            onClick={() =>
              navigator.share({ title: siteName, text: 'Vem jogar bingo comigo!', url }).catch(() => {})
            }
          >
            <Share2 size={19} />
            Compartilhar
          </button>
        )}
      </div>
    </Dialog>
  )
}

const scatteredCells = [1, 8, 10, 18, 22, 4, 16, 5, 23, 7, 14, 20, 2, 11, 19, 0, 9, 17, 21, 6, 13, 3, 15, 24]

function Pattern({ mode, target = defaultTarget }: { mode: Mode; target?: number }) {
  const cells =
    mode === 'count'
      ? scatteredCells.slice(0, target)
      : mode === 'line' || mode === 'column'
        ? patterns[mode][2]
        : patterns[mode][0]
  const grid = (
    <span className="pattern" aria-hidden="true">
      {positions.map((i) => (
        <i key={i} className={cells?.includes(i) ? 'on' : ''} />
      ))}
    </span>
  )
  return mode === 'count' ? (
    <span className="pattern-count" aria-hidden="true">
      {grid}
      <span className="pattern-target">{target}</span>
    </span>
  ) : grid
}

function Ball({ n, large = false }: { n?: number; large?: boolean }) {
  return (
    <span
      className={'ball' + (large ? ' large' : '')}
      style={{ backgroundColor: large || !n ? colors[0] : colors[n % 4] }}
    >
      <span>{n ?? '?'}</span>
    </span>
  )
}

function Latest({ drawn, open }: { drawn: number[]; open: Open }) {
  return (
    <div className="latest">
      <div className="latest-ball" role="status" aria-live="polite">
        <Ball key={drawn.length} n={drawn.at(-1)} large />
      </div>
      <div className="recent">
        <strong>
          {drawn.length > 1 ? 'Bolas anteriores' : drawn.length ? 'Primeira bola' : 'Aguardando sorteio'}
        </strong>
        {drawn.length > 1 && (
          <div className="inline">
            {drawn
              .slice(-5, -1)
              .reverse()
              .map((n) => (
                <Ball key={n} n={n} />
              ))}
          </div>
        )}
        {!!drawn.length && (
          <button className="inline link" onClick={() => open('history')}>
            <History size={16} />
            Ver histórico ({drawn.length})
          </button>
        )}
      </div>
    </div>
  )
}

function Host({ state, play, open }: Controls & { open: Open }) {
  const { mode, auto, drawn, winners } = state
  const locked = drawn.length > 0
  const [drawing, setDrawing] = useState(false)
  useEffect(() => {
    if (!drawing) return
    const timer = setTimeout(() => setDrawing(false), 320)
    return () => clearTimeout(timer)
  }, [drawing])
  return (
    <>
      <div className="host-panels">
        <section className="panel settings">
          <h2>Você é o cantador</h2>
          <button
            className="between select"
            aria-label={'Modo de jogo, ' + modes[mode][0]}
            onClick={() => open('modes')}
            disabled={locked}
          >
            <Pattern mode={mode} target={state.target} />
            <span>
              <small>Modo de jogo</small>
              <h3>{modes[mode][0]}</h3>
            </span>
            {!locked && <ChevronDown size={20} />}
          </button>
          <p>{modeGoal(mode, state.target)}</p>
          {mode === 'unlucky' ? (
            <div className="inline auto fixed-auto">
              <CircleCheck size={19} /> Marcação automática no Azarão
            </div>
          ) : (
            <button
              className="between auto"
              role="switch"
              aria-checked={auto}
              disabled={locked}
              onClick={() => play({ type: 'auto', enabled: !auto })}
            >
              Preencher automaticamente
              <span className="switch" />
            </button>
          )}
          <div className="between round-bar">
            <strong>Rodada {state.round}</strong>
            {!winners.length && (
              <button className="help" onClick={() => (locked ? open('reset') : play({ type: 'reset' }))}>
                <RefreshCcw size={17} />
                Nova rodada
              </button>
            )}
          </div>
        </section>
        <section className="panel machine">
          <Latest drawn={drawn} open={open} />
          <button
            className="btn primary draw"
            disabled={drawing || !!winners.length || drawn.length === 75}
            onClick={() => {
              setDrawing(true)
              play({ type: 'draw' })
            }}
          >
            <Dices size={22} />
            {winners.length
              ? 'Rodada encerrada'
              : drawn.length === 75
                ? 'Sorteio completo'
                : 'Sortear número'}
          </button>
        </section>
      </div>
      <section className="panel board">
        <div className="between">
          <h2>Números sorteados</h2>
          <strong>{drawn.length} de 75</strong>
        </div>
        <div className="numbers">
          {Array.from({ length: 75 }, (_, i) => i + 1).map((n) => (
            <span key={n} className={n === drawn.at(-1) ? 'last' : drawn.includes(n) ? 'out' : ''}>
              {n}
            </span>
          ))}
        </div>
      </section>
    </>
  )
}

function CardHeading() {
  return (
    <div className="letters" aria-hidden="true">
      {[...'BINGO'].map((c) => (
        <span key={c}>{c}</span>
      ))}
    </div>
  )
}

function Choose({ state, play }: Controls) {
  const [name, setName] = useState('')
  const [pick, setPick] = useState<number>()
  return (
    <form
      className="stack choose"
      onSubmit={(event) => {
        event.preventDefault()
        if (pick !== undefined) play({ type: 'pick', index: pick, name })
      }}
    >
      <div className="between">
        <h2>Escolha sua cartela</h2>
        <span className="tag">{modes[state.mode][0]}</span>
      </div>
      <div className="offers">
        {state.offers!.map((card, i) => (
          <button
            key={i}
            type="button"
            aria-label={'Cartela ' + (i + 1)}
            aria-pressed={pick === i}
            onClick={() => setPick(i)}
            className="ticket mini"
            style={{ backgroundColor: colors[i] }}
          >
            <CardHeading />
            <span className="grid">
              {card.map((n) => (
                <span key={n}>{n || <Star fill="currentColor" />}</span>
              ))}
            </span>
            {pick === i && (
              <span className="picked">
                <Check size={19} />
              </span>
            )}
          </button>
        ))}
      </div>
      <label>
        Seu nome (opcional)
        <input
          placeholder="Como quer ser chamado?"
          autoComplete="nickname"
          maxLength={24}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <button className="btn primary" disabled={pick === undefined}>
        Confirmar cartela <ArrowRight size={21} />
      </button>
    </form>
  )
}

function Player({ state, play, open, notify }: Controls & { open: Open; notify: (s: string) => void }) {
  const { name, mode, drawn, card, marks, auto, winners } = state
  const unlucky = mode === 'unlucky'
  const won = !!name && winners.includes(name)
  const winning = won && card ? winningPattern(mode, card, new Set(marks), state.target) : undefined
  const hit = unlucky && !won ? drawn.find((n) => card!.includes(n)) : undefined
  return (
    <div className="stack player">
      <Latest drawn={drawn} open={open} />
      <div className="between">
        <h2>{name}</h2>
        <span className="tag">
          {mode === 'count' ? `${marks?.length ?? 0} de ${state.target ?? defaultTarget}` : modes[mode][0]}
        </span>
      </div>
      <div
        className={hit ? 'ticket eliminated' : 'ticket'}
        style={{ backgroundColor: hit ? '#e1dfe6' : colors[state.color ?? 0] }}
      >
        {unlucky && (
          <div className="inline survival" role="status">
            {hit ? (
              <>
                <CircleX size={20} /> Fora da rodada · Saiu o {hit}
              </>
            ) : (
              <>
                <CircleCheck size={20} />
                {won ? 'Você venceu!' : winners.length ? 'Rodada encerrada' : 'Você está no jogo'}
              </>
            )}
          </div>
        )}
        <CardHeading />
        <div className="grid">
          {card!.map((n, index) => {
            const marked = marks!.includes(n)
            const highlight = winning?.includes(index)
            return !n ? (
              <span
                key={n}
                className={highlight ? 'free win-cell' : 'free'}
                aria-label={highlight ? 'Centro livre, combinação vencedora' : 'Centro livre'}
              >
                <Star fill="currentColor" />
              </span>
            ) : (
              <button
                key={n}
                className={highlight ? 'win-cell' : hit === n ? 'first-hit' : undefined}
                aria-label={highlight ? n + ', combinação vencedora' : undefined}
                aria-pressed={marked}
                disabled={!!winners.length || marked || auto}
                onClick={() =>
                  drawn.includes(n)
                    ? play({ type: 'mark', number: n })
                    : notify('O número ' + n + ' ainda não saiu.')
                }
              >
                <span>{n}</span>
              </button>
            )
          })}
        </div>
      </div>
      {winning ? (
        <div className="inline tips win-tip">
          <Trophy size={18} />
          Combinação vencedora
        </div>
      ) : (
        <div className="tips">
          <strong>{hit ? 'Sua cartela volta na próxima rodada.' : modeGoal(mode, state.target)}</strong>
          <p>
            {unlucky
              ? 'A marcação é automática no Azarão.'
              : auto
                ? 'Preenchimento automático ligado.'
                : 'Toque nos números que já saíram.'}
          </p>
        </div>
      )}
    </div>
  )
}
