import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export default function FloatingTicketBar({ children }: { children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(100);
  useEffect(() => {
    if (!bar.current) return;
    const measure = () => setHeight(bar.current?.getBoundingClientRect().height || 100);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar.current);
    return () => observer.disconnect();
  }, []);
  return <>
    <div aria-hidden="true" style={{ height: `calc(${height + 32}px + env(safe-area-inset-bottom))` }} />
    {createPortal(
      <div ref={bar} className="event-detail-checkout-bar" role="region" aria-label="Ticket selection and checkout">{children}</div>,
      document.body,
    )}
  </>;
}
