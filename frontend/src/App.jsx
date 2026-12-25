import { useEffect, useMemo, useState } from 'react'
import { AnalyticsDashboard, CivicMap, LocationPicker } from './M3Views'
import CivicSenseAdminDashboard from './components/CivicSenseAdminDashboard'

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
  const [notifications, setNotifications] = useState([])
  const [roadClosures, setRoadClosures] = useState([])
  const [historyByIssue, setHistoryByIssue] = useState({})
  const [expandedIssue, setExpandedIssue] = useState(null)
  const [mode, setMode] = useState('login')
  const [view, setView] = useState('overview')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All')
  const [form, setForm] = useState({ full_name: '', email: '', password: '' })
  const [report, setReport] = useState({ title: '', description: '', category: 'Roads', location: '', latitude: null, longitude: null })
  const [image, setImage] = useState(null)
  const [preview, setPreview] = useState('')
  const [theme, setTheme] = useState(() => localStorage.getItem('civicsense_theme') || 'dark')

  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      const resolved = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
      root.dataset.theme = resolved
      root.style.colorScheme = resolved
    }
    applyTheme()
    if (theme === 'system') media.addEventListener('change', applyTheme)
    localStorage.setItem('civicsense_theme', theme)
    return () => media.removeEventListener('change', applyTheme)
  }, [theme])

  function toggleTheme() { setTheme(current => current === 'light' ? 'dark' : current === 'dark' ? 'system' : 'light') }

  async function loadDashboard(activeToken = token) {
    const me = await request('/auth/me', {}, activeToken)
    setProfile(me)
    const list = me.role === 'admin' ? await request('/admin/issues', {}, activeToken) : await request('/issues', {}, activeToken)
    setIssues(list)
    if (me.role !== 'admin') {
      const [updates, closures] = await Promise.all([request('/notifications', {}, activeToken), request('/road-closures', {}, activeToken)])
      setNotifications(updates)
      setRoadClosures(closures)
    }
  }

  useEffect(() => {
    if (!token) return
    loadDashboard().catch((err) => { setError(err.message); logout() })
  }, [token])

  useEffect(() => {
    if (!token || profile?.role === 'admin') return
    const refreshRoadClosures = () => request('/road-closures', {}, token)
      .then(setRoadClosures)
      .catch(() => {})
    const interval = window.setInterval(refreshRoadClosures, 60000)
    return () => window.clearInterval(interval)
  }, [token, profile?.role])

  useEffect(() => {
    let cancelled = false
    const objectUrls = []
    async function loadImages() {
      const entries = await Promise.all(issues.filter(issue => issue.image_path).map(async issue => {
        try {
          const response = await fetch(`${API}/issues/${issue.id}/image`, { headers: { Authorization: `Bearer ${token}` } })
          if (!response.ok) return null
          const objectUrl = URL.createObjectURL(await response.blob())
          objectUrls.push(objectUrl)
          return [issue.id, objectUrl]
        } catch { return null }
      }))
      if (!cancelled) setImageUrls(Object.fromEntries(entries.filter(Boolean)))
      else objectUrls.forEach(url => URL.revokeObjectURL(url))
    }
    if (token && issues.length) loadImages()
    else setImageUrls({})
    return () => { cancelled = true; objectUrls.forEach(url => URL.revokeObjectURL(url)) }
  }, [issues, token])

  useEffect(() => {
    if (!image) { setPreview(''); return }
    const url = URL.createObjectURL(image)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [image])

  function logout() {
    localStorage.removeItem('civicsense_token')
    setToken(''); setProfile(null); setIssues([]); setRoadClosures([]); setView('overview')
  }

  async function submitAuth(event) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      if (mode === 'register') {
        await request('/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
        setMessage('Your account is ready. Sign in to continue.')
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
      Object.entries(report).forEach(([key, value]) => { if (value !== null && value !== undefined && value !== '') body.append(key, String(value)) })
      if (image) body.append('image', image)
      const created = await request('/issues', { method: 'POST', body }, token)
      setMessage(`Complaint CS-${String(created.id).padStart(4, '0')} submitted successfully.`)
      setReport({ title: '', description: '', category: 'Roads', location: '', latitude: null, longitude: null }); setImage(null)
      await loadDashboard(); setView('overview')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  async function loadIssueHistory(issueId) {
    if (historyByIssue[issueId]) return
    try {
      const history = await request(`/issues/${issueId}/history`, {}, token)
      setHistoryByIssue(current => ({ ...current, [issueId]: history }))
    } catch (err) { setError(err.message) }
  }

  async function markNotificationRead(notificationId) {
    try {
      await request(`/notifications/${notificationId}/read`, { method: 'PATCH' }, token)
      setNotifications(current => current.map(item => item.id === notificationId ? { ...item, is_read: true } : item))
    } catch (err) { setError(err.message) }
  }

  async function updateStatus(issueId, nextStatus) {
    setError(''); setMessage('')
    try {
      await request(`/admin/issues/${issueId}/status`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: nextStatus, note: 'Updated from CivicSense admin dashboard' }) }, token)
      setMessage(`Complaint CS-${String(issueId).padStart(4, '0')} updated.`)
      await loadDashboard()
    } catch (err) { setError(err.message) }
  }

  const counts = useMemo(() => ({
    total: issues.length,
    active: issues.filter(i => ['Submitted', 'Under Review', 'In Progress'].includes(i.status)).length,
    resolved: issues.filter(i => i.status === 'Resolved').length,
  }), [issues])
  const visibleIssues = useMemo(() => issues.filter(issue => {
    const matchesQuery = [issue.title, issue.location, issue.category, `CS-${String(issue.id).padStart(4, '0')}`].join(' ').toLowerCase().includes(query.toLowerCase())
    return matchesQuery && (filter === 'All' || issue.status === filter)
  }), [issues, query, filter])

  if (!token) return <main className="auth-shell">
    <section className="auth-visual">
      <div className="auth-orb orb-one" /><div className="auth-orb orb-two" />
      <a className="brand-lockup" href="#"><span className="brand-symbol">C<span>+</span></span><span>CivicSense <b>AI</b></span></a>
      <div className="auth-copy">
        <span className="eyebrow light">A SMARTER WAY TO CARE FOR YOUR CITY</span>
        <h1>Small reports.<br /><em>Big change.</em></h1>
        <p>Make your neighbourhood better. Report local issues, share evidence and follow every update — all in one place.</p>
        <div className="auth-points"><span>✳ Community powered</span><span>⌁ Transparent tracking</span><span>↗ Action focused</span></div>
      </div>
      <div className="visual-foot"><span>BUILT FOR BETTER NEIGHBOURHOODS</span><span>01 — CIVICSENSE</span></div>
    </section>
    <section className="auth-side"><div className="auth-card">
      <button className="theme-toggle auth-theme-toggle" onClick={toggleTheme} aria-label={theme === 'light' ? 'Switch to dark mode' : theme === 'dark' ? 'Use system theme' : 'Switch to light mode'} title={theme === 'light' ? 'Dark mode' : 'Light mode'}>{theme === 'light' ? '☾' : theme === 'dark' ? '◐' : '☀'} <span>{theme === 'light' ? 'Dark' : theme === 'dark' ? 'System' : 'Light'} mode</span></button>
      <div className="mobile-brand brand-lockup"><span className="brand-symbol">C<span>+</span></span><span>CivicSense <b>AI</b></span></div>
      <span className="eyebrow">WELCOME TO CIVICSENSE</span>
      <h2>{mode === 'login' ? 'Good to see you again.' : 'Join your community.'}</h2>
      <p className="auth-subtitle">{mode === 'login' ? 'Sign in to continue making a difference.' : 'Create an account to report and track local issues.'}</p>
      <form onSubmit={submitAuth} className="form-stack">
        {mode === 'register' && <label>Full name<input required minLength="2" value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} placeholder="Enter your name" /></label>}
        <label>Email address<input type="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" /></label>
        <label>Password<input type="password" required minLength="8" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="At least 8 characters" /></label>
        <button className="primary-button auth-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in to CivicSense ↗' : 'Create my account ↗'}</button>
      </form>
      <p className="switch-mode">{mode === 'login' ? 'New to CivicSense?' : 'Already have an account?'} <button className="text-button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Create an account' : 'Sign in'}</button></p>
      <Notice error={error} message={message} />
      <div className="secure-note"><span>◈</span> Your community starts with a voice.</div>
    </div></section>
  </main>

  const isAdmin = profile?.role === 'admin'
  if (isAdmin) return <CivicSenseAdminDashboard profile={profile} issues={issues} token={token} onUpdateStatus={updateStatus} onLogout={logout} />
  return <main className="app-shell">
    <aside className="sidebar">
      <a className="brand-lockup side-brand" href="#top"><span className="brand-symbol">C<span>+</span></span><span>CivicSense <b>AI</b></span></a>
      <div className="side-label">WORKSPACE</div>
      <nav className="side-nav">
        <button className={view === 'overview' ? 'nav-item active' : 'nav-item'} onClick={() => setView('overview')}><span>▦</span> Overview</button>
        {!isAdmin && <button className={view === 'report' ? 'nav-item active' : 'nav-item'} onClick={() => setView('report')}><span>＋</span> Report an issue</button>}
        {!isAdmin && <button className={view === 'updates' ? 'nav-item active' : 'nav-item'} onClick={() => setView('updates')}><span>◷</span> Updates {notifications.filter(item => !item.is_read).length ? `(${notifications.filter(item => !item.is_read).length})` : ''}</button>}
        {!isAdmin && <button className={view === 'road-alerts' ? 'nav-item active' : 'nav-item'} onClick={() => setView('road-alerts')}><span>⚠</span> Road alerts {roadClosures.length ? `(${roadClosures.length})` : ''}</button>}
      
        <button className={view === 'map' ? 'nav-item active' : 'nav-item'} onClick={() => setView('map')}><span>?</span> Civic map</button>
        {isAdmin && <button className={view === 'analytics' ? 'nav-item active' : 'nav-item'} onClick={() => setView('analytics')}><span>?</span> AI analytics</button>}
      </nav>
      <div className="sidebar-bottom"><div className="help-card"><span className="help-icon">✳</span><b>Your voice matters.</b><p>Every well-reported issue is a step toward a better neighbourhood.</p></div><div className="profile-mini"><span className="avatar">{(profile?.full_name || 'C').slice(0,1).toUpperCase()}</span><span className="profile-name">{profile?.full_name || 'Citizen'}<small>{isAdmin ? 'Administrator' : 'Community member'}</small></span><button className="logout-icon" onClick={logout} title="Sign out">↗</button></div></div>
    </aside>

    <section className="main-area" id="top">
      <header className="main-header"><div><span className="eyebrow">CIVICSENSE / {isAdmin ? 'ADMIN CONSOLE' : 'COMMUNITY SPACE'}</span><div className="breadcrumb">Workspace <span>/</span> {view === 'report' ? 'New report' : view === 'map' ? 'Civic map' : view === 'analytics' ? 'AI analytics' : view === 'road-alerts' ? 'Road alerts' : 'Overview'}</div></div><div className="header-right"><button className="theme-toggle" onClick={toggleTheme} aria-label={theme === 'light' ? 'Switch to dark mode' : theme === 'dark' ? 'Use system theme' : 'Switch to light mode'} title={theme === 'light' ? 'Dark mode' : theme === 'dark' ? 'System mode' : 'Light mode'}>{theme === 'light' ? '☾' : theme === 'dark' ? '◐' : '☀'} <span>{theme === 'light' ? 'Dark' : theme === 'dark' ? 'System' : 'Light'}</span></button><span className="live-dot">● <small>Connected workspace</small></span><span className="header-date">{new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</span></div></header>
      <div className="page-content">
        <div className="page-title-row"><div className="page-title"><span className="eyebrow">{isAdmin ? 'KEEP YOUR CITY MOVING' : 'YOUR COMMUNITY, YOUR VOICE'}</span><h1>{view === 'report' ? 'Make a report.' : isAdmin ? 'Issue overview.' : `Good day, ${(profile?.full_name || 'there').split(' ')[0]}.`}</h1><p>{view === 'report' ? 'Tell us what needs attention. Every detail helps.' : isAdmin ? 'Review incoming reports and keep residents in the loop.' : 'Together, we can make our neighbourhood a better place to live.'}</p></div><div className="title-actions">{!isAdmin && <button className="primary-button" onClick={() => setView('report')}>＋ New report</button>}</div></div>
        <Notice error={error} message={message} />
        {!isAdmin && roadClosures.length > 0 && view !== 'road-alerts' && <section className="road-alert-banner" role="status"><div className="road-alert-banner-head"><b>⚠ Active road closures nearby</b><button className="text-button" onClick={() => setView('road-alerts')}>View all alerts →</button></div>{roadClosures.slice(0, 2).map(item => <article key={item.id}><b>{item.road_name}</b><span>{item.location} · {item.reason}</span>{item.detour && <small>Suggested alternative: {item.detour}</small>}</article>)}</section>}
        {view === 'road-alerts' && !isAdmin ? <section className="surface issues-surface"><div className="surface-heading"><div><span className="eyebrow">LIVE COMMUNITY TRAFFIC NOTICES</span><h2>Road closure alerts</h2><p>Check these notices before travelling through affected streets.</p></div><div><span className="total-pill">{roadClosures.length} ACTIVE</span><button className="text-button" onClick={() => request('/road-closures', {}, token).then(setRoadClosures).catch(err => setError(err.message))}>Refresh alerts</button></div></div>{roadClosures.length ? <div className="issue-list">{roadClosures.map(item => <article className="issue-card road-alert-card" key={item.id}><div className="issue-marker">⚠</div><div className="issue-main"><div className="issue-meta"><span className="category-tag">ROAD CLOSED / REPAIR</span></div><h3>{item.road_name}</h3><p>{item.location} · {item.reason}</p>{item.detour && <p><b>Suggested alternative:</b> {item.detour}</p>}<div className="issue-foot"><span>{item.expected_end ? 'Expected reopening: ' + new Date(item.expected_end).toLocaleString() : 'Reopening time not yet confirmed'}</span></div></div></article>)}</div> : <div className="empty-state"><h3>No active road closures reported</h3><p>There are no current road closure notices from municipal administrators.</p></div>}</section> : view === 'map' ? <CivicMap issues={issues} /> : view === 'analytics' && isAdmin ? <AnalyticsDashboard token={token} /> : view === 'updates' && !isAdmin ? <section className="surface issues-surface"><div className="surface-heading"><div><span className="eyebrow">CITIZEN NOTIFICATIONS</span><h2>Your updates</h2><p>Assignment and status changes for your complaints.</p></div><span className="total-pill">{notifications.filter(item => !item.is_read).length} UNREAD</span></div>{notifications.length ? <div className="issue-list">{notifications.map(item => <article className="issue-card" key={item.id}><div className="issue-marker">◷</div><div className="issue-main"><div className="issue-meta"><span className="issue-id">CS-{String(item.issue_id).padStart(4, '0')}</span><span className="category-tag">{item.is_read ? 'Read' : 'New'}</span></div><h3>{item.title}</h3><p>{item.message}</p><div className="issue-foot"><span>{item.created_at ? new Date(item.created_at).toLocaleString() : 'Recently'}</span></div>{!item.is_read && <button className="text-button" onClick={() => markNotificationRead(item.id)}>Mark as read</button>}</div></article>)}</div> : <div className="empty-state"><h3>No updates yet</h3><p>When your complaint is assigned or its status changes, updates will appear here.</p></div>}</section> : view === 'report' && !isAdmin ? <section className="surface report-surface">
          <div className="surface-heading"><div><span className="eyebrow">COMMUNITY REPORT</span><h2>What needs attention?</h2><p>Share the details below so the right people can take action.</p></div><span className="heading-icon">✳</span></div>
          <form onSubmit={submitIssue} className="report-grid">
            <label className="field-full">Issue title<input required minLength="5" maxLength="200" value={report.title} onChange={e => setReport({ ...report, title: e.target.value })} placeholder="e.g. Pothole near the community park" /></label>
            <label>Issue category<select value={report.category} onChange={e => setReport({ ...report, category: e.target.value })}>{categories.map(item => <option key={item}>{item}</option>)}</select></label>
            <label>Area / landmark<input required minLength="3" value={report.location} onChange={e => setReport({ ...report, location: e.target.value })} placeholder="Street, landmark, neighbourhood" /></label>
            <div className="field-full"><label>Pin exact location on map <span>· Optional, recommended</span></label><LocationPicker value={report.latitude == null ? null : { latitude: report.latitude, longitude: report.longitude }} onChange={point => setReport(current => ({ ...current, latitude: point?.latitude ?? null, longitude: point?.longitude ?? null }))} /></div>
            <label className="field-full">Describe the issue<textarea required minLength="10" maxLength="5000" rows="4" value={report.description} onChange={e => setReport({ ...report, description: e.target.value })} placeholder="What happened? Where exactly? How does it affect the community?" /></label>
            <div className="field-full upload-zone"><div className="upload-symbol">↥</div><div><b>Add photo evidence <span>· Optional</span></b><small>JPEG, PNG or WEBP · Maximum 5 MB</small>{image && <small className="selected-file">Selected: {image.name}</small>}</div><label className="upload-button">Browse files<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setImage(e.target.files?.[0] || null)} /></label>{preview && <img className="upload-preview" src={preview} alt="Selected complaint preview" />}</div>
            <div className="field-full form-footer"><span>◈ Your report will be linked to your account.</span><button className="primary-button" disabled={busy}>{busy ? 'Submitting…' : 'Submit report ↗'}</button></div>
          </form>
        </section> : <>
          <section className="metric-grid">
            <Metric icon="▤" label={isAdmin ? 'TOTAL REPORTS' : 'MY REPORTS'} value={counts.total} note="All submitted complaints" tone="mint" />
            <Metric icon="◷" label="NEEDS ATTENTION" value={counts.active} note="Open or being reviewed" tone="amber" />
            <Metric icon="✓" label="RESOLVED" value={counts.resolved} note="Marked as completed" tone="blue" />
            <div className="impact-card"><span className="impact-spark">✳</span><span className="eyebrow light">COMMUNITY IMPACT</span><b>Better starts<br />with reporting.</b><small>One neighbourhood. Many voices.</small></div>
          </section>
          <section className="surface issues-surface">
            <div className="surface-heading issues-heading"><div><span className="eyebrow">LIVE TRACKING</span><h2>{isAdmin ? 'All civic reports' : 'Your submitted reports'}</h2><p>Follow every update from submission to resolution.</p></div><span className="total-pill">{issues.length} TOTAL</span></div>
            <div className="list-toolbar"><div className="search-box"><span>⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search reports, areas, categories…" /></div><select className="filter-select" value={filter} onChange={e => setFilter(e.target.value)}><option>All</option>{statuses.map(s => <option key={s}>{s}</option>)}</select></div>
            {visibleIssues.length === 0 ? <div className="empty-state"><span>◎</span><h3>{issues.length ? 'No matching reports' : 'Your community starts here.'}</h3><p>{issues.length ? 'Try changing your search or status filter.' : 'When you submit a civic issue, it will appear here with live status updates.'}</p>{!isAdmin && !issues.length && <button className="primary-button" onClick={() => setView('report')}>Create your first report ↗</button>}</div> :
              <div className="issue-list">{visibleIssues.map(issue => <article className="issue-card" key={issue.id}><div className="issue-marker">{issue.category === 'Roads' ? '⌁' : issue.category === 'Water Supply' ? '≈' : issue.category === 'Waste Management' ? '♲' : issue.category === 'Streetlights' ? '☼' : '✳'}</div><div className="issue-main"><div className="issue-meta"><span className="issue-id">CS-{String(issue.id).padStart(4, '0')}</span><Status status={issue.status} /><span className="category-tag">{issue.category}</span></div><h3>{issue.title}</h3><p>{issue.description}</p><div className="issue-foot"><span>⌖ {issue.location}</span><span>·</span><span>{issue.created_at ? new Date(issue.created_at).toLocaleDateString() : 'Date pending'}</span></div>{issue.image_path && (imageUrls[issue.id] ? <a className="image-link" href={imageUrls[issue.id]} target="_blank" rel="noreferrer">↗ View attached photo</a> : <span className="image-link muted">Loading attached photo…</span>)}<button className="text-button" onClick={async () => { const next = expandedIssue === issue.id ? null : issue.id; setExpandedIssue(next); if (next !== null) await loadIssueHistory(issue.id) }}>{expandedIssue === issue.id ? 'Hide progress timeline' : 'View progress timeline'}</button>{expandedIssue === issue.id && <div className="issue-timeline">{(historyByIssue[issue.id] || []).length ? historyByIssue[issue.id].map(update => <div className="timeline-event" key={update.id}><b>{update.new_status}</b><small>{update.note || 'Complaint updated'} · {update.created_at ? new Date(update.created_at).toLocaleString() : ''}</small></div>) : <small>Loading timeline or no updates recorded yet.</small>}</div>}</div>{isAdmin && <label className="status-control">UPDATE STATUS<select value={issue.status} onChange={e => updateStatus(issue.id, e.target.value)}>{statuses.filter(s => s !== 'Submitted').map(s => <option key={s}>{s}</option>)}</select></label>}</article>)}</div>}
          </section>
        </>}
        <footer className="app-footer"><span>© CivicSense AI</span><span>Built for better neighbourhoods <b>✳</b></span></footer>
      </div>
    </section>
  </main>
}

function Metric({ icon, label, value, note, tone }) { return <div className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><span className="metric-label">{label}</span><strong>{value}</strong><small>{note}</small></div> }
function Notice({ error, message }) { return <>{error && <div className="notice error" role="alert">{error}</div>}{message && <div className="notice success" role="status">{message}</div>}</> }
function Status({ status }) { return <span className={`status status-${status.toLowerCase().replaceAll(' ', '-')}`}><i />{status}</span> }
