import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Eye, EyeOff, Sprout, CheckCircle2, ShieldCheck, Mail } from 'lucide-react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { readStore, writeStore } from '../lib/storage'
import { apiRequest, hasBackend } from '../lib/api'

async function derivePassword(password, saltBytes) {
  const salt = saltBytes || crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name:'PBKDF2', salt, iterations:160000, hash:'SHA-256' }, key, 256)
  return { hash:Array.from(new Uint8Array(bits), byte=>byte.toString(16).padStart(2,'0')).join(''), salt:Array.from(salt, byte=>byte.toString(16).padStart(2,'0')).join('') }
}

export default function AuthPage({ mode='login' }) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const resetToken = searchParams.get('token') || ''
  const resetPassword = mode === 'forgot' && hasBackend && Boolean(resetToken)
  const requestPasswordReset = mode === 'forgot' && hasBackend && !resetToken
  const register = mode === 'register'
  const forgot = mode === 'forgot'
  const minimumPasswordLength = hasBackend ? 12 : 8
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)
  const [serverSession, setServerSession] = useState(hasBackend ? 'checking' : 'guest')
  const [form, setForm] = useState({ name:'', email:'', password:'', confirmPassword:'' })
  const authenticated = !hasBackend && Boolean(readStore('authUser', null))
  useEffect(() => {
    if (!hasBackend) return
    let active = true
    apiRequest('/api/v1/auth/me').then(result => {
      if (!active) return
      writeStore('authUser', result.user)
      setServerSession('signed-in')
    }).catch(() => {
      if (!active) return
      writeStore('authUser', null)
      setServerSession('guest')
    })
    return () => { active = false }
  }, [])
  if (hasBackend && serverSession === 'checking') return <div className="boot-screen"><div className="boot-mark"><Sprout size={24} aria-hidden="true"/></div><span>Checking your farmer account…</span></div>
  if ((authenticated || (hasBackend && serverSession === 'signed-in')) && !forgot) return <Navigate to="/dashboard" replace/>
  const update = (key,value) => setForm(current=>({...current,[key]:value}))

  const submit = async event => {
    event.preventDefault(); setError(''); setSuccess(''); setBusy(true)
    try {
      const email = form.email.trim().toLowerCase()
      if (!email) throw new Error('Enter your email address.')
      if (forgot) {
        if (hasBackend && !resetToken) {
          await apiRequest('/api/v1/auth/password/forgot', { method: 'POST', body: { email } })
          setSuccess('If an active account matches that email, reset instructions have been sent.')
          return
        }
        if (form.password.length < minimumPasswordLength) throw new Error(`Use a password with at least ${minimumPasswordLength} characters.`)
        if (form.password !== form.confirmPassword) throw new Error('The passwords do not match.')
        if (hasBackend) {
          await apiRequest('/api/v1/auth/password/reset', { method: 'POST', body: { token: resetToken, password: form.password } })
          setSuccess('Your password has been reset. You can now sign in.')
          return
        }
        const accounts = readStore('prototypeAccounts', [])
        const index = accounts.findIndex(item=>item.email.toLowerCase()===email)
        if (index < 0) throw new Error('No local demo account was found for this email address.')
        const credentials = await derivePassword(form.password)
        const next = [...accounts]; next[index] = {...next[index],passwordHash:credentials.hash,salt:credentials.salt}
        const result = writeStore('prototypeAccounts',next)
        if (!result.ok) throw new Error(result.message)
        setSuccess('Password updated for this browser-only demo account. You can sign in now.')
        return
      }
      if (form.password.length < minimumPasswordLength) throw new Error(`Use a password with at least ${minimumPasswordLength} characters.`)
      if (register && !form.name.trim()) throw new Error('Enter your name to create the account.')
      if (register && form.password !== form.confirmPassword) throw new Error('Your passwords do not match.')
      if (hasBackend) {
        const body = register ? { name: form.name.trim(), email, password: form.password } : { email, password: form.password }
        const result = await apiRequest(register?'/api/v1/auth/register':'/api/v1/auth/login',{method:'POST',body})
        const saved = writeStore('authUser',result.user)
        if (!saved.ok) throw new Error(saved.message)
      } else {
        const accounts = readStore('prototypeAccounts',[])
        const existing = accounts.find(item=>item.email.toLowerCase()===email)
        if (register) {
          if (existing) throw new Error('An account with this email already exists in this browser.')
          const credentials = await derivePassword(form.password)
          const account = {id:crypto.randomUUID?.()||`${Date.now()}`,name:form.name.trim(),email,passwordHash:credentials.hash,salt:credentials.salt}
          const savedAccounts = writeStore('prototypeAccounts',[...accounts,account])
          if (!savedAccounts.ok) throw new Error(savedAccounts.message)
          const savedUser = writeStore('authUser',{id:account.id,name:account.name,email:account.email})
          if (!savedUser.ok) throw new Error(savedUser.message)
        } else {
          if (!existing) throw new Error('No matching demo account was found in this browser. Create an account first.')
          const salt = new Uint8Array(existing.salt.match(/.{2}/g).map(value=>parseInt(value,16)))
          const credentials = await derivePassword(form.password,salt)
          if (credentials.hash !== existing.passwordHash) throw new Error('Incorrect email or password.')
          const savedUser = writeStore('authUser',{id:existing.id,name:existing.name,email:existing.email})
          if (!savedUser.ok) throw new Error(savedUser.message)
        }
      }
      navigate('/dashboard',{replace:true})
    } catch (err) { setError(err.message||'Could not complete this request.') }
    finally { setBusy(false) }
  }

  return <div className="auth-layout">
    <aside className="auth-visual" style={{'--auth-photo':'url(https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1500&q=88)'}}>
      <Link to="/" className="auth-brand"><span className="brand-mark"><Sprout size={22}/></span><span className="brand-word">smartfarm<span>360</span><small>FARM MANAGEMENT, REIMAGINED</small></span></Link>
      <div className="auth-visual-copy"><span className="section-kicker">A CLEARER WAY TO GROW</span><h1>Bring your<br/>farm into <em>focus.</em></h1><p>Keep the land, the work and the numbers connected — with a workspace shaped around farmers.</p><div className="auth-benefits"><span><CheckCircle2 size={16}/> Multiple farms, one overview</span><span><CheckCircle2 size={16}/> Practical tools for everyday work</span><span><CheckCircle2 size={16}/> Records kept in one place</span></div></div>
      <div className="auth-visual-footer"><ShieldCheck size={15}/> Farmer-first workspace <span>SMARTFARM 360 / 06</span></div>
    </aside>
    <main className="auth-panel"><Link to="/" className="auth-back"><ArrowLeft size={15}/> Back to website</Link><section className="auth-card-v6"><span className="auth-card-icon"><Sprout size={20}/></span><span className="section-kicker">{forgot?'ACCOUNT RECOVERY':register?'YOUR FARM WORKSPACE':'WELCOME BACK'}</span><h2>{resetPassword?'Choose a new password':requestPasswordReset?'Recover your account':forgot?'Reset your password':register?'Create your account':'Sign in to your farm'}</h2><p className="auth-intro">{requestPasswordReset?'Enter your email and we will send a secure reset link if an account matches.':resetPassword?'Choose a new password for your farmer account.':forgot?'Update the password for your local demo account.':register?'A few details to set up your farmer workspace.':'Your farm workspace is ready when you are.'}</p>
      <form onSubmit={submit} className="auth-form-v6">{register&&<label className="field-v6"><span>Full name</span><input autoComplete="name" value={form.name} onChange={e=>update('name',e.target.value)} placeholder="e.g. Rahul Sharma" maxLength={80} required/></label>}{!resetPassword&&<label className="field-v6"><span>Email address</span><div className="input-icon-wrap"><Mail size={17}/><input type="email" autoComplete="email" value={form.email} onChange={e=>update('email',e.target.value)} placeholder="you@example.com" required/></div></label>}{!requestPasswordReset&&<><label className="field-v6"><span>{forgot?'New password':'Password'}</span><div className="input-icon-wrap"><input type={show?'text':'password'} autoComplete={register||forgot?'new-password':'current-password'} value={form.password} onChange={e=>update('password',e.target.value)} placeholder={`At least ${minimumPasswordLength} characters`} minLength={minimumPasswordLength} required/><button type="button" className="password-toggle" onClick={()=>setShow(v=>!v)} aria-label={show?'Hide password':'Show password'}>{show?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label>{(forgot||register)&&<label className="field-v6"><span>Confirm {forgot?'new ':''}password</span><div className="input-icon-wrap"><input type={show?'text':'password'} value={form.confirmPassword} onChange={e=>update('confirmPassword',e.target.value)} minLength={minimumPasswordLength} autoComplete="new-password" placeholder="Enter the password again" required/></div></label>}</>}{!register&&!forgot&&<div className="auth-row-meta"><span>Use your farmer account</span><Link to="/forgot-password">Forgot password?</Link></div>}{(register||resetPassword||forgot&&!hasBackend)&&<div className="auth-password-hint"><span className={form.password.length>=minimumPasswordLength?'valid':''}><CheckCircle2 size={13}/> At least {minimumPasswordLength} characters</span>{register&&<span className={form.confirmPassword&&form.confirmPassword===form.password?'valid':''}><CheckCircle2 size={13}/> Passwords match</span>}</div>}{error&&<div className="form-alert error" role="alert">{error}</div>}{success&&<div className="form-alert success" role="status">{success}</div>}<button className="auth-submit-v6" type="submit" disabled={busy}>{busy?'Please wait…':requestPasswordReset?'Send reset link':forgot?'Reset password':register?'Create farmer account':'Continue to workspace'} <ArrowRight size={17}/></button></form>
      <div className="auth-switch-v6">{forgot?<Link to="/login">Return to sign in</Link>:register?<>Already have an account? <Link to="/login">Sign in</Link></>:<>New to SmartFarm 360? <Link to="/register">Create an account</Link></>}</div>
      <div className="auth-disclosure"><ShieldCheck size={15}/><span>{hasBackend?'Sign-in is verified by the configured API. Farm records remain local in this frontend release.':'Demo mode: accounts and farm records stay in this browser on this device. Passwords are locally hashed, but this is not cloud authentication. Do not use real sensitive credentials.'}</span></div>
    </section></main>
  </div>
}
