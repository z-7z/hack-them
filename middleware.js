// Discord embed + entry-IP capture for shared verification links.
//
// Discord crawlers cannot run the hash-routed SPA, so /verify/<token>
// is answered here with per-link Open Graph tags (title/description/
// image from the link's saved style, incl. embed_* overrides) while
// real browsers are redirected into the SPA at /#/verify/<token>.
// The visitor IP seen by the edge (cf-connecting-ip / x-forwarded-for)
// is recorded server-side via record_link_visit — it cannot be
// spoofed from the browser console the way a client-fetched IP can.
//
// The Supabase URL + anon (publishable) key are public values (they
// ship in the browser bundle and .env.production); host env vars
// override them when set.

const SUPABASE_URL = (
  process.env.VITE_SUPABASE_URL || 'https://pazecqomkwyhtlsexlkr.supabase.co'
).replace(/\/+$/, '');
const SUPABASE_ANON_KEY =
  process.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_5JsRtGZ8r9pHJnBuqL0AIQ_11QoCIYI';

export const config = { matcher: '/verify/:path*' };

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clientIp(request) {
  const headers = request.headers;
  const cf = headers.get('cf-connecting-ip');
  if (cf && cf.trim()) return cf.trim();
  const first = (headers.get('x-forwarded-for') || '').split(',')[0].trim();
  if (first) return first;
  return (headers.get('x-real-ip') || '').trim();
}

async function rpc(name, body, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default async function middleware(request) {
  const { pathname } = new URL(request.url);
  const match = /^\/verify\/([^/]+)\/?$/.exec(pathname);
  if (!match) {
    return Response.redirect(new URL('/#/', request.url), 302);
  }
  const token = decodeURIComponent(match[1]);
  const appUrl = `/#/verify/${match[1]}`;
  const ip = clientIp(request);
  const [rows] = await Promise.all([
    rpc('get_verify_link', { p_token: token }, 3000),
    ip ? rpc('record_link_visit', { p_token: token, p_ip: ip }, 1500) : Promise.resolve(null),
  ]);
  const link = Array.isArray(rows) ? rows[0] : rows;
  const style = (link && link.style) || {};
  const title =
    style.embed_title || style.title || (link ? `Verify for ${link.server_name}` : 'Verify');
  const description =
    style.embed_description || style.description || 'Open to complete your verification.';
  const image = style.embed_image_url || style.logo_url || '';
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(title)}</title>
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
${image ? `<meta property="og:image" content="${esc(image)}" />` : ''}
<meta property="og:type" content="website" />
<meta name="theme-color" content="#141416" />
<script>location.replace(${JSON.stringify(appUrl)});</script>
</head>
<body>
<p>Redirecting to verification… <a href="${esc(appUrl)}">Continue</a></p>
</body>
</html>`;
  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}
