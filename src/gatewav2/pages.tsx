import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import { Skeleton } from "../components/Skeleton";
import { gw, track, whatsappShare } from "./api";
import "./gatewav2.css";

type EventCard = {
  id: string;
  title: string;
  date?: string;
  location?: string;
  venue?: string;
  startingPrice?: number;
  price?: number;
  imageUrl?: string;
  availability?: string;
  organizer?: string;
  verifiedOrganizer?: boolean;
};

function money(value?: number) {
  return `₦${Number(value || 0).toLocaleString("en-NG")}`;
}

function badge(event: EventCard) {
  if (event.availability === "cancelled") return "Cancelled";
  if (event.availability === "sold_out") return "Sold out";
  if (event.verifiedOrganizer) return "Verified organizer";
  if (event.availability === "limited") return "Few left";
  return "";
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="gw-page">
      <Navbar />
      <main className="gw-wrap">{children}</main>
    </div>
  );
}

type GatewavSkeletonKind = "events" | "account" | "invite" | "chat" | "promoter" | "moderation";

function GatewavPageSkeleton({ kind, label }: { kind: GatewavSkeletonKind; label: string }) {
  const rows = kind === "events" ? 3 : kind === "moderation" ? 4 : 3;
  return (
    <div className={`gw-page-skeleton gw-page-skeleton-${kind}`} role="status" aria-busy="true" aria-label={label}>
      <span className="skeleton-sr-only">{label}</span>
      <div className="gw-page-skeleton-heading">
        <Skeleton width={112} height={13} rounded="pill" />
        <Skeleton width="min(340px, 78%)" height={38} rounded="sm" />
        <div className="gw-page-skeleton-copy">
          <Skeleton width="100%" height={15} rounded="sm" />
          <Skeleton width="76%" height={15} rounded="sm" />
        </div>
      </div>
      {kind === "events" ? (
        <>
          <div className="gw-page-skeleton-chips">
            {[88, 72, 96, 64].map((width) => <Skeleton key={width} width={width} height={38} rounded="pill" />)}
          </div>
          <Skeleton width="100%" height={48} rounded="lg" />
          <div className="gw-page-skeleton-grid">
            {Array.from({ length: rows }, (_, i) => (
              <article className="gw-page-skeleton-event" key={i}>
                <Skeleton width="100%" height={154} rounded="none" />
                <div>
                  <Skeleton width="78%" height={19} rounded="sm" />
                  <Skeleton width="64%" height={14} rounded="sm" />
                  <Skeleton width="43%" height={14} rounded="sm" />
                </div>
              </article>
            ))}
          </div>
        </>
      ) : null}
      {kind === "account" ? (
        <>
          {["Saved events", "Plans", "Circles"].map((section) => (
            <section className="gw-page-skeleton-section" key={section}>
              <Skeleton width={132} height={22} rounded="sm" />
              <div className="gw-page-skeleton-row">
                <Skeleton width={40} height={40} rounded="lg" />
                <div><Skeleton width="65%" height={16} rounded="sm" /><Skeleton width="42%" height={13} rounded="sm" /></div>
              </div>
            </section>
          ))}
        </>
      ) : null}
      {kind === "invite" ? (
        <div className="gw-page-skeleton-actions">
          <Skeleton width="100%" height={48} rounded="pill" />
          <Skeleton width="100%" height={48} rounded="pill" />
        </div>
      ) : null}
      {kind === "chat" ? (
        <>
          <div className="gw-page-skeleton-messages">
            {[0, 1, 2, 3].map((item) => (
              <Skeleton key={item} className={item % 2 ? "gw-page-skeleton-message-mine" : ""} width={item % 2 ? "68%" : "82%"} height={58} rounded="lg" />
            ))}
          </div>
          <Skeleton width="100%" height={52} rounded="pill" />
        </>
      ) : null}
      {kind === "promoter" ? (
        <>
          <Skeleton width={156} height={22} rounded="sm" />
          {[0, 1].map((item) => (
            <section className="gw-page-skeleton-section" key={item}>
              <Skeleton width="55%" height={18} rounded="sm" />
              <Skeleton width="88%" height={14} rounded="sm" />
              <Skeleton width="72%" height={14} rounded="sm" />
            </section>
          ))}
        </>
      ) : null}
      {kind === "moderation" ? (
        <>
          {[0, 1].map((section) => (
            <section className="gw-page-skeleton-section" key={section}>
              <Skeleton width={section ? 220 : 100} height={22} rounded="sm" />
              {Array.from({ length: rows }, (_, item) => (
                <div className="gw-page-skeleton-row" key={item}>
                  <div><Skeleton width="65%" height={16} rounded="sm" /><Skeleton width="86%" height={13} rounded="sm" /></div>
                  <Skeleton width={90} height={38} rounded="pill" />
                </div>
              ))}
            </section>
          ))}
        </>
      ) : null}
      {kind === "invite" ? (
        <div className="gw-page-skeleton-invite-copy">
          <Skeleton width="100%" height={16} rounded="sm" />
          <Skeleton width="84%" height={16} rounded="sm" />
        </div>
      ) : null}
    </div>
  );
}

