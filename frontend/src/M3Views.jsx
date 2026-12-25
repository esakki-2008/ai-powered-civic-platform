import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

async function api(path, token, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.detail || `Request failed (${response.status})`)
  return data
}


function LocationClickHandler({ onSelect }) {
  useMapEvents({ click(event) { onSelect({ latitude: Number(event.latlng.lat.toFixed(6)), longitude: Number(event.latlng.lng.toFixed(6)) }) } })
  return null
}

export function LocationPicker({ value, onChange }) {
  const center = value && value.latitude != null && value.longitude != null ? [value.latitude, value.longitude] : [19.2183, 73.0867]
  return <div className="m3-location-picker">
    <p className="m3-muted">Click the map to pin the exact complaint location. Click again to move the pin.</p>
    <MapContainer center={center} zoom={14} scrollWheelZoom className="civic-location-picker-map">
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <LocationClickHandler onSelect={onChange} />
      {value && value.latitude != null && value.longitude != null && <Marker position={[value.latitude, value.longitude]}><Popup>Selected complaint location</Popup></Marker>}
    </MapContainer>
    <div className="m3-selected-coordinates">{value ? ('Selected: ' + value.latitude + ', ' + value.longitude) : 'No map location selected yet.'}</div>
    {value && <button type="button" className="m3-clear-location" onClick={() => onChange(null)}>Clear selected location</button>}
  </div>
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
  const [bulkLoading, setBulkLoading] = useState(false)
  const [notice, setNotice] = useState('')

  const refresh = async () => {
    setLoading(true)
    setError('')
    try { setData(await api('/ai/analytics', token)) }
    catch (err) { setError(err.message) }
    finally { setLoading(false) }
  }

  const analyzePending = async () => {
    setBulkLoading(true)
    setNotice('')
    setError('')
    try {
      const result = await api('/ai/analyze-pending', token, { method: 'POST' })
      setNotice(result.message)
      setData(await api('/ai/analytics', token))
    } catch (err) { setError(err.message) }
    finally { setBulkLoading(false) }
  }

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
        <div className="m3-actions"><button className="m3-refresh" onClick={refresh} disabled={loading || bulkLoading}>Refresh data</button><button className="m3-refresh m3-bulk-action" onClick={analyzePending} disabled={bulkLoading || loading || !data.unanalyzed_issues}>{bulkLoading ? 'Analysing pending…' : `Analyse ${data.unanalyzed_issues ?? 0} pending`}</button></div>
      </div>
      {notice && <p className="m3-success" role="status">{notice}</p>}
      <div className="m3-stats">
        <Stat label="TOTAL COMPLAINTS" value={data.total_issues} detail="All recorded complaints" />
        <Stat label="AI ANALYSED" value={data.analyzed_issues} detail={`${data.unanalyzed_issues ?? 0} awaiting analysis`} />
        <Stat label="OPEN / ACTIVE" value={data.active_issues} detail="Submitted, review or in progress" />
        <Stat label="RESOLUTION RATE" value={`${data.resolution_rate ?? 0}%`} detail={`${data.resolved_issues ?? 0} complaints resolved`} />
        <Stat label="POSSIBLE DUPLICATES" value={data.duplicate_count} detail="Flagged for administrator review" />
        <Stat label="HIGH PRIORITY" value={data.priority_counts?.High} detail="Among analysed complaints" />
      </div>
      <section className="m3-panel m3-insight-callout">
        <h3>AI-generated operational insight</h3>
        <p>{data.top_category ? <><strong>{data.top_category}</strong> is currently the most reported category. </> : 'No category trend is available yet. '}
          {data.unanalyzed_issues ? <><strong>{data.unanalyzed_issues}</strong> complaint(s) still need AI analysis. </> : 'All current complaints have saved AI analysis. '}
          Review AI suggestions and verify reports before assigning municipal action.</p>
      </section>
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
  const mappedIssues = issues.filter(issue => issue.latitude != null && issue.longitude != null && Number.isFinite(Number(issue.latitude)) && Number.isFinite(Number(issue.longitude)))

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
            {mappedIssues.length === 0 && <Marker position={center}><Popup>Dombivli area reference. No complaints have verified map coordinates yet.</Popup></Marker>}
            {mappedIssues.map(issue => <Marker key={issue.id} position={[Number(issue.latitude), Number(issue.longitude)]}><Popup><b>CS-{String(issue.id).padStart(4, '0')} · {issue.title}</b><br />{issue.category} · {issue.status}<br />{issue.location}</Popup></Marker>)}
          </MapContainer>
          <p className="m3-map-note">{mappedIssues.length ? (mappedIssues.length + ' complaint location(s) plotted from saved coordinates.') : 'No complaints have verified coordinates yet. New reports can add their exact location using the map picker.'}</p>
        </section>
        <section className="m3-panel m3-location-list">
          <h3>Reported locations ({issues.length}) · {mappedIssues.length} mapped</h3>
          {issues.length === 0 ? <p className="m3-muted">No complaints available.</p> :
            issues.map(issue => (
              <article className="m3-location-item" key={issue.id}>
                <span className="m3-location-dot" />
                <div><b>CS-{String(issue.id).padStart(4, '0')} · {issue.title}</b><small>{issue.location}</small><small>{issue.category} · {issue.status}</small>{issue.latitude != null && issue.longitude != null ? <small>📍 {issue.latitude}, {issue.longitude}</small> : <small className="m3-muted">Location pin not provided</small>}</div>
              </article>
            ))}
        </section>
      </div>
    </div>
  )
}
