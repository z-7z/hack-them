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

## الصفحات والمسارات

- `/` — صفحة هبوط غنية قابلة للتمرير: Hero ثم Features واللغات الخمس
  وHow it works ومعاينة Dashboard/Agent وUpdates وFAQ وCTA أخير، بشريط
  علوي لاصق وبطاقات تظهر عند التمرير.
- `/login` — تسجيل الدخول وإنشاء الحساب (Discord OAuth أو بريد/كلمة مرور).
- `/dashboard` — تطبيق Dashboard كامل بأقسام حقيقية (قالب إلى أن تُربط
  قاعدة البيانات)، ولكل قسم مساره: `/dashboard/settings`،
  `/dashboard/protection`، `/dashboard/latest`، `/dashboard/updates`،
  `/dashboard/about`، `/dashboard/docs`، `/dashboard/agent`،
  `/dashboard/api-keys`، `/dashboard/billing`، `/dashboard/support`.
  التنقّل بين الصفحات والأقسام بأنميشن انتقال ناعم (fade/slide/scale)
  يحترم `prefers-reduced-motion`.

التوجيه بالمسار الحقيقي (History API) دون مكتبة. عند النشر يجب أن يدعم
المضيف **SPA fallback** (إعادة كتابة كل المسارات إلى `index.html`) حتى
يعمل فتح `zeox.xyz/login` مباشرة؛ الإعداد جاهز لـ Vercel في
`vercel.json` ولـ Netlify/Cloudflare Pages في `public/_redirects`،
وعلى مضيف آخر فعّل ما يعادلها.

## تفعيل تسجيل الدخول (Supabase Auth)

صفحة `/login` مربوطة بـ Supabase Auth (بريد/كلمة مرور + Discord)،
و`/dashboard` محمية: بدون جلسة يُحوَّل الزائر إلى `/login`، وبعد الدخول
يُوجَّه إلى `/dashboard`، وتسجيل الخروج ينهي الجلسة ويرجع إلى `/`.
الشريط الجانبي يعرض اسم المستخدم وصورته وخطة من جدول `profiles`.

ما تم ضبطه في مشروع Supabase (`zeox-leaderboard`):

1. **Providers:** Email مفعّل، وDiscord مفعّل أصلًا (Client ID/Secret
   مضبوطان في Supabase). تأكد في
   [Discord Developer Portal](https://discord.com/developers/applications)
   أن OAuth2 → Redirects يحتوي:
   `https://pazecqomkwyhtlsexlkr.supabase.co/auth/v1/callback`
2. **URL Configuration:** Site URL = `https://zeox.xyz`، وRedirect URLs
   تشمل `https://zeox.xyz/dashboard` و`https://zeox.xyz/login` و
   `http://localhost:5173/dashboard` و`http://localhost:5173/login`
   (إضافة لروابط سابقة محفوظة).
3. **الجداول:** `profiles` و`protected_files` و`api_keys` مع RLS
   وسياسات ملكية (`auth.uid()`)، وTrigger ينشئ بروفايلًا تلقائيًا عند
   التسجيل — انظر `supabase/migrations/20261223194956_website_auth_tables.sql`.
4. **متغيرات البيئة في ملف `.env`:** القيم موضوعة في ملف `.env` المرفوع
   مع المستودع حتى يقرأها Vite/Vercel وقت البناء تلقائيًا — لا حاجة
   لإضافتها كـVariables في لوحة Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (المفتاح العام publishable فقط)

   ⚠️ `.env` صار داخل GitHub، لذلك ممنوع منعًا باتًا وضع
   `service_role` أو أي مفتاح سري فيه — المفتاح العام آمن لأنه مصمم
   للنشر داخل حزمة المتصفح أصلًا، مع حماية البيانات بـRLS.

> لا تضع مفاتيح سرية (service role) في متغيرات الواجهة أبدًا —
> مفتاح `anon` فقط، مع تفعيل Row Level Security على الجداول.

## الـDashboard: ما يعمل محليًا وما هو قالب

الشريط الجانبي بالترتيب: Dashboard، Settings — فاصل — Protection،
Latest، Updates — فاصل — About Us، Docs، Agent — فاصل — API Keys،
Billing، Support (الأخيرة مقترحة). على الجوال قائمة منزلقة بزر همبرغر.

- **يعمل مع Supabase فعليًا (لكل مستخدم على حدة):** الإحصائيات وLatest
  من جدول `protected_files`، وSettings من `user_settings` (مع اسم/
  صورة/خطة من `profiles`، و`localStorage` كاش فوري للثيم فقط)،
  وProtection يرفع الملف الأصلي إلى Storage الخاص `user-uploads`
  ويدرج صفًا بحالة `queued` بعد فرض حدود الخطة، والحذف يزيل الصف
  وملفاته المخزنة، والتنزيل برابط موقّع قصير (60 ثانية) من
  `protected-outputs`، ومفاتيح API حقيقية (تُعرض مرة واحدة وتُحفظ
  هاشًا فقط)، وتذاكر Support تُحفظ في `support_tickets`. كل
  الجداول والـBuckets خاصة مع Row Level Security.
- **ما زال قالبًا:** محرك التشفير نفسه غير مربوط بعد (الصفوف تبقى
  `queued` بصدق حتى يعمل `api.zeox.xyz`)، ردود Agent محلية موسومة
  Preview، والدفع في Billing غير مربوط (الخطة الحالية من `profiles`).
- **البطاقات متحركة:** دخول متدرج staggered، hover lift مع توهج
  spotlight يتبع المؤشر، عدّادات إحصائيات، أشرطة تقدم ورسم نشاط
  يتحركان عند الظهور — كلها `transform/opacity` وتحترم
  `prefers-reduced-motion`.

### نقاط الربط لاحقًا

1. **Supabase (تم):** الـAuth والجداول (`profiles` و`user_settings`
   و`protected_files` و`api_keys` و`support_tickets`) وBuckets
   `user-uploads`/`protected-outputs` الخاصة مع RLS جاهزة — انظر
   `supabase/migrations/20261223194956_website_auth_tables.sql` و
   `supabase/migrations/20261223200348_website_db_storage_v2.sql`.
   طبقة البيانات في `src/lib/zeoxApi.js`.
2. **محرك التشفير (المتبقي):** `POST https://api.zeox.xyz/protect` من قسم
   Protection (الملف + اللغة + القوة + الخيارات)، والنتيجة تُحفظ في
   Latest مع رابط تنزيل.
3. **Agent:** ربط نموذج ذكاء عبر API خاص بالموقع؛ واجهة المحادثة
   والإرفاق جاهزة في `src/dashboard/sections-extra.jsx`.

## فكرة الموقع

- لغات التشفير المتاحة حاليًا: Luau وLua فقط، وLuaJIT قريبًا
  (Coming Soon، ظاهرة معطّلة في Protection والرئيسية).
- زر **Login** يفتح `/login` وزر **Open Dashboard** يمرّ بالدخول أولًا
  (أو يفتح `/dashboard` مباشرة عند وجود جلسة). الـdashboard مبني
  بأقسامه، ومحرك التشفير نفسه يُربط لاحقًا عبر `api.zeox.xyz`.
- شارة **Powered by Discord** في أسفل الصفحة (بيضاء على الضوئي، داكنة
  على الداكن) وزر **Join Discord** في الشريط العلوي، ولوغو Discord
  أحادي اللون: أسود على الضوئي وأبيض على الداكن.
- الدومينات: `zeox.xyz` (الموقع)، `get.zeox.xyz` (التحميل)،
  `api.zeox.xyz` (الـAPI).
