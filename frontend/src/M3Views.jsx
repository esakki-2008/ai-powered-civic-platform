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


export function OperationsDashboard({ token }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState({})
  const [message, setMessage] = useState('')
  const [departments, setDepartments] = useState({})
  const [closures, setClosures] = useState([])
  const [closureBusy, setClosureBusy] = useState(false)
  const [closureForm, setClosureForm] = useState({ road_name: '', location: '', reason: 'Road repair work', detour: '', expected_end: '' })
  const load = async () => {
    setError('')
    try {
      const [operations, activeClosures] = await Promise.all([api('/admin/operations', token), api('/road-closures', token)])
      setData(operations)
      setClosures(activeClosures)
    } catch (err) { setError(err.message) }
  }
  useEffect(() => { load() }, [token])
  const publishClosure = async event => {
    event.preventDefault()
    setClosureBusy(true); setError(''); setMessage('')
    try {
      const payload = { ...closureForm, expected_end: closureForm.expected_end ? new Date(closureForm.expected_end).toISOString() : null }
      await api('/admin/road-closures', token, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      setClosureForm({ road_name: '', location: '', reason: 'Road repair work', detour: '', expected_end: '' })
      setMessage('Road closure alert published for all citizens.')
      await load()
    } catch (err) { setError(err.message) }
    finally { setClosureBusy(false) }
  }
  const endClosure = async id => {
    setClosureBusy(true); setError('')
    try { await api('/admin/road-closures/' + id + '/close', token, { method: 'PATCH' }); setMessage('Road reopened notice removed from citizen alerts.'); await load() }
    catch (err) { setError(err.message) }
    finally { setClosureBusy(false) }
  }
  const assign = async (id, department) => {
    setBusy(current => ({ ...current, [id]: true }))
    setMessage('')
    try {
      await api('/admin/issues/' + id + '/assignment', token, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ department, note: 'Department assignment confirmed by administrator' })
      })
      setMessage('Department assignment saved and citizen notified.')
      await load()
    } catch (err) { setError(err.message) }
    finally { setBusy(current => ({ ...current, [id]: false })) }
  }
  if (!data && !error) return <section className="m3-panel">Loading civic operations…</section>
  return <div className="m3-page">
    <div className="m3-heading"><div><span className="eyebrow">MUNICIPAL OPERATIONS</span><h2>SLA & department operations</h2><p>Monitor response deadlines, geographic clusters and department ownership.</p></div><div className="m3-actions"><button className="m3-refresh" onClick={load}>Refresh operations</button></div></div>
    {error && <p className="m3-error" role="alert">{error}</p>}
    {message && <p className="m3-success" role="status">{message}</p>}
    {data && <>
      <div className="m3-stats">
        <Stat label="OVERDUE" value={data.overdue_count} detail="Unresolved beyond SLA deadline" />
        <Stat label="UNASSIGNED" value={data.unassigned_count} detail="Open complaints without confirmed department" />
        <Stat label="HOTSPOT CLUSTERS" value={data.hotspots.length} detail="Coordinate clusters with 2+ reports" />
        <Stat label="TRACKED COMPLAINTS" value={data.items.length} detail="Live complaint records" />
      </div>
      <section className="m3-panel"><h3>Publish a road closure alert</h3><p className="m3-muted">Warn citizens about road repair or temporary closures. Active alerts appear in every citizen workspace until an administrator marks the road reopened.</p><form className="m3-closure-form" onSubmit={publishClosure}><label>Road / street name<input required minLength="3" value={closureForm.road_name} onChange={e => setClosureForm(v => ({ ...v, road_name: e.target.value }))} placeholder="e.g. Station Road" /></label><label>Affected area / segment<input required minLength="3" value={closureForm.location} onChange={e => setClosureForm(v => ({ ...v, location: e.target.value }))} placeholder="Between landmarks or locality" /></label><label>Reason<input required minLength="5" value={closureForm.reason} onChange={e => setClosureForm(v => ({ ...v, reason: e.target.value }))} /></label><label>Suggested alternative route<input value={closureForm.detour} onChange={e => setClosureForm(v => ({ ...v, detour: e.target.value }))} placeholder="Optional detour guidance" /></label><label>Expected reopening (optional)<input type="datetime-local" value={closureForm.expected_end} onChange={e => setClosureForm(v => ({ ...v, expected_end: e.target.value }))} /></label><button className="m3-refresh" disabled={closureBusy}>{closureBusy ? 'Publishing…' : 'Publish citizen alert'}</button></form>{closures.length > 0 && <div className="m3-closure-list"><h4>Active public alerts ({closures.length})</h4>{closures.map(item => <article className="m3-location-item" key={item.id}><div><b>{item.road_name}</b><small>{item.location} · {item.reason}</small>{item.detour && <small>Suggested route: {item.detour}</small>}<button className="m3-refresh" disabled={closureBusy} onClick={() => endClosure(item.id)}>Mark road reopened</button></div></article>)}</div>}</section>
      <section className="m3-panel"><h3>Response-time policy</h3><p className="m3-muted">High: 24 hours · Medium: 72 hours · Low: 120 hours. Deadlines are measured from complaint creation; resolved complaints are not marked overdue.</p></section>
      <section className="m3-panel"><h3>Geographic hotspots</h3>
        {data.hotspots.length ? data.hotspots.map((spot, index) => <article className="m3-bar-row" key={index}><div className="m3-bar-label"><span>{spot.latitude}, {spot.longitude} · {spot.categories.join(', ')}</span><b>{spot.complaint_count} reports</b></div></article>) : <p className="m3-muted">No coordinate cluster has two or more complaints yet. Hotspots require real complaint map pins; no locations are fabricated.</p>}
      </section>
      <section className="m3-panel"><h3>Department assignment & SLA queue</h3>
        <div className="m3-operations-list">{data.items.map(item => <article className="m3-location-item" key={item.issue_id}>
          <div><b>CS-{String(item.issue_id).padStart(4,'0')} · {item.title}</b><small>{item.category} · {item.status} · {item.priority} priority</small><small>{item.overdue ? 'OVERDUE' : item.hours_remaining == null ? 'Deadline unavailable' : item.hours_remaining.toFixed(1) + ' hours remaining'} · {item.assigned ? 'Confirmed: ' + item.department : 'Suggested: ' + item.suggested_department + ' · Not confirmed'}</small>
          <div className="m3-actions"><select aria-label={'Department for complaint '+item.issue_id} value={departments[item.issue_id] ?? (item.assigned ? item.department : item.suggested_department)} onChange={event => setDepartments(current => ({ ...current, [item.issue_id]: event.target.value }))}><option>Roads & Public Works</option><option>Water Supply</option><option>Solid Waste Management</option><option>Electrical Services</option><option>Drainage & Sewerage</option><option>Traffic Management</option><option>General Civic Services</option></select><button className="m3-refresh" disabled={!!busy[item.issue_id]} onClick={() => assign(item.issue_id, departments[item.issue_id] ?? (item.assigned ? item.department : item.suggested_department))}>{busy[item.issue_id] ? 'Saving…' : 'Confirm assignment'}</button></div></div>
        </article>)}</div>
      </section>
    </>}
  </div>
}
