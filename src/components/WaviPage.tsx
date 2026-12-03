import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, MessageCircle, Sparkles, Trash2 } from 'lucide-react';
import { gw } from '../gatewav2/api';
import { useAuth } from '../contexts/AuthContext';
import Navbar from './Navbar';
import { Skeleton } from './Skeleton';
import EventReminder from './EventReminder';
import './WaviPage.css';

type Answer = {
  watchlistManagement?: boolean;
  message: string;
  asOf: string;
  events: {
    id: string;
    title: string;
    city: string;
    date: string;
    startingPrice: number | null;
    availability: string;
  }[];
};

const starters = [
  'Help me find music events this weekend.',
  'Find events in Lagos under ₦10,000.',
  'Help me plan something with friends.',
];

function WaviLoadingSkeleton() {
  return (
    <main className="wavi-page wavi-chat-page" role="status" aria-busy="true" aria-label="Loading WAVI">
      <span className="skeleton-sr-only">Loading WAVI</span>
      <header className="wavi-screen-header">
        <Skeleton width={42} height={42} rounded="lg" />
        <div className="wavi-loading-header">
          <Skeleton width={128} height={11} rounded="sm" />
          <Skeleton width={86} height={21} rounded="sm" />
          <Skeleton width={142} height={13} rounded="sm" />
        </div>
        <Skeleton width={42} height={42} rounded="lg" />
      </header>
      <div className="wavi-loading-welcome">
        <Skeleton width={64} height={64} rounded="xl" />
        <Skeleton width="min(340px, 85%)" height={30} rounded="sm" />
        <Skeleton width="min(320px, 78%)" height={15} rounded="sm" />
        <div className="wavi-loading-starters">
          {[0, 1, 2].map((item) => <Skeleton key={item} width="100%" height={54} rounded="lg" />)}
        </div>
      </div>
      <div className="wavi-loading-composer">
        <Skeleton width={150} height={13} rounded="sm" />
        <Skeleton width="100%" height={58} rounded="pill" />
        <Skeleton width="82%" height={12} rounded="sm" style={{ alignSelf: 'center' }} />
      </div>
    </main>
  );
}

