import { createClient } from '@supabase/supabase-js';

// عميل Supabase اختياري: إذا لم تُضبط المتغيرات في .env يبقى null
// ويعمل الموقع بشكل طبيعي بدون قاعدة بيانات.
// لاحقًا: انسخ .env.example إلى .env وضع VITE_SUPABASE_URL وVITE_SUPABASE_ANON_KEY.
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
