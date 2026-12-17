export interface VideoLinkMetricsResult {
  ok: boolean;
  url: string;
  normalizedUrl: string;
  platform: string;
  videoId: string | null;
  title: string | null;
  authorName: string | null;
  thumbnailUrl: string | null;
  viewCount: number | null;
  viewsAvailable: boolean;
  source: string;
  fetchedAt: string;
  message: string;
}

const ALLOWED_VIDEO_HOSTS = new Set<string>([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
  'vimeo.com',
  'www.vimeo.com',
  'player.vimeo.com',
  'dailymotion.com',
  'www.dailymotion.com',
  'dai.ly',
  'api.dailymotion.com',
  'tiktok.com',
  'www.tiktok.com',
  'vm.tiktok.com',
  'vt.tiktok.com',
  'm.tiktok.com',
  'soundcloud.com',
  'www.soundcloud.com',
  'on.soundcloud.com',
  'audiomack.com',
  'www.audiomack.com',
  'instagram.com',
  'www.instagram.com',
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'fb.watch',
  'x.com',
  'www.x.com',
  'twitter.com',
  'www.twitter.com',
  'twitch.tv',
  'www.twitch.tv',
  'clips.twitch.tv',
  'www.googleapis.com',
]);

const REQUEST_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/json,application/xhtml+xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};

function isLiteralIpOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localdomain')
  ) {
    return true;
  }
  // Block any numeric / IPv4 / IPv6 literal hostnames (including octal/hex/decimal encodings)
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return true;
  if (/^\d{1,3}(\.\d{1,3}){1,3}$/.test(host)) return true;
  if (host.includes(':')) return true;
  return false;
}

export function validateAllowlistedVideoUrl(rawUrl: string): URL {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || trimmed.length > 600) {
    throw new Error('Provide a valid public video URL.');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid URL format. Include https:// at the start.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are supported.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Embedded credentials in URLs are not allowed.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (isLiteralIpOrLocalHostname(hostname)) {
    throw new Error('Private, loopback, or IP-literal URLs are blocked.');
  }
  if (!ALLOWED_VIDEO_HOSTS.has(hostname)) {
    throw new Error(
      `Unsupported domain "${hostname}". Supported platforms: YouTube, Vimeo, Dailymotion, TikTok, SoundCloud, Instagram, Facebook, X, Audiomack, and Twitch.`,
    );
  }
  return parsed;
}

export function detectPlatformFromHost(hostname: string): string {
  const h = hostname.toLowerCase();
  if (h.includes('youtube') || h === 'youtu.be') return 'YouTube';
  if (h.includes('vimeo')) return 'Vimeo';
  if (h.includes('dailymotion') || h === 'dai.ly') return 'Dailymotion';
  if (h.includes('tiktok')) return 'TikTok';
  if (h.includes('soundcloud')) return 'SoundCloud';
  if (h.includes('audiomack')) return 'Audiomack';
  if (h.includes('instagram')) return 'Instagram';
  if (h.includes('facebook') || h === 'fb.watch') return 'Facebook';
  if (h === 'x.com' || h.endsWith('.x.com') || h.includes('twitter')) return 'X';
  if (h.includes('twitch')) return 'Twitch';
  return 'Web';
}

