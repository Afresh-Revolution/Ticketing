import {usePaymentFee} from '../hooks/usePaymentFee';
import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { apiUrl } from "../api/config";
import {
  fetchManualPaymentDetails,
  type ManualPaymentDetails,
} from "../api/manualPayment";
import { buildPaystackCallbackUrl } from "../utils/paystackReturn";
import "./CheckoutPage.css";

interface CheckoutState {
  totalPrice?: number;
  originalPrice?: number;
  quantityDiscount?: number;
  eventId?: string;
  eventTitle?: string;
  items?: Array<{
    ticketTypeId: string;
    name: string;
    quantity: number;
    price: number;
  }>;
}

import { useAuth } from "../contexts/AuthContext";

const PENDING_CHECKOUT_KEY = "pendingCheckout";

type CouponPreview = {
  valid: boolean;
  coupon: {
    id: string;
    code: string;
    name: string;
    discountType: "percentage" | "fixed";
    discountValue: number;
  };
  originalAmount: number;
  discountAmount: number;
  finalAmount: number;
};

function toSafeNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

const CheckoutPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { token, user } = useAuth();

  const pendingCheckout =
    (() => {
      try {
        const raw = localStorage.getItem(PENDING_CHECKOUT_KEY);
        return raw ? (JSON.parse(raw) as {
          checkoutState?: CheckoutState;
          attendee?: { fullName?: string; email?: string; phone?: string; address?: string };
          couponCode?: string;
        }) : null;
      } catch {
        return null;
      }
    })();
  const state = (location.state as CheckoutState) || pendingCheckout?.checkoutState || {};
  const totalPrice = state.totalPrice ?? 0;

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [showCancelOptions, setShowCancelOptions] = useState(false);
  const [transferReference,setTransferReference]=useState('');
  const [canonicalOrder,setCanonicalOrder]=useState<{id:string;orderAccessToken:string;totalAmount:number}|null>(null);
  const [paymentPercent, setPaymentPercent] = useState(100);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [couponApplying, setCouponApplying] = useState(false);
  const [couponError, setCouponError] = useState("");
  const [couponPreview, setCouponPreview] = useState<CouponPreview | null>(null);
  const [showManualPaymentModal, setShowManualPaymentModal] = useState(false);
  const [copiedDetailKey, setCopiedDetailKey] = useState<string | null>(null);
  const [manualPaidLoading, setManualPaidLoading] = useState(false);
  const [manualPayment, setManualPayment] = useState<ManualPaymentDetails | null>(null);
  const [manualPaymentError, setManualPaymentError] = useState("");
  const discountedTotal = toSafeNumber(couponPreview?.finalAmount, totalPrice);

  const {quote:feeQuote,error:feeError,retry:retryFee}=usePaymentFee(Math.ceil(discountedTotal*paymentPercent));

  // Pre-fill email and name from logged-in user when available.
  useEffect(() => {
    if (!user) return;
    if (user.email) setEmail((prev) => (prev ? prev : user.email ?? ""));
    if (user.name) setFullName((prev) => (prev ? prev : user.name ?? ""));
  }, [user?.email, user?.name]);

  useEffect(() => {
    let cancelled = false;
    fetchManualPaymentDetails()
      .then((details) => {
        if (!cancelled) {
          setManualPayment(details);
          setManualPaymentError("");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setManualPayment(null);
          setManualPaymentError("Could not load bank transfer details. Please try again.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!pendingCheckout?.attendee) return;
    setFullName((prev) => prev || pendingCheckout.attendee?.fullName || "");
    setEmail((prev) => prev || pendingCheckout.attendee?.email || "");
    setPhone((prev) => prev || pendingCheckout.attendee?.phone || "");
    setAddress((prev) => prev || pendingCheckout.attendee?.address || "");
    setCouponCode((prev) => prev || pendingCheckout.couponCode || "");
    // only for first mount hydration
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const normalized = couponCode.trim().toUpperCase();
    if (!normalized) {
      setCouponPreview(null);
      setCouponError("");
      return;
    }
    if (couponPreview && couponPreview.coupon?.code !== normalized) {
      setCouponPreview(null);
    }
  }, [couponCode]);

  const handleAddTickets = () => {
    if (state.eventId) {
      navigate(`/event/${state.eventId}#event-detail-tickets-heading`);
      return;
    }
    navigate("/events");
  };

  const handleCancelCheckout = () => {
    navigate("/events");
  };

  const isFreeOrder = discountedTotal === 0;

  const buildOrderPayload = (
    trimmedName: string,
    trimmedEmail: string,
    paymentMethod: "paystack" | "manual" = "manual"
  ) => {
    const totalAmount = Number(totalPrice);
    return {
      eventId: state.eventId,
      items: state.items,
      originalAmount: totalAmount,
      totalAmount,
      fullName: trimmedName,
      email: trimmedEmail,
      phone: (phone || "").trim(),
      address: (address || "").trim(),
      couponCode: couponPreview?.coupon?.code || undefined,
      paymentMethod,
      paymentPlan: paymentPercent < 100 ? "installments" : "full",
      attributionToken: sessionStorage.getItem('gatewav.attributionToken') || undefined,
      checkoutChannel: 'web',
    };
  };

  const savePendingCheckout = (trimmedName: string, trimmedEmail: string) => {
    localStorage.setItem(
      PENDING_CHECKOUT_KEY,
      JSON.stringify({
        checkoutState: {
          totalPrice,
          originalPrice: state.originalPrice,
          quantityDiscount: state.quantityDiscount,
          eventId: state.eventId,
          eventTitle: state.eventTitle,
          items: state.items,
        },
        attendee: {
          fullName: trimmedName,
          email: trimmedEmail,
          phone: (phone || "").trim(),
          address: (address || "").trim(),
        },
        couponCode: couponPreview?.coupon?.code || couponCode.trim() || "",
      })
    );
  };

  const buildPaymentCallbackUrl = (
    orderId: string,
    amount: number,
    trimmedEmail: string
  ) =>
    buildPaystackCallbackUrl({
      orderId,
      amount,
      email: trimmedEmail,
      eventTitle: state.eventTitle || "",
      eventId: state.eventId || "",
    });

  const openManualPayment = (fallbackMessage?: string) => {
    if (fallbackMessage) {
      setError(fallbackMessage);
    }
    setShowManualPaymentModal(true);
    setCopiedDetailKey(null);
    setLoading(false);
  };

  const startPaystackCheckout = async (
    orderPayload: ReturnType<typeof buildOrderPayload>,
    headers: Record<string, string>,
    trimmedEmail: string
  ) => {
    const createRes = canonicalOrder ? null : await fetch(apiUrl("/api/orders"), {
      method: "POST",
      headers,
      body: JSON.stringify(orderPayload),
    });
    const createData = canonicalOrder || await createRes!.json().catch(() => ({}));
    if (createRes && !createRes.ok) {
      throw new Error(createData.error || "Failed to create order");
    }

    setCanonicalOrder(createData);
    const orderId = String(createData.id || "");
    const payableAmount = Number(createData.totalAmount ?? discountedTotal);
    if (!orderId) {
      throw new Error("Order was created but no id was returned");
    }
    if (!Number.isFinite(payableAmount) || payableAmount <= 0) {
      throw new Error("A positive payment amount is required");
    }

    if (createData.orderAccessToken) localStorage.setItem(`gatewav.order.${orderId}`, createData.orderAccessToken);
    const callbackUrl = paymentPercent < 100 ? `${window.location.origin}${window.location.pathname}#/payment-plans` : buildPaymentCallbackUrl(orderId, (feeQuote?.chargeMinor??Math.round(payableAmount*100))/100, trimmedEmail);
    const initRes = await fetch(apiUrl("/api/orders/initialize-payment"), {
      method: "POST",
      headers,
      body: JSON.stringify({ orderId, callbackUrl, percent: paymentPercent, expectedChargeMinor:feeQuote?.chargeMinor, orderAccessToken: createData.orderAccessToken }),
    });
    const initData = await initRes.json().catch(() => ({} as {
      error?: string;
      authorizationUrl?: string;
      authorization_url?: string;
    }));
    if (!initRes.ok) {
      throw new Error(initData.error || "Could not start Paystack checkout");
    }

    const authorizationUrl =
      initData.authorizationUrl || initData.authorization_url || "";
    if (!authorizationUrl) {
      throw new Error("Paystack did not return a checkout URL");
    }

    window.location.assign(authorizationUrl);
  };

  const applyCoupon = async () => {
    if(canonicalOrder){setCouponError("This order is already reserved. Start a new checkout to change its details.");return;}
    setCouponError("");
    const normalizedCode = couponCode.trim().toUpperCase();
    if (!normalizedCode) {
      setCouponError("Enter a coupon code first");
      return;
    }
    if (!state.eventId) {
      setCouponError("Event details are missing");
      return;
    }
    setCouponApplying(true);
    try {
      const res = await fetch(apiUrl("/api/orders/coupon-preview"), {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({
          eventId: state.eventId,
          code: normalizedCode,
          totalAmount: Number(totalPrice),
          couponCode: normalizedCode,
        }),
      });
      const data = await res.json().catch(() => ({} as { error?: string }));
      if (!res.ok) {
        throw new Error(data.error || "Coupon is invalid or expired");
      }
      const pricing = (data as { pricing?: { originalAmount?: unknown; discountAmount?: unknown; finalAmount?: unknown } }).pricing;
      const normalizedPreview: CouponPreview = {
        valid: true,
        coupon: {
          id: String((data as { coupon?: { id?: unknown } }).coupon?.id ?? ""),
          code: String((data as { coupon?: { code?: unknown } }).coupon?.code ?? normalizedCode),
          name: String((data as { coupon?: { name?: unknown } }).coupon?.name ?? "Coupon"),
          discountType:
            (data as { coupon?: { discountType?: unknown } }).coupon?.discountType === "fixed"
              ? "fixed"
              : "percentage",
          discountValue: toSafeNumber((data as { coupon?: { discountValue?: unknown } }).coupon?.discountValue, 0),
        },
        originalAmount: toSafeNumber(
          pricing?.originalAmount ?? (data as { originalAmount?: unknown }).originalAmount,
          Number(totalPrice)
        ),
        discountAmount: toSafeNumber(
          pricing?.discountAmount ?? (data as { discountAmount?: unknown }).discountAmount,
          0
        ),
        finalAmount: toSafeNumber(
          pricing?.finalAmount ?? (data as { finalAmount?: unknown }).finalAmount,
          Number(totalPrice)
        ),
      };
      if (!normalizedPreview.coupon.code) {
        throw new Error("Coupon response is invalid. Please try again.");
      }
      setCouponPreview(normalizedPreview);
    } catch (err) {
      setCouponPreview(null);
      setCouponError(err instanceof Error ? err.message : "Coupon is invalid or expired");
    } finally {
      setCouponApplying(false);
    }
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      if (!state.eventId || !state.items || !Array.isArray(state.items) || state.items.length === 0) {
        throw new Error("Invalid order details");
      }
      const trimmedName = (fullName || "").trim();
      if (!trimmedName) {
        throw new Error("Please enter your full name");
      }
      const trimmedEmail = (email || "").trim();
      if (!trimmedEmail || !trimmedEmail.includes("@")) {
        throw new Error("Please enter a valid email address");
      }
      // Keep totalAmount as pre-discount amount; backend applies coupon rules.
      const totalAmount = Number(totalPrice);
      if (Number.isNaN(totalAmount) || totalAmount < 0) {
        throw new Error("Invalid total amount");
      }

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      // Paid: try Paystack first; fall back to manual bank transfer if initialization fails.
      if (!isFreeOrder) {
        if (discountedTotal <= 0) {
          throw new Error("A positive payment amount is required. Please select at least one ticket.");
        }
        savePendingCheckout(trimmedName, trimmedEmail);
        const paystackOrderPayload = buildOrderPayload(trimmedName, trimmedEmail, "paystack");
        try {
          await startPaystackCheckout(paystackOrderPayload, headers, trimmedEmail);
          return;
        } catch (paystackErr) {
          console.error(paystackErr);
          if (paymentPercent < 100) {setError(paystackErr instanceof Error ? paystackErr.message : 'Could not start installment payment');setLoading(false);return;}
          openManualPayment(
            paystackErr instanceof Error
              ? `${paystackErr.message} You can complete payment via bank transfer below.`
              : "Online payment is unavailable. Please use bank transfer below."
          );
          return;
        }
      }

      const orderPayload = buildOrderPayload(trimmedName, trimmedEmail, "manual");

      const res = await fetch(apiUrl("/api/orders"), {
        method: "POST",
        headers,
        body: JSON.stringify(orderPayload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to create order");
      }

      const createdOrder = await res.json();
      const payableAmount = Number(createdOrder?.totalAmount ?? discountedTotal);

      // Free tickets: backend already set status to paid and sent ticket email; go to success
      if (payableAmount <= 0) {
        localStorage.removeItem(PENDING_CHECKOUT_KEY);
        navigate("/payment-success", {
          state: {
            amount: payableAmount,
            eventTitle: state.eventTitle,
            orderId: createdOrder?.id,
            reference: createdOrder?.reference,
            email: trimmedEmail,
          },
        });
        setLoading(false);
        return;
      }

      throw new Error("Unexpected order amount. Please try again.");
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Payment processing failed");
      setLoading(false);
    }
  };

  const copyDetail = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedDetailKey(key);
      window.setTimeout(() => {
        setCopiedDetailKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      setError("Could not copy detail. Please copy manually.");
    }
  };

  const handlePaidClick = async () => {
    if (manualPaidLoading) return;
    if (!state.eventId || !state.items || !Array.isArray(state.items) || state.items.length === 0) {
      setError("Checkout session expired. Close this window and try again from the event page.");
      return;
    }
    const trimmedName = (fullName || "").trim();
    const trimmedEmail = (email || "").trim();
    if (!trimmedName || !trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Please enter your full name and a valid email before tapping Paid.");
      return;
    }

    const totalAmount = Number(totalPrice);
    if (Number.isNaN(totalAmount) || totalAmount < 0) {
      setError("Invalid total amount. Return to the event and start checkout again.");
      return;
    }

    setManualPaidLoading(true);
    setError("");
    try {
      const orderPayload = buildOrderPayload(trimmedName, trimmedEmail, "manual");

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      if(transferReference.trim().length<4)throw new Error("Enter your bank transfer reference");
      const createRes = canonicalOrder ? null : await fetch(apiUrl("/api/orders"), {
        method: "POST",
        headers,
        body: JSON.stringify(orderPayload),
      });
      const createData = canonicalOrder || await createRes!.json().catch(() => ({}));
      if (createRes && !createRes.ok) {
        throw new Error(createData.error || "Failed to submit your ticket request");
      }
      const orderId = String((createData as { id?: string }).id || "");
      if (!orderId) {
        throw new Error("Order was created but no id was returned. Please contact support.");
      }

      setCanonicalOrder(createData);
      if(createData.orderAccessToken)localStorage.setItem(`gatewav.order.${orderId}`,createData.orderAccessToken);
      const evidence=await fetch(apiUrl(`/api/orders/${orderId}/manual-evidence`),{method:'POST',headers,body:JSON.stringify({orderAccessToken:createData.orderAccessToken,transferReference,amount:createData.totalAmount,paymentDate:new Date().toISOString(),payerName:trimmedName})});
      const evidenceData=await evidence.json();if(!evidence.ok)throw new Error(evidenceData.error||'Could not submit transfer evidence');
      let notifyWarning = "";
      try {
        const notifyRes = await fetch(apiUrl("/api/orders/manual-payment-notify"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId,
            email: trimmedEmail,
          }),
        });
        const notifyData = await notifyRes.json().catch(() => ({} as { error?: string }));
        if (!notifyRes.ok) {
          notifyWarning =
            notifyData.error ||
            " We could not send the automatic payment notice, but your request is saved — the team can still see it in the admin dashboard.";
        }
      } catch {
        notifyWarning =
          " We could not send the automatic payment notice, but your request is saved — the team can still see it in the admin dashboard.";
      }

      localStorage.removeItem(PENDING_CHECKOUT_KEY);
      setShowManualPaymentModal(false);

      navigate(`/event/${state.eventId}`, {
        state: {
          manualCheckoutSuccess:
            `Your ticket request was submitted. We will review your transfer and mark it paid in the dashboard — you will receive your ticket by email once confirmed.${notifyWarning}`,
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit payment confirmation");
    } finally {
      setManualPaidLoading(false);
    }
  };

  const handleManualPaymentClick = () => {
    setError("");
    const trimmedName = (fullName || "").trim();
    const trimmedEmail = (email || "").trim();
    if (!trimmedName) {
      setError("Please enter your full name before continuing.");
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Please enter a valid email before continuing.");
      return;
    }
    if (!state.eventId || !state.items?.length) {
      setError("Checkout session expired. Return to the event and try again.");
      return;
    }
    savePendingCheckout(trimmedName, trimmedEmail);
    openManualPayment();
  };

  if (!state.eventId) {
    return (
      <div className="checkout-page">
        <div className="checkout-error">
          <p>No event selected.</p>
          <button onClick={() => navigate("/events")}>Browse Events</button>
        </div>
      </div>
    );
  }

  return (
    <div className="checkout-page">
      <header className="checkout-header">
        <div className="checkout-header-inner">
          <button
            type="button"
            className="checkout-back"
            onClick={() => setShowCancelOptions(true)}
            aria-label="Cancel checkout"
          >
            <span className="checkout-title">Cancel Checkout</span>
          </button>
        </div>
      </header>

      <main className="checkout-main">
        {!isFreeOrder && <fieldset style={{padding:20,borderRadius:16,marginBottom:20,border:'1px solid #52776b'}}>
 <legend>Pay small small</legend>
 <p>Choose your initial payment. Pay the balance before the event starts. Tickets are issued only after full payment. Missed deadlines go to a reviewed refund/support process.</p>
 <label htmlFor="payment-percent">Pay now </label>
 <select id="payment-percent" value={paymentPercent} disabled={loading || canonicalOrder !== null} onChange={e=>setPaymentPercent(Number(e.target.value))} style={{padding:12,fontSize:16}}>
 {[10,30,50,70,100].map(p=><option key={p} value={p}>{p===100?'Full payment':`${p}%`}</option>)}
 </select><p>Amount now: NGN {(Math.ceil(discountedTotal*paymentPercent)/100).toLocaleString('en-NG')}</p>
 <a href="#/payment-plans">View existing payment plans</a>
 </fieldset>}
 <form className="checkout-form" onSubmit={handlePay}>
          <h2 className="checkout-section-label">Attendee Info</h2>

          {error && <div className="checkout-error-msg">{error}</div>}

          <div className="checkout-field-wrap">
            <div className="checkout-field checkout-field-full">
              <input
                type="text"
                id="checkout-fullname"
                className="checkout-input"
                placeholder="Full Name"
                readOnly={canonicalOrder !== null} value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                autoComplete="name"
              />
            </div>

            <div className="checkout-row">
              <div className="checkout-field checkout-field-half">
                <input
                  type="email"
                  id="checkout-email"
                  className="checkout-input"
                  placeholder="Email"
                  readOnly={canonicalOrder !== null} value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>
              <div className="checkout-field checkout-field-half">
                <input
                  type="tel"
                  id="checkout-phone"
                  className="checkout-input"
                  placeholder="Phone Number"
                  readOnly={canonicalOrder !== null} value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                />
              </div>
            </div>

            <div className="checkout-field checkout-field-full">
              <input
                type="text"
                id="checkout-address"
                className="checkout-input"
                placeholder="Address"
                readOnly={canonicalOrder !== null} value={address}
                onChange={(e) => setAddress(e.target.value)}
                autoComplete="street-address"
              />
            </div>
          </div>

          <div className="checkout-actions">
            {!isFreeOrder&&<div aria-live="polite"><p>Ticket payment now: ₦{(Math.ceil(discountedTotal*paymentPercent)/100).toLocaleString('en-NG',{minimumFractionDigits:2})}</p><p>Paystack processing fee: {feeQuote?`₦${(feeQuote.feeMinor/100).toLocaleString('en-NG',{minimumFractionDigits:2})}`:'Calculating…'}</p><p>Processing fees apply to each Paystack payment, separately from your ticket balance. Direct bank transfer does not include a Paystack fee.</p>{feeError&&<p role="alert">{feeError} <button type="button" onClick={retryFee}>Retry fee calculation</button></p>}</div>}
            <button
              type="submit"
              className="checkout-pay-btn"
              disabled={loading || (!isFreeOrder && !feeQuote)}
            >
              {isFreeOrder ? (
                <>
                  <svg
                    className="checkout-pay-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                  {loading ? "Processing..." : "Get"}
                </>
              ) : (
                <>
                  <svg
                    className="checkout-pay-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  {loading
                    ? "Processing..."
                    : feeQuote ? `Pay ₦${(feeQuote.chargeMinor/100).toLocaleString('en-NG',{minimumFractionDigits:2})}` : 'Calculating total…'}
                </>
              )}
            </button>
            {!isFreeOrder && (
              <>
                <button
                  type="button"
                  className="checkout-manual-link-btn"
                  onClick={handleManualPaymentClick}
                  disabled={loading}
                >
                  Pay via bank transfer instead
                </button>
                <p className="checkout-transfer-hint">
                  Paystack supports card, bank, and USSD. If online payment fails, use bank transfer — we will review and confirm your ticket.
                </p>
              </>
            )}
          </div>

          <div className="checkout-summary">
            <div className="checkout-coupon-wrap">
              <label htmlFor="checkout-coupon" className="checkout-coupon-label">
                Coupon Code (optional)
              </label>
              <div className="checkout-coupon-row">
                <input
                  id="checkout-coupon"
                  type="text"
                  className="checkout-input"
                  placeholder="Enter coupon code"
                  readOnly={canonicalOrder !== null} value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                />
                <button
                  type="button"
                  className="checkout-coupon-btn"
                  onClick={applyCoupon}
                  disabled={couponApplying}
                >
                  {couponApplying ? "Applying..." : "Apply"}
                </button>
              </div>
              {couponError && <p className="checkout-coupon-error">{couponError}</p>}
              {couponPreview && (
                <p className="checkout-coupon-success">
                  Applied {couponPreview.coupon?.code || couponCode.trim().toUpperCase()} ({couponPreview.coupon?.name || "Coupon"})
                </p>
              )}
            </div>

            {couponPreview && (
              <div className="checkout-summary-row">
                <span>Coupon discount</span>
                <span>-₦{toSafeNumber(couponPreview.discountAmount).toLocaleString()}</span>
              </div>
            )}

            {toSafeNumber(state.quantityDiscount) > 0 && (
              <>
                <div className="checkout-summary-row">
                  <span>Ticket subtotal</span>
                  <span>₦{toSafeNumber(state.originalPrice).toLocaleString()}</span>
                </div>
                <div className="checkout-summary-row">
                  <span>Quantity discount</span>
                  <span>-₦{toSafeNumber(state.quantityDiscount).toLocaleString()}</span>
                </div>
              </>
            )}

            <div className="checkout-summary-row checkout-summary-row-total">
              <span>Ticket total (before processing fee)</span>
              <span>₦{toSafeNumber(discountedTotal).toLocaleString()}</span>
            </div>
          </div>
        </form>
      </main>

      {showCancelOptions && (
        <div className="checkout-cancel-overlay" onClick={() => setShowCancelOptions(false)}>
          <div className="checkout-cancel-modal" onClick={(e) => e.stopPropagation()}>
            <h3 className="checkout-cancel-title">Cancel checkout?</h3>
            <p className="checkout-cancel-text">Choose what you want to do next.</p>
            <div className="checkout-cancel-actions">
              <button type="button" className="checkout-cancel-btn checkout-cancel-btn-add" onClick={handleAddTickets}>
                Add Tickets
              </button>
              <button type="button" className="checkout-cancel-btn checkout-cancel-btn-cancel" onClick={handleCancelCheckout}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {showManualPaymentModal && (
        <div className="checkout-cancel-overlay" onClick={() => setShowManualPaymentModal(false)}>
          <div className="checkout-cancel-modal checkout-manual-modal" onClick={(e) => e.stopPropagation()}>
            <h3 className="checkout-cancel-title">Manual Payment Details</h3>
            <p className="checkout-cancel-text">
              Transfer <strong>₦{toSafeNumber(discountedTotal).toLocaleString()}</strong> to the account below.
            </p>
            {manualPaymentError ? (
              <p className="checkout-cancel-text">{manualPaymentError}</p>
            ) : !manualPayment ? (
              <p className="checkout-cancel-text">Loading payment details…</p>
            ) : (
              <>
                <div className="checkout-manual-detail-list">
                  <div className="checkout-manual-detail-item">
                    <div>
                      <span className="checkout-manual-detail-label">Account Name</span>
                      <span className="checkout-manual-detail-value">
                        {manualPayment.accountName || "—"}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="checkout-manual-copy-btn"
                      onClick={() => copyDetail("name", manualPayment.accountName)}
                      aria-label="Copy account name"
                      disabled={!manualPayment.accountName}
                    >
                      <span className="checkout-manual-copy-icon" aria-hidden>
                        {copiedDetailKey === "name" ? "✓" : "⧉"}
                      </span>
                    </button>
                  </div>
                  {copiedDetailKey === "name" && <span className="checkout-manual-copied-badge">Detail copied</span>}
                  <div className="checkout-manual-detail-item">
                    <div>
                      <span className="checkout-manual-detail-label">Account Number</span>
                      <span className="checkout-manual-detail-value">
                        {manualPayment.accountNumber || "—"}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="checkout-manual-copy-btn"
                      onClick={() => copyDetail("number", manualPayment.accountNumber)}
                      aria-label="Copy account number"
                      disabled={!manualPayment.accountNumber}
                    >
                      <span className="checkout-manual-copy-icon" aria-hidden>
                        {copiedDetailKey === "number" ? "✓" : "⧉"}
                      </span>
                    </button>
                  </div>
                  {copiedDetailKey === "number" && <span className="checkout-manual-copied-badge">Detail copied</span>}
                  <div className="checkout-manual-detail-item">
                    <div>
                      <span className="checkout-manual-detail-label">Bank</span>
                      <span className="checkout-manual-detail-value">
                        {manualPayment.bankName || "—"}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="checkout-manual-copy-btn"
                      onClick={() => copyDetail("bank", manualPayment.bankName)}
                      aria-label="Copy bank name"
                      disabled={!manualPayment.bankName}
                    >
                      <span className="checkout-manual-copy-icon" aria-hidden>
                        {copiedDetailKey === "bank" ? "✓" : "⧉"}
                      </span>
                    </button>
                  </div>
                  {copiedDetailKey === "bank" && <span className="checkout-manual-copied-badge">Detail copied</span>}
                </div>
                <label>Bank transfer reference<input value={transferReference} onChange={e=>setTransferReference(e.target.value)} maxLength={120} placeholder="Reference from your bank transfer" style={{display:'block',width:'100%',padding:12,fontSize:16}}/></label>
                <p className="checkout-cancel-text checkout-manual-paid-hint">
                  After you send the transfer, tap <strong>Paid</strong> below so we can register your purchase for the team to review. Include your email in the transfer narration if your bank allows it.
                </p>
                {manualPayment.contactUrl ? (
                  <p className="checkout-cancel-text">
                    After successful payment, contact William by clicking this:{" "}
                    <a
                      href={manualPayment.contactUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="checkout-manual-link"
                    >
                      {manualPayment.contactUrl}
                    </a>
                  </p>
                ) : null}
              </>
            )}
            <div className="checkout-cancel-actions">
              <button
                type="button"
                className="checkout-cancel-btn checkout-cancel-btn-add"
                onClick={handlePaidClick}
                disabled={manualPaidLoading || !manualPayment?.accountNumber}
              >
                {manualPaidLoading ? "Submitting…" : "Paid"}
              </button>
              <button
                type="button"
                className="checkout-cancel-btn checkout-cancel-btn-cancel"
                onClick={() => !manualPaidLoading && setShowManualPaymentModal(false)}
                disabled={manualPaidLoading}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CheckoutPage;