function Cards({ events }: { events: EventCard[] }) {
  if (!events.length) return <p className="gw-copy">No listings match. Cancelled and sold-out events stay labeled when they do.</p>;
  return (
    <div className="gw-grid">
      {events.map((event) => (
        <Link key={event.id} className="gw-card" to={`/event/${event.id}`}>
          {event.imageUrl ? <img src={event.imageUrl} alt="" /> : <div style={{ height: 150, background: "#12584B" }} />}
          <div>
            {badge(event) ? <span className={`gw-badge ${event.availability === "cancelled" || event.availability === "sold_out" ? "bad" : ""}`}>{badge(event)}</span> : null}
            <h3>{event.title}</h3>
            <p className="gw-meta">{event.date || "Date TBA"} · {event.venue || event.location || "Venue TBA"}</p>
            <p className="gw-meta">From {money(event.startingPrice ?? event.price)} · {event.organizer || "Organizer"}</p>
          </div>
        </Link>
      ))}
    </div>
  );
}

export function CityPage() {
  const { slug = "jos" } = useParams();
  const [events, setEvents] = useState<EventCard[]>([]);
  const [when, setWhen] = useState("");
  const [free, setFree] = useState(false);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    document.title = `Things to do in ${slug} · GateWav`;
    track("city_collection_view", { citySlug: slug });
    const params = new URLSearchParams({ city: slug, pageSize: "30" });
    if (when) params.set("when", when);
    if (free) params.set("free", "true");
    if (q) params.set("q", q);
    void gw<{ events: EventCard[] }>(`/api/gatewav2/discover?${params}`)
      .then((data) => {
        setEvents(data.events || []);
        if (!(data.events || []).length) track("result_empty", { citySlug: slug });
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load events."))
      .finally(() => setLoaded(true));
  }, [slug, when, free, q]);

  if (!loaded) return <Shell><GatewavPageSkeleton kind="events" label="Loading events" /></Shell>;

  return (
    <Shell>
      <p className="gw-kicker">Public · no account needed</p>
      <h1 className="gw-title">{slug.replace(/-/g, " ")}</h1>
      <p className="gw-copy">Find what is on, including free listings. Checkout asks you to sign in only when a ticket needs an account. Prices are in naira.</p>
      <div className="gw-row">
        {["", "today", "tonight", "weekend"].map((item) => (
          <button key={item || "any"} className={`gw-chip ${when === item ? "on" : ""}`} onClick={() => setWhen(item)}>{item || "Any time"}</button>
        ))}
        <button className={`gw-chip ${free ? "on" : ""}`} onClick={() => setFree((v) => !v)}>Free</button>
        <Link className="gw-chip" to={`/collections/this-weekend-in-${slug}`}>
          This weekend in {slug.split("-").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ")}
        </Link>
        <Link className="gw-chip" to="/experiences">Recurring</Link>
      </div>
      <div className="gw-form gw-city-search">
        <input aria-label="Search listings" placeholder="Search listings" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {error ? <p>{error}</p> : null}
      <Cards events={events} />
      <button className="gw-btn" onClick={() => whatsappShare(`What is on in ${slug}`, window.location.href)}>Share on WhatsApp</button>
    </Shell>
  );
}

export function CollectionPage() {
  const { slug = "" } = useParams();
  const [title, setTitle] = useState("Collection");
  const [description, setDescription] = useState("");
  const [events, setEvents] = useState<EventCard[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    void gw<{ title: string; description?: string; events: EventCard[] }>(`/api/gatewav2/collections/${slug}`)
      .then((data) => {
        setTitle(data.title);
        setDescription(data.description || "");
        setEvents(data.events || []);
        document.title = `${data.title} · GateWav`;
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load collection."))
      .finally(() => setLoaded(true));
  }, [slug]);
  if (!loaded) return <Shell><GatewavPageSkeleton kind="events" label="Loading collection" /></Shell>;
  return (
    <Shell>
      <p className="gw-kicker">Curated</p>
      <h1 className="gw-title">{title}</h1>
      <p className="gw-copy">{description}</p>
      {error ? <p role="alert">{error}</p> : null}
      <Cards events={events} />
    </Shell>
  );
}

export function ExperiencesPage() {
  const [events, setEvents] = useState<EventCard[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    document.title = "Recurring experiences · GateWav";
    void gw<{ events: EventCard[] }>("/api/gatewav2/discover?recurring=true&pageSize=30")
      .then((data) => setEvents(data.events || []))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load experiences."))
      .finally(() => setLoaded(true));
  }, []);
  if (!loaded) return <Shell><GatewavPageSkeleton kind="events" label="Loading experiences" /></Shell>;
  return (
    <Shell>
      <p className="gw-kicker">Experiences</p>
      <div className="gw-experience-heading">
        <h1 className="gw-title">Weekly and daily</h1>
        <details className="gw-help">
          <summary aria-label="About recurring experiences">?</summary>
          <div className="gw-help-popover" role="dialog" aria-label="About recurring experiences">
            <strong>About recurring experiences</strong>
            <p>Workshops, sports, meetups, and community gatherings. You book a session, not an ambiguous series. One cancelled date does not cancel the rest.</p>
          </div>
        </details>
      </div>
      {error ? <p role="alert">{error}</p> : null}
      <Cards events={events} />
    </Shell>
  );
}

export function PlanInvitePage() {
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    void gw<{ name: string; note?: string }>(`/api/gatewav2/invites/plan/${token}`)
      .then((data) => {
        setName(data.name);
        setNote(data.note || "");
      })
      .catch((err) => setNote(err instanceof Error ? err.message : "Could not load this invite."))
      .finally(() => setLoaded(true));
  }, [token]);
  useEffect(() => {
    if (!token) return;
    const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (!mobile) return;
    const key = `gw-plan-open:${token}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    window.location.href = `gatewav://plans/invite/${encodeURIComponent(token)}`;
  }, [token]);
  if (!loaded) return <Shell><GatewavPageSkeleton kind="invite" label="Loading plan invitation" /></Shell>;
  return (
    <Shell>
      <h1 className="gw-title">{name || "Plan invite"}</h1>
      <p className="gw-copy">{note} Sign in to vote. Nobody is charged from this page.</p>
      <button className="gw-btn" onClick={() => { window.location.href = `gatewav://plans/invite/${encodeURIComponent(token)}`; }}>Open in the GateWav app</button>
      <button className="gw-btn" style={{ marginTop: 12 }} onClick={() => navigate(`/login?next=/plans/invite/${token}`)}>Continue on the website</button>
    </Shell>
  );
}

