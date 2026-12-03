import SponsoredEvents from './SponsoredEvents';
import { useState, useMemo, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, SlidersHorizontal } from "lucide-react";
import { fetchPublicEvents } from "../api/events";
import { getEventCountdownGraphicUrl, getEventShareUrl, shareEvent } from "../utils/shareEvent";
import { NIGERIAN_STATES, eventMatchesState, resolveEventState } from "../utils/eventLocation";
import { formatEventDateTag, isEventPastWithRecurrence } from "../utils/eventDates";
import { EVENT_CATEGORY_FILTERS, normalizeEventCategory } from "../utils/eventCategories";
import { formatRecurrenceBadge } from "../utils/eventRecurrence";
import { resolveEventImages } from "../utils/eventImages";
import { isReservationEvent } from "../utils/eventTickets";
import { EventCardImageCarousel } from "./EventCardImageCarousel";
import Navbar from "./Navbar";
import Logo from "./Logo";
import { EventsGridSkeleton } from "./Skeleton";
import "./EventsPage.css";

type LifecycleSummary = {
  serverNow: string;
  timezone: string;
  status: string;
  next: { kind: string; label: string; at: string } | null;
};

interface Event {
  id: string;
  title: string;
  date: string;
  rawDate: string;
  rawEndDate?: string | null;
  category: string;
  location: string;
  state: string;
  time: string;
  price: string;
  images: string[];
  isReservation: boolean;
  isRecurring?: boolean;
  recurrenceFrequency?: string;
  recurrenceWeekday?: string | null;
  recurrenceUntil?: string | null;
  lifecycle: LifecycleSummary | null;
  lifecycleReceivedAt: number;
}

function mapLifecycle(value: unknown): LifecycleSummary | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const nextValue = row.next;
  let next: LifecycleSummary["next"] = null;
  if (nextValue && typeof nextValue === "object") {
    const item = nextValue as Record<string, unknown>;
    if (
      typeof item.kind === "string" &&
      typeof item.label === "string" &&
      typeof item.at === "string"
    ) {
      next = { kind: item.kind, label: item.label, at: item.at };
    }
  }
  if (
    typeof row.serverNow !== "string" ||
    typeof row.timezone !== "string" ||
    typeof row.status !== "string"
  ) {
    return null;
  }
  return { serverNow: row.serverNow, timezone: row.timezone, status: row.status, next };
}

