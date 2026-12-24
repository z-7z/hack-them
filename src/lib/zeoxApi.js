import { supabase, isSupabaseConfigured } from './supabase.js';
import { fetchWithFallback } from './apiFallback.js';
import { dbToStrengthLabel, planInfoFor, strengthToDb } from '../dashboard/data.js';

// طبقة البيانات الحقيقية لـ Zeox فوق Supabase.
// المفتاح المستخدم هنا هو مفتاح anon/publishable العام فقط —
// البيانات محمية بـ Row Level Security لكل مستخدم.

const UPLOADS_BUCKET = 'user-uploads';
const OUTPUTS_BUCKET = 'protected-outputs';

function requireClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not connected yet.');
  }
  return supabase;
}

const deriveOutputName = (name = '') => name.replace(/(\.[^.]+)$/, '.zeox$1');

export function mapFileRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.original_name || 'Untitled file',
    outputName: row.output_name || deriveOutputName(row.original_name || ''),
    language: row.language || 'luau',
    strength: dbToStrengthLabel(row.strength),
    status: row.status || 'queued',
    sizeBytes: Number(row.input_size_bytes || 0),
    outputSizeBytes: row.output_size_bytes == null ? null : Number(row.output_size_bytes),
    protectedAt: row.created_at,
    completedAt: row.completed_at || null,
    inputPath: row.input_path || null,
    outputPath: row.output_path || null,
    errorMessage: row.error_message || null,
    options: row.options || {},
  };
}

export async function fetchUserFiles(userId) {
  const client = requireClient();
  const { data, error } = await client
    .from('protected_files')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(mapFileRow);
}

export async function fetchUserSettings(userId) {
  const client = requireClient();
  const { data, error } = await client
    .from('user_settings')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    defaultLanguage: ['lua','fivem','luajit'].includes(data.default_language) ? data.default_language : 'luau',
    defaultStrength: dbToStrengthLabel(data.default_strength),
    theme: data.theme === 'dark' || data.theme === 'light' ? data.theme : null,
    notifications: data.notifications !== false,
    confirmDelete: data.confirm_delete !== false,
    autoDownload: Boolean(data.auto_download),
    emailReports: Boolean(data.email_reports),
    updatedAt: data.updated_at || null,
  };
}

export async function saveUserSettings(userId, ui) {
  const client = requireClient();
  const row = {
    user_id: userId,
    default_language: ['lua','fivem','luajit'].includes(ui.defaultLanguage) ? ui.defaultLanguage : 'luau',
    default_strength: strengthToDb(ui.defaultStrength),
    theme: ui.theme === 'dark' || ui.theme === 'light' ? ui.theme : null,
    notifications: ui.notifications !== false,
    confirm_delete: ui.confirmDelete !== false,
    auto_download: Boolean(ui.autoDownload),
    email_reports: Boolean(ui.emailReports),
    updated_at: new Date().toISOString(),
  };
  const { error } = await client.from('user_settings').upsert(row, { onConflict: 'user_id' });
  if (error) throw error;
  if (ui.displayName) {
    const { error: profileError } = await client
      .from('profiles')
      .update({ username: ui.displayName })
      .eq('id', userId);
    if (profileError) throw profileError;
  }
}

/* ================= Protection engine (Zeox-Api) =================
   الربط الحقيقي: POST /api/v1/{luau|lua|luajit|fivem} على api.zeox.xyz
   أولًا، وعند فشل الاتصال أو 5xx تُجرَّب نسخة Railway الاحتياطية تلقائيًا
   (نفس منطق Zeno). المصادقة بتوكن جلسة Supabase الحالي فقط — الخادم
   يتحقق منه، ولا يوجد أي ZEOX_API_KEY في المتصفح أبدًا. */

const PROTECTION_PRIMARY_BASE = (
  import.meta.env.VITE_ZEOX_API_URL || 'https://api.zeox.xyz'
).replace(/\/+$/, '');
const PROTECTION_FALLBACK_BASE = (
  import.meta.env.VITE_ZEOX_API_FALLBACK_URL ||
  'https://zeox-api-production.up.railway.app'
).replace(/\/+$/, '');
const PROTECTION_API_BASES = [
  ...new Set([PROTECTION_PRIMARY_BASE, PROTECTION_FALLBACK_BASE]),
];
const PROTECTION_LANGUAGES = ['luau', 'lua', 'luajit', 'fivem'];
const PROTECTION_TIMEOUT_MS = 180_000;

export class ProtectionError extends Error {
  constructor(message, { code = null, status = null, fileId = null } = {}) {
    super(message);
    this.name = 'ProtectionError';
    this.code = code;
    this.status = status;
    this.fileId = fileId;
  }
}

