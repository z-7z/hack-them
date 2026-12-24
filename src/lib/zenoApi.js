import { supabase } from './supabase.js';
import { fetchWithFallback } from './apiFallback.js';

/* عميل Zeno الحقيقي: الطلبات تذهب إلى api.zeox.xyz/agent/v1/* أولًا،
   وعند فشل الاتصال أو 5xx تُجرَّب النسخة الاحتياطية على Railway تلقائيًا.
   لا يوجد أي مفتاح API في كود الموقع — مفاتيح النماذج على الخادم فقط.
   المصادقة: توكن جلسة Supabase الحالي إن وجد. */

const PRIMARY_BASE = (
  import.meta.env.VITE_ZEOX_API_URL || 'https://api.zeox.xyz'
).replace(/\/+$/, '');
const FALLBACK_BASE = (
  import.meta.env.VITE_ZEOX_API_FALLBACK_URL ||
  'https://zeox-api-production.up.railway.app'
).replace(/\/+$/, '');
const API_BASES = [...new Set([PRIMARY_BASE, FALLBACK_BASE])];

export const ZENO_API_HOST = (() => {
  try {
    return new URL(PRIMARY_BASE).host;
  } catch {
    return PRIMARY_BASE;
  }
})();

export class ZenoApiError extends Error {
  constructor(message, { code = null, status = null } = {}) {
    super(message);
    this.name = 'ZenoApiError';
    this.code = code;
    this.status = status;
  }
}

async function authHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  try {
    const { data } = (await supabase?.auth.getSession()) || {};
    const token = data?.session?.access_token;
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    /* بدون جلسة: الخادم يقرر القبول أو الرفض بصدق */
  }
  return headers;
}

function errorFromBody(data, status) {
  const code =
    data?.code || data?.error?.code || data?.error_code || null;
  const message =
    data?.message ||
    data?.error?.message ||
    (typeof data?.error === 'string' ? data.error : null) ||
    null;
  if (code === 'PROVIDER_NOT_CONFIGURED' || status === 503) {
    return new ZenoApiError(
      `Zeno is not configured on the server yet (${code || 'PROVIDER_NOT_CONFIGURED'}). ` +
        'The API keys on the server still need to be set — no reply was generated.',
      { code: code || 'PROVIDER_NOT_CONFIGURED', status },
    );
  }
  if (status === 401 || status === 403) {
    return new ZenoApiError(
      message ||
        'The server rejected the request (not signed in or not allowed). Sign in and try again.',
      { code: code || 'UNAUTHORIZED', status },
    );
  }
  return new ZenoApiError(
    message || `Zeno server error (HTTP ${status}). No reply was generated.`,
    { code, status },
  );
}

async function post(path, body, { signal, accept } = {}) {
  /* مفتاح واحد للطلب المنطقي كله: لو انتقل للاحتياطي لا يتكرر الخصم */
  const idempotencyKey =
    globalThis.crypto?.randomUUID?.() ||
    `zeno-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  try {
    return await fetchWithFallback(fetch, API_BASES, `/agent/v1${path}`, {
      method: 'POST',
      headers: {
        ...(await authHeaders()),
        ...(accept ? { Accept: accept } : {}),
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new ZenoApiError(
      `Could not reach ${ZENO_API_HOST} or the backup API — no reply was generated.`,
      { code: 'NETWORK_ERROR' },
    );
  }
}

async function postJson(path, body, options) {
  const response = await post(path, body, options);
  const text = await response.text().catch(() => '');
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) throw errorFromBody(data, response.status);
  if (data === null) {
    throw new ZenoApiError(
      `Zeno server returned an unreadable response (HTTP ${response.status}).`,
      { code: 'BAD_RESPONSE', status: response.status },
    );
  }
  return data;
}

export const zenoThinking = (body, options) => postJson('/thinking', body, options);
export const zenoReadFile = (body, options) => postJson('/readfile', body, options);
export const zenoEditFile = (body, options) => postJson('/editfile', body, options);
export const zenoCreateFile = (body, options) => postJson('/createfile', body, options);
export const zenoFetchFile = (body, options) => postJson('/fetchfile', body, options);
export const zenoShell = (body, options) => postJson('/shell', body, options);
export const zenoTests = (body, options) => postJson('/tests', body, options);
export const zenoSearch = (body, options) => postJson('/search', body, options);

/* استخراج نص الرد من أشكال الاستجابة الشائعة */
export function replyTextFrom(data) {
  if (!data) return '';
  if (typeof data === 'string') return data;
  return (
    data.reply ||
    (typeof data.delta === 'string' ? data.delta : '') ||
    data.delta?.content ||
    data.token ||
    data.text ||
    data.content ||
    data.message?.content ||
    (typeof data.message === 'string' ? data.message : '') ||
    data.choices?.[0]?.message?.content ||
    data.choices?.[0]?.delta?.content ||
    data.output ||
    ''
  );
}

/**
 * الرد النهائي: إن دعم الخادم SSE نعرضه متدفقًا كما يصل،
 * وإلا نرجع النص كاملًا دفعة واحدة (والواجهة تعرضه تدريجيًا محليًا).
 * onDelta(chunk) يُستدعى فقط عند تدفق خادمي حقيقي.
 */
export async function zenoChat(body, { signal, onDelta } = {}) {
  const response = await post('/chat', body, {
    signal,
    accept: 'text/event-stream, application/json',
  });
  const contentType = response.headers.get('content-type') || '';

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    throw errorFromBody(data, response.status);
  }

  if (contentType.includes('text/event-stream') && response.body) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let full = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        let chunk = payload;
        try {
          chunk = replyTextFrom(JSON.parse(payload));
        } catch {
          /* نص خام */
        }
        if (chunk) {
          full += chunk;
          onDelta?.(chunk, full);
        }
      }
    }
    if (!full) {
      throw new ZenoApiError('Zeno server streamed an empty reply.', {
        code: 'EMPTY_REPLY',
      });
    }
    return { text: full, streamed: true };
  }

  const text = await response.text().catch(() => '');
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  const reply = replyTextFrom(data) || (data ? '' : text.trim());
  if (!reply) {
    throw new ZenoApiError('Zeno server returned an empty reply.', {
      code: 'EMPTY_REPLY',
      status: response.status,
    });
  }
  return { text: reply, streamed: false, data };
}
