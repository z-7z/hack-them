import { createClient } from '@supabase/supabase-js';

// عميل Supabase اختياري: إذا لم تُضبط المتغيرات في .env يبقى null
// ويعمل الموقع بشكل طبيعي بدون قاعدة بيانات.
// القيم العامة (VITE_SUPABASE_URL + مفتاح publishable) في ملف .env بالمستودع.
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;
export const isSupabaseConfigured = Boolean(supabase);
