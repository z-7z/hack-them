import { supabase, isSupabaseConfigured } from './supabase.js';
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

/**
 * يرفع الملف الأصلي إلى التخزين الخاص ويدرج صفًا بحالة queued.
 * محرك التشفير (api.zeox.xyz) غير مربوط بعد — الصف يبقى queued بصدق
 * ولا نُظهر نتيجة مزيفة. حدود الخطة تُفرض قبل القبول.
 */
export async function uploadProtection({ user, plan, file, language, strength, options }) {
  const client = requireClient();
  const limits = planInfoFor(plan);
  const maxBytes = limits.maxFileMb * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(
      `"${file.name}" is over the ${limits.maxFileMb} MB limit on your ${limits.name} plan.`,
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
    throw new Error(
      `Monthly limit reached (${limits.monthlyLimit} files on ${limits.name}). Upgrade your plan to protect more files this month.`,
    );
  }

  const fileId = crypto.randomUUID();
  const outputName = deriveOutputName(file.name);
  const inputPath = `${user.id}/${fileId}/${file.name}`;

  const { error: uploadError } = await client.storage
    .from(UPLOADS_BUCKET)
    .upload(inputPath, file, { upsert: false });
  if (uploadError) {
    throw new Error(`Upload failed: ${uploadError.message}`);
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
      status: 'queued',
      input_size_bytes: file.size,
      output_size_bytes: null,
      input_path: inputPath,
      output_path: null,
    })
    .select()
    .single();

  if (error) {
    // تنظيف الملف المرفوع حتى لا يبقى أثر بلا صف مقابل
    await client.storage.from(UPLOADS_BUCKET).remove([inputPath]).catch(() => {});
    throw new Error(`Could not queue protection: ${error.message}`);
  }
  return mapFileRow(data);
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
    .createSignedUrl(file.outputPath, 60);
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
