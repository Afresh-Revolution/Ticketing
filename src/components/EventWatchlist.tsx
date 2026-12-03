import {useEffect,useState, type ReactNode} from 'react';
import {Bookmark} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useAuth} from '../contexts/AuthContext';
import {apiUrl} from '../api/config';
export default function EventWatchlist({eventId,children}:{eventId:string;children:(control:(iconOnly?:boolean)=>ReactNode,error:ReactNode)=>ReactNode}){
 const {token}=useAuth();const [saved,setSaved]=useState(false),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;setReady(false);setError('');if(!token)return;
  void fetch(apiUrl(`/api/gatewav2/favorites/${encodeURIComponent(eventId)}/status`),{headers:{Authorization:`Bearer ${token}`}}).then(async res=>{const data=await res.json();if(!res.ok)throw new Error(data.error||'Could not load saved status');return data;}).then(data=>{if(active){setSaved(data.saved);setReady(true);}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};
 },[eventId,token,attempt]);
 async function toggle(){if(!token||busy||!ready)return;setBusy(true);setError('');try{const res=await fetch(apiUrl(`/api/gatewav2/favorites/${encodeURIComponent(eventId)}`),{method:saved?'DELETE':'POST',headers:{Authorization:`Bearer ${token}`}});const data=await res.json();if(!res.ok)throw new Error(data.error||'Could not update saved event');setSaved(data.saved);}catch(e){setError(e instanceof Error?e.message:'Could not update saved event');}finally{setBusy(false);}}
 const control = (iconOnly=false) => token ? (
  <button id={iconOnly?undefined:'event-save-button'} type="button" className={iconOnly?'event-plan-icon':'event-plan-button'} disabled={!ready||busy} aria-label={saved?'Remove saved event':'Save event'} aria-pressed={saved} onClick={()=>void toggle()}>
   <Bookmark size={iconOnly?20:16} fill={saved?'currentColor':'none'} aria-hidden="true" />
   {!iconOnly && (busy?'Saving...':!ready?'Loading...':saved?'Saved':'Save event')}
  </button>
 ) : <Link className={iconOnly?'event-plan-icon':'event-plan-button'} aria-label="Sign in to save event" to="/login"><Bookmark size={iconOnly?20:16} aria-hidden="true" />{!iconOnly && 'Save event'}</Link>;
 return children(control, error?<p role="alert">{error} {!ready&&<button type="button" className="event-plan-text-button" onClick={()=>setAttempt(n=>n+1)}>Retry</button>}</p>:null);
}
