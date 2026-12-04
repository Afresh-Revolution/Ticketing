const VIDEO_EXTENSIONS = new Set([
  'mp4', 'mov', 'm4v', 'webm', 'mkv', 'avi', 'wmv', 'flv', '3gp', '3g2',
  'ts', 'mts', 'm2ts', 'ogv', 'ogg', 'mpeg', 'mpg', 'vob', 'asf', 'rm', 'rmvb',
]);

/** Download variants are derived from the original upload, not a playback thumbnail. */
export function getVideoDownloads(source: string): { label: string; url: string }[] {
  let url: URL;
  try { url = new URL(source); } catch { return []; }
  if (url.hostname !== 'res.cloudinary.com' || !url.pathname.includes('/video/upload/')) {
    return [{ label: 'Original video', url: source }];
  }
  const [prefix, asset] = url.pathname.split('/video/upload/');
  // Uploaded files have a version segment. Retain it and the complete public ID.
  const version = asset.match(/(?:^|\/)(v\d+\/.+)$/);
  if (!version || asset.startsWith('s--')) return [{ label: 'Original video', url: source }];
  const mp4 = version[1].replace(/\.[^/.]+$/, '') + '.mp4';
  return [
    { label: 'Standard — smaller file', size: 854, quality: 'eco' },
    { label: 'HD — higher quality', size: 1920, quality: 'good' },
  ].map(({ label, size, quality }) => {
    const variant = new URL(url);
    variant.pathname = `${prefix}/video/upload/c_limit,w_${size},h_${size}/f_mp4,vc_h264,q_auto:${quality},fl_attachment/${mp4}`;
    return { label, url: variant.href };
  });
}

export function hasVideoExtension(nameOrUrl?: string | null): boolean {
  if (!nameOrUrl) return false;
  const clean = nameOrUrl.split('?')[0].split('#')[0];
  const ext = clean.split('.').pop()?.toLowerCase() || '';
  return VIDEO_EXTENSIONS.has(ext);
}

export function isVideoUrl(url?: string | null): boolean {
  if (!url) return false;
  const lower = url.trim().toLowerCase();
  if (!lower) return false;
  if (lower.includes('/video/upload/')) return true;
  return hasVideoExtension(lower);
}

/**
 * Returns a fast-loading, progressive 720p H.264 MP4 stream URL for Cloudinary videos
 * so mobile playback starts quickly instead of downloading a large raw file.
 */
export function getOptimizedVideoUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed.includes('res.cloudinary.com') || !trimmed.includes('/video/upload/')) {
    return trimmed;
  }
  const [before, after] = trimmed.split('/video/upload/');
  if (!after || /^(f_|vc_|q_|w_|c_|so_)/.test(after)) {
    return trimmed;
  }
  const mp4Path = after.replace(/\.[a-z0-9]+(\?.*)?$/i, '.mp4$1');
  return `${before}/video/upload/f_mp4,vc_h264,q_auto:eco,w_720,c_limit/${mp4Path}`;
}

/** Returns an instant JPEG poster thumbnail URL for Cloudinary video assets. */
export function getVideoPosterUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed.includes('res.cloudinary.com') || !trimmed.includes('/video/upload/')) {
    return null;
  }
  const [before, after] = trimmed.split('/video/upload/');
  if (!after) return null;
  const jpgPath = after.replace(/\.[a-z0-9]+(\?.*)?$/i, '.jpg$1');
  return `${before}/video/upload/so_0,w_720,c_limit,f_jpg,q_auto/${jpgPath}`;
}