async function fetchAllowlistedWithTimeout(
  url: string,
  maxRedirects = 3,
  timeoutMs = 7000,
): Promise<{ response: Response; finalUrl: string }> {
  let currentUrl = validateAllowlistedVideoUrl(url).toString();
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res: Response;
    try {
      res = await fetch(currentUrl, {
        method: 'GET',
        headers: REQUEST_HEADERS,
        redirect: 'manual',
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        return { response: res, finalUrl: currentUrl };
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = validateAllowlistedVideoUrl(nextUrl).toString();
      continue;
    }

    return { response: res, finalUrl: currentUrl };
  }
  throw new Error('Too many redirects while checking video link.');
}

async function readLimitedText(res: Response, maxBytes = 650_000): Promise<string> {
  const text = await res.text();
  return text.length > maxBytes ? text.slice(0, maxBytes) : text;
}

function parseIntStrict(raw: string | undefined | null): number | null {
  if (!raw) return null;
  const digits = raw.replace(/[,_\s]/g, '');
  if (!/^\d+$/.test(digits)) return null;
  const num = Number(digits);
  return Number.isSafeInteger(num) && num >= 0 ? num : null;
}

function extractYouTubeVideoId(parsed: URL): string | null {
  const host = parsed.hostname.toLowerCase();
  if (host === 'youtu.be') {
    const seg = parsed.pathname.split('/').filter(Boolean)[0] || '';
    return /^[a-zA-Z0-9_-]{6,20}$/.test(seg) ? seg : null;
  }
  const vParam = parsed.searchParams.get('v');
  if (vParam && /^[a-zA-Z0-9_-]{6,20}$/.test(vParam)) {
    return vParam;
  }
  const parts = parsed.pathname.split('/').filter(Boolean);
  if (parts.length >= 2 && ['shorts', 'live', 'embed', 'v'].includes(parts[0])) {
    const candidate = parts[1];
    return /^[a-zA-Z0-9_-]{6,20}$/.test(candidate) ? candidate : null;
  }
  return null;
}

function extractVimeoVideoId(parsed: URL): string | null {
  const parts = parsed.pathname.split('/').filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    if (/^\d{4,15}$/.test(parts[i])) {
      return parts[i];
    }
  }
  return null;
}

function extractDailymotionVideoId(parsed: URL): string | null {
  const host = parsed.hostname.toLowerCase();
  const parts = parsed.pathname.split('/').filter(Boolean);
  if (host === 'dai.ly' && parts[0] && /^[a-zA-Z0-9]{4,20}$/.test(parts[0])) {
    return parts[0];
  }
  const idx = parts.indexOf('video');
  if (idx >= 0 && parts[idx + 1]) {
    const id = parts[idx + 1].split('_')[0];
    return /^[a-zA-Z0-9]{4,20}$/.test(id) ? id : null;
  }
  return null;
}

function extractTikTokVideoId(parsed: URL): string | null {
  const match = parsed.pathname.match(/\/video\/(\d{8,25})/);
  return match ? match[1] : null;
}

