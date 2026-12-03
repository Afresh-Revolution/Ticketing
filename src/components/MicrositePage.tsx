import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiUrl } from '../api/config';
import './MicrositePage.css';

type MicrositeData = {
  event: {
    id: string;
    title: string;
    description?: string;
    venue?: string;
    location?: string;
    date?: string;
    startingPrice?: number;
    imageUrl?: string;
    sponsors?: { name?: string; logoUrl?: string }[];
  };
  microsite: {
    slug: string;
    title?: string | null;
    description?: string | null;
    coverImage?: string | null;
    themeColor: string;
    faqs: { question: string; answer: string }[];
  };
};

export default function MicrositePage() {
  const { slug = '' } = useParams();
  const [data, setData] = useState<MicrositeData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setData(null);
    setError('');
    void fetch(apiUrl(`/api/gatewav2/microsites/${encodeURIComponent(slug)}`))
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error || 'Could not load event page');
        return body as MicrositeData;
      })
      .then((result) => {
        if (active) setData(result);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load event page');
      });
    return () => { active = false; };
  }, [slug]);

  useEffect(() => {
    if (!data) return;
    const previousTitle = document.title;
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]') || document.createElement('link');
    const hadCanonical = canonical.isConnected;
    const previousCanonical = canonical.href;
    canonical.rel = 'canonical';
    canonical.href = apiUrl(`/api/gatewav2/microsites/${encodeURIComponent(data.microsite.slug)}/page`);
    if (!hadCanonical) document.head.appendChild(canonical);
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]') || document.createElement('meta');
    const hadDescription = description.isConnected;
    const previousDescription = description.content;
    description.name = 'description';
    description.content = data.microsite.description || data.event.description || data.microsite.title || data.event.title;
    if (!hadDescription) document.head.appendChild(description);
    document.title = `${data.microsite.title || data.event.title} · GateWav`;
    return () => {
      document.title = previousTitle;
      if (hadCanonical) canonical.href = previousCanonical;
      else canonical.remove();
      if (hadDescription) description.content = previousDescription;
      else description.remove();
    };
  }, [data]);

  if (error) return <main className="microsite-page"><h1>Event page unavailable</h1><p role="alert">{error}</p><Link to="/events">Browse events</Link></main>;
  if (!data) return <main className="microsite-page" aria-live="polite">Loading event page…</main>;

  const { event, microsite } = data;
  const title = microsite.title || event.title;
  const description = microsite.description || event.description || '';
  const image = microsite.coverImage || event.imageUrl;
  return (
    <main className="microsite-page">
      {image ? <img className="microsite-cover" src={image} alt="" /> : null}
      <header className="microsite-header">
        <p className="microsite-eyebrow" style={{ color: microsite.themeColor }}>GATEWAV EVENT</p>
        <h1>{title}</h1>
        {event.date ? <p>{new Date(event.date).toLocaleString()}</p> : null}
        <p>{event.venue || event.location || 'Venue details coming soon'}</p>
        {event.startingPrice != null ? <p>Tickets from ₦{Number(event.startingPrice).toLocaleString()}</p> : null}
        <Link className="microsite-ticket-link" style={{ backgroundColor: microsite.themeColor }} to={`/event/${encodeURIComponent(event.id)}`}>View event and tickets</Link>
      </header>
      {description ? <section className="microsite-section"><h2>About</h2><p>{description}</p></section> : null}
      {event.sponsors?.length ? <section className="microsite-section"><h2>Partners</h2><ul className="microsite-sponsors">{event.sponsors.map((sponsor, index) => <li key={`${sponsor.name || 'sponsor'}-${index}`}>{sponsor.logoUrl ? <img src={sponsor.logoUrl} alt={sponsor.name || 'Event partner'} /> : null}<span>{sponsor.name}</span></li>)}</ul></section> : null}
      {microsite.faqs?.length ? <section className="microsite-section"><h2>Frequently asked questions</h2>{microsite.faqs.map((faq, index) => <details key={`${index}-${faq.question}`}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</section> : null}
      <footer className="microsite-footer"><Link to={`/event/${encodeURIComponent(event.id)}`}>Tickets, event policies and updates</Link></footer>
    </main>
  );
}
