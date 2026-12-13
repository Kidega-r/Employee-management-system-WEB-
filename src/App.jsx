import { useCallback, useEffect, useState } from 'react'
import { adminLogin } from './admin_login'
import { getCurrentSession, login, logout, registerEmployee } from './api'
import AdminDashboard from './components/AdminDashboard'
import AttendanceScanner from './components/AttendanceScanner'
import EmployeeProfile from './components/EmployeeProfile'
import EmployeeDashboard from './components/EmployeeDashboard'
import AdminLogin from './pages/AdminLogin'
import { applyAppearance } from './settingsPreferences'
import './App.css'
import './ThemePreferences.css'

const MIN_AUTH_FEEDBACK_MS = 3000

function keepFeedbackVisible(startedAt) {
  const remaining = MIN_AUTH_FEEDBACK_MS - (performance.now() - startedAt)
  return remaining > 0 ? new Promise((resolve) => window.setTimeout(resolve, remaining)) : Promise.resolve()
}

function Icon({ name, size = 20 }) {
  const paths = {
    arrow: <><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>,
    grid: <><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="8" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /><rect x="13" y="13" width="8" height="8" rx="2" /></>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 1 1 8 0v3" /></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.9M16 3.2a4 4 0 0 1 0 7.6" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
    eyeOff: <><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" /><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a16 16 0 0 1-3 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10 10 0 0 0 3-.5" /></>,
    spark: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /><path d="m19 14 1 2.5 2.5 1-2.5 1L19 21l-1-2.5-2.5-1 2.5-1L19 14Z" /></>,
  }

  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  )
}

function Brand() {
  return (
    <div className="brand">
      <span className="brand-symbol"><Icon name="grid" size={19} /></span>
      <span>Pearl <b>Workforce</b></span>
    </div>
  )
}

