import { useEffect, useState } from 'react';
import { apiUrl } from '../api/config';
export default function WhatsAppDiscoveryButton({eventId}:{eventId?:string}){
 const [number,setNumber]=useState('');
 useEffect(()=>{const abort=new AbortController();void fetch(apiUrl('/api/whatsapp/config'),{signal:abort.signal}).then(r=>r.ok?r.json():null).then(c=>{if(c?.enabled)setNumber(c.number);}).catch(()=>{});return()=>abort.abort();},[]);
 return number?<a href={`https://wa.me/${number}?text=${encodeURIComponent(eventId?`event:${eventId}`:'Events')}`} target="_blank" rel="noopener noreferrer" style={{display:'inline-block',padding:'12px 18px',border:'1px solid #52776b',borderRadius:12,color:'#9ed9c8',fontSize:16}}>Ask on WhatsApp</a>:null;
}
