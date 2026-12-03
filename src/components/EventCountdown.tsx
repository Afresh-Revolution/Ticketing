import {CalendarPlus, CircleCheck, Share2} from 'lucide-react';
import EventReminder from './EventReminder';
import PlayPanel from './PlayPanel';
import EventWatchlist from './EventWatchlist';
import {getEventCountdownGraphicUrl, getEventShareUrl, shareEvent} from '../utils/shareEvent';
import {useEffect,useState} from 'react';
import {apiUrl} from '../api/config';
type Lifecycle={serverNow:string;timezone:string;status:string;startsAt:string|null;next:{label:string;at:string}|null};
export default function EventCountdown({eventId,title}:{eventId:string;title:string}){
 const [shareMessage,setShareMessage]=useState('');
 const [snapshot,setSnapshot]=useState<{data:Lifecycle;received:number}|null>(null),[now,setNow]=useState(performance.now()),[error,setError]=useState(false);
 useEffect(()=>{let active=true;let fetching=false;const controller=new AbortController();setSnapshot(null);setError(false);
  const load=async()=>{if(fetching||document.hidden)return;fetching=true;try{const response=await fetch(apiUrl(`/api/gatewav2/events/${encodeURIComponent(eventId)}/lifecycle`),{signal:controller.signal});if(!response.ok)throw new Error('Unavailable');const data=await response.json();if(active){setSnapshot({data,received:performance.now()});setError(false);}}catch{if(active)setError(true);}finally{fetching=false;}};
  void load();const refresh=setInterval(()=>void load(),30000),tick=setInterval(()=>setNow(performance.now()),1000);
  const visible=()=>{if(!document.hidden)void load();};document.addEventListener('visibilitychange',visible);
  return()=>{active=false;controller.abort();clearInterval(refresh);clearInterval(tick);document.removeEventListener('visibilitychange',visible);};
 },[eventId]);
 const data=snapshot?.data;
 const seconds=data?.next&&snapshot?Math.max(0,Math.ceil((Date.parse(data.next.at)-Date.parse(data.serverNow)-(now-snapshot.received))/1000)):0;
 const units=[['Days',Math.floor(seconds/86400)],['Hours',Math.floor(seconds%86400/3600)],['Minutes',Math.floor(seconds%3600/60)],['Seconds',seconds%60]] as const;
 const canAddCalendar=data?.startsAt&&!['cancelled','postponed','completed'].includes(data.status);
 const upcoming=data?.next && data.next.at===data.startsAt;
 return <EventWatchlist eventId={eventId}>{(saveControl,saveError)=>(
  <section className="event-plan" aria-label="Event countdown and reminders">
   <div className="event-plan-topbar">
    <span className="event-plan-status"><CircleCheck size={14} aria-hidden="true" />{data?data.status.replaceAll('_',' '):error?'Status unavailable':'Loading status...'}</span>
    <div className="event-plan-icons"><button type="button" className="event-plan-icon" aria-label="Share event" onClick={()=>void shareEvent({title,url:getEventShareUrl(eventId),imageUrl:getEventCountdownGraphicUrl(eventId),onCopySuccess:()=>setShareMessage('Link copied')}).catch(()=>setShareMessage('Could not share event'))}><Share2 size={20} aria-hidden="true" /></button>{saveControl(true)}</div>
   </div>
   {shareMessage&&<p className="event-plan-feedback" role="status">{shareMessage}</p>}
   <h2>{data?.next?'The countdown is on!':data?'Event status':'Getting ready...'}</h2>
   <p className="event-plan-subtitle">{data?.next?(upcoming?'Your next experience is almost here.':data.next.label):data?data.status.replaceAll('_',' '):error?'Live status is temporarily unavailable.':'Loading the latest event details.'}</p>
   {data?.next&&<div className="event-plan-clock" role="timer" aria-label={`${data.next.label}: ${seconds} seconds remaining`}>
    {units.map(([label,value])=><div className="event-plan-time" key={label}><strong>{String(value).padStart(2,'0')}</strong><span>{label}</span></div>)}
   </div>}
   {error&&data&&<p className="event-plan-feedback" role="status">Reconnecting...</p>}
   <EventReminder key={eventId} eventId={eventId}/><PlayPanel key={`play-${eventId}`} eventId={eventId}/>
   <div className="event-plan-footer">
    {canAddCalendar?<a className="event-plan-button event-plan-calendar" href={apiUrl(`/api/gatewav2/events/${encodeURIComponent(eventId)}/calendar.ics`)}><CalendarPlus size={16} aria-hidden="true"/>Add to calendar</a>:<button className="event-plan-button event-plan-calendar" disabled><CalendarPlus size={16} aria-hidden="true"/>Add to calendar</button>}
    {saveControl()}
   </div>
   {saveError}
  </section>
 )}</EventWatchlist>;
}
