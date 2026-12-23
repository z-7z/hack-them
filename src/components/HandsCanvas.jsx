import { useEffect, useRef } from 'react';

/**
 * يدان نقطيتان (ASCII / halftone) تتقابلان نحو المنتصف، على طريقة
 * لوحة «خلق آدم»: تُرسم صورة ظلّية ليد على Canvas مخفي، ثم تُؤخذ
 * عيّنات نقطية منها، وتُحرَّك النقاط بموجات تموّج وتفكّك وتجمّع
 * مستمرة مع اقتراب وابتعاد خفيف عن المنتصف.
 */

// مسار يد ممتدة نحو اليمين (إحداثيات معيارية 0..1)، أصابع مرتخية للأسفل
function traceHandPath(ctx, w, h) {
  const X = (v) => v * w;
  const Y = (v) => v * h;
  ctx.beginPath();
  // المعصم من الأعلى -> ظهر اليد -> مفاصل الأصابع
  ctx.moveTo(X(0), Y(0.3));
  ctx.bezierCurveTo(X(0.18), Y(0.24), X(0.38), Y(0.18), X(0.56), Y(0.2));
  ctx.bezierCurveTo(X(0.66), Y(0.21), X(0.72), Y(0.25), X(0.78), Y(0.3));
  // السبابة ممتدة نحو المنتصف
  ctx.bezierCurveTo(X(0.88), Y(0.34), X(0.96), Y(0.37), X(0.995), Y(0.4));
  ctx.bezierCurveTo(X(1.0), Y(0.44), X(0.98), Y(0.47), X(0.94), Y(0.47));
  ctx.bezierCurveTo(X(0.86), Y(0.47), X(0.78), Y(0.46), X(0.71), Y(0.45));
  // الوسطى مرتخية
  ctx.bezierCurveTo(X(0.78), Y(0.52), X(0.83), Y(0.58), X(0.82), Y(0.65));
  ctx.bezierCurveTo(X(0.81), Y(0.7), X(0.76), Y(0.71), X(0.72), Y(0.67));
  ctx.bezierCurveTo(X(0.68), Y(0.62), X(0.65), Y(0.58), X(0.62), Y(0.55));
  // البنصر
  ctx.bezierCurveTo(X(0.68), Y(0.64), X(0.71), Y(0.72), X(0.69), Y(0.79));
  ctx.bezierCurveTo(X(0.67), Y(0.84), X(0.62), Y(0.84), X(0.58), Y(0.79));
  ctx.bezierCurveTo(X(0.54), Y(0.74), X(0.52), Y(0.7), X(0.5), Y(0.67));
  // الخنصر
  ctx.bezierCurveTo(X(0.55), Y(0.75), X(0.56), Y(0.83), X(0.53), Y(0.89));
  ctx.bezierCurveTo(X(0.5), Y(0.94), X(0.45), Y(0.93), X(0.42), Y(0.87));
  ctx.bezierCurveTo(X(0.39), Y(0.81), X(0.37), Y(0.76), X(0.35), Y(0.73));
  // الإبهام أسفل راحة اليد
  ctx.bezierCurveTo(X(0.44), Y(0.8), X(0.54), Y(0.88), X(0.6), Y(0.95));
  ctx.bezierCurveTo(X(0.63), Y(0.99), X(0.58), Y(1.02), X(0.52), Y(1.0));
  ctx.bezierCurveTo(X(0.4), Y(0.95), X(0.28), Y(0.86), X(0.16), Y(0.79));
  // أسفل المعصم والعودة لليسار
  ctx.bezierCurveTo(X(0.08), Y(0.74), X(0.03), Y(0.7), X(0), Y(0.68));
  ctx.closePath();
}