export function CircleInvitePage() {
  const { token = "" } = useParams();
  const [name, setName] = useState("Private circle");
  const [policy, setPolicy] = useState("");
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    void gw<{ name: string; policy?: string }>(`/api/gatewav2/invites/circle/${token}`)
      .then((data) => {
        setName(data.name);
        setPolicy(data.policy || "");
      })
      .catch((err) => setPolicy(err instanceof Error ? err.message : "Could not load this invite."))
      .finally(() => setLoaded(true));
  }, [token]);
  if (!loaded) return <Shell><GatewavPageSkeleton kind="invite" label="Loading circle invitation" /></Shell>;
  return (
    <Shell>
      <h1 className="gw-title">{name}</h1>
      <p className="gw-copy">{policy}</p>
      <p className="gw-copy">Member names are not on this public page.</p>
    </Shell>
  );
}

type PlanRow = { id: string; name: string; lifecycle?: string; status?: string; kind?: string };
type CircleRow = { id: string; name: string };
type InviteRow = { token: string; name: string };

export function AccountPlansPage() {
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [circles, setCircles] = useState<CircleRow[]>([]);
  const [invites, setInvites] = useState<InviteRow[]>([]);
  const [saved, setSaved] = useState<EventCard[]>([]);
  const [planName, setPlanName] = useState("");
  const [circleName, setCircleName] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loaded, setLoaded] = useState(false);

  const load = () => {
    Promise.all([
      gw<{ plans: PlanRow[] }>("/api/gatewav2/plans"),
      gw<{ events: EventCard[] }>("/api/gatewav2/favorites"),
      gw<{ circles: CircleRow[] }>("/api/gatewav2/circles"),
      gw<{ invites: InviteRow[] }>("/api/gatewav2/circles/invites/inbox").catch(() => ({ invites: [] })),
    ]).then(([planData, savedData, circleData, inviteData]) => {
      setPlans(planData.plans || []);
      setSaved(savedData.events || []);
      setCircles(circleData.circles || []);
      setInvites(inviteData.invites || []);
    }).catch((err) => setError(err instanceof Error ? err.message : "Could not load your saved items."))
      .finally(() => setLoaded(true));
  };

  useEffect(() => {
    load();
  }, []);

  if (!loaded) return <Shell><GatewavPageSkeleton kind="account" label="Loading saved items and plans" /></Shell>;

  return (
    <Shell>
      <p className="gw-kicker">Saved and plans</p>
      <h1 className="gw-title">Going together</h1>
      <p className="gw-copy">Save events, line up a plan, or open a private circle. Each person still buys their own ticket.</p>
      {error ? <p>{error}. Sign in with the same account you use in the app.</p> : null}
      {notice ? <p className="gw-copy">{notice}</p> : null}

      <h2>Saved</h2>
      <Cards events={saved} />

      {invites.map((invite) => (
        <p key={invite.token}><Link to={`/circles/invite/${invite.token}`}>Circle invite · {invite.name}</Link></p>
      ))}

      <h2>Plans</h2>
      <form className="gw-form" onSubmit={(e) => {
        e.preventDefault();
        gw<{ id: string }>("/api/gatewav2/plans", { method: "POST", body: JSON.stringify({ name: planName, kind: "group" }) })
          .then(() => {
            setPlanName("");
            setNotice("Plan created. Interest is not a ticket.");
            load();
          })
          .catch((err) => setError(err.message));
      }}>
        <input aria-label="Plan name" placeholder="Plan name" value={planName} onChange={(e) => setPlanName(e.target.value)} required />
        <button className="gw-btn" type="submit">Create a plan</button>
      </form>
      {plans.map((plan) => (
        <p key={plan.id}>
          <Link to={`/account/plans/${plan.id}`}>{plan.name}</Link>
          {" · "}{plan.lifecycle || plan.status || "voting"} · {plan.kind === "personal" ? "Just you" : "Group"}
        </p>
      ))}

      <h2>Circles</h2>
      <form className="gw-form" onSubmit={(e) => {
        e.preventDefault();
        gw<{ id: string }>("/api/gatewav2/circles", {
          method: "POST",
          body: JSON.stringify({ name: circleName, adultConfirmed: true }),
        })
          .then((created) => {
            setCircleName("");
            setNotice("Circle created.");
            load();
            if (created.id) window.location.hash = `#/circles/${created.id}`;
          })
          .catch((err) => setError(err.message));
      }}>
        <input aria-label="Circle name" placeholder="Circle name" value={circleName} onChange={(e) => setCircleName(e.target.value)} required />
        <button className="gw-btn alt" type="submit">Create a circle</button>
      </form>
      {circles.map((circle) => (
        <p key={circle.id}><Link to={`/circles/${circle.id}`}>{circle.name}</Link></p>
      ))}
    </Shell>
  );
}