async function fetchYouTubeMetrics(
  parsed: URL,
  youtubeApiKey?: string,
): Promise<VideoLinkMetricsResult> {
  const fetchedAt = new Date().toISOString();
  const videoId = extractYouTubeVideoId(parsed);
  if (!videoId) {
    return {
      ok: true,
      url: parsed.toString(),
      normalizedUrl: parsed.toString(),
      platform: 'YouTube',
      videoId: null,
      title: null,
      authorName: null,
      thumbnailUrl: null,
      viewCount: null,
      viewsAvailable: false,
      source: 'youtube_unrecognized_path',
      fetchedAt,
      message: 'YouTube link recognized, but no specific video ID was found (channels/playlists cannot be counted as a single video).',
    };
  }

  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  let title: string | null = null;
  let authorName: string | null = null;
  let thumbnailUrl: string | null = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  let viewCount: number | null = null;
  let source = 'youtube_oembed';

  // 1. Optional YouTube Data API v3 (highest fidelity when configured server-side)
  const cleanKey = (youtubeApiKey || '').trim();
  if (cleanKey) {
    try {
      const apiUrl = `https://www.googleapis.com/youtube/v3/videos?part=statistics,snippet&id=${encodeURIComponent(
        videoId,
      )}&key=${encodeURIComponent(cleanKey)}`;
      const { response } = await fetchAllowlistedWithTimeout(apiUrl, 0, 7000);
      if (response.ok) {
        const data = (await response.json()) as {
          items?: Array<{
            snippet?: {
              title?: string;
              channelTitle?: string;
              thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
            };
            statistics?: { viewCount?: string };
          }>;
        };
        const item = data.items?.[0];
        if (item) {
          title = item.snippet?.title || title;
          authorName = item.snippet?.channelTitle || authorName;
          thumbnailUrl =
            item.snippet?.thumbnails?.high?.url ||
            item.snippet?.thumbnails?.medium?.url ||
            thumbnailUrl;
          viewCount = parseIntStrict(item.statistics?.viewCount);
          if (viewCount !== null) {
            return {
              ok: true,
              url: parsed.toString(),
              normalizedUrl: canonicalUrl,
              platform: 'YouTube',
              videoId,
              title,
              authorName,
              thumbnailUrl,
              viewCount,
              viewsAvailable: true,
              source: 'youtube_data_api_v3',
              fetchedAt,
              message: `Fetched exact YouTube view count (${viewCount.toLocaleString()} views).`,
            };
          }
        }
      }
    } catch {
      // Fall through cleanly to public page + oEmbed check
    }
  }

  // 2. Public YouTube oEmbed for metadata
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`;
    const { response } = await fetchAllowlistedWithTimeout(oembedUrl, 1, 6000);
    if (response.ok) {
      const data = (await response.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
      title = data.title || title;
      authorName = data.author_name || authorName;
      thumbnailUrl = data.thumbnail_url || thumbnailUrl;
    }
  } catch {
    // Non-fatal
  }

  // 3. Public YouTube watch HTML viewCount extraction
  try {
    const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&hl=en`;
    const { response } = await fetchAllowlistedWithTimeout(watchUrl, 2, 7000);
    if (response.ok) {
      const html = await readLimitedText(response);
      const patterns = [
        /"viewCount"\s*:\s*"(\d+)"/,
        /"viewCount"\s*:\s*\{\s*"simpleText"\s*:\s*"([\d,]+)\s+views?"/i,
        /itemprop="interactionCount"\s+content="(\d+)"/i,
        /"originalViewCount"\s*:\s*"(\d+)"/,
      ];
      for (const rx of patterns) {
        const match = html.match(rx);
        const parsedCount = parseIntStrict(match?.[1]);
        if (parsedCount !== null) {
          viewCount = parsedCount;
          source = 'youtube_public_page';
          break;
        }
      }
      if (!title) {
        const ogTitle = html.match(/<meta property="og:title" content="([^"]+)"/i);
        if (ogTitle?.[1]) title = ogTitle[1];
      }
    }
  } catch {
    // Ignore HTML timeout if oEmbed succeeded
  }

  return {
    ok: true,
    url: parsed.toString(),
    normalizedUrl: canonicalUrl,
    platform: 'YouTube',
    videoId,
    title,
    authorName,
    thumbnailUrl,
    viewCount,
    viewsAvailable: viewCount !== null,
    source,
    fetchedAt,
    message:
      viewCount !== null
        ? `Fetched public YouTube view count (${viewCount.toLocaleString()} views).`
        : 'YouTube metadata loaded, but public view count was unavailable right now (you can set YOUTUBE_API_KEY on the server or enter views manually).',
  };
}

async function fetchVimeoMetrics(parsed: URL): Promise<VideoLinkMetricsResult> {
  const fetchedAt = new Date().toISOString();
  const videoId = extractVimeoVideoId(parsed);
  if (!videoId) {
    return {
      ok: true,
      url: parsed.toString(),
      normalizedUrl: parsed.toString(),
      platform: 'Vimeo',
      videoId: null,
      title: null,
      authorName: null,
      thumbnailUrl: null,
      viewCount: null,
      viewsAvailable: false,
      source: 'vimeo_unrecognized_path',
      fetchedAt,
      message: 'Vimeo URL recognized, but no numeric video ID was found.',
    };
  }

  let title: string | null = null;
  let authorName: string | null = null;
  let thumbnailUrl: string | null = null;
  let viewCount: number | null = null;

  try {
    const v2Url = `https://vimeo.com/api/v2/video/${videoId}.json`;
    const { response } = await fetchAllowlistedWithTimeout(v2Url, 1, 6000);
    if (response.ok) {
      const items = (await response.json()) as Array<{
        title?: string;
        user_name?: string;
        thumbnail_large?: string;
        stats_number_of_plays?: number;
      }>;
      const item = items?.[0];
      if (item) {
        title = item.title || null;
        authorName = item.user_name || null;
        thumbnailUrl = item.thumbnail_large || null;
        if (typeof item.stats_number_of_plays === 'number' && Number.isFinite(item.stats_number_of_plays)) {
          viewCount = Math.max(0, Math.round(item.stats_number_of_plays));
        }
      }
    }
  } catch {
    // Fallback to oEmbed below
  }

  if (!title) {
    try {
      const oembedUrl = `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(
        `https://vimeo.com/${videoId}`,
      )}`;
      const { response } = await fetchAllowlistedWithTimeout(oembedUrl, 1, 6000);
      if (response.ok) {
        const data = (await response.json()) as {
          title?: string;
          author_name?: string;
          thumbnail_url?: string;
        };
        title = data.title || null;
        authorName = data.author_name || null;
        thumbnailUrl = data.thumbnail_url || null;
      }
    } catch {
      // Non-fatal
    }
  }

  return {
    ok: true,
    url: parsed.toString(),
    normalizedUrl: `https://vimeo.com/${videoId}`,
    platform: 'Vimeo',
    videoId,
    title,
    authorName,
    thumbnailUrl,
    viewCount,
    viewsAvailable: viewCount !== null,
    source: viewCount !== null ? 'vimeo_public_api' : 'vimeo_oembed',
    fetchedAt,
    message:
      viewCount !== null
        ? `Fetched public Vimeo play count (${viewCount.toLocaleString()} plays).`
        : 'Vimeo metadata loaded, but this video restricts public play count stats.',
  };
}