function sampleHandPoints() {
  const W = 720;
  const H = 460;
  const off = document.createElement('canvas');
  off.width = W;
  off.height = H;
  const octx = off.getContext('2d', { willReadFrequently: true });
  octx.fillStyle = '#000';
  traceHandPath(octx, W, H);
  octx.fill();
  const data = octx.getImageData(0, 0, W, H).data;

  const points = [];
  const stepX = 6;
  const stepY = 7;
  let seed = 42;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  for (let y = 0; y < H; y += stepY) {
    for (let x = 0; x < W; x += stepX) {
      const alpha = data[(y * W + x) * 4 + 3];
      if (alpha < 120) continue;
      const nx = x / W;
      const ny = y / H;
      // كثافة عضوية: مناطق أفتح وأغمق مثل التظليل النقطي في الفيديو
      const shade =
        0.78 +
        0.22 *
          Math.sin(nx * 9.0 + ny * 5.0) *
          Math.cos(ny * 11.0 - nx * 4.0);
      if (rand() > 0.62 + shade * 0.38) continue;
      points.push({
        nx,
        ny,
        shade,
        phase: rand() * Math.PI * 2,
        scatterAngle: rand() * Math.PI * 2,
        scatterDist: 8 + rand() * 30,
        size: 0.85 + rand() * 1.25,
      });
    }
  }
  return points;
}

export default function HandsCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const points = sampleHandPoints();
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    let width = 0;
    let height = 0;
    let raf = 0;
    const mouse = { x: -9999, y: -9999 };

    const resize = () => {
      const rect = canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawHand = (t, side) => {
      // side: -1 يسار (يد تتجه يمينًا)، +1 يمين (معكوسة)
      const mobile = width < 720;
      const handW = width * (mobile ? 0.54 : 0.47);
      const handH = handW * (460 / 720);
      const approach = Math.sin(t * 0.42 + (side > 0 ? 0.6 : 0)) * width * 0.012;
      const bob = Math.sin(t * 0.55 + (side > 0 ? 1.4 : 0)) * 7;
      const originX =
        side < 0
          ? -handW * 0.06 + approach
          : width - handW * 0.94 - approach;
      const originY =
        height * (mobile ? 0.54 : 0.55) - handH / 2 + bob + (side > 0 ? height * 0.035 : 0);

      for (const p of points) {
        const localX = side < 0 ? p.nx : 1 - p.nx;
        let x = originX + localX * handW;
        let y = originY + p.ny * handH;

        // موجة تفكّك تسري عبر اليد ثم تتجمّع النقاط من جديد
        const wave =
          0.5 +
          0.5 *
            Math.sin(
              t * 0.85 - p.nx * 5.2 + p.ny * 1.6 + (side > 0 ? 2.1 : 0),
            );
        const dissolve = Math.pow(Math.max(0, wave - 0.66) / 0.34, 2) * 0.85;

        // تموّج انسيابي دائم
        x += Math.sin(p.ny * 9 + t * 1.25 + p.phase) * 3.2;
        y += Math.cos(p.nx * 8 - t * 1.05 + p.phase) * 3.2;

        // تناثر النقاط أثناء التفكك
        x += Math.cos(p.scatterAngle) * dissolve * p.scatterDist;
        y += Math.sin(p.scatterAngle) * dissolve * p.scatterDist * 0.7 - dissolve * 10;

        // تفاعل خفيف مع مؤشر الفأرة
        const mdx = x - mouse.x;
        const mdy = y - mouse.y;
        const md2 = mdx * mdx + mdy * mdy;
        if (md2 < 110 * 110) {
          const force = (1 - Math.sqrt(md2) / 110) * 16;
          const inv = 1 / (Math.sqrt(md2) || 1);
          x += mdx * inv * force;
          y += mdy * inv * force;
        }

        // تلاشي عند المعصم (حافة البطاقة) حتى تبدو اليد خارجة من الإطار
        const wristFade = Math.min(1, 0.4 + (p.nx / 0.16) * 0.6);
        const alpha =
          (0.5 + p.shade * 0.5) * wristFade * (1 - dissolve * 0.75);
        if (alpha <= 0.02) continue;

        const radius =
          p.size *
          (0.55 + p.shade * 0.75) *
          (1 - dissolve * 0.55) *
          (mobile ? 0.8 : 1.35);
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.4, radius), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const draw = (now) => {
      const t = now / 1000;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#111113';
      drawHand(t, -1);
      drawHand(t, 1);
      ctx.globalAlpha = 1;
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
  }, []);

  return <canvas ref={canvasRef} className="hands-canvas" aria-hidden="true" />;
}
