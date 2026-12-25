import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

async function api(path, token) {
  const response = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.detail || `Request failed (${response.status})`)
  return data
}

function Stat({ label, value, detail }) {
  return <article className="m3-stat"><span>{label}</span><strong>{value ?? 0}</strong><small>{detail}</small></article>
}

function Breakdown({ title, values }) {
  const entries = Object.entries(values || {})
  const max = Math.max(1, ...entries.map(([, value]) => value))
  return (
    <section className="m3-panel">
      <h3>{title}</h3>
      {entries.length === 0 ? <p className="m3-muted">No data available yet.</p> :
        entries.map(([label, value]) => (
          <div className="m3-bar-row" key={label}>
            <div className="m3-bar-label"><span>{label}</span><b>{value}</b></div>
            <div className="m3-bar-track"><div className="m3-bar-fill" style={{ width: `${(value / max) * 100}%` }} /></div>
          </div>
        ))}
    </section>
  )
}

export function AnalyticsDashboard({ token }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    api('/ai/analytics', token)
      .then(result => { if (active) setData(result) })
      .catch(err => { if (active) setError(err.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token])

  if (loading) return <section className="m3-panel">Loading analytics…</section>
  if (error) return <section className="m3-panel m3-error">{error}</section>

  return (
    <div className="m3-page">
      <div className="m3-heading">
        <div><span className="eyebrow">AI-POWERED INSIGHTS</span><h2>Community analytics</h2><p>Live statistics calculated from your complaint database.</p></div>
        <button className="m3-refresh" onClick={() => { setLoading(true); api('/ai/analytics', token).then(setData).catch(err => setError(err.message)).finally(() => setLoading(false)) }}>Refresh data</button>
      </div>
      <div className="m3-stats">
        <Stat label="TOTAL COMPLAINTS" value={data.total_issues} detail="All recorded complaints" />
        <Stat label="AI ANALYSED" value={data.analyzed_issues} detail="Complaints with saved analysis" />
        <Stat label="POSSIBLE DUPLICATES" value={data.duplicate_count} detail="Flagged for administrator review" />
        <Stat label="HIGH PRIORITY" value={data.priority_counts?.High} detail="Among analysed complaints" />
      </div>
      <div className="m3-grid">
        <Breakdown title="Complaints by category" values={data.category_counts} />
        <Breakdown title="Complaints by status" values={data.status_counts} />
        <Breakdown title="AI priority distribution" values={data.priority_counts} />
      </div>
      <p className="m3-disclaimer">Priority scores and duplicate matches are automated indicators, not verified findings. Administrators should review them before taking action.</p>
    </div>
  )
}

export function CivicMap({ issues }) {
  const center = [19.2183, 73.0867]

  return (
    <div className="m3-page">
      <div className="m3-heading">
        <div><span className="eyebrow">GEOGRAPHIC OVERVIEW</span><h2>Dombivli civic map</h2><p>Explore the project area and review reported locations.</p></div>
      </div>
      <div className="m3-map-layout">
        <section className="m3-map-wrap">
          <MapContainer center={center} zoom={13} scrollWheelZoom={true} className="civic-leaflet-map">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <Marker position={center}>
              <Popup>Dombivli area overview. Exact complaint coordinates are not yet stored.</Popup>
            </Marker>
          </MapContainer>
          <p className="m3-map-note">Area-level reference only. The marker identifies the Dombivli map centre, not an individual complaint location.</p>
        </section>
        <section className="m3-panel m3-location-list">
          <h3>Reported locations ({issues.length})</h3>
          {issues.length === 0 ? <p className="m3-muted">No complaints available.</p> :
            issues.map(issue => (
              <article className="m3-location-item" key={issue.id}>
                <span className="m3-location-dot" />
                <div><b>CS-{String(issue.id).padStart(4, '0')} · {issue.title}</b><small>{issue.location}</small><small>{issue.category} · {issue.status}</small></div>
              </article>
            ))}
        </section>
      </div>
    </div>
  )
}
