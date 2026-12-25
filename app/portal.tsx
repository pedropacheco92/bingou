'use client'

import { useState, type ReactNode } from 'react'
import { ArrowRight, LogIn, Plus } from 'lucide-react'
import { Dialog, Header, saveIdentity, sessionKey } from './shared'
import { Footer } from './footer'

export function Portal({ children, supportUrl }: { children: ReactNode; supportUrl?: string }) {
  const [joining, setJoining] = useState(false)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  const [code, setCode] = useState('')

  async function create() {
    setCreating(true)
    setError('')
    let socket: ReturnType<typeof import('./connection').connection> | undefined
    try {
      const token = sessionKey()
      socket = (await import('./connection')).connection()
      socket.connect()
      const result = await socket.timeout(9000).emitWithAck('create', token)
      if (!result.code) throw new Error()
      saveIdentity(result.code, token)
      location.assign('/' + result.code)
    } catch {
      setCreating(false)
      setError('Não foi possível criar a sala. Confira a conexão e tente de novo.')
    } finally {
      socket?.disconnect()
    }
  }

  return (
    <div className="home-page">
      <Header />
      <main>
        <div className="home">
          <div className="hero">
            <img className="mascots" src="/dupla.svg" width="540" height="294" alt="" />
            <h1>
              Bingo{' '}
              <span>
                online
                <svg viewBox="0 0 245 20" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M4 14Q99-9 237 8Q245 10 240 14Q116 5 7 20Q-2 21 4 14" fill="currentColor" />
                </svg>
              </span>
            </h1>
            <p>Jogue grátis com amigos, no celular ou no computador. Sem cadastro.</p>
            <div className="actions">
              <button className="btn primary" onClick={create} disabled={creating}>
                <Plus size={25} />
                {creating ? 'Criando…' : 'Criar sala'}
              </button>
              <button
                className="btn"
                onClick={() => {
                  setError('')
                  setJoining(true)
                }}
                disabled={creating}
              >
                <LogIn size={22} />
                Entrar com código
              </button>
              {error && !joining && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
            </div>
          </div>
        </div>
        {children}
      </main>
      <Footer supportUrl={supportUrl} />
      {joining && (
        <Dialog
          title="Entrar na sala"
          close={() => {
            setJoining(false)
            setError('')
          }}
        >
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault()
              const id = code
                .trim()
                .replace(/[?#].*$/, '')
                .replace(/\/$/, '')
                .split('/')
                .at(-1)!
                .toUpperCase()
              if (!/^[A-Z0-9]{6}$/.test(id))
                return setError('Digite o código de 6 caracteres ou cole o link da sala.')
              location.assign('/' + id)
            }}
          >
            <label>
              Código ou link da sala
              <input
                placeholder="Ex. AB2C3D"
                value={code}
                required
                autoComplete="off"
                autoCapitalize="characters"
                onChange={(event) => {
                  setCode(event.target.value)
                  setError('')
                }}
              />
            </label>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <button className="btn primary">
              Entrar <ArrowRight size={21} />
            </button>
          </form>
        </Dialog>
      )}
    </div>
  )
}