async function sessionAccessToken(client) {
  try {
    const { data } = await client.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
}

async function callProtectionEngine({ language, code, strength, options, filename, token }) {
  if (!PROTECTION_LANGUAGES.includes(language)) {
    throw new ProtectionError(`Unsupported language "${language}".`, {
      code: 'INVALID_LANGUAGE',
    });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROTECTION_TIMEOUT_MS);
  let response;
  try {
    response = await fetchWithFallback(
      fetch,
      PROTECTION_API_BASES,
      `/api/v1/${language}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'Idempotency-Key':
            globalThis.crypto?.randomUUID?.() ||
            `protect-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        },
        body: JSON.stringify({ code, strength, options: options || {}, filename }),
        signal: controller.signal,
      },
    );
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new ProtectionError(
        'The protection engine took too long and the request timed out. Try again, or use a lower strength for very large files.',
        { code: 'TIMEOUT' },
      );
    }
    throw new ProtectionError(
      'Could not reach the protection engine (api.zeox.xyz or the backup API). Check your connection and retry.',
      { code: 'NETWORK_ERROR' },
    );
  } finally {
    clearTimeout(timer);
  }

  const text = await response.text().catch(() => '');
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    const serverMessage =
      data?.error?.message ||
      (typeof data?.error === 'string' ? data.error : null) ||
      data?.message ||
      null;
    const code = data?.error?.code || data?.code || null;
    if (response.status === 401 || response.status === 403) {
      throw new ProtectionError(
        'The engine rejected your session. Sign out, sign in again, then retry.',
        { code: code || 'UNAUTHORIZED', status: response.status },
      );
    }
    if (response.status === 429) {
      throw new ProtectionError(
        'Too many protection requests right now. Wait a minute and retry.',
        { code: code || 'RATE_LIMITED', status: response.status },
      );
    }
    if (response.status === 503) {
      throw new ProtectionError(
        serverMessage || 'All protection slots are busy. Retry shortly.',
        { code: code || 'BUSY', status: response.status },
      );
    }
    throw new ProtectionError(
      serverMessage ||
        `Protection failed on the engine (HTTP ${response.status}). Retry, and check the language matches your runtime.`,
      { code, status: response.status },
    );
  }
  const output = typeof data?.output === 'string' ? data.output : '';
  if (!output) {
    throw new ProtectionError(
      'The engine returned an empty output, so nothing was saved. Retry.',
      { code: 'EMPTY_OUTPUT', status: response.status },
    );
  }
  return data;
}

async function updateFileRow(client, userId, fileId, patch) {
  const { error } = await client
    .from('protected_files')
    .update(patch)
    .eq('id', fileId)
    .eq('user_id', userId);
  return error || null;
}

/**
 * حماية حقيقية من الطرف إلى الطرف:
 *   uploading  — رفع الأصل للمخزن الخاص + إدراج الصف (queued لحظيًا فقط)
 *   protecting — الصف processing واستدعاء محرك Zeox-Api فعليًا
 *   done       — الناتج محفوظ في protected-outputs والصف protected
 *   failed     — الصف failed مع رسالة صادقة، والإعادة على نفس الصف
 * onProgress(stage) يُستدعى عند كل انتقال حقيقي. لا Queued أبدي:
 * إما نتيجة، أو فشل مع Retry.
 * existing: صف سابق (من Latest) لإعادة المحاولة دون صف/عدّ شهري جديد.
 */
