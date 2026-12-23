import { useEffect, useState } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'
const categories = ['Roads', 'Water Supply', 'Waste Management', 'Streetlights', 'Drainage', 'Traffic', 'Other']
const statuses = ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected']

async function request(path, options = {}, token) {
  const headers = { ...(options.headers || {}) }
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(`${API}${path}`, { ...options, headers })
  const body = response.status === 204 ? null : await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(body?.detail || `Request failed (${response.status})`)
  return body
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('civicsense_token') || '')
  const [profile, setProfile] = useState(null)
  const [issues, setIssues] = useState([])
  const [imageUrls, setImageUrls] = useState({})
  const [mode, setMode] = useState('login')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [form, setForm] = useState({ full_name: '', email: '', password: '' })
  const [report, setReport] = useState({ title: '', description: '', category: 'Roads', location: '' })
  const [image, setImage] = useState(null)

  async function loadDashboard(activeToken = token) {
    const me = await request('/auth/me', {}, activeToken)
    setProfile(me)
    const list = me.role === 'admin'
      ? await request('/admin/issues', {}, activeToken)
      : await request('/issues', {}, activeToken)
    setIssues(list)
  }

  useEffect(() => {
    if (!token) return
    loadDashboard().catch((err) => { setError(err.message); logout() })
  }, [token])

  // Fetch protected complaint images with the signed-in user's bearer token.
  useEffect(() => {
    let cancelled = false
    const objectUrls = []

    async function loadImages() {
      const entries = await Promise.all(issues.filter(issue => issue.image_path).map(async issue => {
        try {
          const response = await fetch(`${API}/issues/${issue.id}/image`, {
            headers: { Authorization: `Bearer ${token}` },
          })
          if (!response.ok) return null
          const objectUrl = URL.createObjectURL(await response.blob())
          objectUrls.push(objectUrl)
          return [issue.id, objectUrl]
        } catch {
          return null
        }
      }))
      if (!cancelled) setImageUrls(Object.fromEntries(entries.filter(Boolean)))
      else objectUrls.forEach(url => URL.revokeObjectURL(url))
    }

    if (token && issues.length) loadImages()
    else setImageUrls({})

    return () => {
      cancelled = true
      objectUrls.forEach(url => URL.revokeObjectURL(url))
    }
  }, [issues, token])

  function logout() {
    localStorage.removeItem('civicsense_token')
    setToken('')
    setProfile(null)
    setIssues([])
  }

  async function submitAuth(event) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      if (mode === 'register') {
        await request('/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
        setMessage('Account created. Please sign in.')
        setMode('login')
      } else {
        const body = new URLSearchParams({ username: form.email, password: form.password })
        const result = await request('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body })
        localStorage.setItem('civicsense_token', result.access_token)
        setToken(result.access_token)
      }
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  async function submitIssue(event) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      const body = new FormData()
      Object.entries(report).forEach(([key, value]) => body.append(key, value))
      if (image) body.append('image', image)
      const created = await request('/issues', { method: 'POST', body }, token)
      setMessage(`Complaint #${created.id} submitted successfully.`)
      setReport({ title: '', description: '', category: 'Roads', location: '' }); setImage(null)
      await loadDashboard()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  async function updateStatus(issueId, nextStatus) {
    setError(''); setMessage('')
    try {
      await request(`/admin/issues/${issueId}/status`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: nextStatus, note: 'Updated from CivicSense admin dashboard' }) }, token)
      setMessage(`Complaint #${issueId} updated.`)
      await loadDashboard()
    } catch (err) { setError(err.message) }
  }

  if (!token) return <main className="auth-shell"><section className="brand-panel"><div className="brand-mark">CS</div><p className="eyebrow">CITIZEN-POWERED · COMMUNITY-FIRST</p><h1>Make your neighbourhood <em>better.</em></h1><p className="muted">Report local civic issues, attach evidence and follow every update in one place.</p><div className="feature-pills"><span>Report issues</span><span>Track progress</span><span>Stay informed</span></div></section><section className="auth-card"><p className="eyebrow">WELCOME TO CIVICSENSE AI</p><h2>{mode === 'login' ? 'Sign in to your account' : 'Create your account'}</h2><p className="muted">Use a test account for your project demonstration.</p><form onSubmit={submitAuth} className="form-stack">{mode === 'register' && <label>Full name<input required minLength="2" value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} placeholder="Your full name" /></label>}<label>Email address<input type="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" /></label><label>Password<input type="password" required minLength="8" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="At least 8 characters" /></label><button disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button></form><p className="switch-mode">{mode === 'login' ? 'New to CivicSense?' : 'Already registered?'} <button className="text-button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Create an account' : 'Sign in'}</button></p><Notice error={error} message={message} /></section></main>

  return <main className="app-shell"><header className="topbar"><a className="wordmark" href="#top"><span className="brand-mark small">CS</span><span>CivicSense <b>AI</b></span></a><div className="account"><span>{profile?.full_name || 'Loading…'} <small>{profile?.role || ''}</small></span><button className="button-light" onClick={logout}>Sign out</button></div></header><section className="welcome" id="top"><div><p className="eyebrow">YOUR COMMUNITY, YOUR VOICE</p><h1>{profile?.role === 'admin' ? 'Issue management' : 'Community dashboard'}</h1><p className="muted">{profile?.role === 'admin' ? 'Review incoming reports and keep residents informed.' : 'Report a civic problem and follow its progress.'}</p></div><div className="stat-card"><span>YOUR REPORTS</span><strong>{issues.length}</strong><small>{profile?.role === 'admin' ? 'All submitted complaints' : 'Submitted complaints'}</small></div></section><Notice error={error} message={message} />{profile?.role !== 'admin' && <section className="panel"><div className="panel-heading"><div><p className="eyebrow">NEW REPORT</p><h2>Report a civic issue</h2></div><span className="step-tag">01 / SUBMIT</span></div><form onSubmit={submitIssue} className="report-grid"><label>Issue title<input required minLength="5" maxLength="200" value={report.title} onChange={e => setReport({ ...report, title: e.target.value })} placeholder="e.g. Pothole near the bus stop" /></label><label>Category<select value={report.category} onChange={e => setReport({ ...report, category: e.target.value })}>{categories.map(item => <option key={item}>{item}</option>)}</select></label><label className="wide">Description<textarea required minLength="10" maxLength="5000" rows="3" value={report.description} onChange={e => setReport({ ...report, description: e.target.value })} placeholder="Describe the issue and how it affects the area…" /></label><label className="wide">Location<input required minLength="3" value={report.location} onChange={e => setReport({ ...report, location: e.target.value })} placeholder="Street, landmark, area" /></label><label className="wide upload-label">Photo evidence <span className="muted">Optional · JPEG, PNG or WEBP · max 5 MB</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setImage(e.target.files?.[0] || null)} /></label><div className="wide form-actions"><button disabled={busy}>{busy ? 'Submitting…' : 'Submit complaint'}</button></div></form></section>}<section className="panel"><div className="panel-heading"><div><p className="eyebrow">TRACKING</p><h2>{profile?.role === 'admin' ? 'All civic complaints' : 'Your complaints'}</h2></div><span className="step-tag">{issues.length} TOTAL</span></div>{issues.length === 0 ? <div className="empty-state"><div className="empty-icon">◎</div><h3>No complaints yet</h3><p className="muted">Submitted reports will appear here with their latest status.</p></div> : <div className="issue-list">{issues.map(issue => <article className="issue-card" key={issue.id}><div className="issue-main"><div className="issue-meta"><span className="issue-id">CS-{String(issue.id).padStart(4, '0')}</span><Status status={issue.status} /><span className="category-tag">{issue.category}</span></div><h3>{issue.title}</h3><p>{issue.description}</p><small>{issue.location} · {issue.created_at ? new Date(issue.created_at).toLocaleString() : 'Date pending'}</small>{issue.image_path && (imageUrls[issue.id] ? <a className="image-link" href={imageUrls[issue.id]} target="_blank" rel="noreferrer">View attached photo</a> : <span className="image-link muted">Loading attached photo…</span>)}</div>{profile?.role === 'admin' && <label className="status-control">Update status<select value={issue.status} onChange={e => updateStatus(issue.id, e.target.value)}>{statuses.filter(s => s !== 'Submitted').map(s => <option key={s}>{s}</option>)}</select></label>}</article>)}</div>}</section><footer>Built for better neighbourhoods <span>·</span> CivicSense AI</footer></main>
}

function Notice({ error, message }) { return <>{error && <div className="notice error">{error}</div>}{message && <div className="notice success">{message}</div>}</> }
function Status({ status }) { return <span className={`status status-${status.toLowerCase().replaceAll(' ', '-')}`}>{status}</span> }
