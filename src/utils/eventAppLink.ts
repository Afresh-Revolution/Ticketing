/** Custom-scheme handoff; the rendered event remains the browser fallback. */
export function eventAppLink(eventId: string, pageUrl: string, userAgent: string): string {
  const page = new URL(pageUrl);
  const query = new URLSearchParams(page.hash.split('?')[1] || '');
  query.delete('gw_open_app');
  const suffix = query.size ? `?${query}` : '';
  const route = `event/${encodeURIComponent(eventId)}${suffix}`;
  const fallback = `${page.origin}/#/event/${encodeURIComponent(eventId)}${suffix}`;
  return /Android/i.test(userAgent)
    ? `intent://${route}#Intent;scheme=gatewav;package=com.gatewav.mobile;S.browser_fallback_url=${encodeURIComponent(fallback)};end`
    : `gatewav://${route}`;
}

export function openSharedEventInApp(): void {
  const match = window.location.hash.match(/^#\/event\/([^/?#]+)\?(.+)$/);
  if (!match) return;
  const query = new URLSearchParams(match[2]);
  if (query.get('gw_open_app') !== '1') return;
  query.delete('gw_open_app');
  const cleanHash = `#/event/${match[1]}${query.size ? `?${query}` : ''}`;
  // Consume before attempting, so returning from the app never creates a loop.
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search + cleanHash);
  if (!/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) return;
  try {
    window.location.assign(eventAppLink(decodeURIComponent(match[1]), window.location.href, navigator.userAgent));
  } catch {
    // Browser policies can reject automatic handoff. The event stays usable.
  }
}
