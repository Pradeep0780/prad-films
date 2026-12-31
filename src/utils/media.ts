import { VideoItem } from '../types';

export function getYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtu.be')) {
      return parsed.pathname.slice(1).split('/')[0] || null;
    }
    if (parsed.hostname.includes('youtube.com')) {
      if (parsed.pathname.startsWith('/embed/')) {
        return parsed.pathname.split('/embed/')[1]?.split('/')[0] || null;
      }
      if (parsed.pathname.startsWith('/shorts/')) {
        return parsed.pathname.split('/shorts/')[1]?.split('/')[0] || null;
      }
      return parsed.searchParams.get('v');
    }
  } catch {
    return null;
  }
  return null;
}

export function getVimeoId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('vimeo.com')) {
      const parts = parsed.pathname.split('/').filter(Boolean);
      const last = parts[parts.length - 1];
      return last && /^\d+$/.test(last) ? last : null;
    }
  } catch {
    return null;
  }
  return null;
}

export function isDirectVideoUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return /\.(mp4|webm|ogg|mov|m4v)$/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

export function resolveThumbnail(
  video: Pick<VideoItem, 'thumbnailUrl' | 'videoUrl'>
): string | null {
  const raw = video.thumbnailUrl?.trim();
  if (raw) {
    // Auto-convert Google Drive share links to direct thumbnail URLs
    const driveFileMatch = raw.match(/drive\.google\.com\/file\/d\/([^/?#]+)/i);
    if (driveFileMatch?.[1]) {
      return `https://drive.google.com/thumbnail?id=${driveFileMatch[1]}&sz=w1200`;
    }
    const driveOpenMatch = raw.match(/drive\.google\.com\/open\?id=([^&#]+)/i);
    if (driveOpenMatch?.[1]) {
      return `https://drive.google.com/thumbnail?id=${driveOpenMatch[1]}&sz=w1200`;
    }
    return raw;
  }
  const ytId = getYouTubeId(video.videoUrl);
  if (ytId) {
    return `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
  }
  return null;
}