export function PlanDetailWebPage() {
  const { planId = "" } = useParams();
  const [name, setName] = useState("Plan");
  const [detail, setDetail] = useState("");
  const [guestbook, setGuestbook] = useState<{ id: string; name?: string; body: string; status: string; mine?: boolean }[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [entryDraft, setEntryDraft] = useState("");
  const [guestbookBusy, setGuestbookBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const loadPlan = () => gw<{
    name?: string;
    notes?: string;
    lifecycle?: string;
    status?: string;
    guestbook?: { id: string; name?: string; body: string; status: string; mine?: boolean }[];
    canManage?: boolean;
  }>(`/api/gatewav2/plans/${planId}`).then((data) => {
    setName(data.name || "Plan");
    setDetail(data.notes || data.lifecycle || data.status || "Interest is not a ticket.");
    setGuestbook(data.guestbook || []);
    setCanManage(data.canManage === true);
  });
  useEffect(() => {
    void loadPlan()
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load this plan."))
      .finally(() => setLoaded(true));
  }, [planId]);
  if (!loaded) return <Shell><GatewavPageSkeleton kind="invite" label="Loading plan" /></Shell>;
  return (
    <Shell>
      <p className="gw-kicker">Plan</p>
      <h1 className="gw-title">{name}</h1>
      <p className="gw-copy">{detail}</p>
      {error ? <p role="alert">{error}</p> : null}
      <section aria-labelledby="web-guestbook-heading">
        <h2 id="web-guestbook-heading">Guestbook</h2>
        <p>Entries are reviewed before they are visible to other guests.</p>
        {guestbook.map((entry) => (
          <article className="gw-card" key={entry.id}>
            <strong>{entry.name || "Guest"}</strong>
            <p>{entry.body}</p>
            {entry.status === "pending" ? <p>{entry.mine ? "Pending review" : "Needs review"}</p> : null}
            {canManage && entry.status === "pending" ? (
              <>
                <button className="gw-btn" disabled={guestbookBusy} onClick={() => {
                  setGuestbookBusy(true);
                  gw(`/api/gatewav2/plans/${planId}/guestbook/${entry.id}/moderation`, { method: "POST", body: JSON.stringify({ status: "approved" }) })
                    .then(loadPlan).catch((err) => setError(err instanceof Error ? err.message : "Could not approve entry."))
                    .finally(() => setGuestbookBusy(false));
                }}>Approve</button>
                <button className="gw-btn alt" disabled={guestbookBusy} onClick={() => {
                  setGuestbookBusy(true);
                  gw(`/api/gatewav2/plans/${planId}/guestbook/${entry.id}/moderation`, { method: "POST", body: JSON.stringify({ status: "rejected" }) })
                    .then(loadPlan).catch((err) => setError(err instanceof Error ? err.message : "Could not reject entry."))
                    .finally(() => setGuestbookBusy(false));
                }}>Reject</button>
              </>
            ) : null}
            {entry.mine ? <button className="gw-btn alt" disabled={guestbookBusy} onClick={() => {
              setGuestbookBusy(true);
              gw(`/api/gatewav2/plans/${planId}/guestbook/${entry.id}`, { method: "DELETE" })
                .then(loadPlan).catch((err) => setError(err instanceof Error ? err.message : "Could not delete entry."))
                .finally(() => setGuestbookBusy(false));
            }}>Delete entry</button> : null}
          </article>
        ))}
        <form className="gw-form" onSubmit={(event) => {
          event.preventDefault();
          setGuestbookBusy(true);
          setError("");
          gw(`/api/gatewav2/plans/${planId}/guestbook`, { method: "POST", body: JSON.stringify({ body: entryDraft }) })
            .then(async () => {
              setEntryDraft("");
              await loadPlan();
            })
            .catch((err) => setError(err instanceof Error ? err.message : "Could not submit guestbook entry."))
            .finally(() => setGuestbookBusy(false));
        }}>
          <label>Sign the guestbook<textarea value={entryDraft} maxLength={500} onChange={(event) => setEntryDraft(event.target.value)} required /></label>
          <button className="gw-btn" type="submit" disabled={guestbookBusy || !entryDraft.trim()}>{guestbookBusy ? "Saving…" : "Submit for review"}</button>
        </form>
      </section>
      <Link className="gw-btn" to="/account/plans">Back to saved and plans</Link>
    </Shell>
  );
}

type ChatMessage = { id: string; body?: string; authorName?: string };
type CircleOffer = {
  id: string;
  ticketTypeName: string;
  minimumGroupSize: number;
  maximumGroupSize: number;
  availableSlots: number;
  discountType: "percentage" | "fixed";
  discountValue: number;
  fundingSource: "organizer_funded" | "group_funded";
  refundPolicy: string;
  closesAt: string;
  status: string;
  joinedCount: number;
  joined: boolean;
  isExpired: boolean;
};

export function CircleChatWebPage() {
  const { circleId = "" } = useParams();
  const [title, setTitle] = useState("Circle");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [offers, setOffers] = useState<CircleOffer[]>([]);
  const [ticketTypes, setTicketTypes] = useState<{ id: string; name: string; price: number }[]>([]);
  const [canManageOffers, setCanManageOffers] = useState(false);
  const [offerError, setOfferError] = useState("");
  const [offerBusy, setOfferBusy] = useState(false);
  const [ticketTypeId, setTicketTypeId] = useState("");
  const [minimum, setMinimum] = useState("2");
  const [maximum, setMaximum] = useState("5");
  const [slots, setSlots] = useState("5");
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">("percentage");
  const [discountValue, setDiscountValue] = useState("10");
  const [fundingSource, setFundingSource] = useState<"organizer_funded" | "group_funded">("organizer_funded");
  const [closesAt, setClosesAt] = useState(() => {
    const date = new Date(Date.now() + 24 * 60 * 60 * 1000);
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 16);
  });
  const [refundPolicy, setRefundPolicy] = useState("");

  const load = async () => {
    try {
      let data: { circleName?: string; messages?: ChatMessage[] };
      try {
        data = await gw<{ circleName?: string; messages?: ChatMessage[] }>(`/api/gatewav2/circles/${circleId}/chat`);
      } catch {
        data = await gw<{ circleName?: string; messages?: ChatMessage[] }>(`/api/gatewav2/circles/${circleId}/chat`, { method: "POST" });
      }
      setTitle(data.circleName || "Circle");
      setMessages(data.messages || []);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load circle messages.");
    } finally {
      setLoaded(true);
    }
  };

  const loadOffers = async () => {
    try {
      const data = await gw<{
        offers?: CircleOffer[];
        canManage?: boolean;
        ticketTypes?: { id: string; name: string; price: number }[];
      }>(`/api/gatewav2/circles/${circleId}/group-offers`);
      const types = data.ticketTypes || [];
      setOffers(data.offers || []);
      setTicketTypes(types);
      setCanManageOffers(data.canManage === true);
      setTicketTypeId((current) => types.some((item) => item.id === current) ? current : types[0]?.id || "");
      setOfferError("");
    } catch (err) {
      setOfferError(err instanceof Error ? err.message : "Group offers are unavailable for this deployment.");
    }
  };

  useEffect(() => {
    load();
    loadOffers();
  }, [circleId]);

  const changeOffer = (offer: CircleOffer, action: "join" | "leave" | "cancel") => {
    setOfferBusy(true);
    setOfferError("");
    gw(`/api/gatewav2/circles/${circleId}/group-offers/${offer.id}/${action}`, { method: "POST" })
      .then(loadOffers)
      .catch((err) => setOfferError(err instanceof Error ? err.message : "Could not update this group offer."))
      .finally(() => setOfferBusy(false));
  };

  if (!loaded) return <Shell><GatewavPageSkeleton kind="chat" label="Loading circle chat" /></Shell>;

  return (
    <Shell>
      <p className="gw-kicker">Circle</p>
      <h1 className="gw-title">{title}</h1>
      {error ? <p>{error}</p> : null}
      <section aria-labelledby="circle-offers-heading">
        <h2 id="circle-offers-heading">Group purchase offers</h2>
        <p>Joining reserves interest only. Payment, ticket issuance and refunds are not connected yet.</p>
        {offerError ? <p role="alert">{offerError}</p> : null}
        {canManageOffers && ticketTypes.length > 0 ? (
          <form className="gw-form" onSubmit={(event) => {
            event.preventDefault();
            if (offerBusy || !ticketTypeId) return;
            const deadline = new Date(closesAt);
            if (!Number.isFinite(deadline.getTime())) {
              setOfferError("Choose a valid offer deadline.");
              return;
            }
            setOfferBusy(true);
            setOfferError("");
            gw(`/api/gatewav2/circles/${circleId}/group-offers`, {
              method: "POST",
              body: JSON.stringify({
                ticketTypeId,
                minimumGroupSize: Number(minimum),
                maximumGroupSize: Number(maximum),
                availableSlots: Number(slots),
                discountType,
                discountValue: Number(discountValue),
                fundingSource,
                refundPolicy,
                closesAt: deadline.toISOString(),
              }),
            }).then(loadOffers)
              .catch((err) => setOfferError(err instanceof Error ? err.message : "Could not create this group offer."))
              .finally(() => setOfferBusy(false));
          }}>
            <h3>Create an offer</h3>
            <p>Offer creation is deployment-gated. Obtain approval for funding and refund terms before enabling it.</p>
            <label>Ticket category
              <select aria-label="Ticket category" value={ticketTypeId} onChange={(event) => setTicketTypeId(event.target.value)} required>
                {ticketTypes.map((ticket) => <option key={ticket.id} value={ticket.id}>{ticket.name} · {money(ticket.price)}</option>)}
              </select>
            </label>
            <label>Minimum group size<input type="number" min="2" max="100" value={minimum} onChange={(event) => setMinimum(event.target.value)} required /></label>
            <label>Maximum group size<input type="number" min="2" max="100" value={maximum} onChange={(event) => setMaximum(event.target.value)} required /></label>
            <label>Available group slots<input type="number" min="2" max="1000" value={slots} onChange={(event) => setSlots(event.target.value)} required /></label>
            <label>Discount type
              <select value={discountType} onChange={(event) => setDiscountType(event.target.value as "percentage" | "fixed")}>
                <option value="percentage">Percentage</option><option value="fixed">Fixed NGN amount</option>
              </select>
            </label>
            <label>Discount value<input type="number" min="0.01" step="0.01" value={discountValue} onChange={(event) => setDiscountValue(event.target.value)} required /></label>
            <label>Funding source
              <select value={fundingSource} onChange={(event) => setFundingSource(event.target.value as "organizer_funded" | "group_funded")}>
                <option value="organizer_funded">Organizer funded</option><option value="group_funded">Group funded</option>
              </select>
            </label>
            <label>Offer deadline<input type="datetime-local" value={closesAt} onChange={(event) => setClosesAt(event.target.value)} required /></label>
            <label>Refund policy<input value={refundPolicy} onChange={(event) => setRefundPolicy(event.target.value)} minLength={10} maxLength={2000} required /></label>
            <button className="gw-btn" type="submit" disabled={offerBusy || !ticketTypeId}>{offerBusy ? "Saving…" : "Create group offer"}</button>
          </form>
        ) : null}
        {offers.map((offer) => (
          <article className="gw-card" key={offer.id}>
            <h3>{offer.ticketTypeName} group offer</h3>
            <p>{offer.joinedCount}/{Math.min(offer.maximumGroupSize, offer.availableSlots)} joined · need {offer.minimumGroupSize} · deadline {new Date(offer.closesAt).toLocaleString()}</p>
            <p>{offer.discountType === "percentage" ? `${offer.discountValue}% discount` : `${money(offer.discountValue)} discount`} · {offer.fundingSource === "organizer_funded" ? "Organizer funded" : "Group funded"}</p>
            <p>Refund terms: {offer.refundPolicy}</p>
            <p>{offer.isExpired ? "Expired" : offer.status.replace(/_/g, " ")}</p>
            {!offer.joined && offer.status === "open" && !offer.isExpired ? <button className="gw-btn" disabled={offerBusy} onClick={() => changeOffer(offer, "join")}>Join</button> : null}
            {offer.joined && ["open", "ready_for_purchase"].includes(offer.status) ? <button className="gw-btn" disabled={offerBusy} onClick={() => changeOffer(offer, "leave")}>Leave</button> : null}
            {canManageOffers && ["open", "ready_for_purchase"].includes(offer.status) ? <button className="gw-btn" disabled={offerBusy} onClick={() => changeOffer(offer, "cancel")}>Cancel offer</button> : null}
          </article>
        ))}
      </section>
      {messages.map((message) => (
        <p key={message.id}><strong>{message.authorName || "Member"}: </strong>{message.body}</p>
      ))}
      <form className="gw-form" onSubmit={(e) => {
        e.preventDefault();
        gw(`/api/gatewav2/circles/${circleId}/chat/messages`, {
          method: "POST",
          body: JSON.stringify({ body: draft }),
        }).then(() => {
          setDraft("");
          load();
        }).catch((err) => setError(err.message));
      }}>
        <input aria-label="Message" placeholder="Message the circle" value={draft} onChange={(e) => setDraft(e.target.value)} required />
        <button className="gw-btn" type="submit">Send</button>
      </form>
    </Shell>
  );
}

type Stamp = { id: string; title?: string; awardedAt?: string };
type Perk = { id: string; title: string; description?: string; quota?: number; redeemedCount?: number };

export function PassportWebPage() {
  const [hidden, setHidden] = useState(true);
  const [stamps, setStamps] = useState<Stamp[]>([]);
  const [perks, setPerks] = useState<Perk[]>([]);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);

  const load = () => {
    gw<{ hidden?: boolean; stamps?: Stamp[]; perks?: Perk[] }>("/api/gatewav2/passport")
      .then((data) => {
        setHidden(data.hidden !== false);
        setStamps(data.stamps || []);
        setPerks(data.perks || []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load passport."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const shareAttendance = async () => {
    setError("");
    setNote("");
    const message = `I've attended ${stamps.length} event${stamps.length === 1 ? "" : "s"} on GateWav.`;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ text: message });
        return;
      }
      if (!window.isSecureContext || !navigator.clipboard?.writeText) {
        throw new Error("Sharing is not available in this browser.");
      }
      await navigator.clipboard.writeText(message);
      setNote("Attendance count copied.");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Could not share attendance count.");
    }
  };

  if (loading) {
    return (
      <Shell>
        <div className="gw-passport-skeleton" role="status" aria-busy="true" aria-label="Loading passport">
          <span className="skeleton-sr-only">Loading passport</span>
          <Skeleton width={176} height={38} rounded="sm" />
          <div className="gw-passport-skeleton-copy">
            <Skeleton width="100%" height={16} rounded="sm" />
            <Skeleton width="96%" height={16} rounded="sm" />
            <Skeleton width="82%" height={16} rounded="sm" />
          </div>
          <Skeleton width="100%" height={64} rounded="lg" />
          <Skeleton width={104} height={26} rounded="sm" />
          <div className="gw-passport-skeleton-card">
            <Skeleton width="62%" height={18} rounded="sm" />
            <Skeleton width="38%" height={14} rounded="sm" />
          </div>
          <Skeleton width={188} height={26} rounded="sm" />
          <div className="gw-passport-skeleton-card gw-passport-skeleton-benefit">
            <Skeleton width="55%" height={18} rounded="sm" />
            <Skeleton width="88%" height={14} rounded="sm" />
            <Skeleton width="42%" height={14} rounded="sm" />
          </div>
          <Skeleton width={176} height={46} rounded="pill" />
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="gw-passport">
        <header className="gw-passport-header">
          <p className="gw-kicker">YOUR GATEWAV JOURNEY</p>
          <h1 className="gw-title">Passport</h1>
          <p className="gw-copy">
            A stamp is added when your ticket is checked in. Keep your passport private, or share only your attendance
            count. Ticket codes and payment details are never shared. This is not a wallet; organizer benefits are funded
            by the organizer.
          </p>
        </header>
        <label className="gw-passport-privacy">
          <span>
            <strong>Keep my passport private</strong>
            <small>Only your attendance count is shared when you choose to share.</small>
          </span>
          <input
            type="checkbox"
            checked={hidden}
            onChange={(e) => {
              const next = e.target.checked;
              setHidden(next);
              gw("/api/gatewav2/passport", { method: "PATCH", body: JSON.stringify({ hidden: next }) }).catch((err) => {
                setHidden(!next);
                setError(err instanceof Error ? err.message : "Could not update privacy settings.");
              });
            }}
          />
        </label>
        {error ? <p className="gw-passport-message error" role="alert">{error}</p> : null}
        {note ? <p className="gw-passport-message" role="status">{note}</p> : null}
        {!hidden ? (
          <button className="gw-btn alt gw-passport-share" type="button" onClick={() => void shareAttendance()}>
            Share attendance count
          </button>
        ) : null}
        <section className="gw-passport-section" aria-labelledby="passport-stamps-heading">
          <div className="gw-passport-section-heading">
            <div>
              <p className="gw-kicker">MILESTONES</p>
              <h2 id="passport-stamps-heading">Stamps</h2>
            </div>
            <span className="gw-passport-count">{stamps.length}</span>
          </div>
          {stamps.length ? (
            <div className="gw-passport-list">
              {stamps.map((stamp) => (
                <article key={stamp.id} className="gw-passport-stamp">
                  <span className="gw-passport-stamp-icon" aria-hidden="true">✓</span>
                  <span>
                    <strong>{stamp.title || "Attended"}</strong>
                    {stamp.awardedAt ? (
                      <small>{new Date(stamp.awardedAt).toLocaleDateString()}</small>
                    ) : null}
                  </span>
                </article>
              ))}
            </div>
          ) : <p className="gw-passport-empty">Your event check-ins will appear here as stamps.</p>}
        </section>
        <section className="gw-passport-section" aria-labelledby="passport-benefits-heading">
          <div className="gw-passport-section-heading">
            <div>
              <p className="gw-kicker">UNLOCKED BY ATTENDING</p>
              <h2 id="passport-benefits-heading">Organizer benefits</h2>
            </div>
          </div>
          {perks.length ? (
            <div className="gw-passport-list">
              {perks.map((perk) => (
                <article key={perk.id} className="gw-passport-benefit">
                  <h3>{perk.title}</h3>
                  {perk.description ? <p>{perk.description}</p> : null}
                  <p className="gw-meta">{perk.redeemedCount || 0} of {perk.quota || 0} claimed</p>
                  <button className="gw-btn" type="button" onClick={() => {
                    gw(`/api/gatewav2/perks/${perk.id}/redeem`, { method: "POST" })
                      .then(() => {
                        setNote("Benefit redeemed.");
                        load();
                      })
                      .catch((err) => setError(err instanceof Error ? err.message : "Could not redeem benefit."));
                  }}>Redeem</button>
                </article>
              ))}
            </div>
          ) : <p className="gw-passport-empty">No benefits yet. Check back after your next event.</p>}
        </section>
        <footer className="gw-passport-footer">
          <p>Your GateWav data belongs to you. Download a copy whenever you need it.</p>
          <button className="gw-btn alt" type="button" onClick={() => {
            gw<Record<string, unknown>>("/api/gatewav2/me/export")
              .then((data) => {
                const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = "gatewav-passport.json";
                link.click();
                URL.revokeObjectURL(url);
              })
              .catch((err) => setError(err instanceof Error ? err.message : "Could not download your data."));
          }}>Download my data</button>
        </footer>
      </div>
    </Shell>
  );
}