export async function protectFile({
  user,
  plan,
  file,
  language,
  strength,
  options,
  onProgress,
  existing = null,
}) {
  const client = requireClient();
  const progress = (stage) => {
    try {
      onProgress?.(stage);
    } catch {
      /* تجاهل أخطاء الواجهة */
    }
  };

  // جلسة صالحة قبل أي رفع: بلا توكن سيرفض المحرك، فلا نترك صفًا عالقًا
  const token = await sessionAccessToken(client);
  if (!token) {
    progress('failed');
    throw new ProtectionError(
      'Your session has expired. Sign in again, then retry protection.',
      { code: 'NO_SESSION', fileId: existing?.id || null },
    );
  }

  let fileId = existing?.id || null;
  let inputPath = existing?.inputPath || null;
  const outputName = existing?.outputName || deriveOutputName(file.name);
  let row = existing || null;

  try {
    if (!existing) {
      const limits = planInfoFor(plan);
      const maxBytes = limits.maxFileMb * 1024 * 1024;
      if (file.size > maxBytes) {
        throw new ProtectionError(
          `"${file.name}" is over the ${limits.maxFileMb} MB limit on your ${limits.name} plan.`,
          { code: 'FILE_TOO_LARGE' },
        );
      }
      const monthStart = new Date();
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);
      const { count, error: countError } = await client
        .from('protected_files')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .gte('created_at', monthStart.toISOString());
      if (countError) throw countError;
      if ((count || 0) >= limits.monthlyLimit) {
        throw new ProtectionError(
          `Monthly limit reached (${limits.monthlyLimit} files on ${limits.name}). Upgrade your plan to protect more files this month.`,
          { code: 'MONTHLY_LIMIT' },
        );
      }

      progress('uploading');
      fileId = crypto.randomUUID();
      inputPath = `${user.id}/${fileId}/${file.name}`;
      const { error: uploadError } = await client.storage
        .from(UPLOADS_BUCKET)
        .upload(inputPath, file, { upsert: false });
      if (uploadError) {
        throw new ProtectionError(`Upload failed: ${uploadError.message}`, {
          code: 'UPLOAD_FAILED',
        });
      }
      const { data, error } = await client
        .from('protected_files')
        .insert({
          id: fileId,
          user_id: user.id,
          original_name: file.name,
          output_name: outputName,
          language,
          strength: strengthToDb(strength),
          options: options || {},
          // queued لحظية فقط: تُقلب processing فورًا قبل إرسال المحرك
          status: 'queued',
          input_size_bytes: file.size,
          output_size_bytes: null,
          input_path: inputPath,
          output_path: null,
          error_message: null,
        })
        .select()
        .single();
      if (error) {
        await client.storage.from(UPLOADS_BUCKET).remove([inputPath]).catch(() => {});
        throw new ProtectionError(`Could not start protection: ${error.message}`, {
          code: 'INSERT_FAILED',
        });
      }
      row = mapFileRow(data);
    }

    // من هنا المحرك يعمل فعلًا — لا انتظار في طابور وهمي
    await updateFileRow(client, user.id, fileId, {
      status: 'processing',
      error_message: null,
      language,
      strength: strengthToDb(strength),
      options: options || {},
    });
    progress('protecting');

    const code = await file.text();
    if (!code.trim()) {
      throw new ProtectionError(`"${file.name}" is empty — nothing to protect.`, {
        code: 'EMPTY_FILE',
        fileId,
      });
    }
    const result = await callProtectionEngine({
      language,
      code,
      strength,
      options,
      filename: file.name,
      token,
    });

    // حفظ الناتج فعليًا ليظهر في Latest قابلًا للتنزيل
    const outputBlob = new Blob([result.output], {
      type: 'text/plain;charset=utf-8',
    });
    const outputPath = `${user.id}/${fileId}/${outputName}`;
    let savedToLatest = true;
    let warning = null;
    const { error: outputUploadError } = await client.storage
      .from(OUTPUTS_BUCKET)
      .upload(outputPath, outputBlob, {
        upsert: true,
        contentType: 'text/plain;charset=utf-8',
      });
    if (outputUploadError) {
      savedToLatest = false;
      warning = `Protected, but saving to Latest failed (${outputUploadError.message}). Download the result now.`;
    }
    const rowError = await updateFileRow(client, user.id, fileId, {
      status: savedToLatest ? 'protected' : 'failed',
      output_path: savedToLatest ? outputPath : null,
      output_name: outputName,
      output_size_bytes: outputBlob.size,
      error_message: warning,
      completed_at: new Date().toISOString(),
    });
    if (rowError && savedToLatest) {
      savedToLatest = false;
      warning = `Protected, but updating Latest failed (${rowError.message}). Download the result now.`;
    }

    progress('done');
    return {
      ...(row || {}),
      id: fileId,
      userId: user.id,
      name: file.name,
      outputName,
      language,
      strength,
      status: 'protected',
      sizeBytes: file.size,
      outputSizeBytes: outputBlob.size,
      inputPath,
      outputPath: savedToLatest ? outputPath : null,
      errorMessage: warning,
      options: options || {},
      outputText: result.output,
      savedToLatest,
      warning,
      engine: {
        preset: result.preset || null,
        compileVerified: result.compileVerified ?? null,
        durationMs: result.durationMs ?? null,
      },
    };
  } catch (error) {
    progress('failed');
    const failure =
      error instanceof ProtectionError
        ? error
        : new ProtectionError(error?.message || 'Protection failed. Please retry.', {
            fileId,
          });
    if (!failure.fileId) failure.fileId = fileId;
    // فشل صادق على نفس الصف بدل Queued الأبدي — Retry يعيد على الصف نفسه
    if (fileId) {
      await updateFileRow(client, user.id, fileId, {
        status: 'failed',
        error_message: failure.message,
        completed_at: new Date().toISOString(),
      }).catch(() => {});
    }
    throw failure;
  }
}

// اسم قديم محفوظ للتوافق — الآن يشغّل المحرك فعليًا لا يكتفي بالطابور
export const uploadProtection = protectFile;

