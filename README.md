# Website

صفحة هبوط React + Vite: بطاقة بيضاء على خلفية رمادية فاتحة، عنوان بسطرين
بخطي **Italiana** (السطر الرمادي) و**Prata** (السطر الأسود) — مستضافة ذاتيًا
عبر Fontsource — وخلفية Pixel / Dither متحركة مرسومة بـ Canvas:
شبكة مربعات سوداء ورمادية بموجات متداخلة تتكثف عند الجوانب
والأسفل وتخف قرب المنتصف، مع تموّج خفيف حول مؤشر الفأرة ودعم
`prefers-reduced-motion`.

## التشغيل

```bash
npm install
npm run dev      # تطوير
npm run build    # بناء إنتاجي في dist/
npm run preview  # معاينة البناء
```

## تعديل النصوص والهوية

كل النصوص (الاسم، الروابط، العنوان، زر CTA، الشعارات) في مكان واحد:
`src/content.js`.

## ربط Supabase لاحقًا

الموقع يعمل حاليًا بدون قاعدة بيانات. عند تجهيز Supabase:

1. انسخ `.env.example` إلى `.env`.
2. ضع قيم مشروعك من لوحة Supabase (Project Settings → API):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. استخدم العميل الجاهز في `src/lib/supabase.js`:

   ```js
   import { supabase, isSupabaseConfigured } from './lib/supabase.js';

   if (isSupabaseConfigured) {
     const { data, error } = await supabase.from('your_table').select('*');
   }
   ```

   إذا لم تُضبط المتغيرات يبقى `supabase` بقيمة `null` ولا ينكسر التشغيل.

> لا تضع مفاتيح سرية (service role) في `.env` الخاص بالواجهة أبدًا —
> مفتاح `anon` فقط، مع تفعيل Row Level Security على الجداول.
