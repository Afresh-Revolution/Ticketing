import {useEffect,useState} from 'react';
import {apiUrl} from '../api/config';
export type PaymentFeeQuote={principalMinor:number;feeMinor:number;chargeMinor:number;policy:string};
export function usePaymentFee(principalMinor:number){
 const [value,setValue]=useState<PaymentFeeQuote|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;const controller=new AbortController();setError('');setValue(null);
  if(principalMinor===0)return;
  void fetch(apiUrl(`/api/orders/payment-fee?principalMinor=${principalMinor}`),{signal:controller.signal}).then(async r=>{const q=await r.json();if(!r.ok)throw new Error(q.error||'Could not calculate fee');return q as PaymentFeeQuote;}).then(q=>{if(active)setValue(q);}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Could not calculate fee');});
  return()=>{active=false;controller.abort();};
 },[principalMinor,attempt]);
 const quote=principalMinor===0?{principalMinor:0,feeMinor:0,chargeMinor:0,policy:'free'}:value?.principalMinor===principalMinor?value:null;
 return{quote,error,retry:()=>setAttempt(n=>n+1)};
}