export default function WaviPage() {
  const { token } = useAuth();
  const [message, setMessage] = useState('');
  const [turns, setTurns] = useState<{ question: string; answer: Answer }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [waitingQuestion, setWaitingQuestion] = useState('');
  const conversation = useRef(crypto.randomUUID());
  const lock = useRef(false);
  const generation = useRef(0);

  useEffect(() => {
    document.title = 'WAVI · GateWav';
    const n = ++generation.current;
    setTurns([]);
    setBusy(false);
    setStatusLoading(true);
    setError('');
    setEnabled(null);
    conversation.current = crypto.randomUUID();
    void gw<{ enabled: boolean }>('/api/wavi/status')
      .then((result) => {
        if (n === generation.current) setEnabled(result.enabled);
      })
      .catch(() => {
        if (n === generation.current) setError('Could not check WAVI availability. Reload this page to retry.');
      })
      .finally(() => {
        if (n === generation.current) setStatusLoading(false);
      });
    return () => {
      generation.current++;
    };
  }, [token]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (lock.current || !token || !message.trim() || !enabled) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const n = generation.current;
    const question = message.trim();
    setWaitingQuestion(question);
    try {
      const answer = await gw<Answer>('/api/wavi/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: question,
          requestId: crypto.randomUUID(),
          conversationId: conversation.current,
        }),
        signal: AbortSignal.timeout(95000),
      });
      if (n === generation.current) {
        setTurns((old) => [...old.slice(-11), { question, answer }]);
        setMessage('');
      }
    } catch (e) {
      if (n === generation.current) {
        setError(e instanceof Error ? e.message : 'Search could not be completed');
      }
    } finally {
      lock.current = false;
      if (n === generation.current) {
        setBusy(false);
        setWaitingQuestion('');
      }
    }
  }

  async function clear() {
    if (lock.current || !token) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const n = generation.current;
    try {
      await gw('/api/wavi/history', {
        method: 'DELETE',
        signal: AbortSignal.timeout(15000),
      });
      if (n === generation.current) {
        setTurns([]);
        conversation.current = crypto.randomUUID();
      }
    } catch (e) {
      if (n === generation.current) {
        setError(e instanceof Error ? e.message : 'Could not clear history');
      }
    } finally {
      lock.current = false;
      if (n === generation.current) setBusy(false);
    }
  }

  if (statusLoading) {
    return (
      <>
        <Navbar />
        <WaviLoadingSkeleton />
      </>
    );
  }

  return (
    <>
      <Navbar />
      <main className="wavi-page wavi-chat-page">
        <header className="wavi-screen-header">
          <div className="wavi-screen-avatar" aria-hidden="true"><Sparkles size={20} /></div>
          <div className="wavi-screen-heading">
            <p className="wavi-eyebrow">DISCOVER · EXPERIENCE · REMEMBER</p>
            <h1>WAVI</h1>
            <p className="wavi-screen-subtitle">Your event companion</p>
          </div>
          <button
            type="button"
            className="wavi-icon-button"
            aria-label="Clear conversation history"
            onClick={() => void clear()}
            disabled={busy || !token || !turns.length}
          >
            <Trash2 size={19} aria-hidden="true" />
          </button>
        </header>

        {!token ? <p className="wavi-sign-in"><Link to="/login">Sign in</Link> to talk to WAVI.</p> : null}
        {enabled === false ? (
          <p className="wavi-availability">WAVI is not available yet. <Link to="/events">Browse events</Link> instead.</p>
        ) : null}

        <section className="wavi-thread" aria-label="Conversation" aria-live="polite">
          {!turns.length && token && enabled ? (
            <div className="wavi-welcome">
              <div className="wavi-welcome-icon"><MessageCircle size={25} aria-hidden="true" /></div>
              <h2>What’s your next good time?</h2>
              <p>A night out, a new experience, or plans with your people. Let’s find it.</p>
              <div className="wavi-starters">
                {starters.map((starter) => (
                  <button
                    type="button"
                    className="wavi-starter"
                    key={starter}
                    onClick={() => setMessage(starter)}
                    disabled={busy}
                  >
                    <Sparkles size={17} aria-hidden="true" />
                    <span>{starter}</span>
                    <ArrowUp size={16} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {turns.map((turn, index) => (
            <article className="wavi-turn" key={`${turn.question}-${index}`}>
              <h2>{turn.question}</h2>
              <div className="wavi-answer">
                <p>{turn.answer.message}</p>
                <div className="wavi-events">
                  {turn.answer.events.map((event) => (
                    <article key={event.id} className="wavi-event">
                      <h3>{event.title}</h3>
                      <p>{event.city} · {event.date}</p>
                      <p>
                        {event.startingPrice === null
                          ? 'No currently purchasable tickets'
                          : `From ₦${event.startingPrice.toLocaleString()} before checkout fees`}
                      </p>
                      <p>{event.availability.replace(/_/g, ' ')}</p>
                      <Link to={`/event/${encodeURIComponent(event.id)}`}>View event →</Link>
                      {turn.answer.watchlistManagement && <EventReminder eventId={event.id}/> }
                    </article>
                  ))}
                  {waitingQuestion ? (
                    <article className="wavi-turn wavi-pending-turn" aria-label="WAVI is searching">
                      <h2>{waitingQuestion}</h2>
                      <div className="wavi-pending-answer">
                        <Skeleton width="94%" height={16} rounded="sm" />
                        <Skeleton width="78%" height={16} rounded="sm" />
                        <div className="wavi-loading-starters">
                          <Skeleton width="100%" height={132} rounded="lg" />
                        </div>
                      </div>
                    </article>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </section>

        {error ? <p className="wavi-error" role="alert">{error}</p> : null}
        <form className="wavi-composer" onSubmit={send}>
          <label htmlFor="wavi-message">What would you like to do?</label>
          <div className="wavi-composer-field">
            <textarea
              id="wavi-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={1500}
              placeholder="Ask WAVI anything about events…"
              disabled={busy || !token || enabled !== true}
            />
            <button
              type="submit"
              aria-label={busy ? 'Searching' : 'Ask WAVI'}
              disabled={busy || !token || !message.trim() || enabled !== true}
            >
              <ArrowUp size={20} aria-hidden="true" />
            </button>
          </div>
          <p className="wavi-privacy">
            Messages are processed by WAVI AI. Avoid payment details. History expires after 7 days; clear it anytime.
          </p>
        </form>
      </main>
    </>
  );
}
