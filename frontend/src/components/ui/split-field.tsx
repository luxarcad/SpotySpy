import { animate, AnimatePresence, motion, useReducedMotion } from 'motion/react'
import * as React from 'react'

type Mode = 'login' | 'register'
type Phase = 'idle' | 'checking' | 'denied' | 'done'

export interface SplitFieldAuthProps {
  onLogin: (creds: { identifier: string; password: string }) => Promise<void>
  onRegister: (creds: { username: string; email: string; password: string }) => Promise<void>
  onSocialLogin?: (provider: 'google' | 'meta') => void
  logo?: React.ReactNode
  glass?: boolean
  className?: string
}

const FIELD = 52
const DOT = 8
const PITCH = 13
const PAD = 16
const EASE = [0.22, 1, 0.36, 1] as const
const fade = 'linear-gradient(90deg, transparent 4px, black 26px)'
const mix = (color: string, percent: number) => `color-mix(in oklab, ${color} ${percent}%, transparent)`

function Spinner() {
  return (
    <svg viewBox="0 0 16 16" className="size-4 animate-spin" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.75" />
      <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  )
}

export function SplitField({
  onLogin,
  onRegister,
  onSocialLogin,
  logo,
  glass = true,
  className = '',
}: SplitFieldAuthProps) {
  const id = React.useId()
  const reduced = useReducedMotion() ?? false

  const [mode, setMode] = React.useState<Mode>('login')
  const [phase, setPhase] = React.useState<Phase>('idle')
  const [username, setUsername] = React.useState('')
  const [identifier, setIdentifier] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [confirmPassword, setConfirmPassword] = React.useState('')
  const [peek, setPeek] = React.useState(-1)
  const [focused, setFocused] = React.useState(false)
  const [message, setMessage] = React.useState('')
  const [trackWidth, setTrackWidth] = React.useState(328)

  const trackRef = React.useRef<HTMLDivElement>(null)
  const peekTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)

  React.useLayoutEffect(() => {
    const el = trackRef.current
    if (!el) return
    const measure = () => setTrackWidth(el.offsetWidth)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  React.useEffect(() => () => clearTimeout(peekTimer.current), [])

  const shake = () => {
    if (!reduced && trackRef.current) {
      animate(trackRef.current, { x: [0, -7, 6, -4, 3, 0] }, { duration: 0.34, ease: 'easeOut' })
    }
  }

  const switchMode = (nextMode: Mode) => {
    if (phase === 'checking' || phase === 'done') return
    setMode(nextMode)
    setPhase('idle')
    setMessage('')
    setPassword('')
    setConfirmPassword('')
  }

  const typePassword = (val: string) => {
    if (phase === 'denied') setPhase('idle')
    setMessage('')
    clearTimeout(peekTimer.current)
    const nextLen = Array.from(val).length
    if (nextLen === Array.from(password).length + 1) {
      setPeek(nextLen - 1)
      peekTimer.current = setTimeout(() => setPeek(-1), 650)
    } else {
      setPeek(-1)
    }
    setPassword(val)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (phase === 'checking' || phase === 'done') return

    if (mode === 'login') {
      if (!identifier.trim() || !password) {
        setMessage(!identifier.trim() ? 'Escribe tu usuario o correo.' : 'Escribe tu contraseña.')
        return
      }
    } else {
      if (username.trim().length < 3) {
        setMessage('El usuario debe tener al menos 3 caracteres.')
        return
      }
      if (!identifier.includes('@')) {
        setMessage('Escribe un correo electrónico válido.')
        return
      }
      if (password.length < 6) {
        setMessage('La contraseña debe tener mínimo 6 caracteres.')
        return
      }
      if (password !== confirmPassword) {
        setPhase('denied')
        shake()
        setMessage('Las contraseñas no coinciden.')
        return
      }
    }

    setMessage('')
    setPeek(-1)
    setPhase('checking')
    try {
      if (mode === 'login') {
        await onLogin({ identifier: identifier.trim(), password })
      } else {
        await onRegister({
          username: username.trim(),
          email: identifier.trim().toLowerCase(),
          password,
        })
      }
      setPhase('done')
    } catch (err) {
      setPhase('denied')
      shake()
      setMessage(err instanceof Error ? err.message : 'No se pudo autenticar.')
    }
  }

  const chars = Array.from(password)
  const overflow = Math.min(0, trackWidth - PAD - (PAD + chars.length * PITCH + 6))
  const busy = phase === 'checking' || phase === 'done'

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      style={
        glass
          ? {
              backgroundColor: 'rgba(18, 18, 33, 0.72)',
              backdropFilter: 'blur(28px) saturate(1.5)',
              WebkitBackdropFilter: 'blur(28px) saturate(1.5)',
            }
          : undefined
      }
      className={`w-full max-w-sm rounded-3xl border border-white/12 p-7 text-white shadow-[0_32px_80px_-24px_rgba(0,0,0,0.8)] ${className}`}
    >
      {logo ? <div className="mb-4">{logo}</div> : null}

      <div className="mb-5 flex rounded-full border border-white/10 bg-white/5 p-1">
        {(['login', 'register'] as const).map((m) => (
          <button
            key={m}
            type="button"
            disabled={busy}
            onClick={() => switchMode(m)}
            className={`flex-1 rounded-full py-1.5 text-xs font-semibold transition ${
              mode === m
                ? 'bg-gradient-to-r from-[#ff4ecd] to-[#7f5cff] text-white shadow-sm'
                : 'text-white/60 hover:text-white'
            }`}
          >
            {m === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
          </button>
        ))}
      </div>

      <h2 className="text-2xl font-semibold tracking-tight">
        {mode === 'login' ? 'Bienvenido a Spotyspy' : 'Crea tu cuenta'}
      </h2>
      <p className="mt-1 text-sm text-white/60">
        {mode === 'login'
          ? 'Tu música privada, donde la dejaste.'
          : 'Guarda playlists, favoritas y ecualizador.'}
      </p>

      <AnimatePresence initial={false}>
        {mode === 'register' && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.25, ease: EASE }}
            className="overflow-hidden"
          >
            <label htmlFor={`${id}-username`} className="mt-4 block text-sm font-medium text-white/85">
              Nombre de usuario
            </label>
            <input
              id={`${id}-username`}
              type="text"
              autoComplete="username"
              placeholder="ej. arata69"
              value={username}
              disabled={busy}
              onChange={(e) => {
                setUsername(e.target.value)
                setMessage('')
              }}
              style={{ height: FIELD }}
              className="mt-1.5 block w-full rounded-xl border border-white/15 bg-white/5 px-4 text-sm text-white outline-none transition focus:border-[#ff4ecd] focus:ring-2 focus:ring-[#ff4ecd]/25"
            />
          </motion.div>
        )}
      </AnimatePresence>

      <label htmlFor={`${id}-identifier`} className="mt-4 block text-sm font-medium text-white/85">
        {mode === 'login' ? 'Usuario o correo' : 'Correo electrónico'}
      </label>
      <input
        id={`${id}-identifier`}
        type={mode === 'login' ? 'text' : 'email'}
        autoComplete={mode === 'login' ? 'username' : 'email'}
        placeholder={mode === 'login' ? 'arata69 o tu@correo.com' : 'tu@correo.com'}
        value={identifier}
        disabled={busy}
        onChange={(e) => {
          setIdentifier(e.target.value)
          setMessage('')
        }}
        style={{ height: FIELD }}
        className="mt-1.5 block w-full rounded-xl border border-white/15 bg-white/5 px-4 text-sm text-white outline-none transition focus:border-[#ff4ecd] focus:ring-2 focus:ring-[#ff4ecd]/25"
      />

      <label htmlFor={`${id}-password`} className="mt-4 block text-sm font-medium text-white/85">
        Contraseña
      </label>
      <div
        ref={trackRef}
        className="relative mt-1.5 rounded-xl border bg-white/5 transition-colors"
        style={{
          height: FIELD,
          borderColor:
            phase === 'done'
              ? '#58e6a9'
              : phase === 'denied'
                ? '#ef4444'
                : focused
                  ? '#ff4ecd'
                  : 'rgba(255,255,255,0.15)',
          boxShadow: focused
            ? `0 0 0 3px ${mix(phase === 'denied' ? '#ef4444' : '#ff4ecd', 25)}`
            : 'none',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl"
          style={overflow < 0 ? { maskImage: fade, WebkitMaskImage: fade } : undefined}
        >
          <div className="absolute inset-y-0 left-0 transition-transform duration-150" style={{ transform: `translateX(${overflow}px)` }}>
            {chars.map((ch, i) => (
              <span
                key={i}
                className="absolute top-1/2 left-0"
                style={{ width: DOT, height: DOT, marginTop: -DOT / 2, transform: `translateX(${PAD + i * PITCH}px)` }}
              >
                <span
                  className={`absolute inset-0 rounded-full transition-transform duration-150 ${
                    phase === 'denied' ? 'bg-red-400' : phase === 'done' ? 'bg-[#58e6a9]' : 'bg-white'
                  }`}
                  style={{ transform: peek === i ? 'scale(0)' : 'scale(1)' }}
                />
                <span
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-sm text-white transition-opacity"
                  style={{ opacity: peek === i ? 1 : 0 }}
                >
                  {peek === i ? ch : ''}
                </span>
              </span>
            ))}
          </div>
        </div>

        <input
          id={`${id}-password`}
          type="password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          value={password}
          disabled={busy}
          onChange={(e) => typePassword(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className="absolute inset-0 size-full cursor-text rounded-xl bg-transparent px-4 text-transparent caret-transparent outline-none selection:bg-transparent"
        />
      </div>

      <AnimatePresence initial={false}>
        {mode === 'register' && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.25, ease: EASE }}
            className="overflow-hidden"
          >
            <label htmlFor={`${id}-confirm`} className="mt-4 block text-sm font-medium text-white/85">
              Confirmar contraseña
            </label>
            <input
              id={`${id}-confirm`}
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              disabled={busy}
              onChange={(e) => {
                setConfirmPassword(e.target.value)
                setMessage('')
              }}
              style={{ height: FIELD }}
              className="mt-1.5 block w-full rounded-xl border border-white/15 bg-white/5 px-4 text-sm text-white outline-none transition focus:border-[#ff4ecd] focus:ring-2 focus:ring-[#ff4ecd]/25"
            />
          </motion.div>
        )}
      </AnimatePresence>

      <div role="alert" className="min-h-6 pt-1.5">
        {message ? <p className="text-xs text-red-400">{message}</p> : null}
      </div>

      <button
        type="submit"
        disabled={busy}
        style={{ height: FIELD }}
        className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff4ecd] to-[#7f5cff] text-sm font-semibold text-white shadow-[0_10px_28px_-6px_rgba(255,78,205,0.5)] transition hover:brightness-110 disabled:opacity-60"
      >
        {phase === 'checking' && <Spinner />}
        {phase === 'done'
          ? 'Listo ✓'
          : phase === 'checking'
            ? 'Verificando...'
            : mode === 'login'
              ? 'Entrar a Spotyspy'
              : 'Crear cuenta'}
      </button>

      <div className="my-4 flex items-center gap-3 text-xs text-white/40">
        <span className="h-px flex-1 bg-white/10" />
        <span>o continúa con</span>
        <span className="h-px flex-1 bg-white/10" />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={busy}
          onClick={() => onSocialLogin?.('google')}
          className="flex h-11 items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/5 text-xs font-medium text-white/90 transition hover:bg-white/10"
        >
          <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
            <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z" />
          </svg>
          Google
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => onSocialLogin?.('meta')}
          className="flex h-11 items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/5 text-xs font-medium text-white/90 transition hover:bg-white/10"
        >
          <svg viewBox="0 0 24 24" className="size-4 text-[#0081FB]" fill="currentColor" aria-hidden="true">
            <path d="M6.9 6C4.2 6 2 8.7 2 12.1c0 3.2 1.9 5.9 4.5 5.9 1.9 0 3.3-1.1 4.6-3.3l.9-1.5.9 1.5c1.3 2.2 2.7 3.3 4.6 3.3 2.6 0 4.5-2.7 4.5-5.9C22 8.7 19.8 6 17.1 6c-2.1 0-3.7 1.4-5.1 3.7C10.6 7.4 9 6 6.9 6zm0 2.3c1.2 0 2.3 1 3.5 3l-.9 1.5c-1 1.6-1.9 2.9-3 2.9-1.3 0-2.2-1.5-2.2-3.6 0-2.1.9-3.8 2.6-3.8zm10.2 0c1.7 0 2.6 1.7 2.6 3.8 0 2.1-.9 3.6-2.2 3.6-1.1 0-2-.9-3-2.9l-.9-1.5c1.2-2 2.3-3 3.5-3z" />
          </svg>
          Meta
        </button>
      </div>
    </form>
  )
}