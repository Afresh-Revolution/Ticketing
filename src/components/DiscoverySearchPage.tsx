import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiUrl } from '../api/config';
import { useAuth } from '../contexts/AuthContext';
import Navbar from './Navbar';
import { Skeleton } from './Skeleton';
import SponsoredEvents from './SponsoredEvents';
import '../gatewav2/gatewav2.css';

type Event = {
  id: string;
  title: string;
  date: string;
  startTime: string;
  venue: string;
  location: string;
  category: string;
  startingPrice: number;
  availability: string;
  imageUrl: string;
};
type Recommendation = { event: Event; score: number; reasons: string[] };

function SearchResultsSkeleton({ page = false }: { page?: boolean }) {
  return (
    <div
      className={page ? 'gw-discovery-skeleton' : 'gw-discovery-results-skeleton'}
      role="status"
      aria-busy="true"
      aria-label={page ? 'Loading event search' : 'Loading event results'}
    >
      {page ? (
        <>
          <div className="gw-discovery-skeleton-intro">
            <Skeleton width={240} height={38} rounded="sm" />
            <Skeleton width="88%" height={15} rounded="sm" />
            <Skeleton width="62%" height={15} rounded="sm" />
          </div>
          <div className="gw-discovery-skeleton-filters">
            {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} width="100%" height={58} rounded="md" />)}
            <Skeleton width={140} height={44} rounded="pill" />
          </div>
          <Skeleton width={180} height={22} rounded="sm" />
        </>
      ) : null}
      <div className="gw-discovery-skeleton-grid">
        {[0, 1, 2].map((i) => (
          <article className="gw-card" key={i}>
            <Skeleton width="100%" height={150} rounded="none" />
            <div>
              <Skeleton width="75%" height={19} rounded="sm" />
              <Skeleton width="60%" height={14} rounded="sm" />
              <Skeleton width="85%" height={14} rounded="sm" />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export default function DiscoverySearchPage() {
  const [params, setParams] = useSearchParams();
  const { token } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [recommendationError, setRecommendationError] = useState('');
  const [total, setTotal] = useState(0);
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null);
  const [error, setError] = useState('');
  const page = Math.max(1, Number(params.get('page')) || 1);
  const query = params.toString();
  const busy = loadedQuery !== query;

  useEffect(() => {
    const controller = new AbortController();
    document.title = 'Find events · Gatewav';
    void fetch(apiUrl(`/api/gatewav2/discover?${query}&pageSize=20`), { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Search failed');
        return data;
      })
      .then((data) => {
        setEvents(data.events || []);
        setTotal(Number(data.total) || 0);
        setError('');
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : 'Search failed');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadedQuery(query);
        }
      });
    return () => controller.abort();
  }, [query]);

  useEffect(() => {
    if (!token) {
      setRecommendations([]);
      setRecommendationError('');
      return;
    }
    const controller = new AbortController();
    const filters = new URLSearchParams();
    for (const key of ['city', 'category', 'maxPrice']) {
      const value = params.get(key);
      if (value) filters.set(key, value);
    }
    void fetch(apiUrl(`/api/gatewav2/suggestions?${filters.toString()}`), {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load recommendations');
        return data as { ranked?: Recommendation[] };
      })
      .then((data) => {
        setRecommendations(data.ranked || []);
        setRecommendationError('');
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setRecommendationError(cause instanceof Error ? cause.message : 'Could not load recommendations');
        }
      });
    return () => controller.abort();
  }, [params, query, token]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (String(value).trim()) next.set(key, String(value).trim());
    }
    if (next.get('from') || next.get('to')) next.set('when', 'range');
    next.set('page', '1');
    if (next.toString() !== params.toString()) {
      setParams(next);
    }
  }

  const field = { display: 'block', width: '100%', fontSize: 16, padding: 10, marginTop: 6 } as const;
  if (loadedQuery === null) {
    return (
      <div className="gw-page">
        <Navbar />
        <main className="gw-wrap"><SearchResultsSkeleton page /></main>
      </div>
    );
  }

  return (
    <div className="gw-page">
      <Navbar />
      <main className="gw-wrap">
        <h1 className="gw-title">Find your next event</h1>
        <p className="gw-copy">All matching public events. Times use Africa/Lagos. Final ticket totals and discounts are confirmed at checkout.</p>
        <form className="gw-discovery-form" onSubmit={search}>
          <label>Search<input name="q" defaultValue={params.get('q') || ''} style={field} /></label>
          <label>City<input name="city" defaultValue={params.get('city') || ''} style={field} /></label>
          <label>Category<input name="category" defaultValue={params.get('category') || ''} style={field} /></label>
          <label>When<select name="when" defaultValue={params.get('when') || ''} style={field}><option value="">Any time</option><option value="today">Today</option><option value="tonight">Tonight</option><option value="weekend">Weekend</option><option value="next_month">Next month</option><option value="range">Date range below</option></select></label>
          <label>From<input type="date" name="from" defaultValue={params.get('from') || ''} style={field} /></label>
          <label>Through<input type="date" name="to" defaultValue={params.get('to') || ''} style={field} /></label>
          <label>After local time<input type="time" name="afterTime" defaultValue={params.get('afterTime') || ''} style={field} /></label>
          <label>Budget (NGN)<input type="number" min="0" name="maxPrice" defaultValue={params.get('maxPrice') || ''} style={field} /></label>
          <label>Budget rule<select name="priceComparison" defaultValue={params.get('priceComparison') || 'lte'} style={field}><option value="lte">Up to (inclusive)</option><option value="lt">Under (strict)</option></select></label>
          <label>Budget basis<select name="budgetBasis" defaultValue={params.get('budgetBasis') || 'ticket'} style={field}><option value="ticket">Per ticket</option><option value="party">Whole group</option></select></label>
          <label>Tickets<input name="quantity" type="number" min="1" max="100" defaultValue={params.get('quantity') || '1'} style={field} /></label>
          <label>Venue<input name="venue" defaultValue={params.get('venue') || ''} style={field} /></label>
          <label>Organizer<input name="organizer" defaultValue={params.get('organizer') || ''} style={field} /></label>
          <label className="gw-discovery-free"><input name="free" type="checkbox" value="true" defaultChecked={params.get('free') === 'true'} /> Free admission</label>
          <div className="gw-discovery-actions"><button disabled={busy} className="gw-btn">{busy ? 'Searching…' : 'Search events'}</button><Link to="/discover">Reset filters</Link></div>
        </form>
        {error && !busy ? <p role="alert">{error}</p> : null}
        <SponsoredEvents query={query} />
        {token ? (
          <section aria-labelledby="personalized-events-title">
            <h2 id="personalized-events-title">Picked for you</h2>
            <p className="gw-copy">Recommendations use your follows and saved events. No precise location is inferred.</p>
            {recommendationError ? <p role="alert">{recommendationError}</p> : null}
            {!recommendationError && recommendations.length === 0 ? <p>No personalized picks yet. Follow organizers or categories, or save an event.</p> : null}
            <div className="gw-grid">
              {recommendations.slice(0, 3).map((item) => (
                <Link className="gw-card" key={item.event.id} to={`/event/${item.event.id}`}>
                  {item.event.imageUrl ? <img src={item.event.imageUrl} alt="" /> : null}
                  <div>
                    <span className="gw-badge">{item.reasons[0] || 'Recommended for you'}</span>
                    <h3>{item.event.title}</h3>
                    <p>{new Date(item.event.date).toLocaleDateString('en-NG', { timeZone: 'Africa/Lagos' })} · {item.event.startTime}</p>
                    <p>{item.event.venue || item.event.location} · {item.event.category}</p>
                    <p>{item.event.availability === 'sold_out' ? 'Sold out' : `From NGN ${item.event.startingPrice}`}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
        <p aria-live="polite">{busy ? 'Updating results…' : `${total} matches · Page ${page} of ${Math.max(1, Math.ceil(total / 20))}`}</p>
        {!busy && !events.length && !error ? <p>No events match these filters. Change a filter to broaden the search.</p> : null}
        {busy ? <SearchResultsSkeleton /> : (
          <div className="gw-grid">
            {events.map((event) => (
              <Link className="gw-card" key={event.id} to={`/event/${event.id}`}>
                {event.imageUrl ? <img src={event.imageUrl} alt="" /> : null}
                <div>
                  <span className="gw-badge">{event.availability.replace(/_/g, ' ')}</span>
                  <h2>{event.title}</h2>
                  <p>{new Date(event.date).toLocaleDateString('en-NG', { timeZone: 'Africa/Lagos' })} · {event.startTime}</p>
                  <p>{event.venue || event.location} · {event.category}</p>
                  <p>{event.availability === 'sold_out' ? 'Sold out' : `From NGN ${event.startingPrice}`}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
        <nav className="gw-discovery-pagination" aria-label="Search pages">
          <button disabled={busy || page <= 1} onClick={() => {
            const next = new URLSearchParams(params);
            next.set('page', String(page - 1));
            setParams(next);
          }}>Previous</button>
          <button disabled={busy || page * 20 >= total} onClick={() => {
            const next = new URLSearchParams(params);
            next.set('page', String(page + 1));
            setParams(next);
          }}>Next</button>
        </nav>
      </main>
    </div>
  );
}
