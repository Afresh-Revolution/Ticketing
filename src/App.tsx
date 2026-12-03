import NotificationsPage from './components/NotificationsPage';
import WaviPage from './components/WaviPage';
import WhatsAppOperations from './admin/WhatsAppOperations'
import DiscoverySearchPage from './components/DiscoverySearchPage'
import GrowthOperationsPage from './admin/GrowthOperationsPage'
import PaymentReviewPage from './admin/PaymentReviewPage'
import PaymentPlansPage from './components/PaymentPlansPage'
import { useEffect, useState } from 'react'
import { HashRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import { PWAProvider } from './contexts/PWAContext'
import LandingPage from './components/LandingPage'
import DownloadPage from './components/DownloadPage'
import LoginPage from './components/LoginPage'
import SignupPage from './components/SignupPage'
import PaymentSuccess from './components/PaymentSuccess'
import OrganizerFormPage from './components/OrganizerFormPage'
import EventsPage from './components/EventsPage'
import PastEventsPage from './components/PastEventsPage'
import MyTicketsPage from './components/MyTicketsPage'
import TicketShareRedirect from './components/TicketShareRedirect'
import EventDetailPage from './components/EventDetailPage'
import MicrositePage from './components/MicrositePage'
import CheckoutPage from './components/CheckoutPage'
import MerchShopPage from './components/MerchShopPage'
import MerchCheckoutPage from './components/MerchCheckoutPage'
import AdminLogin from './admin/AdminLogin'
import ProtectedAdminRoute from './admin/ProtectedAdminRoute'
import AdminDashboard from './admin/AdminDashboard'
import PlayManager from './admin/PlayManager';
import AdminEvents from './admin/AdminEvents'
import AdminCreateEvent from './admin/AdminCreateEvent'
import AdminEditEvent from './admin/AdminEditEvent'
import AdminSales from './admin/AdminSales'
import AdminAdmins from './admin/AdminAdmins'
import AdminScanner from './admin/AdminScanner'
import AdminWithdraw from './admin/AdminWithdraw'
import AdminTopUsers from './admin/AdminTopUsers'
import AdminCoupons from './admin/AdminCoupons'
import AdminOnline from './admin/AdminOnline'
import EventWatchPage from './components/EventWatchPage'
import LegalPage from './components/LegalPage'
import AccountPage from './components/AccountPage'
import { AccountPlansPage, AdminModerationPage, CircleChatWebPage, CircleInvitePage, CityPage, CollectionPage, ExperiencesPage, OrganizerGrowthPage, PassportWebPage, PlanDetailWebPage, PlanInvitePage } from './gatewav2/pages'
import './App.css'
import { getRouteTransitionVariant, type RouteTransitionVariant } from './routeTransitions'

function AnimatedRoutes() {
  const location = useLocation()
  const [displayLocation, setDisplayLocation] = useState(location)
  const [transitionStage, setTransitionStage] = useState<'fade-in' | 'fade-out'>('fade-in')
  const [transitionVariant, setTransitionVariant] = useState<RouteTransitionVariant>(() =>
    getRouteTransitionVariant(location.pathname)
  )

  useEffect(() => {
    if (location.pathname !== displayLocation.pathname) {
      const id = window.setTimeout(() => {
        setTransitionVariant(getRouteTransitionVariant(location.pathname))
        setTransitionStage('fade-out')
      }, 0)
      return () => window.clearTimeout(id)
    }
    return undefined
  }, [location.pathname, displayLocation.pathname])

  return (
    <div
      className={`route-fade-wrap route-t-${transitionVariant} ${transitionStage}`}
      onAnimationEnd={() => {
        if (transitionStage === 'fade-out') {
          setDisplayLocation(location)
          setTransitionStage('fade-in')
        }
      }}
    >
      <Routes location={displayLocation}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/download" element={<DownloadPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/discover" element={<DiscoverySearchPage />} />
        <Route path="/city/:slug" element={<CityPage />} />
        <Route path="/collections/:slug" element={<CollectionPage />} />
        <Route path="/experiences" element={<ExperiencesPage />} />
        <Route path="/plans/invite/:token" element={<PlanInvitePage />} />
        <Route path="/circles/invite/:token" element={<CircleInvitePage />} />
        <Route path="/account/plans" element={<AccountPlansPage />} />
        <Route path="/account/plans/:planId" element={<PlanDetailWebPage />} />
        <Route path="/circles/:circleId" element={<CircleChatWebPage />} />
        <Route path="/account/saved" element={<AccountPlansPage />} />
        <Route path="/account/passport" element={<PassportWebPage />} />
        <Route path="/organizer/promoters" element={<OrganizerGrowthPage />} />
        <Route path="/events/past" element={<PastEventsPage />} />
        <Route path="/event/:id" element={<EventDetailPage />} />
        <Route path="/microsite/:slug" element={<MicrositePage />} />
        <Route path="/event/:id/watch" element={<EventWatchPage />} />
        <Route path="/event/:id/merch" element={<MerchShopPage />} />
        <Route path="/event/:id/merch/checkout" element={<MerchCheckoutPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/payment-plans" element={<PaymentPlansPage />} />
        <Route path="/wavi" element={<WaviPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/my-tickets" element={<MyTicketsPage />} />
        <Route path="/ticket/:orderId" element={<TicketShareRedirect />} />
        <Route path="/payment-success" element={<PaymentSuccess />} />
        <Route path="/organizer-form" element={<OrganizerFormPage />} />
        <Route path="/legal" element={<LegalPage />} />
        <Route path="/legal/:doc" element={<LegalPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<ProtectedAdminRoute />}>
          <Route index element={<AdminDashboard />} />
          <Route path="events" element={<AdminEvents />} />
          <Route path="events/:eventId/play" element={<PlayManager />} />
          <Route path="events/create" element={<AdminCreateEvent />} />
          <Route path="events/edit/:id" element={<AdminEditEvent />} />
          <Route path="online" element={<AdminOnline />} />
          <Route path="sales" element={<AdminSales />} />
          <Route path="whatsapp" element={<WhatsAppOperations />} />
          <Route path="payment-review" element={<PaymentReviewPage />} />
          <Route path="campaigns" element={<GrowthOperationsPage />} />
          <Route path="prospects" element={<GrowthOperationsPage crm />} />
          <Route path="coupons" element={<AdminCoupons />} />
          <Route path="withdraw" element={<AdminWithdraw />} />
          <Route path="admins" element={<AdminAdmins />} />
          <Route path="scanner" element={<AdminScanner />} />
          <Route path="moderation" element={<AdminModerationPage />} />
          <Route path="top-users" element={<AdminTopUsers />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Routes>
    </div>
  )
}

function App() {
  // Handle clean URLs served by an SPA fallback or an existing service worker.
  if (window.location.pathname.replace(/\/+$/, '') === '/download') {
    return <DownloadPage />
  }

  return (
    <AuthProvider>
    <PWAProvider>
    <Router>
      <AnimatedRoutes />
    </Router>
    </PWAProvider>
    </AuthProvider>
  )
}

export default App