type PromoRow = {
  shareCode: string;
  campaign?: string;
  eventId?: string;
  eventTitle?: string;
  clicks?: number;
  orders?: number;
  tickets?: number;
  pending?: number;
  paid?: number;
  commissionType?: string;
  commissionValue?: number;
};

export function OrganizerGrowthPage() {
  const [eventId, setEventId] = useState("");
  const [name, setName] = useState("Campus ambassadors");
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<PromoRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  const loadMine = () => {
    void gw<{ rows?: PromoRow[] }>("/api/gatewav2/promoters/me")
      .then((data) => setRows(data.rows || []))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load your campaigns."))
      .finally(() => setLoaded(true));
  };

  useEffect(() => {
    loadMine();
  }, []);

  if (!loaded) return <Shell><GatewavPageSkeleton kind="promoter" label="Loading promoter campaigns" /></Shell>;

  return (
    <Shell>
      <h1 className="gw-title">Promoter</h1>
      <p className="gw-copy">Commission is a share of confirmed paid tickets. Clicks are not earnings. Refunds and chargebacks reverse it. Payout stays an approval, not an automatic transfer.</p>
      {error ? <p role="alert">{error}</p> : null}
      <h2>Your campaigns</h2>
      {rows.length ? rows.map((row) => {
        const link = row.eventId ? `${window.location.origin}/#/event/${row.eventId}?ref=${encodeURIComponent(row.shareCode)}` : "";
        return (
          <div key={row.shareCode} className="gw-note">
            <p>{row.campaign || "Campaign"} · {row.eventTitle || "Event"}</p>
            <p className="gw-meta">
              {row.commissionType === "fixed" ? `₦${row.commissionValue || 0} per paid order` : `${row.commissionValue || 0}% of each paid order`}
            </p>
            <p className="gw-meta">Clicks {row.clicks || 0} · orders {row.orders || 0} · tickets {row.tickets || 0}</p>
            <p className="gw-meta">Pending ₦{Number(row.pending || 0).toLocaleString("en-NG")} · paid ₦{Number(row.paid || 0).toLocaleString("en-NG")}</p>
            {link ? <p className="gw-meta">{link}</p> : null}
            {(row.pending || 0) > 0 ? (
              <button className="gw-btn" type="button" onClick={() => {
                gw(`/api/gatewav2/promoters/payouts`, { method: "POST", body: JSON.stringify({ shareCode: row.shareCode }) })
                  .then(() => {
                    setMessage("Payout requested. The event creator reviews it.");
                    loadMine();
                  })
                  .catch((err) => setMessage(err.message));
              }}>Request payout</button>
            ) : null}
          </div>
        );
      }) : <p className="gw-copy">When an organizer adds you to a campaign, the share link and confirmed sales show here.</p>}
      <h2>Create a campaign</h2>
      <form className="gw-form" onSubmit={(e) => {
        e.preventDefault();
        gw(`/api/gatewav2/events/${eventId}/campaigns`, { method: "POST", body: JSON.stringify({ name, commissionType: "percent", commissionValue: 10, windowDays: 14 }) })
          .then(() => setMessage("Campaign created. Invite promoters next."))
          .catch((err) => setMessage(err.message));
      }}>
        <input aria-label="Event id" placeholder="Event id" value={eventId} onChange={(e) => setEventId(e.target.value)} />
        <input aria-label="Campaign name" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="gw-btn" type="submit">Create campaign</button>
      </form>
      {message ? <p>{message}</p> : null}
    </Shell>
  );
}

export function AdminModerationPage() {
  const [data, setData] = useState<{ reports?: { id: string; reason?: string }[]; verification?: { id: string; evidence?: string }[] }>({});
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    void gw<typeof data>("/api/gatewav2/admin/moderation")
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load moderation queue."))
      .finally(() => setLoaded(true));
  }, []);
  if (!loaded) return <Shell><GatewavPageSkeleton kind="moderation" label="Loading moderation queue" /></Shell>;
  return (
    <Shell>
      <h1 className="gw-title">Review queue</h1>
      <p className="gw-copy">Verification, reports, photos, and benefits. A verified badge is never applied by default.</p>
      {error ? <p>{error}</p> : null}
      <h2>Reports</h2>
      {(data.reports || []).map((item) => <p key={item.id}>{item.reason}</p>)}
      <h2>Organizer verification</h2>
      {(data.verification || []).map((item) => (
        <div key={item.id} className="gw-note">
          <p>{item.evidence}</p>
          <button className="gw-btn" onClick={() => void gw(`/api/gatewav2/admin/verification/${item.id}`, { method: "POST", body: JSON.stringify({ status: "approved", reviewNote: "Evidence accepted" }) })}>Approve</button>
        </div>
      ))}
    </Shell>
  );
}
