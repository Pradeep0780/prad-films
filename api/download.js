import { Readable } from 'node:stream';

function isBlockedHost(hostname) {
  const h = hostname.toLowerCase();
  if (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '::1' ||
    h === '0.0.0.0' ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  if (/^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) {
    return true;
  }
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) {
    return true;
  }
  return false;
}

function sanitizeFilename(title) {
  const base = (title || 'prad-films-video')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return base || 'prad-films-video';
}

function extractDirectVideoFromHtml(html, baseUrl) {
  const patterns = [
    /<source[^>]+src=["']([^"']+\.(?:mp4|webm|mov|m4v)[^"']*)["']/i,
    /<video[^>]+src=["']([^"']+\.(?:mp4|webm|mov|m4v)[^"']*)["']/i,
    /["'](https?:\/\/[^"'\s]+\.(?:mp4|webm|mov|m4v)(?:\?[^"'\s]*)?)["']/i,
    /file\s*:\s*["']([^"']+\.(?:mp4|webm|mov|m4v)[^"']*)["']/i,
  ];
  for (const re of patterns) {
    const match = html.match(re);
    if (match?.[1]) {
      try {
        return new URL(match[1], baseUrl).toString();
      } catch {
        // continue
      }
    }
  }
  return null;
}

async function resolveDownloadTarget(rawUrl) {
  const parsed = new URL(rawUrl);
  if (!['http:', 'https:'].includes(parsed.protocol) || isBlockedHost(parsed.hostname)) {
    throw new Error('Invalid or unsupported video URL.');
  }

  const res = await fetch(parsed.toString(), {
    method: 'GET',
    redirect: 'follow',
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: '*/*',
    },
  });

  if (!res.ok) {
    throw new Error(`Upstream server returned HTTP ${res.status}.`);
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (
    contentType.startsWith('video/') ||
    contentType.includes('application/octet-stream')
  ) {
    return { response: res, contentType };
  }

  if (contentType.includes('text/html')) {
    const html = await res.text();
    const extracted = extractDirectVideoFromHtml(html, res.url || parsed.toString());
    if (!extracted) {
      throw new Error(
        'This link is a web player page that does not expose a direct downloadable MP4 file.'
      );
    }
    const videoUrl = new URL(extracted);
    if (isBlockedHost(videoUrl.hostname)) {
      throw new Error('Invalid extracted video host.');
    }
    const mediaRes = await fetch(videoUrl.toString(), {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Referer: parsed.origin,
      },
    });
    if (!mediaRes.ok) {
      throw new Error(`Media server returned HTTP ${mediaRes.status}.`);
    }
    const mediaType = (mediaRes.headers.get('content-type') || 'video/mp4').toLowerCase();
    return { response: mediaRes, contentType: mediaType };
  }

  throw new Error(
    'This link is a streaming/player format that cannot be downloaded as a single file.'
  );
}

export default async function handler(req, res) {
  const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
  const title = typeof req.query.title === 'string' ? req.query.title : 'prad-films-video';
  const probe = req.query.probe === '1';

  if (!rawUrl) {
    res.status(400).json({ error: 'Missing url parameter.' });
    return;
  }

  try {
    const { response, contentType } = await resolveDownloadTarget(rawUrl);

    if (probe) {
      if (response.body) {
        await response.body.cancel().catch(() => {});
      }
      res.status(200).json({ ok: true, contentType });
      return;
    }

    const ext = contentType.includes('webm')
      ? 'webm'
      : contentType.includes('ogg')
      ? 'ogg'
      : 'mp4';
    const filename = `${sanitizeFilename(title)}.${ext}`;

    res.setHeader('Content-Type', contentType || 'video/mp4');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    const contentLength = response.headers.get('content-length');
    if (contentLength) {
      res.setHeader('Content-Length', contentLength);
    }

    if (!response.body) {
      res.status(502).json({ error: 'Empty media stream.' });
      return;
    }

    const nodeStream = Readable.fromWeb(response.body);
    nodeStream.pipe(res);
  } catch (err) {
    res.status(422).json({
      error: err instanceof Error ? err.message : 'Unable to download this video.',
    });
  }
}
