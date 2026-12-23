import { useEffect, useRef } from 'react';

/**
 * خلفية Pixel / Dither متحركة.
 *
 * شبكة مربعات صغيرة سوداء ورمادية على إيقاع Bayer dithering
 * (مصفوفة عتبات 4×4) حتى يبدو التدرّج كفنّ بكسل نظيف لا نقاط
 * عشوائية. شدّة كل بكسل تأتي من موجات جيبية متداخلة تنساب من
 * الجانبين والأسفل، مضروبة في قناع كثافة: قوي عند الحواف
 * والأسفل، ويتلاشى حول المنتصف حتى يبقى العنوان والزر مقروءين
 * تمامًا. حجم المربع وعتامته ودرجة رماديته تتغير مع الشدّة،
 * وحول مؤشر الفأرة تموّج وإضاءة خفيفة.
 */

// مصفوفة Bayer 4×4 معيارية إلى 0..1
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
].map((row) => row.map((v) => (v + 0.5) / 16));

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smoothstep = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export default function PixelCanvas({ theme = 'light' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    let width = 0;
    let height = 0;
    let cell = 8;
    let cols = 0;
    let rows = 0;
    // قناع الكثافة لكل خلية، يُحسب عند تغيير المقاس فقط
    let mask = new Float32Array(0);
    let raf = 0;
    const mouse = { x: -9999, y: -9999, strength: 0 };

    const buildMask = () => {
      const mobile = width < 720;
      mask = new Float32Array(cols * rows);
      for (let r = 0; r < rows; r += 1) {
        const v = (r + 0.5) / rows;
        for (let c = 0; c < cols; c += 1) {
          const u = (c + 0.5) / cols;
          const side = Math.abs(u - 0.5) * 2; // 0 منتصف، 1 حافة
          // كثافة الجوانب: تتصاعد من بعد الثلث الأوسط نحو الحواف
          // على الجوال تبدأ أبعد عن المنتصف حتى لا تزحم النص
          const sideDensity =
            smoothstep(mobile ? 0.58 : 0.3, 1.0, side) * 0.95;
          // كثافة الأسفل: شريط سفلي يرتفع تدريجيًا
          const bottomDensity =
            smoothstep(0.58, 1.02, v) * (0.3 + 0.6 * side) * 0.9;
          // لمسة خفيفة في الزوايا العلوية، أخف على الجوال
          // حتى يبقى الشريط العلوي نظيفًا
          const topDensity =
            smoothstep(0.22, 0.0, v) *
            smoothstep(0.55, 1.0, side) *
            (mobile ? 0.16 : 0.35);
          let m = Math.max(sideDensity, bottomDensity, topDensity);
          // منطقة نظيفة بيضاوية حول العنوان والزر، أوسع على الجوال
          const ex = (u - 0.5) / (mobile ? 0.54 : 0.31);
          const ey = (v - (mobile ? 0.42 : 0.44)) / (mobile ? 0.3 : 0.32);
          const centerFade = smoothstep(0.72, 1.28, Math.hypot(ex, ey));
          m *= 0.04 + 0.96 * centerFade;
          // تخفيف أقصى أسفل البطاقة حتى تبقى الشعارات مقروءة
          m *= 1 - 0.42 * smoothstep(0.88, 1.0, v);
          // كثافة إجمالية أخف على الجوال
          if (mobile) m *= 0.72;
          mask[r * cols + c] = m;
        }
      }
    };

    const resize = () => {
      const rect = canvas.parentElement.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      // بكسل أصغر ودقة رسم أخف على الجوال للأداء
      const dpr = Math.min(window.devicePixelRatio || 1, width < 720 ? 1.75 : 2);
      cell = width < 720 ? 6 : 8;
      cols = Math.ceil(width / cell);
      rows = Math.ceil(height / cell);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildMask();
    };

    const draw = (now) => {
      const t = reduced ? 4.2 : now / 1000;
      ctx.clearRect(0, 0, width, height);
      // اقتراب ناعم لقوة المؤشر حتى لا يقفز التأثير
      const target = mouse.x > -1000 ? 1 : 0;
      mouse.strength += (target - mouse.strength) * 0.06;

      for (let r = 0; r < rows; r += 1) {
        const v = (r + 0.5) / rows;
        const y = r * cell;
        for (let c = 0; c < cols; c += 1) {
          const m = mask[r * cols + c];
          if (m < 0.015) continue;
          const u = (c + 0.5) / cols;

          // موجات متداخلة تنساب أفقيًا وعموديًا كتدفق بطيء
          const wave =
            Math.sin(u * 13.0 - t * 0.65 + 2.1 * Math.sin(v * 5.5 + t * 0.38)) *
              0.55 +
            Math.sin((u + v) * 9.5 - t * 0.45 + 1.4 * Math.sin(u * 6.0 - t * 0.3)) *
              0.3 +
            Math.sin(v * 15.0 + t * 0.5 + 1.8 * Math.sin(u * 4.0 + t * 0.22)) *
              0.25;
          let field = 0.5 + wave * 0.5; // ~0..1.05
          field = Math.pow(clamp01(field), 1.5);

          let intensity = m * (0.22 + 0.7 * field);

          // تموّج وإضاءة حول مؤشر الفأرة
          if (mouse.strength > 0.01) {
            const dx = c * cell + cell / 2 - mouse.x;
            const dy = y + cell / 2 - mouse.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 170) {
              const falloff = 1 - dist / 170;
              intensity +=
                mouse.strength *
                falloff *
                falloff *
                (0.34 + 0.16 * Math.sin(dist * 0.09 - t * 3.2));
            }
          }

          // عتبة Bayer: هذا ما يعطي إحساس الـdither النظيف
          if (intensity < BAYER[r % 4][c % 4] * 0.92) continue;

          const size = cell * (0.34 + 0.58 * Math.min(1, intensity));
          const offset = (cell - size) / 2;
          // البكسل أسود/رمادي على الضوئي وأبيض/رمادي على الداكن
          const base = Math.round(22 + (1 - Math.min(1, intensity)) * 98);
          const shade = theme === 'dark' ? 255 - base : base;
          ctx.fillStyle = `rgba(${shade},${shade},${theme === 'dark' ? shade : shade + 3},${
            0.15 + 0.76 * Math.min(1, intensity)
          })`;
          ctx.fillRect(c * cell + offset, y + offset, size, size);
        }
      }

      if (!reduced) raf = requestAnimationFrame(draw);
    };

    const onMouse = (e) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    };
    const onLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };

    resize();
    raf = requestAnimationFrame(draw);
    const observer = new ResizeObserver(() => {
      resize();
      if (reduced) draw(performance.now());
    });
    observer.observe(canvas.parentElement);
    window.addEventListener('mousemove', onMouse);
    window.addEventListener('mouseleave', onLeave);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('mousemove', onMouse);
      window.removeEventListener('mouseleave', onLeave);
    };
  }, [theme]);

  return <canvas ref={canvasRef} className="pixel-canvas" aria-hidden="true" />;
}
