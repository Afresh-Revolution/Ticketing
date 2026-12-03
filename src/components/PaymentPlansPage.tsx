import PaystackPaymentAction from './PaystackPaymentAction';
import type {PaymentFeeQuote} from '../hooks/usePaymentFee';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { apiUrl } from '../api/config';
import Navbar from './Navbar';
import { Skeleton } from './Skeleton';
import './PaymentPlansPage.css';

type Plan={id:string;eventTitle?:string;status:string;totalAmount:number;paidAmount:number;remainingAmount:number;processingFeesPaid?:number;deadline:string|null};
const money=(n:number)=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(n);
function PaymentPlansSkeleton() {
 return <div className="payment-plans-skeleton" role="status" aria-busy="true" aria-label="Loading payment plans">
  <span className="skeleton-sr-only">Loading payment plans</span>
  <Skeleton width={110} height={16} rounded="sm"/>
  <Skeleton width="min(420px, 85%)" height={44} rounded="sm"/>
  <Skeleton width="min(760px, 96%)" height={16} rounded="sm"/>
  <Skeleton width="min(700px, 90%)" height={16} rounded="sm"/>
  <div className="payment-plans-skeleton-options">{[0,1,2,3,4,5].map(i=><Skeleton key={i} width={i===5?100:80} height={44} rounded="lg"/>)}</div>
  <div className="payment-plans-skeleton-grid">{[0,1].map(i=><article key={i}>
   <Skeleton width="68%" height={24} rounded="sm"/>
   <Skeleton width={110} height={14} rounded="sm"/>
   <Skeleton width="100%" height={12} rounded="pill"/>
   <Skeleton width="78%" height={16} rounded="sm"/>
   <Skeleton width="54%" height={22} rounded="sm"/>
   <Skeleton width="92%" height={14} rounded="sm"/>
   <Skeleton width={130} height={43} rounded="pill"/>
  </article>)}</div>
 </div>;
}
export default function PaymentPlansPage(){
 const {token}=useAuth();const [params]=useSearchParams();
 const [plans,setPlans]=useState<Plan[]>([]);const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [percent,setPercent]=useState(10);
 const request=useCallback(async(path:string,body?:unknown,orderId?:string)=>{
   const access=orderId?localStorage.getItem(`gatewav.order.${orderId}`):null;
   const res=await fetch(apiUrl(path),{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`} : {}),...(access?{'x-order-access-token':access}:{})},body:body?JSON.stringify(body):undefined});
   const data=await res.json();if(!res.ok)throw new Error(data.error||'Request failed');return data;
 },[token]);
 const reload=useCallback(async()=>{
   setLoading(true);setError('');
   try{
     const result:Plan[]=token?await request('/api/orders/payment-plans'):[];
     const ids=Object.keys(localStorage).filter(k=>k.startsWith('gatewav.order.')).map(k=>k.slice('gatewav.order.'.length));
     for(const id of ids){if(result.some(p=>p.id===id))continue;try{const p=await request(`/api/orders/${encodeURIComponent(id)}/payment-summary`,undefined,id);if(p.paymentPlan==='installments')result.push(p);}catch{/* stale guest checkout */}}
     setPlans(result);
   }catch(e){setError(e instanceof Error?e.message:'Could not load plans');}finally{setLoading(false);}
 },[token,request]);
 useEffect(()=>{let cancelled=false;void(async()=>{try{const reference=params.get('reference')||params.get('trxref');if(reference)await request('/api/orders/verify',{reference});}catch(e){if(!cancelled)setError(e instanceof Error?e.message:'Verification pending');}if(!cancelled)await reload();})();return()=>{cancelled=true;};},[reload,request,params]);
 async function pay(plan:Plan,quote:PaymentFeeQuote){
   if(busy||loading)return;setBusy(true);setError('');
   try{const callbackUrl=`${location.origin}${location.pathname}#/payment-plans`;
     const data=await request('/api/orders/initialize-payment',{orderId:plan.id,percent,callbackUrl,expectedChargeMinor:quote.chargeMinor,orderAccessToken:localStorage.getItem(`gatewav.order.${plan.id}`)},plan.id);
     location.assign(data.authorizationUrl);
   }catch(e){setError(e instanceof Error?e.message:'Could not start payment');setBusy(false);}
 }
 return <><Navbar/><main className="payment-plans"><Link to="/my-tickets">My tickets</Link><h1>Pay small small</h1>
 {loading&&<PaymentPlansSkeleton/>}
 {!loading&&<>
 <p>Pay towards your ticket at your own pace. Complete the balance before the event starts to receive your admission ticket.</p>
 <p>Missed deadlines enter a reviewed refund/support process. Partial payments do not grant admission.</p>
 {error&&<p role="alert" className="payment-plans-error">{error}</p>}
 <div className="payment-plans-options">{[10,30,50,70,100].map(p=><button key={p} aria-pressed={p===percent} disabled={busy} onClick={()=>setPercent(p)}>{p===100?'Remaining balance':`${p}%`}</button>)}<button disabled={busy||loading} onClick={()=>void reload()}>Refresh</button></div>
 {!plans.length&&<p>No installment plans yet. Choose Pay small small at checkout. <Link to="/events">Find an event</Link>.</p>}
 <div className="payment-plans-grid">{plans.map(p=><article key={p.id}><h2>{p.eventTitle||'Event ticket'}</h2><p>{p.status.replace(/_/g,' ')}</p><progress max={p.totalAmount||1} value={Math.min(p.paidAmount,p.totalAmount)} aria-label="Payment progress"/><p>{money(p.paidAmount)} paid of {money(p.totalAmount)}</p><h3>{money(p.remainingAmount)} remaining</h3>{!!p.processingFeesPaid&&<p>Processing fees paid separately: {money(p.processingFeesPaid)}</p>}<p>Deadline: {p.deadline?new Date(p.deadline).toLocaleString():'See event details'}</p>
 {['pending','partially_paid'].includes(p.status)&&p.remainingAmount>0&&(!p.deadline||new Date(p.deadline)>new Date())&&<PaystackPaymentAction principalMinor={Math.min(Math.round(p.remainingAmount*100),Math.ceil(p.totalAmount*percent))} disabled={busy} onPay={quote=>void pay(p,quote)}/>}
 {p.status==='refund_review'&&<p>Your payment is awaiting a reviewed refund/support resolution. Keep the order reference below.</p>}
 <small>{p.id}</small></article>)}</div></>}
 </main></>;
}
