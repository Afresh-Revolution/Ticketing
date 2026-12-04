import { useState } from 'react';
import { getOptimizedVideoUrl, getVideoPosterUrl, getVideoDownloads, isVideoUrl } from '../utils/eventMedia';

export default function EventMedia({ src, alt, className, interactive = false }: { src: string; alt: string; className?: string; interactive?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!isVideoUrl(src) && interactive) return <a href={src} target="_blank" rel="noopener noreferrer" className={className} aria-label={`Open full image: ${alt}`}><img src={src} alt={alt} loading="lazy" /></a>;
  if (!isVideoUrl(src)) return <img src={src} alt={alt} className={className} loading="lazy" />;
  return <div className={className}>
    <video key={src} src={getOptimizedVideoUrl(src)} poster={getVideoPosterUrl(src) || undefined} controls playsInline preload="metadata" aria-label={alt} onError={() => setFailed(true)} />
    {failed && <p>Unable to play this video in your browser. <a href={src} target="_blank" rel="noreferrer">Open original video</a></p>}
    {interactive && <details className="event-media-downloads">
      <summary>Download video</summary>
      <div>{getVideoDownloads(src).map(option => <a key={option.label} href={option.url} download target="_blank" rel="noopener noreferrer">{option.label}</a>)}</div>
      <small>Quality is limited by the original upload.</small>
    </details>}
  </div>;
}