async function fetchDailymotionMetrics(parsed: URL): Promise<VideoLinkMetricsResult> {
  const fetchedAt = new Date().toISOString();
  const videoId = extractDailymotionVideoId(parsed);
  if (!videoId) {
    return {
      ok: true,
      url: parsed.toString(),
      normalizedUrl: parsed.toString(),
      platform: 'Dailymotion',
      videoId: null,
      title: null,
      authorName: null,
      thumbnailUrl: null,
      viewCount: null,
      viewsAvailable: false,
      source: 'dailymotion_unrecognized_path',
      fetchedAt,
      message: 'Dailymotion link recognized, but no video ID was found.',
    };
  }

  let title: string | null = null;
  let authorName: string | null = null;
  let thumbnailUrl: string | null = null;
  let viewCount: number | null = null;

  try {
    const apiUrl = `https://api.dailymotion.com/video/${encodeURIComponent(
      videoId,
    )}?fields=id,title,owner.screenname,thumbnail_480_url,views_total`;
    const { response } = await fetchAllowlistedWithTimeout(apiUrl, 1, 6000);
    if (response.ok) {
      const data = (await response.json()) as {
        title?: string;
        'owner.screenname'?: string;
        thumbnail_480_url?: string;
        views_total?: number;
      };
      title = data.title || null;
      authorName = data['owner.screenname'] || null;
      thumbnailUrl = data.thumbnail_480_url || null;
      if (typeof data.views_total === 'number' && Number.isFinite(data.views_total)) {
        viewCount = Math.max(0, Math.round(data.views_total));
      }
    }
  } catch {
    // Non-fatal
  }

  return {
    ok: true,
    url: parsed.toString(),
    normalizedUrl: `https://www.dailymotion.com/video/${videoId}`,
    platform: 'Dailymotion',
    videoId,
    title,
    authorName,
    thumbnailUrl,
    viewCount,
    viewsAvailable: viewCount !== null,
    source: 'dailymotion_api',
    fetchedAt,
    message:
      viewCount !== null
        ? `Fetched public Dailymotion view count (${viewCount.toLocaleString()} views).`
        : 'Unable to fetch Dailymotion view count for this link.',
  };
}

