import React, { useEffect, useMemo, useState } from 'react'
import { AnalyticsDashboard, CivicMap, OperationsDashboard } from '../M3Views'
import './CivicSenseAdminDashboard.css'

const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'
const nav = [
  { label: 'Overview', icon: '▦' },
  { label: 'Complaints', icon: '▤' },
  { label: 'Civic map', icon: '⌖' },
  { label: 'AI insights', icon: '✳' },
  { label: 'Operations', icon: '◷' },
]
const statuses = ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected']
const statusClass = (s) => s === 'Resolved' ? 'cs-status cs-resolved' : s === 'In Progress' ? 'cs-status cs-progress' : s === 'Under Review' ? 'cs-status cs-review' : 'cs-status cs-submitted'
const formatDate = (value) => value ? new Date(value).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

export default function CivicSenseAdminDashboard({ profile, issues, token, onUpdateStatus, onLogout }) {
  const [active, setActive] = useState('Overview')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All issues')
  const [notice, setNotice] = useState('')
  const [theme, setTheme] = useState(() => localStorage.getItem('civicsense_theme') || 'system')
  const [analytics, setAnalytics] = useState(null)
  const [aiResults, setAiResults] = useState({})
  const [analyzing, setAnalyzing] = useState({})

  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      const resolved = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
      root.classList.toggle('dark', resolved === 'dark')
      root.dataset.theme = resolved
      root.style.colorScheme = resolved
    }
    applyTheme()
    if (theme === 'system') media.addEventListener('change', applyTheme)
    localStorage.setItem('civicsense_theme', theme)
    return () => media.removeEventListener('change', applyTheme)
  }, [theme])

  useEffect(() => {
    let activeRequest = true
    fetch(`${API}/ai/analytics`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async response => {
        const body = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(body.detail || 'Could not load AI analytics')
        return body
      })
      .then(data => { if (activeRequest) setAnalytics(data) })
      .catch(() => { if (activeRequest) setAnalytics(null) })
    return () => { activeRequest = false }
  }, [token, issues.length])

  useEffect(() => {
    let activeRequest = true
    const loadSavedAnalyses = async () => {
      const entries = await Promise.all(issues.map(async issue => {
        try {
          const response = await fetch(`${API}/ai/analysis/${issue.id}`, { headers: { Authorization: `Bearer ${token}` } })
          if (!response.ok) return null
          const saved = await response.json()
          return [issue.id, {
            issue_id: saved.issue_id,
            classification: { category: saved.predicted_category, confidence: saved.confidence },
            priority: { level: saved.priority_level, score: saved.priority_score },
            duplicate: { issue_id: saved.duplicate_of_id, similarity: saved.duplicate_similarity || 0 },
            summary: saved.summary,
            manual_review: !!saved.review_required,
          }]
        } catch { return null }
      }))
      if (activeRequest) setAiResults(Object.fromEntries(entries.filter(Boolean)))
    }
    if (token && issues.length) loadSavedAnalyses()
    else setAiResults({})
    return () => { activeRequest = false }
  }, [token, issues])

  const analyzeIssue = async (issueId) => {
    setAnalyzing(current => ({ ...current, [issueId]: true }))
    setNotice('')
    try {
      const response = await fetch(`${API}/ai/analyze/${issueId}`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(body.detail || 'AI analysis failed')
      setAiResults(current => ({ ...current, [issueId]: body }))
      setNotice(`AI analysis completed for CS-${String(issueId).padStart(4, '0')}. Review suggestions before acting.`)
      const refreshed = await fetch(`${API}/ai/analytics`, { headers: { Authorization: `Bearer ${token}` } })
      if (refreshed.ok) setAnalytics(await refreshed.json())
    } catch (error) { setNotice(error.message || 'Could not analyse this complaint') }
    finally { setAnalyzing(current => ({ ...current, [issueId]: false })) }
  }

  const visible = useMemo(() => issues.filter(issue => {
    const text = [issue.id, issue.title, issue.location, issue.category].join(' ').toLowerCase()
    return (filter === 'All issues' || issue.status === filter) && text.includes(query.toLowerCase())
  }), [issues, filter, query])
  const total = issues.length
  const awaiting = issues.filter(i => ['Submitted', 'Under Review', 'In Progress'].includes(i.status)).length
  const resolved = issues.filter(i => i.status === 'Resolved').length
  const categoryCounts = useMemo(() => issues.reduce((acc, issue) => {
    acc[issue.category] = (acc[issue.category] || 0) + 1
    return acc
  }, {}), [issues])
  const categories = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1])
  const maxCategory = Math.max(1, ...categories.map(([, count]) => count))
  const highPriority = analytics?.priority_counts?.High ?? null
  const firstName = (profile?.full_name || 'Administrator').split(' ')[0]

  return <div className="cs-shell">
    <aside className="cs-sidebar">
      <div className="cs-brand"><div className="cs-brand-mark">C</div><div><b>CivicSense</b><small>SMARTER CITIES, TOGETHER</small></div></div>
      <div className="cs-workspace-label">WORKSPACE</div>
      <nav>{nav.map(item => <button key={item.label} className={active === item.label ? 'cs-nav-item active' : 'cs-nav-item'} onClick={() => setActive(item.label)}><span>{item.icon}</span>{item.label}{item.label === 'Complaints' && <i>{total}</i>}</button>)}</nav>
      <div className="cs-sidebar-bottom">
        <div className="cs-help"><span>✦</span><b>Community impact</b><p>Every reviewed report helps the city respond to local needs.</p><button onClick={() => setActive('AI insights')}>Explore AI insights ↗</button></div>
        <div className="cs-profile"><div className="cs-avatar">{firstName.slice(0, 1).toUpperCase()}</div><div><b>{profile?.full_name || 'Administrator'}</b><small>Municipal administrator</small></div><button className="cs-logout" onClick={onLogout} title="Sign out">↗</button></div>
      </div>
    </aside>
    <main className="cs-main">
      <header className="cs-topbar"><div className="cs-breadcrumb">Workspace <span>/</span> <b>{active}</b></div><div className="cs-top-actions"><span className="cs-location">⌖ &nbsp; Kalyan-Dombivli</span><label className="cs-theme-control"><span>◐</span><select value={theme} onChange={e => setTheme(e.target.value)} aria-label="Choose appearance"><option value="light">Light</option><option value="dark">Dark</option><option value="system">System</option></select></label><div className="cs-avatar">{firstName.slice(0, 1).toUpperCase()}</div></div></header>
      <div className="cs-content">
        <div className="cs-heading-row"><div><div className="cs-eyebrow">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()}</div><h1>{active === 'Overview' ? `Good day, ${firstName}` : active}</h1><p>{active === 'Overview' ? 'Here is the live status of civic reports across your community.' : 'Review community reports and coordinate faster civic action.'}</p></div></div>
        {notice && <div className="cs-notice" role="status">{notice}<button onClick={() => setNotice('')}>×</button></div>}
        {active === 'Civic map' ? <CivicMap issues={issues} /> : active === 'AI insights' ? <AnalyticsDashboard token={token} /> : active === 'Operations' ? <OperationsDashboard token={token} /> : <>
          <div className="cs-metrics">
            <article className="cs-metric"><div className="cs-metric-top"><span>Total complaints</span><span className="cs-metric-icon blue">▤</span></div><strong>{total.toLocaleString()}</strong><small>Live records in the complaint database</small></article>
            <article className="cs-metric"><div className="cs-metric-top"><span>Awaiting action</span><span className="cs-metric-icon amber">◷</span></div><strong>{awaiting.toLocaleString()}</strong><small>Submitted, review or in progress</small></article>
            <article className="cs-metric"><div className="cs-metric-top"><span>Resolved</span><span className="cs-metric-icon green">✓</span></div><strong>{resolved.toLocaleString()}</strong><small>{total ? Math.round(resolved / total * 100) : 0}% of all complaints</small></article>
            <article className="cs-metric"><div className="cs-metric-top"><span>High priority</span><span className="cs-metric-icon red">⚑</span></div><strong>{highPriority === null ? '—' : highPriority.toLocaleString()}</strong><small>{highPriority === null ? 'AI analytics unavailable' : 'Among AI-analysed complaints'}</small></article>
          </div>
          {active === 'Overview' && <div className="cs-grid-main">
            <section className="cs-panel cs-trend"><div className="cs-panel-head"><div><h2>Complaint status</h2><p>Current distribution of live reports</p></div></div><div className="cs-chart-legend"><span><i className="dot-blue" />Open / in progress</span><span><i className="dot-green" />Resolved</span></div><div className="cs-status-summary">{statuses.map(status => { const count = issues.filter(i => i.status === status).length; return <div key={status}><span>{status}</span><b>{count}</b><div className="cs-summary-track"><i style={{ width: total ? (count / total * 100) + '%' : '0%' }} /></div></div> })}</div></section>
            <section className="cs-panel cs-breakdown"><div className="cs-panel-head"><div><h2>Issues by category</h2><p>Distribution across civic services</p></div></div><div className="cs-category-list">{categories.length ? categories.map(([name, count]) => <div key={name}><span><i className="cat-dot c1" />{name}</span><b>{count} <small>{total ? Math.round(count / total * 100) : 0}%</small></b><div className="cs-category-track"><i style={{ width: (count / maxCategory * 100) + '%' }} /></div></div>) : <p className="cs-empty">No complaints have been submitted yet.</p>}</div></section>
          </div>}
          <section className="cs-panel cs-issues">
            <div className="cs-panel-head cs-issues-head"><div><h2>{active === 'Complaints' ? 'All complaints' : 'Recent complaints'}</h2><p>Live records from the CivicSense database</p></div><button className="cs-link" onClick={() => setActive(active === 'Complaints' ? 'Overview' : 'Complaints')}>{active === 'Complaints' ? 'Back to overview' : 'View all complaints →'}</button></div>
            <div className="cs-table-tools"><div className="cs-search"><span>⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by ID, title or location..." aria-label="Search complaints" /></div><select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter by status"><option>All issues</option>{statuses.map(status => <option key={status}>{status}</option>)}</select><button className="cs-filter-btn" onClick={() => { setFilter('All issues'); setQuery('') }}>↕ &nbsp; Reset filters</button></div>
            <div className="cs-table-scroll"><table><thead><tr><th>COMPLAINT</th><th>CATEGORY</th><th>LOCATION</th><th>AI ANALYSIS</th><th>STATUS</th><th>REPORTED</th></tr></thead><tbody>{visible.map(issue => <tr key={issue.id}><td><b>{issue.title}</b><small>CS-{String(issue.id).padStart(4, '0')}</small></td><td>{issue.category}</td><td>⌖ &nbsp;{issue.location}</td><td>{aiResults[issue.id] ? <div className="cs-ai-result"><span className={`cs-priority ${aiResults[issue.id].priority.level === 'High' ? 'cs-priority-high' : aiResults[issue.id].priority.level === 'Low' ? 'cs-priority-low' : 'cs-priority-medium'}`}><i />{aiResults[issue.id].priority.level} · {aiResults[issue.id].priority.score}/100</span><small>Predicted: {aiResults[issue.id].classification.category} ({Math.round(aiResults[issue.id].classification.confidence * 100)}%)</small>{aiResults[issue.id].duplicate.issue_id && <small className="cs-ai-duplicate">Possible duplicate: CS-{String(aiResults[issue.id].duplicate.issue_id).padStart(4, '0')} ({Math.round(aiResults[issue.id].duplicate.similarity * 100)}%)</small>}<small>{aiResults[issue.id].summary}{aiResults[issue.id].classification.manual_review && <small className="cs-ai-review-flag">⚠ Manual review required — insufficient complaint details</small>}</small><button className="cs-ai-button" onClick={() => analyzeIssue(issue.id)}>Re-analyse</button></div> : <button className="cs-ai-button" disabled={!!analyzing[issue.id]} onClick={() => analyzeIssue(issue.id)}>{analyzing[issue.id] ? 'Analysing…' : '✳ Analyse'}</button>}</td><td><select className={statusClass(issue.status)} value={issue.status} onChange={e => onUpdateStatus(issue.id, e.target.value)} aria-label={'Update status for complaint ' + issue.id}>{statuses.map(s => <option key={s}>{s}</option>)}</select></td><td className="cs-date">{formatDate(issue.created_at)}</td></tr>)}</tbody></table>{visible.length === 0 && <div className="cs-empty">No complaints match your search. Try changing your filters.</div>}</div>
            <div className="cs-table-footer"><span>Showing <b>{visible.length}</b> of <b>{issues.length}</b> live complaints</span><button className="cs-filter-btn" onClick={() => { setQuery(''); setFilter('All issues') }}>Clear filters</button></div>
          </section>
        </>}
        <footer className="cs-footer"><span>© CivicSense AI</span><span>Building better communities, together. <b>● Live database</b></span></footer>
      </div>
    </main>
  </div>
}