function App() {
  const [user, setUser] = useState(null)
  const [portal, setPortal] = useState('employee')
  const [mode, setMode] = useState('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [gender, setGender] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [address, setAddress] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [registrationSubmitted, setRegistrationSubmitted] = useState(false)
  const [attendanceScannerOpen, setAttendanceScannerOpen] = useState(false)
  const [employeeProfileOpen, setEmployeeProfileOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [authAction, setAuthAction] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [toast, setToast] = useState(null)

  const showToast = useCallback((message, tone = 'success') => {
    setToast({ message, tone, id: Date.now() })
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const timeout = window.setTimeout(() => setToast(null), 4500)
    return () => window.clearTimeout(timeout)
  }, [toast])

  useEffect(() => {
    let mounted = true
    getCurrentSession()
      .then((sessionUser) => {
        if (mounted && sessionUser) setUser(sessionUser)
      })
      .catch(() => {
        if (mounted) setNotice('Sign in to connect to your workspace.')
      })
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    applyAppearance(user?.user_id)
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const handleThemeChange = () => {
      if (document.documentElement.dataset.themeMode === 'system') {
        document.documentElement.dataset.theme = media.matches ? 'dark' : 'light'
      }
    }
    media.addEventListener('change', handleThemeChange)
    return () => media.removeEventListener('change', handleThemeChange)
  }, [user?.user_id])

  function selectPortal(nextPortal) {
    setPortal(nextPortal)
    setMode('signin')
    setError('')
    setNotice('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (mode === 'register') {
      if (password.length < 8 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
        setError('Password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a number.')
        return
      }
      if (password !== passwordConfirmation) {
        setError('Password and confirmation do not match.')
        return
      }
    }
    const startedAt = performance.now()
    setLoading(true)
    setAuthAction(mode === 'register' ? 'Creating your account' : 'Signing you in')
    setError('')
    setNotice('')
    try {
      if (mode === 'register') {
        const registration = await registerEmployee({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          password,
          passwordConfirmation,
          phone: phone.trim(),
          gender,
          dateOfBirth,
          address: address.trim(),
        })
        setNotice(registration.message || 'Registration submitted. Your account is awaiting approval by Admin. You can sign in once it has been approved.')
        setRegistrationSubmitted(true)
        setFirstName('')
        setLastName('')
        setPassword('')
        setPasswordConfirmation('')
        setPhone('')
        setGender('')
        setDateOfBirth('')
        setAddress('')
      } else {
        const response = portal === 'admin'
          ? await adminLogin(email.trim(), password)
          : { user: await login(email.trim(), password) }
        setUser(response.user)
        setAttendanceScannerOpen(false)
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to complete your request.')
    } finally {
      await keepFeedbackVisible(startedAt)
      setLoading(false)
      setAuthAction('')
    }
  }

  async function handleLogout() {
    const startedAt = performance.now()
    setAuthAction('Signing you out')
    try {
      await logout()
      setUser(null)
      setPassword('')
      setAttendanceScannerOpen(false)
      setEmployeeProfileOpen(false)
      setNotice('')
      setError('')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to sign out.')
    } finally {
      await keepFeedbackVisible(startedAt)
      setAuthAction('')
    }
  }

  if (user && ['admin', 'hr'].includes(String(user.role_name || '').toLowerCase())) {
    return (
      <>
        <AdminDashboard user={user} onLogout={handleLogout} sessionError={error} onToast={showToast} />
        {toast && <div className={`app-toast ${toast.tone}`} role="status" key={toast.id}><span aria-hidden="true">{toast.tone === 'error' ? '!' : '✓'}</span>{toast.message}<button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification">×</button></div>}
        {authAction && <BusyOverlay message={authAction} />}
      </>
    )
  }

  if (user) {
    if (employeeProfileOpen) {
      return (
        <main className="signed-in">
          <header><Brand /><button className="signout" onClick={handleLogout} type="button">Sign out <Icon name="arrow" size={17} /></button></header>
          <EmployeeProfile userRole="employee" onBack={() => setEmployeeProfileOpen(false)} />
          {toast && <div className={`app-toast ${toast.tone}`} role="status" key={toast.id}><span aria-hidden="true">{toast.tone === 'error' ? '!' : '✓'}</span>{toast.message}<button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification">×</button></div>}
          {authAction && <BusyOverlay message={authAction} />}
        </main>
      )
    }
    if (attendanceScannerOpen) {
      return (
        <main className="signed-in">
          <header><Brand /><button className="signout" onClick={handleLogout} type="button">Sign out <Icon name="arrow" size={17} /></button></header>
          <AttendanceScanner onBack={() => setAttendanceScannerOpen(false)} />
          {toast && <div className={`app-toast ${toast.tone}`} role="status" key={toast.id}><span aria-hidden="true">{toast.tone === 'error' ? '!' : '✓'}</span>{toast.message}<button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification">×</button></div>}
          {authAction && <BusyOverlay message={authAction} />}
        </main>
      )
    }
    return (
      <>
          <EmployeeDashboard
            user={user}
            onOpenProfile={() => setEmployeeProfileOpen(true)}
            onOpenScanner={() => setAttendanceScannerOpen(true)}
            onLogout={handleLogout}
            onToast={showToast}
            sessionError={error}
          />
        {toast && <div className={`app-toast ${toast.tone}`} role="status" key={toast.id}><span aria-hidden="true">{toast.tone === 'error' ? '!' : '✓'}</span>{toast.message}<button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification">×</button></div>}
        {authAction && <BusyOverlay message={authAction} />}
      </>
    )
  }

  if (window.location.pathname === '/admin-login') {
    return <AdminLogin />
  }

  const registering = mode === 'register'
  return (
    <main className="auth-page">
      <section className="brand-panel">
        <Brand />
        <div className="brand-message">
          <span className="kicker"><Icon name="spark" size={15} /> PEOPLE OPERATIONS, MADE HUMAN</span>
          <h1>Great work starts with <em>great people.</em></h1>
          <p>One thoughtful place to support your people, grow your teams, and move work forward.</p>
          <div className="feature-list">
            <div><span><Icon name="users" /></span><p><b>Your people, in sync</b><small>Everything connected in one place</small></p></div>
            <div><span><Icon name="shield" /></span><p><b>People-first by design</b><small>Support your team at every step</small></p></div>
          </div>
        </div>
        <div className="panel-foot">BUILT AROUND PEOPLE <span /> PEARL WORKFORCE</div>
      </section>

      <section className="form-panel">
        <div className="form-wrap">
          <div className="mobile-brand"><Brand /></div>
          {registrationSubmitted ? (
            <article className="registration-confirmation" role="status" aria-live="polite">
              <span className="registration-confirmation-icon" aria-hidden="true"><Icon name="shield" size={30} /></span>
              <p className="registration-confirmation-eyebrow">REGISTRATION SUBMITTED</p>
              <h2>Your account is awaiting approval</h2>
              <p>An Admin/HR team member needs to approve your account before you can sign in. You can sign in once it has been approved.</p>
              <button className="submit" type="button" onClick={() => { setRegistrationSubmitted(false); setMode('signin'); setError(''); setNotice('') }}>
                Return to sign in <Icon name="arrow" size={18} />
              </button>
            </article>
          ) : <>
          <div className="form-topline"><span>WELCOME TO YOUR WORKSPACE</span><span className="secure"><Icon name="shield" size={15} /> SECURE ACCESS</span></div>
          <div className="heading">
            <h2>{registering ? 'Create your account' : portal === 'admin' ? 'Welcome back, Admin' : 'Welcome back'}</h2>
            <p>{registering ? 'Start your journey with your organization.' : portal === 'admin' ? 'Sign in to manage your people and operations.' : 'Sign in to continue to your people workspace.'}</p>
          </div>
          {error && <p className="message error" role="alert">{error}</p>}
          {notice && <p className="message notice" role="status">{notice}</p>}
          <form onSubmit={handleSubmit}>
            {registering && <div className="name-fields">
              <label>First name<span className="input-wrap"><Icon name="user" size={18} /><input autoComplete="given-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} placeholder="First name" required /></span></label>
              <label>Last name<span className="input-wrap"><Icon name="user" size={18} /><input autoComplete="family-name" value={lastName} onChange={(event) => setLastName(event.target.value)} placeholder="Last name" required /></span></label>
            </div>}
            <label>Email address<span className="input-wrap"><Icon name="mail" size={18} /><input type="email" autoComplete="email" maxLength="150" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" required /></span></label>
            <label>Password<span className="input-wrap"><Icon name="lock" size={18} /><input type={showPassword ? 'text' : 'password'} autoComplete={registering ? 'new-password' : 'current-password'} minLength={registering ? 8 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={registering ? 'At least 8 characters' : 'Enter your password'} required /><button className="password-toggle" type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}><Icon name={showPassword ? 'eyeOff' : 'eye'} size={18} /></button></span></label>
            {!registering && portal === 'employee' && (
              <p className="signup-prompt">New to your organization? <button type="button" onClick={() => { setMode('register'); setError(''); setNotice('') }}>Create an account</button></p>
            )}
            {registering && <>
            <p className="password-guidance">Use at least 8 characters, including uppercase and lowercase letters and a number.</p>
            <label>Confirm password<span className="input-wrap"><Icon name="lock" size={18} /><input type="password" autoComplete="new-password" minLength="8" value={passwordConfirmation} onChange={(event) => setPasswordConfirmation(event.target.value)} placeholder="Re-enter your password" required /></span></label>
            <div className="registration-details">
              <label>Phone (optional)<span className="input-wrap"><Icon name="mail" size={18} /><input type="tel" autoComplete="tel" maxLength="30" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Phone number" /></span></label>
              <label>Gender (optional)<span className="input-wrap"><Icon name="user" size={18} /><select value={gender} onChange={(event) => setGender(event.target.value)}><option value="">Select</option><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option></select></span></label>
              <label>Date of birth (optional)<span className="input-wrap"><Icon name="user" size={18} /><input type="date" autoComplete="bday" value={dateOfBirth} onChange={(event) => setDateOfBirth(event.target.value)} /></span></label>
              <label className="registration-address">Address (optional)<textarea maxLength="2000" value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Your address" /></label>
            </div>
            </>}
            <button className="submit" type="submit" disabled={loading} aria-busy={loading}>
              {loading && <span className="workforce-spinner" aria-hidden="true" />}
              <span>{loading ? registering ? 'Creating your account…' : 'Signing you in…' : registering ? 'Create account' : 'Sign in securely'}</span>
              {!loading && <Icon name="arrow" size={18} />}
            </button>
          </form>
          {portal === 'employee'
            ? registering && <p className="switch-mode">Already have an account? <button type="button" onClick={() => { setMode('signin'); setError(''); setNotice('') }}>Sign in</button></p>
            : <p className="admin-hint"><Icon name="lock" size={15} /> Administrator access for authorized accounts only.</p>}
          <footer><span>© 2026 Pearl Workforce</span><a className="admin-login-link" href="/admin-login">Admin sign in</a></footer>
          </>}
        </div>
      </section>
      {authAction && <BusyOverlay message={authAction} />}
    </main>
  )
}

function BusyOverlay({ message }) {
  const details = message === 'Signing you out'
    ? 'Ending your secure session…'
    : message === 'Creating your account'
      ? 'Setting up your secure workspace…'
      : 'Verifying your credentials…'
  return (
    <div className="auth-busy-overlay" role="status" aria-live="assertive" aria-busy="true">
      <div className="auth-busy-card">
        <div className="auth-busy-spinner" aria-hidden="true"><span /><i>✦</i></div>
        <p className="auth-busy-eyebrow">PEARL WORKFORCE</p>
        <h2>{message}<span className="busy-ellipsis" aria-hidden="true">…</span></h2>
        <p className="auth-busy-detail">{details}</p>
        <div className="auth-busy-progress"><span /></div>
      </div>
    </div>
  )
}

export default App
