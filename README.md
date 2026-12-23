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

- `/` — الصفحة الرئيسية.
- `/login` — تسجيل الدخول وإنشاء الحساب (Discord OAuth أو بريد/كلمة مرور).
- `/dashboard` — صفحة مؤقتة حاليًا (مكان محجوز) حتى يُبنى الـdashboard.

التوجيه بالمسار الحقيقي (History API) دون مكتبة. عند النشر يجب أن يدعم
المضيف **SPA fallback** (إعادة كتابة كل المسارات إلى `index.html`) حتى
يعمل فتح `zeox.xyz/login` مباشرة؛ الإعداد جاهز لـ Vercel في
`vercel.json` ولـ Netlify/Cloudflare Pages في `public/_redirects`،
وعلى مضيف آخر فعّل ما يعادلها.

## تفعيل تسجيل الدخول (Supabase Auth)

صفحة `/login` مربوطة بـ Supabase Auth في الكود، لكنها **لا تعمل فعليًا**
حتى تُضبط المتغيرات — قبلها تظهر رسالة واضحة أن الربط غير مفعّل.
للتفعيل (المستخدم/Arena AI):

1. في Supabase: **Authentication → Providers** فعّل **Email**، وفعّل
   **Discord** وضع Client ID/Secret من
   [Discord Developer Portal](https://discord.com/developers/applications)
   (OAuth2 → Redirects: أضف
   `https://<project-ref>.supabase.co/auth/v1/callback`).
2. في Supabase: **Authentication → URL Configuration** ضع Site URL على
   `https://zeox.xyz` وأضف Redirect URLs:
   `https://zeox.xyz/dashboard` و`https://zeox.xyz/login`
   (وأضف `http://localhost:5173/dashboard` للتطوير إن لزم).
3. ضع في متغيرات بيئة المضيف (ومحليًا في `.env` من `.env.example`)
   قيم المشروع من Project Settings → API:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. أعد البناء/النشر. بعدها يعمل: Continue with Discord، والدخول
   بالبريد، وإنشاء الحساب، واستعادة كلمة المرور، والنجاح يوجّه إلى
   `/dashboard`.

> لا تضع مفاتيح سرية (service role) في متغيرات الواجهة أبدًا —
> مفتاح `anon` فقط، مع تفعيل Row Level Security على الجداول.

## فكرة الموقع

- لغات التشفير: LuaJIT وLuau وLua وPython وJavaScript (اختيار اللغة
  سيكون داخل الـdashboard لاحقًا، لا في الصفحة الرئيسية).
- زر **Login** يفتح `/login` وزر **Open Dashboard** يمرّ بالدخول أولًا
  (أو يفتح `/dashboard` مباشرة عند وجود جلسة). الـdashboard نفسه صفحة
  مؤقتة حاليًا، دون محرك فعلي أو رفع ملفات بعد.
- شارة **Powered by Discord** في أسفل الصفحة (بيضاء على الضوئي، داكنة
  على الداكن) وزر **Join Discord** في الشريط العلوي، ولوغو Discord
  أحادي اللون: أسود على الضوئي وأبيض على الداكن.
- الدومينات: `zeox.xyz` (الموقع)، `get.zeox.xyz` (التحميل)،
  `api.zeox.xyz` (الـAPI).
