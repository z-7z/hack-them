import { useEffect, useRef } from 'react';

// Simplified continent outlines in [longitude, latitude] pairs. The canvas
// samples a regular dot grid and keeps only the dots that fall on land,
// which produces the dotted pixel world map from the reference design.
const LAND = [
  // North America
  [[-168,66],[-140,70],[-125,71],[-110,68],[-95,69],[-85,66],[-80,62],[-78,58],[-65,50],[-55,47],[-60,45],[-70,42],[-74,39],[-76,35],[-80,32],[-81,26],[-84,30],[-89,30],[-94,29],[-97,26],[-97,22],[-94,18],[-90,15],[-83,9],[-79,9],[-83,15],[-88,14],[-92,15],[-97,16],[-102,18],[-105,20],[-110,24],[-114,29],[-117,33],[-122,37],[-124,42],[-124,47],[-130,54],[-145,60],[-158,58],[-165,60]],
  // Greenland
  [[-58,64],[-45,60],[-32,68],[-22,70],[-25,76],[-40,80],[-55,76],[-58,70]],
  // South America
  [[-79,9],[-72,12],[-64,10],[-52,5],[-44,-3],[-35,-8],[-39,-15],[-40,-22],[-48,-26],[-52,-33],[-58,-39],[-65,-41],[-65,-47],[-69,-52],[-71,-54],[-74,-50],[-73,-44],[-73,-37],[-71,-30],[-70,-20],[-70,-18],[-75,-15],[-79,-8],[-80,-4],[-77,4]],
  // Europe
  [[-9,43],[-2,44],[0,46],[-5,48],[0,50],[5,53],[8,55],[8,57],[12,56],[18,56],[21,55],[24,58],[28,59],[30,62],[25,66],[18,69],[12,65],[5,61],[5,58],[0,52],[-2,50],[-5,50],[-8,49],[-9,46]],
  [[-9,37],[-9,43],[-2,44],[3,42],[3,39],[0,38],[-2,37],[-6,36]],
  [[12,44],[14,42],[16,40],[18,40],[16,38],[15,40],[12,42],[10,44]],
  [[-5,50],[-3,53],[-5,56],[-3,58],[0,54],[1,51]],
  // Africa
  [[-6,35],[0,36],[10,37],[11,34],[20,32],[30,31],[32,31],[35,28],[38,22],[40,15],[43,12],[48,11],[51,12],[48,5],[42,-2],[40,-10],[38,-18],[35,-24],[32,-29],[27,-34],[20,-35],[17,-32],[15,-27],[12,-18],[13,-12],[9,-1],[9,4],[4,6],[-2,5],[-8,5],[-13,8],[-17,15],[-16,21],[-15,27],[-10,31]],
  [[44,-16],[47,-15],[50,-18],[47,-24],[45,-25],[44,-20]],
  // Asia
  [[30,62],[40,64],[50,68],[65,69],[80,73],[95,76],[110,74],[125,72],[140,72],[155,70],[170,67],[178,65],[170,60],[160,55],[156,51],[142,50],[140,40],[135,35],[129,33],[122,31],[120,25],[110,20],[108,12],[104,8],[100,6],[98,10],[94,17],[92,21],[88,22],[85,19],[80,15],[77,8],[74,13],[72,20],[68,23],[66,25],[61,25],[57,27],[52,26],[50,29],[48,30],[44,29],[42,31],[36,36],[30,36],[27,37],[26,39],[28,41],[30,46],[28,50],[30,55]],
  [[100,6],[104,2],[108,-2],[112,-3],[117,-2],[120,1],[116,4],[110,3],[104,5]],
  [[95,5],[100,0],[105,-5],[110,-7],[115,-8],[120,-9],[125,-9],[131,-3],[136,-2],[142,-3],[147,-6],[150,-9],[146,-8],[140,-8],[132,-4],[125,-10],[118,-10],[110,-8],[102,-4],[96,2]],
  [[130,31],[133,34],[137,35],[140,37],[141,40],[142,44],[140,42],[139,38],[136,34],[132,33]],
  // Australia / New Zealand
  [[113,-22],[114,-28],[115,-34],[118,-35],[124,-33],[130,-32],[136,-35],[140,-38],[145,-38],[150,-37],[153,-30],[153,-25],[150,-22],[146,-19],[143,-15],[142,-11],[142,-14],[141,-17],[136,-15],[135,-12],[132,-11],[130,-13],[126,-14],[122,-17],[118,-20],[114,-21]],
  [[167,-46],[170,-44],[173,-42],[176,-38],[178,-37],[175,-37],[172,-41],[169,-44]],
];

function inside(lon, lat, poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

export default function WorldPixelCanvas() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    let frame = 0;

    const draw = () => {
      const parent = canvas.parentElement;
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Map occupies the upper field of the panel, like the reference.
      const mapW = w * 1.04;
      const mapH = h * 0.54;
      const ox = -w * 0.02;
      const oy = h * 0.045;
      const step = Math.max(5, Math.min(8, w / 150));
      const radius = Math.max(0.8, step * 0.17);

      for (let y = 0; y < mapH; y += step) {
        const lat = 82 - (y / mapH) * 140;
        for (let x = 0; x < mapW; x += step) {
          const lon = -180 + (x / mapW) * 360;
          if (!LAND.some((poly) => inside(lon, lat, poly))) continue;
          // Brightness rises toward the blue glow at the top right.
          const glow = Math.max(0, 1 - Math.hypot(w - x, y) / (w * 0.95));
          const fade = Math.max(0.05, 1 - y / (mapH * 1.08));
          const alpha = Math.min(0.95, (0.22 + glow * 0.85) * fade);
          ctx.beginPath();
          ctx.arc(ox + x, oy + y, radius + glow * 0.5, 0, Math.PI * 2);
          ctx.fillStyle = glow > 0.45
            ? `rgba(190,220,255,${alpha})`
            : `rgba(105,150,235,${alpha})`;
          ctx.fill();
        }
      }
    };

    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    schedule();
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return <canvas ref={ref} className="world-canvas" aria-hidden="true" />;
}
