import { useRef, useState, type ReactNode } from 'react';
import EventMedia from './EventMedia';
import './EventMediaCarousel.css';

export default function EventMediaCarousel({ media, title, badges }: { media: string[]; title: string; badges?: ReactNode }) {
  const [index, setIndex] = useState(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  const active = Math.min(index, Math.max(0, media.length - 1));
  const move = (delta: number) => setIndex((active + delta + media.length) % media.length);
  if (!media.length) return null;

  return <section className="event-media-carousel" aria-label={`${title} photos and videos`} aria-roledescription="carousel"
    onKeyDown={event => {
      if (event.target !== event.currentTarget || media.length < 2) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        move(event.key === 'ArrowLeft' ? -1 : 1);
      }
    }} tabIndex={media.length > 1 ? 0 : undefined}>
    <div className="event-media-carousel-stage"
      onClickCapture={event => {
        if (suppressClick.current) { event.preventDefault(); event.stopPropagation(); suppressClick.current = false; }
      }}
      onTouchStart={event => {
        suppressClick.current = false;
        // Leave video gestures to the native playback controls.
        if ((event.target as HTMLElement).closest('video') || event.touches.length !== 1) return;
        touchStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
      }}
      onTouchCancel={() => { touchStart.current = null; }}
      onTouchEnd={event => {
        const start = touchStart.current;
        touchStart.current = null;
        if (!start || media.length < 2 || !event.changedTouches.length) return;
        const dx = event.changedTouches[0].clientX - start.x;
        const dy = event.changedTouches[0].clientY - start.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { suppressClick.current = true; move(dx < 0 ? 1 : -1); }
      }}>
      {badges && <div className="event-media-carousel-badges">{badges}</div>}
      <EventMedia key={`${active}-${media[active]}`} src={media[active]} alt={`${title} - media ${active + 1} of ${media.length}`} className="event-media-carousel-item" interactive />
    </div>
    {media.length > 1 && <div className="event-media-carousel-controls">
      <button type="button" aria-label="Previous event media" onClick={() => move(-1)}>‹</button>
      <div className="event-media-carousel-pages">
        <span aria-live="polite" aria-atomic="true">{active + 1} / {media.length}</span>
        <div className="event-media-carousel-dots">{media.map((_, i) => <button key={i} type="button" aria-label={`Show event media ${i + 1}`} aria-current={i === active ? 'true' : undefined} onClick={() => setIndex(i)}><span /></button>)}</div>
      </div>
      <button type="button" aria-label="Next event media" onClick={() => move(1)}>›</button>
    </div>}
  </section>;
}
