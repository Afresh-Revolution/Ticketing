import { useEffect, useState, useMemo, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../contexts/AuthContext';
import { deleteMyOrder, fetchMyOrders, filterOrdersByEmail, type Order } from '../api/orders';
import { isOnlineTicket, normalizeEventFormat } from '../utils/eventStream';
import { OnlineTicketAccessPanel } from './OnlineTicketAccessPanel';
import Navbar from './Navbar';
import Footer from './Footer';
import { MyTicketsListSkeleton } from './Skeleton';
import './MyTicketsPage.css';

type Tab = 'upcoming' | 'past';

function orderShowsOnlineAccess(order: Order): boolean {
  const eventType = order.event?.eventType;
  if (normalizeEventFormat(eventType) === 'online') return true;
  if (!order.items.length) return false;
  return order.items.some((item) => isOnlineTicket(item, eventType));
}

function orderShowsVenueQr(order: Order): boolean {
  if (!order.ticketCode) return false;
  const eventType = order.event?.eventType;
  if (normalizeEventFormat(eventType) === 'online') return false;
  if (!order.items.length) return normalizeEventFormat(eventType) !== 'online';
  return order.items.some((item) => !isOnlineTicket(item, eventType));
}

function getEventDate(order: Order): Date | null {
  const dateStr = order.event?.date ?? order.createdAt;
  if (!dateStr) return null;
  const eventDate = new Date(dateStr);
  return isNaN(eventDate.getTime()) ? null : eventDate;
}

function splitOrdersByEventDate(orders: Order[]) {
  const now = new Date();
  const upcoming: Order[] = [];
  const past: Order[] = [];
  for (const order of orders) {
    const eventDate = getEventDate(order);
    if (!eventDate) {
      past.push(order);
      continue;
    }
    if (eventDate > now) {
      upcoming.push(order);
    } else {
      past.push(order);
    }
  }
  upcoming.sort((a, b) => (getEventDate(a)?.getTime() ?? 0) - (getEventDate(b)?.getTime() ?? 0));
  past.sort((a, b) => (getEventDate(b)?.getTime() ?? 0) - (getEventDate(a)?.getTime() ?? 0));
  return { upcomingOrders: upcoming, pastOrders: past };
}

const MyTicketsPage = () => {
  const { isAuthenticated, token, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('upcoming');
  const [now, setNow] = useState(() => new Date());
  const [deleteConfirm, setDeleteConfirm] = useState<Order | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const orderCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const highlightOrderId = (location.state as { highlightOrderId?: string } | null)?.highlightOrderId;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      navigate('/login', { state: { from: '/my-tickets' } });
      return;
    }

    async function loadOrders() {
      try {
        setLoading(true);
        setError('');
        const list = await fetchMyOrders(token!);
        setOrders(filterOrdersByEmail(list, user?.email));
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load your tickets.');
        setOrders([]);
      } finally {
        setLoading(false);
      }
    }

    loadOrders();
  }, [isAuthenticated, token, user?.email, navigate]);

  const { upcomingOrders, pastOrders } = useMemo(
    () => splitOrdersByEventDate(orders),
    [orders]
  );

  const displayOrders = activeTab === 'upcoming' ? upcomingOrders : pastOrders;

  const getInitials = () => {
    if (user?.name) {
      const parts = user.name.trim().split(/\s+/);
      if (parts.length >= 2) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      }
      return user.name.slice(0, 2).toUpperCase();
    }
    if (user?.email) {
      return user.email.slice(0, 2).toUpperCase();
    }
    return 'U';
  };

  const formatDate = (d: string) => {
    try {
      return new Date(d).toLocaleDateString(undefined, {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return d;
    }
  };

  const formatAmount = (amount: number) => {
    return `₦${amount.toLocaleString()}`;
  };

  const openDeleteConfirm = (order: Order) => {
    setDeleteError('');
    setDeleteConfirm(order);
  };

  const closeDeleteConfirm = () => {
    if (deletingId) return;
    setDeleteConfirm(null);
    setDeleteError('');
  };

  const handleConfirmDelete = async () => {
    if (!token || !deleteConfirm) return;
    const orderId = deleteConfirm.id;
    setDeletingId(orderId);
    setDeleteError('');
    try {
      await deleteMyOrder(token, orderId);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      setDeleteConfirm(null);
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : 'Failed to delete ticket.');
    } finally {
      setDeletingId(null);
    }
  };

  // When opened via share link, switch to tab that contains the order and scroll to it
  useEffect(() => {
    if (!highlightOrderId || loading || orders.length === 0) return;
    const inUpcoming = upcomingOrders.some((o) => o.id === highlightOrderId);
    const inPast = pastOrders.some((o) => o.id === highlightOrderId);
    if (inPast && !inUpcoming) setActiveTab('past');
  }, [highlightOrderId, loading, orders.length, upcomingOrders, pastOrders]);

  useEffect(() => {
    if (!highlightOrderId || loading || displayOrders.length === 0) return;
    const el = orderCardRefs.current[highlightOrderId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('my-tickets-card-highlight');
      const t = setTimeout(() => el.classList.remove('my-tickets-card-highlight'), 2000);
      return () => clearTimeout(t);
    }
  }, [highlightOrderId, loading, displayOrders.length, activeTab]);

  if (!isAuthenticated) return null;

  return (
    <div className="my-tickets-page">
      <Navbar /><div style={{textAlign:"center",paddingTop:24}}><Link to="/payment-plans">Pay small small · View balances and continue paying</Link></div>
      <main className="my-tickets-main">
        <div className="my-tickets-profile-card">
          <div className="my-tickets-avatar">{getInitials()}</div>
          <div className="my-tickets-profile-info">
            <h2 className="my-tickets-profile-name">{user?.name || 'User'}</h2>
            <p className="my-tickets-profile-email">{user?.email || 'user@example.com'}</p>
          </div>
        </div>

        <div className="my-tickets-tabs">
          <button
            className={`my-tickets-tab ${activeTab === 'upcoming' ? 'active' : ''}`}
            onClick={() => setActiveTab('upcoming')}
          >
            Upcoming
          </button>
          <button
            className={`my-tickets-tab ${activeTab === 'past' ? 'active' : ''}`}
            onClick={() => setActiveTab('past')}
          >
            Past Events
          </button>
        </div>

        {loading && <MyTicketsListSkeleton />}
        {error && <p className="my-tickets-error">{error}</p>}

        {!loading && !error && (
          <>
            {displayOrders.length === 0 ? (
              <div className="my-tickets-empty">
                <div className="my-tickets-empty-icon">
                  <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
                    <path d="M13 5v2" />
                    <path d="M13 17v2" />
                    <path d="M13 11v2" />
                  </svg>
                </div>
                <p className="my-tickets-empty-text">
                  {activeTab === 'upcoming' ? 'No upcoming tickets' : 'No past events'}
                </p>
                <p className="my-tickets-empty-hint">
                  {orders.length === 0
                    ? `Tickets purchased with ${user?.email || 'your email'} will appear here after payment is confirmed.`
                    : activeTab === 'upcoming'
                      ? 'You have past tickets — check the Past Events tab.'
                      : 'You have upcoming tickets — check the Upcoming tab.'}
                </p>
                {orders.length === 0 && (
                  <Link to="/events" className="my-tickets-cta">Browse events</Link>
                )}
              </div>
            ) : (
              <div className="my-tickets-list">
                {displayOrders.map((order) => (
                  <div
                    key={order.id}
                    ref={(el) => { orderCardRefs.current[order.id] = el; }}
                    className="my-tickets-card"
                  >
                    <div className="my-tickets-card-header">
                      {order.event?.imageUrl && (
                        <img
                          src={order.event.imageUrl}
                          alt={order.event?.title ?? 'Event'}
                          className="my-tickets-card-img"
                        />
                      )}
                      <div className="my-tickets-card-info">
                        <h3>{order.event?.title ?? 'Event'}</h3>
                        <p className="my-tickets-venue">{order.event?.venue ?? '—'}</p>
                        <p className="my-tickets-date">{formatDate(order.event?.date ?? order.createdAt)}</p>
                      </div>
                    </div>
                    <div className="my-tickets-card-items">
                      {order.items.map((item, i) => (
                        <div key={i} className="my-tickets-item">
                          <span>{item.ticketName}</span>
                          <span>× {item.quantity}</span>
                          <span>{formatAmount(item.price * item.quantity)}</span>
                        </div>
                      ))}
                    </div>
                    {orderShowsOnlineAccess(order) && (
                      <OnlineTicketAccessPanel
                        event={order.event}
                        eventId={order.eventId}
                        now={now}
                      />
                    )}
                    {orderShowsVenueQr(order) && order.ticketCode && (
                      <div className="my-tickets-ticket-section">
                        <p className="my-tickets-ticket-label">Ticket code</p>
                        <p className="my-tickets-ticket-code">{order.ticketCode}</p>
                        <div className="my-tickets-qr-wrap">
                          <QRCodeSVG value={order.ticketCode} size={140} level="M" />
                        </div>
                        <p className="my-tickets-qr-hint">Show this QR at the venue</p>
                      </div>
                    )}
                    <div className="my-tickets-card-footer">
                      <strong>Total: {formatAmount(order.totalAmount)}</strong>
                      <div className="my-tickets-card-actions">
                        <Link to={`/event/${order.eventId}`} className="my-tickets-card-link">
                          View event
                        </Link>
                        <button
                          type="button"
                          className="my-tickets-delete-btn"
                          onClick={() => openDeleteConfirm(order)}
                          disabled={deletingId === order.id}
                          aria-label={`Delete ticket for ${order.event?.title ?? 'event'}`}
                        >
                          {deletingId === order.id ? 'Deleting…' : 'Delete ticket'}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {deleteConfirm && (
        <div
          className="my-tickets-modal-overlay"
          role="presentation"
          onClick={closeDeleteConfirm}
        >
          <div
            className="my-tickets-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="my-tickets-delete-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="my-tickets-delete-title" className="my-tickets-modal-title">
              Delete ticket?
            </h2>
            <p className="my-tickets-modal-text">
              Permanently remove your ticket for{' '}
              <strong>{deleteConfirm.event?.title ?? 'this event'}</strong>? This cannot be undone
              and the QR code will stop working.
            </p>
            {deleteError && <p className="my-tickets-modal-error">{deleteError}</p>}
            <div className="my-tickets-modal-actions">
              <button
                type="button"
                className="my-tickets-modal-cancel"
                onClick={closeDeleteConfirm}
                disabled={!!deletingId}
              >
                Cancel
              </button>
              <button
                type="button"
                className="my-tickets-modal-danger"
                onClick={() => void handleConfirmDelete()}
                disabled={!!deletingId}
              >
                {deletingId ? 'Deleting…' : 'Delete ticket'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default MyTicketsPage;
