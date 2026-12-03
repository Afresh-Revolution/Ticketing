import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  CalendarX2,
  CheckCheck,
  Clock3,
  Settings2,
} from 'lucide-react';
import { gw } from '../gatewav2/api';
import { useAuth } from '../contexts/AuthContext';
import Navbar from './Navbar';
import { Skeleton } from './Skeleton';
import './WaviPage.css';

type Item = {
  id: string;
  event_id: string | null;
  title: string;
  body: string;
  kind?: string;
  created_at?: string;
  read_at: string | null;
};

function NotificationsSkeleton() {
  return (
    <div className="notification-page-skeleton" role="status" aria-busy="true" aria-label="Loading notifications">
      <span className="skeleton-sr-only">Loading notifications</span>
      <header className="wavi-screen-header">
        <Skeleton width={42} height={42} rounded="lg" />
        <div className="notification-page-skeleton-heading">
          <Skeleton width={120} height={11} rounded="sm" />
          <Skeleton width={180} height={25} rounded="sm" />
        </div>
        <Skeleton width={42} height={42} rounded="lg" />
      </header>
      <div className="notifications-intro">
        <Skeleton width={170} height={26} rounded="sm" />
        <Skeleton width={260} height={14} rounded="sm" />
      </div>
      <div className="notification-filters">
        <Skeleton width={110} height={40} rounded="pill" />
        <Skeleton width={90} height={40} rounded="pill" />
      </div>
      <div className="notification-page-skeleton-list">
        {[0, 1, 2].map((item) => (
          <article className="notification-card" key={item}>
            <Skeleton width={42} height={42} rounded="lg" />
            <div className="notification-page-skeleton-card-copy">
              <Skeleton width="70%" height={16} rounded="sm" />
              <Skeleton width="96%" height={14} rounded="sm" />
              <Skeleton width="54%" height={14} rounded="sm" />
              <Skeleton width={82} height={12} rounded="sm" />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export default function NotificationsPage() {
  const { token } = useAuth();
  const [items, setItems] = useState<Item[]>([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [quiet, setQuiet] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const version = useRef(0);
  const lock = useRef(false);

  const load = useCallback(async () => {
    const n = ++version.current;
    setItems([]);
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [data, prefs] = await Promise.all([
        gw<{ items: Item[]; hasMore: boolean }>(`/api/notifications/inbox?page=${page}`, {
          signal: AbortSignal.timeout(15000),
        }),
        gw<{ reminders: boolean; quiet_start: number | null }>('/api/notifications/preferences', {
          signal: AbortSignal.timeout(15000),
        }),
      ]);
      if (n === version.current) {
        setItems(data.items);
        setMore(data.hasMore);
        setEnabled(prefs.reminders);
        setQuiet(prefs.quiet_start !== null);
      }
    } catch (e) {
      if (n === version.current) {
        setError(e instanceof Error ? e.message : 'Could not load notifications');
      }
    } finally {
      if (n === version.current) setLoading(false);
    }
  }, [token, page]);

  useEffect(() => {
    document.title = 'Notifications · GateWav';
    void load();
    return () => {
      version.current++;
    };
  }, [load]);

  async function save() {
    if (lock.current || busy || !token) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const n = version.current;
    try {
      await gw('/api/notifications/preferences', {
        method: 'PUT',
        body: JSON.stringify({
          reminders: enabled,
          quiet_start: quiet ? 22 : null,
          quiet_end: quiet ? 8 : null,
          timezone: 'Africa/Lagos',
        }),
        signal: AbortSignal.timeout(15000),
      });
    } catch (e) {
      if (n === version.current) {
        setError(e instanceof Error ? e.message : 'Could not save preferences');
      }
    } finally {
      lock.current = false;
      if (n === version.current) setBusy(false);
    }
  }

  async function read(id: string) {
    if (lock.current || busy || !token) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const n = version.current;
    try {
      await gw(`/api/notifications/inbox/${encodeURIComponent(id)}/read`, {
        method: 'POST',
        signal: AbortSignal.timeout(15000),
      });
      if (n === version.current) {
        setItems((old) =>
          old.map((item) => (item.id === id ? { ...item, read_at: new Date().toISOString() } : item)),
        );
      }
    } catch (e) {
      if (n === version.current) {
        setError(e instanceof Error ? e.message : 'Could not mark notification read');
      }
    } finally {
      lock.current = false;
      if (n === version.current) setBusy(false);
    }
  }

  const unreadCount = items.filter((item) => !item.read_at).length;
  const visibleItems = items.filter((item) => filter === 'all' || !item.read_at);

  if (loading) {
    return (
      <>
        <Navbar />
        <main className="wavi-page notifications-page"><NotificationsSkeleton /></main>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <main className="wavi-page notifications-page">
        <header className="wavi-screen-header">
          <div className="wavi-screen-avatar" aria-hidden="true">
            <Bell size={20} />
          </div>
          <div className="wavi-screen-heading">
            <p className="wavi-eyebrow">YOUR GATEWAV UPDATES</p>
            <h1>Notifications</h1>
          </div>
          <button
            type="button"
            className={`wavi-icon-button${settingsOpen ? ' selected' : ''}`}
            onClick={() => setSettingsOpen((open) => !open)}
            aria-label="Notification preferences"
            aria-expanded={settingsOpen}
            aria-controls="notification-preferences"
          >
            <Settings2 size={20} aria-hidden="true" />
          </button>
        </header>

        {settingsOpen && token ? (
          <section className="notification-preferences" id="notification-preferences" aria-label="Notification preferences">
            <p className="notification-eyebrow">PREFERENCES</p>
            <label className="notification-setting">
              <span>
                <strong>Event reminders</strong>
                <small>Updates for events you follow</small>
              </span>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(event) => setEnabled(event.target.checked)}
                disabled={busy}
              />
            </label>
            <label className="notification-setting">
              <span>
                <strong>Quiet hours</strong>
                <small>22:00–08:00 · Africa/Lagos</small>
              </span>
              <input
                type="checkbox"
                checked={quiet}
                onChange={(event) => setQuiet(event.target.checked)}
                disabled={busy}
              />
            </label>
            <button type="button" className="wavi-action-button" onClick={() => void save()} disabled={busy}>
              {busy ? 'Saving…' : 'Save preferences'}
            </button>
          </section>
        ) : null}

        <section className="notifications-intro">
          <h2>Your updates</h2>
          <p>Event reminders and the details that matter.</p>
        </section>

        <div className="notification-filters" role="group" aria-label="Filter notifications">
          <button
            type="button"
            className={filter === 'all' ? 'active' : ''}
            aria-pressed={filter === 'all'}
            onClick={() => setFilter('all')}
          >
            All activity
          </button>
          <button
            type="button"
            className={filter === 'unread' ? 'active' : ''}
            aria-pressed={filter === 'unread'}
            onClick={() => setFilter('unread')}
          >
            Unread{unreadCount ? ` · ${unreadCount}` : ''}
          </button>
        </div>

        {!token ? (
          <section className="notification-empty">
            <div className="notification-empty-icon"><Bell size={27} /></div>
            <h2>Your updates, in one place</h2>
            <p>Sign in to follow events and receive reminders.</p>
            <Link className="wavi-action-button" to="/login">Sign in</Link>
          </section>
        ) : null}

        {error ? <p className="wavi-error" role="alert">{error}</p> : null}
        {token && !busy && !error && !visibleItems.length ? (
          <section className="notification-empty">
            <div className="notification-empty-icon">
              {filter === 'unread' ? <CheckCheck size={28} /> : <Bell size={27} />}
            </div>
            <h2>{filter === 'unread' ? 'You’re all caught up' : 'Nothing here just yet'}</h2>
            <p>
              {filter === 'unread'
                ? 'New updates will appear here.'
                : 'Set a reminder on an event you love. We’ll keep its updates right here.'}
            </p>
          </section>
        ) : null}

        <section className="notification-list" aria-label="Notification inbox" aria-live="polite">
          {visibleItems.map((item) => {
            const Icon = item.kind === 'cancelled'
              ? CalendarX2
              : item.kind === 'schedule_changed'
                ? Clock3
                : CalendarDays;
            return (
              <article className={`notification-card${item.read_at ? '' : ' unread'}`} key={item.id}>
                <div className="notification-card-icon"><Icon size={20} aria-hidden="true" /></div>
                <div className="notification-card-copy">
                  <div className="notification-card-title-row">
                    <h2>{item.title}</h2>
                    {!item.read_at ? <span className="notification-unread-dot" aria-label="Unread" /> : null}
                  </div>
                  <p>{item.body}</p>
                  {item.created_at ? (
                    <time dateTime={item.created_at}>
                      {new Date(item.created_at).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </time>
                  ) : null}
                  <div className="notification-card-actions">
                    {item.event_id ? (
                      <Link to={`/event/${encodeURIComponent(item.event_id)}`}>View event</Link>
                    ) : null}
                    {!item.read_at ? (
                      <button type="button" onClick={() => void read(item.id)} disabled={busy}>
                        Mark read
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </section>

        {token ? (
          <nav className="notification-pagination" aria-label="Notification pages">
            <button type="button" onClick={() => setPage((value) => value - 1)} disabled={busy || page === 1}>
              Previous
            </button>
            <span>{page}</span>
            <button type="button" onClick={() => setPage((value) => value + 1)} disabled={busy || !more}>
              Next
            </button>
          </nav>
        ) : null}
      </main>
    </>
  );
}
