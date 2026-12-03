import {usePaymentFee,type PaymentFeeQuote} from '../hooks/usePaymentFee';
const money=(n:number)=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(n/100);
export default function PaystackPaymentAction({principalMinor,disabled,onPay}:{principalMinor:number;disabled:boolean;onPay:(quote:PaymentFeeQuote)=>void}){
 const {quote,error,retry}=usePaymentFee(principalMinor);
 return <div><p>Ticket payment: {money(principalMinor)}<br/>Paystack processing fee: {quote?money(quote.feeMinor):'Calculating…'}</p><p>A processing fee applies to each Paystack payment; it does not reduce your ticket balance.</p>{error&&<p role="alert">{error} <button onClick={retry}>Retry</button></p>}<button disabled={disabled||!quote} onClick={()=>{if(quote)onPay(quote);}}>{quote?`Pay ${money(quote.chargeMinor)}`:'Calculating total…'}</button></div>;
}
