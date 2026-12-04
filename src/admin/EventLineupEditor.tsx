import { useEffect, useImperativeHandle, useState, type Ref } from 'react';
import { apiUrl } from '../api/config';

type Session = { key: string; id?: string; title: string; speaker: string; stage: string; description: string; sessionType: string; startsAt: string; endsAt: string; timezone: string; status: string };
export type LineupHandle = { save: (eventId: string) => Promise<void>; validate: () => void };
const localDate = (value: string) => { const d = new Date(value); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0,16); };
async function request(path: string, body?: unknown, method = 'POST') {
  const response = await fetch(apiUrl(path), { method: body ? method : 'GET', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('adminToken') || ''}` }, body: body ? JSON.stringify(body) : undefined });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Could not save lineup');
  return data;
}
export default function EventLineupEditor({ eventId, ref }: { eventId?: string; ref: Ref<LineupHandle> }) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(!eventId);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!eventId) return;
    let active = true;
    void request(`/api/gatewav2/events/${encodeURIComponent(eventId)}/agenda`).then(data => {
      if (active) { setSessions(data.sessions.map((s: Session) => ({ ...s, key: s.id, startsAt: localDate(s.startsAt), endsAt: localDate(s.endsAt) }))); setLoaded(true); setError(''); }
    }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [eventId, retry]);
  function validate() {
    if (!loaded) throw new Error('Wait for the lineup to load or retry loading it.');
    for (const s of sessions.filter(s => s.status !== 'cancelled')) {
      if (!s.title.trim() || !Number.isFinite(Date.parse(s.startsAt)) || !Number.isFinite(Date.parse(s.endsAt)) || Date.parse(s.endsAt) <= Date.parse(s.startsAt)) throw new Error('Each lineup entry needs a title and an end time after its start time.');
    }
  }
  useImperativeHandle(ref, () => ({ validate, async save(id) {
    validate();
    for (const s of sessions) {
      const data = await request(`/api/gatewav2/events/${encodeURIComponent(id)}/agenda${s.id ? `/${encodeURIComponent(s.id)}` : ''}`, { ...s, startsAt: new Date(s.startsAt).toISOString(), endsAt: new Date(s.endsAt).toISOString() }, s.id ? 'PATCH' : 'POST');
      // Retain each successful ID so a later failure can be retried without duplicating entries.
      s.id = data.session.id;
      setSessions(current => current.map(row => row.key === s.key ? { ...row, id: data.session.id } : row));
    }
  }}));
  const change = (key: string, field: keyof Session, value: string) => setSessions(rows => rows.map(s => s.key === key ? { ...s, [field]: value } : s));
  return <section className="admin-section">
    <h2 className="admin-section-title">Lineup & schedule</h2>
    <p className="admin-input-hint">Add performers, talks and activities. Times use your device timezone ({Intl.DateTimeFormat().resolvedOptions().timeZone}); attendees see the event timezone.</p>
    {error && <p role="alert">{error} <button type="button" onClick={() => setRetry(n => n + 1)}>Retry lineup</button></p>}
    {!loaded && !error && <p>Loading lineup…</p>}
    {sessions.filter(s => s.status !== 'cancelled').map(s => <div className="admin-pool-card" key={s.key}>
      <div className="admin-form-row">
        <label className="admin-label">Session title<input className="admin-input" value={s.title} maxLength={160} onChange={e => change(s.key, 'title', e.target.value)} /></label>
        <label className="admin-label">Performer / speaker<input className="admin-input" value={s.speaker} maxLength={160} onChange={e => change(s.key, 'speaker', e.target.value)} /></label>
      </div>
      <div className="admin-form-row">
        <label className="admin-label">Type<select className="admin-select" value={s.sessionType} onChange={e => change(s.key, 'sessionType', e.target.value)}>{['performance','talk','workshop','break','competition','other'].map(t => <option key={t}>{t}</option>)}</select></label>
        <label className="admin-label">Stage<input className="admin-input" value={s.stage} maxLength={120} onChange={e => change(s.key, 'stage', e.target.value)} /></label>
      </div>
      <div className="admin-form-row">{(['startsAt','endsAt'] as const).map(field => <label className="admin-label" key={field}>{field === 'startsAt' ? 'Starts' : 'Ends'}<input type="datetime-local" className="admin-input" value={s[field]} onChange={e => change(s.key, field, e.target.value)} /></label>)}</div>
      <label className="admin-label">Description<textarea className="admin-input" maxLength={5000} value={s.description} onChange={e => change(s.key, 'description', e.target.value)} /></label>
      <button type="button" className="admin-btn-secondary" onClick={() => s.id ? change(s.key, 'status', 'cancelled') : setSessions(rows => rows.filter(row => row.key !== s.key))}>Remove entry</button>
    </div>)}
    <button type="button" className="admin-btn-secondary" disabled={!loaded} onClick={() => setSessions(rows => [...rows, { key: crypto.randomUUID(), title: '', speaker: '', stage: '', description: '', sessionType: 'performance', startsAt: '', endsAt: '', timezone: 'Africa/Lagos', status: 'scheduled' }])}>Add lineup entry</button>
  </section>;
}