async function fetchTikTokMetrics(parsed: URL): Promise<VideoLinkMetricsResult> {
  const fetchedAt = new Date().toISOString();
  let finalUrl = parsed.toString();
  let title: string | null = null;
  let authorName: string | null = null;
  let thumbnailUrl: string | null = null;
  let viewCount: number | null = null;

  try {
    const { response, finalUrl: resolved } = await fetchAllowlistedWithTimeout(parsed.toString(), 3, 7000);
    finalUrl = resolved;
    if (response.ok) {
      const html = await readLimitedText(response);
      const playMatch =
        html.match(/"playCount"\s*:\s*(\d+)/) ||
        html.match(/"playCount"\s*:\s*"(\d+)"/);
      viewCount = parseIntStrict(playMatch?.[1]);
    }
  } catch {
    // TikTok short URLs or HTML may challenge automated clients
  }

  const resolvedParsed = validateAllowlistedVideoUrl(finalUrl);
  const videoId = extractTikTokVideoId(resolvedParsed);

  try {
    const oembedUrl = `https://www.tiktok.com/oembed?url=${encodeURIComponent(finalUrl)}`;
    const { response } = await fetchAllowlistedWithTimeout(oembedUrl, 1, 6000);
    if (response.ok) {
      const data = (await response.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
      title = data.title || title;
      authorName = data.author_name || authorName;
      thumbnailUrl = data.thumbnail_url || thumbnailUrl;
    }
  } catch {
    // Non-fatal
  }

  return {
    ok: true,
    url: parsed.toString(),
    normalizedUrl: finalUrl,
    platform: 'TikTok',
    videoId,
    title,
    authorName,
    thumbnailUrl,
    viewCount,
    viewsAvailable: viewCount !== null,
    source: viewCount !== null ? 'tiktok_public_page' : 'tiktok_oembed',
    fetchedAt,
    message:
      viewCount !== null
        ? `Fetched TikTok play count (${viewCount.toLocaleString()} plays).`
        : 'TikTok metadata loaded, but TikTok blocks public live view-count scraping without official Research API access. Enter the verified count manually or use a YouTube/Vimeo/Dailymotion link for auto-sync.',
  };
}

async function fetchSoundCloudMetrics(parsed: URL): Promise<VideoLinkMetricsResult> {
  const fetchedAt = new Date().toISOString();
  let title: string | null = null;
  let authorName: string | null = null;
  let thumbnailUrl: string | null = null;
  let viewCount: number | null = null;

  try {
    const oembedUrl = `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(parsed.toString())}`;
    const { response } = await fetchAllowlistedWithTimeout(oembedUrl, 1, 6000);
    if (response.ok) {
      const data = (await response.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
      title = data.title || null;
      authorName = data.author_name || null;
      thumbnailUrl = data.thumbnail_url || null;
    }
  } catch {
    // Non-fatal
  }

  try {
    const { response } = await fetchAllowlistedWithTimeout(parsed.toString(), 2, 7000);
    if (response.ok) {
      const html = await readLimitedText(response);
      const match = html.match(/"playback_count"\s*:\s*(\d+)/);
      viewCount = parseIntStrict(match?.[1]);
    }
  } catch {
    // Non-fatal
  }

  return {
    ok: true,
    url: parsed.toString(),
    normalizedUrl: parsed.toString(),
    platform: 'SoundCloud',
    videoId: null,
    title,
    authorName,
    thumbnailUrl,
    viewCount,
    viewsAvailable: viewCount !== null,
    source: viewCount !== null ? 'soundcloud_public_page' : 'soundcloud_oembed',
    fetchedAt,
    message:
      viewCount !== null
        ? `Fetched SoundCloud playback count (${viewCount.toLocaleString()} plays).`
        : 'SoundCloud track details loaded; public play count was not exposed on the page.',
  };
}

export async function fetchVideoLinkMetrics(
  rawUrl: string,
  youtubeApiKey?: string,
): Promise<VideoLinkMetricsResult> {
  const parsed = validateAllowlistedVideoUrl(rawUrl);
  const platform = detectPlatformFromHost(parsed.hostname);

  if (platform === 'YouTube') {
    return fetchYouTubeMetrics(parsed, youtubeApiKey);
  }
  if (platform === 'Vimeo') {
    return fetchVimeoMetrics(parsed);
  }
  if (platform === 'Dailymotion') {
    return fetchDailymotionMetrics(parsed);
  }
  if (platform === 'TikTok') {
    return fetchTikTokMetrics(parsed);
  }
  if (platform === 'SoundCloud') {
    return fetchSoundCloudMetrics(parsed);
  }

  return {
    ok: true,
    url: parsed.toString(),
    normalizedUrl: parsed.toString(),
    platform,
    videoId: null,
    title: null,
    authorName: null,
    thumbnailUrl: null,
    viewCount: null,
    viewsAvailable: false,
    source: 'platform_api_restricted',
    fetchedAt: new Date().toISOString(),
    message: `${platform} restricts public view-count scraping without official platform API credentials. You can set or update the verified view count manually on this record.`,
  };
}