function countdownLabel(event: Event, now: number): string | null {
  const lifecycle = event.lifecycle;
  const next = lifecycle?.next;
  if (!lifecycle || !next) return null;
  const target = Date.parse(next.at);
  const serverNow = Date.parse(lifecycle.serverNow);
  if (!Number.isFinite(target) || !Number.isFinite(serverNow)) return null;
  const seconds = Math.max(
    0,
    Math.ceil((target - serverNow - Math.max(0, now - event.lifecycleReceivedAt)) / 1000),
  );
  if (seconds === 0) return "Due now";
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${days}d ${hours}h ${minutes}m`;
}

type EventsPageMode = "all" | "past";
type Scope = "upcoming" | "past";

type EventsPageProps = {
  mode?: EventsPageMode;
};

const EventsPage = ({ mode = "all" }: EventsPageProps) => {
  const navigate = useNavigate();
  const pastOnly = mode === "past";
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [selectedState, setSelectedState] = useState<string>("All");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [scope, setScope] = useState<Scope>(pastOnly ? "past" : "upcoming");
  const [events, setEvents] = useState<Event[]>([]);
  const [lifecycleTick, setLifecycleTick] = useState(performance.now());
  const [loading, setLoading] = useState(true);
  const [shareCopiedId, setShareCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setLifecycleTick(performance.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setScope(pastOnly ? "past" : "upcoming");
  }, [pastOnly]);

  const handleShareEvent = useCallback(async (e: React.MouseEvent, eventId: string, title: string) => {
    e.preventDefault();
    e.stopPropagation();
    await shareEvent({
      title,
      url: getEventShareUrl(eventId),
      imageUrl: getEventCountdownGraphicUrl(eventId),
      onCopySuccess: () => {
        setShareCopiedId(eventId);
        setTimeout(() => setShareCopiedId(null), 2000);
      },
    });
  }, []);

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const data = await fetchPublicEvents();
        if (data.length > 0) {
          interface ApiEvent {
            id: string;
            title: string;
            date: string;
            endDate?: string;
            category?: string;
            location?: string;
            venue?: string;
            city?: string;
            state?: string;
            startTime?: string;
            price?: number;
            imageUrl?: string;
            imageUrls?: string[];
            tickets?: { type?: string; price?: number }[];
            isRecurring?: boolean;
            recurrenceFrequency?: string;
            recurrenceWeekday?: string | null;
            recurrenceUntil?: string | null;
            lifecycle?: unknown;
          }
          const formattedEvents = (data as ApiEvent[]).map((e) => {
            const tickets = Array.isArray(e.tickets) ? e.tickets : [];
            const reservation = isReservationEvent(tickets);

            return {
              id: e.id,
              title: e.title,
              date: formatEventDateTag(e.date, e.endDate),
              rawDate: e.date ? String(e.date) : '',
              rawEndDate: e.endDate != null ? String(e.endDate) : null,
              category: normalizeEventCategory(e.category),
              location: e.location || e.venue || 'TBD',
              state: resolveEventState(e),
              time: e.startTime || 'TBD',
              price: reservation ? 'Reservation' : e.price ? e.price.toLocaleString() : 'Free',
              images: resolveEventImages(e.imageUrls, e.imageUrl),
              isReservation: reservation,
              isRecurring: Boolean(e.isRecurring),
              recurrenceFrequency: e.recurrenceFrequency || 'none',
              recurrenceWeekday: e.recurrenceWeekday ?? null,
              recurrenceUntil: e.recurrenceUntil != null ? String(e.recurrenceUntil) : null,
              lifecycle: mapLifecycle(e.lifecycle),
              lifecycleReceivedAt: performance.now(),
            };
          });
          setEvents(formattedEvents);
        }
      } catch (err) {
        console.error("Failed to fetch events", err);
      } finally {
        setLoading(false);
      }
    };
    fetchEvents();
  }, []);

  const eventIsPast = useCallback((event: Event) => {
    return isEventPastWithRecurrence(
      event.rawDate,
      event.rawEndDate,
      event.recurrenceUntil,
      event.isRecurring,
    );
  }, []);

  const filteredEvents = useMemo(() => {
    const effectiveScope: Scope = pastOnly ? "past" : scope;
    const scoped = events
      .filter((event) => {
        const past = eventIsPast(event);
        return effectiveScope === "past" ? past : !past;
      })
      .sort((a, b) => {
        const diff = new Date(a.rawDate).getTime() - new Date(b.rawDate).getTime();
        return effectiveScope === "past" ? -diff : diff;
      });

    return scoped.filter((event) => {
      const matchesCategory =
        selectedCategory === "All" || event.category === selectedCategory;
      const matchesState = eventMatchesState(event.state, selectedState);
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        event.title.toLowerCase().includes(q) ||
        event.location.toLowerCase().includes(q) ||
        event.category.toLowerCase().includes(q) ||
        event.state.toLowerCase().includes(q);
      return matchesCategory && matchesState && matchesSearch;
    });
  }, [searchQuery, selectedCategory, selectedState, events, pastOnly, scope, eventIsPast]);

  const showingPast = pastOnly || scope === "past";

  return (
    <div className="events-page">
      <Navbar />

      <main className="events-main">
        <button
          type="button"
          className="events-back-btn"
          onClick={() => navigate("/")}
          aria-label="Back to landing page"
        >
          ← Back to landing
        </button>

        <section className="events-search-section">
          <div className={`events-search-row${mobileSearchOpen ? " search-open" : ""}`}>
            <div className="events-search-bar">
              <button
                type="button"
                className="events-search-toggle"
                onClick={() => setMobileSearchOpen((open) => !open)}
                aria-label={mobileSearchOpen ? "Hide event search" : "Show event search"}
                aria-expanded={mobileSearchOpen}
              >
                <Search aria-hidden="true" />
              </button>
              <input
                type="search"
                placeholder={showingPast ? "Search past events..." : "Search events, venues..."}
                className="events-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label={showingPast ? "Search past events" : "Search events"}
              />
              <button
                type="button"
                className={`events-filter-btn${mobileFiltersOpen || searchQuery.trim() || selectedCategory !== "All" || selectedState !== "All" ? " active" : ""}`}
                onClick={() => setMobileFiltersOpen((open) => !open)}
                aria-label={mobileFiltersOpen ? "Hide event filters" : "Show event filters"}
                aria-expanded={mobileFiltersOpen}
                aria-controls="events-filter-options"
              >
                <SlidersHorizontal aria-hidden="true" />
              </button>
            </div>
          </div>

          <div id="events-filter-options" className={`events-filters-row${mobileFiltersOpen ? " is-open" : ""}`}>
            <div className="events-state-filter">
              <label className="events-state-filter-label" htmlFor="events-state-select">
                State
              </label>
              <select
                id="events-state-select"
                className="events-state-select"
                value={selectedState}
                onChange={(e) => setSelectedState(e.target.value)}
                aria-label="Filter events by state"
              >
                <option value="All">All States</option>
                {NIGERIAN_STATES.map((state) => (
                  <option key={state} value={state}>
                    {state}
                  </option>
                ))}
              </select>
            </div>
            <div className="events-state-filter">
              <label className="events-state-filter-label" htmlFor="events-category-select">
                Category
              </label>
              <select
                id="events-category-select"
                className="events-state-select"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                aria-label="Filter events by category"
              >
                {EVENT_CATEGORY_FILTERS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === "All" ? "All Categories" : cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!pastOnly && (
            <div className="events-scope-row" role="tablist" aria-label="Upcoming or past events">
              <button
                type="button"
                role="tab"
                aria-selected={scope === "upcoming"}
                className={`events-scope-btn${scope === "upcoming" ? " active" : ""}`}
                onClick={() => setScope("upcoming")}
              >
                Upcoming
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={scope === "past"}
                className={`events-scope-btn${scope === "past" ? " active" : ""}`}
                onClick={() => setScope("past")}
              >
                Past
              </button>
            </div>
          )}
        </section>

        <div className="events-advanced-search">
          <Link to="/discover">Search all events by date, city and budget</Link>
        </div>
        {!pastOnly && scope === 'upcoming' && selectedState === 'All' ? (
          <SponsoredEvents
            query={new URLSearchParams({
              q: searchQuery,
              category: selectedCategory === 'All' ? '' : selectedCategory,
            }).toString()}
          />
        ) : null}

        {loading ? (
          <EventsGridSkeleton />
        ) : (
          <>
            <h2 className="events-count">
              {filteredEvents.length}{" "}
              {showingPast ? "Past Event" : "Event"}
              {filteredEvents.length !== 1 ? "s" : ""} Found
            </h2>

            <div className="events-grid">
              {filteredEvents.map((event) => {
                const past = eventIsPast(event);
                const countdown = !past ? countdownLabel(event, lifecycleTick) : null;
                const recurrenceLabel = formatRecurrenceBadge({
                  isRecurring: Boolean(event.isRecurring),
                  recurrenceFrequency: (event.recurrenceFrequency || "none") as
                    | "none"
                    | "daily"
                    | "weekly"
                    | "biweekly"
                    | "monthly",
                  recurrenceWeekday: (event.recurrenceWeekday || "") as
                    | ""
                    | "monday"
                    | "tuesday"
                    | "wednesday"
                    | "thursday"
                    | "friday"
                    | "saturday"
                    | "sunday",
                  recurrenceUntil: event.recurrenceUntil ?? null,
                });
                return (
                <article
                  key={event.id}
                  className={`event-card${past ? " event-card--past" : ""}`}
                  role="link"
                  tabIndex={0}
                  onClick={() => navigate(`/event/${event.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      navigate(`/event/${event.id}`);
                    }
                  }}
                  aria-label={`Open ${event.title}`}
                >
                  <div className="event-card-image-wrap">
                    <EventCardImageCarousel
                      images={event.images}
                      alt={event.title}
                      imageClassName="event-card-image"
                    />
                    <span className="event-date-tag">{event.date}</span>
                    <div className="event-card-badges">
                      {past && <span className="event-status-badge event-status-badge--past">Ended</span>}
                      {recurrenceLabel && (
                        <span className="event-status-badge event-status-badge--recurring">
                          {recurrenceLabel}
                        </span>
                      )}
                      {countdown && event.lifecycle?.next && (
                        <span
                          className="event-status-badge event-status-badge--countdown"
                          aria-label={`${event.lifecycle.next.label} in ${countdown}`}
                        >
                          {event.lifecycle.next.label}: {countdown}
                        </span>
                      )}
                      <span className="event-category-tag">{event.category}</span>
                    </div>
                  </div>
                  <div className="event-card-body">
                    <h3 className="event-card-title">{event.title}</h3>
                    <p className="event-card-meta">
                      <svg
                        className="event-meta-icon"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
                        <circle cx="12" cy="10" r="3" />
                      </svg>
                      {event.location}
                    </p>
                    <p className="event-card-meta">
                      <svg
                        className="event-meta-icon"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <circle cx="12" cy="12" r="10" />
                        <path d="M12 6v6l4 2" />
                      </svg>
                      {event.time}
                    </p>
                    <hr className="event-card-hr" />
                    <div className="event-card-bottom">
                      <p className="event-card-price">
                        <span className="event-card-price-label">
                          {event.isReservation ? "Type" : "Starting from"}
                        </span>
                        <strong className="event-card-price-amount">
                          {event.isReservation ? event.price : `₦${event.price}`}
                        </strong>
                      </p>
                      <div className="event-card-cta-row">
                        <Link to={`/event/${event.id}`} className="event-card-cta">
                          {past
                            ? "View Event"
                            : event.isReservation
                              ? "Reserve"
                              : "Get Tickets"}
                        </Link>
                        <button
                          type="button"
                          className="event-card-share-btn"
                          onClick={(e) => handleShareEvent(e, event.id, event.title)}
                          title="Share event"
                          aria-label={shareCopiedId === event.id ? "Link copied" : "Share event"}
                        >
                          <span className="event-card-share-glyph" aria-hidden>
                            {shareCopiedId === event.id ? (
                              "✓"
                            ) : (
                              <svg viewBox="0 0 24 24" fill="none">
                                <circle cx="18" cy="5" r="2.5" />
                                <circle cx="6" cy="12" r="2.5" />
                                <circle cx="18" cy="19" r="2.5" />
                                <path d="M8.2 10.8L15.8 6.2" />
                                <path d="M8.2 13.2L15.8 17.8" />
                              </svg>
                            )}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
                );
              })}
            </div>
          </>
        )}
      </main>

      <footer className="events-footer">
        <div className="events-footer-top">
          <div className="events-footer-brand">
            <div className="events-logo events-logo-footer">
              <Logo variant="main" className="events-logo-img" height={24} />
            </div>
            <p className="events-footer-desc">
              The premier platform for discovering and hosting events. We
              connect passionate organizers with enthusiastic attendees to
              create unforgettable experiences.
            </p>
            <div className="events-social">
              <a href="#" aria-label="Facebook">
                f
              </a>
              <a href="#" aria-label="Twitter">
                𝕏
              </a>
              <a href="#" aria-label="Instagram">
                📷
              </a>
              <a href="#" aria-label="YouTube">
                ▶
              </a>
            </div>
          </div>
          <div className="events-footer-links">
            <div className="events-footer-col">
              <h4>Explore</h4>
              <a href="#">Browse Events</a>
              <a href="#">Upcoming Events</a>
              <a href="#">Popular Events</a>
              <Link to="/organizer-form">Become an Organizer</Link>
              <Link to="/organizer-form">Create an Event</Link>
            </div>
            <div className="events-footer-col">
              <h4>Support</h4>
              <a href="#">Help Center</a>
              <a href="#">FAQs</a>
              <a href="#">Contact Support</a>
              <a href="#">Report an Issue</a>
            </div>
            <div className="events-footer-col">
              <h4>Legal</h4>
              <Link to="/legal/terms">Terms & Conditions</Link>
              <Link to="/legal/privacy">Privacy Policy</Link>
              <Link to="/legal/refund">Refund Policy</Link>
              <Link to="/legal/cookie">Cookie Policy</Link>
            </div>
          </div>
        </div>
        <div className="events-footer-bottom">
          <span>© 2026 Gatewav. All rights reserved.</span>
          <div className="events-payment-badges">
            <span className="payment-label">SECURE PAYMENT</span>
            <span className="events-card-icons" aria-hidden="true">
              <svg
                viewBox="0 0 48 32"
                fill="none"
                className="card-icon"
                role="img"
                aria-label="Visa"
              >
                <rect width="48" height="32" rx="4" fill="#1A1F71" />
                <text
                  x="24"
                  y="21"
                  textAnchor="middle"
                  fill="#fff"
                  fontSize="14"
                  fontWeight="700"
                  fontFamily="Arial, sans-serif"
                >
                  VISA
                </text>
              </svg>
              <svg
                viewBox="0 0 48 32"
                fill="none"
                className="card-icon"
                role="img"
                aria-label="Mastercard"
              >
                <rect width="48" height="32" rx="4" fill="#fff" />
                <circle cx="18" cy="16" r="10" fill="#EB001B" />
                <circle cx="30" cy="16" r="10" fill="#F79E1B" />
                <path
                  d="M24 10.5a10 10 0 0 1 6 10 10 10 0 0 1-6 10 10 10 0 0 1-6-10 10 10 0 0 1 6-10z"
                  fill="#FF5F00"
                />
              </svg>
            </span>
          </div>
        </div>
      </footer>

    </div>
  );
};

export default EventsPage;
