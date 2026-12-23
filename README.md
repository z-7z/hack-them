# Zeox — Obfuscator Files

صفحة هبوط React + Vite لموقع **Zeox Obfuscator Files** (تعتيم وحماية ملفات/سكربتات):
بطاقة على خلفية رمادية فاتحة مع تبديل ثيم داكن/ضوئي (زر شمس/قمر في
الشريط العلوي، يُحفظ الاختيار في `localStorage` ويحترم
`prefers-color-scheme` أول مرة)، عنوان بسطرين
بخطي **Italiana** (السطر الرمادي) و**Prata** (السطر الأسود) — مستضافة ذاتيًا
عبر Fontsource — وخلفية Pixel / Dither متحركة مرسومة بـ Canvas:
شبكة مربعات سوداء/رمادية على الضوئي وبيضاء/رمادية على الداكن بموجات متداخلة تتكثف عند الجوانب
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

كل النصوص (الاسم، الروابط، العنوان، زر CTA، شارة Discord) في مكان واحد:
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

## فكرة الموقع

- لغات التشفير: LuaJIT وLuau وLua وPython وJavaScript (اختيار اللغة
  سيكون داخل الـdashboard لاحقًا، لا في الصفحة الرئيسية).
- زر **Open Dashboard** وزر **Login** في الشريط العلوي واجهة حاليًا:
  الـdashboard وتسجيل الدخول قادمان، دون محرك فعلي أو رفع ملفات بعد.
- شارة **Powered by Discord** في أسفل الصفحة (بيضاء على الضوئي، داكنة
  على الداكن) وزر **Join Discord** في الشريط العلوي، ولوغو Discord
  أحادي اللون: أسود على الضوئي وأبيض على الداكن.
- الدومينات: `zeox.xyz` (الموقع)، `get.zeox.xyz` (التحميل)،
  `api.zeox.xyz` (الـAPI).
