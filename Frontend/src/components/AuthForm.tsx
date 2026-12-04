import { useState, type FormEvent } from 'react'
import { isSignedIn, submitCredentials } from '../services/authService'
import { Button } from './ui/button'

const inputClass = 'w-full rounded-lg border border-line bg-background px-3 py-2.5 focus-visible:outline-2 focus-visible:outline-primary'

export function AuthForm({ expired, onSignedIn }: { expired: boolean; onSignedIn: () => void }) {
  const [registering, setRegistering] = useState(false)
  const [email, setEmail] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(expired ? 'Your session ended. Sign in to continue.' : '')
  const title = registering ? 'Create an account' : 'Sign in to Dot'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = event.currentTarget
    const data = new FormData(form)
    setPending(true)
    setError('')
    setNotice('')
    try {
      await submitCredentials(registering ? 'register' : 'login', String(data.get('email')).trim(), String(data.get('password')))
      if (registering) {
        switchMode(false)
        setNotice('Account created. Sign in to start chatting.')
      } else if (await isSignedIn()) {
        onSignedIn()
      } else {
        setError('Dot could not start a session. Make sure cookies are enabled and try again.')
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Something went wrong. Try again.')
    } finally {
      setPending(false)
    }
  }

  function switchMode(register: boolean) {
    setRegistering(register)
    setShowPassword(false)
    setError('')
    setNotice('')
  }

  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <section className="w-full max-w-sm space-y-5 rounded-2xl border border-line bg-panel p-5 sm:p-7" aria-labelledby="auth-title">
        <div className="brand"><span className="brand-mark" aria-hidden="true"><i /></span>Dot<span className="brand-period">.</span></div>
        <h1 id="auth-title" className="text-2xl font-semibold">{title}</h1>
        {notice && <p role="status" className="text-sm text-muted">{notice}</p>}
        <form onSubmit={submit} method="post" className="space-y-4">
          <fieldset disabled={pending} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-sm font-medium">Email</label>
              <input id="auth-email" name="email" type="email" autoComplete="username" spellCheck={false}
                enterKeyHint="next" maxLength={256} required value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="auth-password" className="text-sm font-medium">Password</label>
                <Button variant="ghost" aria-controls="auth-password" onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? 'Hide password' : 'Show password'}
                </Button>
              </div>
              <input key={String(registering)} id="auth-password" name="password" type={showPassword ? 'text' : 'password'}
                autoComplete={registering ? 'new-password' : 'current-password'} enterKeyHint="done"
                minLength={registering ? 12 : undefined} maxLength={1024} required
                aria-describedby={registering ? 'password-requirements' : undefined} className={inputClass} />
              {registering && <p id="password-requirements" className="text-sm text-muted">Use at least 12 characters, including uppercase, lowercase, a number, and a symbol.</p>}
            </div>
          </fieldset>
          {error && <p role="alert" className="text-sm text-rose-200">{error}</p>}
          <Button type="submit" disabled={pending} className="w-full">
            {pending ? (registering ? 'Creating account…' : 'Signing in…') : (registering ? 'Create account' : 'Sign in')}
          </Button>
        </form>
        <Button variant="outline" disabled={pending} className="w-full" onClick={() => switchMode(!registering)}>
          {registering ? 'Back to sign in' : 'Create an account'}
        </Button>
      </section>
    </main>
  )
}