/**
 * إعادة محاولة صف موجود في Latest (failed أو queued عالق من قبل الربط):
 * يُنزَّل الأصل من المخزن الخاص ويُعاد تشغيل المحرك على الصف نفسه.
 */
export async function retryProtection({ user, plan, file: row, onProgress }) {
  const client = requireClient();
  if (!row?.inputPath) {
    throw new ProtectionError(
      `The original upload for "${row?.name || 'this file'}" is no longer stored. Upload it again in Protection.`,
      { code: 'NO_INPUT', fileId: row?.id || null },
    );
  }
  onProgress?.('uploading');
  const { data: blob, error } = await client.storage
    .from(UPLOADS_BUCKET)
    .download(row.inputPath);
  if (error || !blob) {
    onProgress?.('failed');
    throw new ProtectionError(
      `Could not read the stored original: ${error?.message || 'not found'}. Upload it again in Protection.`,
      { code: 'INPUT_DOWNLOAD_FAILED', fileId: row.id },
    );
  }
  const file = new File([blob], row.name, { type: 'text/plain' });
  return protectFile({
    user,
    plan,
    file,
    language: row.language,
    strength: row.strength,
    options: row.options || {},
    onProgress,
    existing: row,
  });
}

export async function deleteUserFile(file) {
  const client = requireClient();
  if (file.inputPath) {
    await client.storage.from(UPLOADS_BUCKET).remove([file.inputPath]).catch(() => {});
  }
  if (file.outputPath) {
    await client.storage.from(OUTPUTS_BUCKET).remove([file.outputPath]).catch(() => {});
  }
  const { error } = await client
    .from('protected_files')
    .delete()
    .eq('id', file.id)
    .eq('user_id', file.userId);
  if (error) throw error;
}

// رابط تنزيل موقّع قصير العمر (60 ثانية) — لا روابط عامة أبدًا
export async function getProtectedDownloadUrl(file) {
  const client = requireClient();
  if (!file?.outputPath) return null;
  const { data, error } = await client.storage
    .from(OUTPUTS_BUCKET)
    .createSignedUrl(file.outputPath, 60, { download: file.outputName || true });
  if (error) throw error;
  return data.signedUrl;
}

export function mapApiKeyRow(row) {
  return {
    id: row.id,
    name: row.name || 'Untitled key',
    prefix: row.key_prefix || 'zx_••••••••',
    created: (row.created_at || '').slice(0, 10),
    lastUsedAt: row.last_used_at || null,
    revokedAt: row.revoked_at || null,
  };
}

export async function fetchApiKeys(userId) {
  const client = requireClient();
  const { data, error } = await client
    .from('api_keys')
    .select('id, name, key_prefix, last_used_at, created_at, revoked_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(mapApiKeyRow);
}

const toHex = (bytes) =>
  [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');

/**
 * يولّد مفتاحًا خامًا يُعرض مرة واحدة فقط، ويحفظ هاش SHA-256 مع البادئة.
 * المفتاح الخام نفسه لا يُخزّن في القاعدة أبدًا.
 */
export async function createApiKey(userId, name) {
  const client = requireClient();
  const randomBytes = new Uint8Array(24);
  crypto.getRandomValues(randomBytes);
  const rawKey = `zx_live_${toHex(randomBytes)}`;
  const hashBuffer = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(rawKey),
  );
  const keyHash = toHex(new Uint8Array(hashBuffer));
  const keyPrefix = `${rawKey.slice(0, 12)}••••••••${rawKey.slice(-4)}`;
  const { data, error } = await client
    .from('api_keys')
    .insert({ user_id: userId, name, key_hash: keyHash, key_prefix: keyPrefix })
    .select('id, name, key_prefix, last_used_at, created_at, revoked_at')
    .single();
  if (error) throw error;
  return { rawKey, key: mapApiKeyRow(data) };
}

export async function revokeApiKey(id) {
  const client = requireClient();
  const { data, error } = await client
    .from('api_keys')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', id)
    .select('id, name, key_prefix, last_used_at, created_at, revoked_at')
    .single();
  if (error) throw error;
  return mapApiKeyRow(data);
}

export async function deleteApiKey(id) {
  const client = requireClient();
  const { error } = await client.from('api_keys').delete().eq('id', id);
  if (error) throw error;
}

export function mapTicketRow(row) {
  return {
    id: row.id,
    subject: row.subject,
    message: row.message,
    status: row.status || 'open',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function fetchSupportTickets(userId) {
  const client = requireClient();
  const { data, error } = await client
    .from('support_tickets')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(mapTicketRow);
}

export async function createSupportTicket(userId, subject, message) {
  const client = requireClient();
  const { data, error } = await client
    .from('support_tickets')
    .insert({ user_id: userId, subject, message })
    .select()
    .single();
  if (error) throw error;
  return mapTicketRow(data);
}
