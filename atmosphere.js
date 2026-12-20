// Seeded particles keep their positions while the user scrubs the timeline.
const clamp = (x) => Math.min(1, Math.max(x, 0));
export function atmosphere(canvas) {
  let seed = 83435;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ctx = canvas.getContext('2d');
  let stars = [],
    width,
    height,
    stop = false,
    last = 0, frame = 0;
  const grain = document.createElement('canvas'),
    g = grain.getContext('2d');
  grain.width = grain.height = 200;
  const pixels = g.createImageData(200, 200);
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data[i] = 230;
    pixels.data[i + 1] = 226;
    pixels.data[i + 2] = 202;
    pixels.data[i + 3] = rand() * 9;
  }
  g.putImageData(pixels, 0, 0);
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      r = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h) return;
    canvas.width = width = w * r;
    canvas.height = height = h * r;
    ctx.setTransform(r, 0, 0, r, 0, 0);
    ctx.clearRect(0, 0, w, h);
    seed = 83435;
    stars = [];
    const narrow = w < 750,
      center = narrow ? 0.48 : 0.7;
    const glow = (x, y, rx, ry, c) => {
      ctx.save();
      ctx.translate(w * x, h * y);
      ctx.scale(w * rx, h * ry);
      let gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      gradient.addColorStop(0, c);
      gradient.addColorStop(1, 'transparent');
      ctx.fillStyle = gradient;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    };
    ctx.globalCompositeOperation = 'lighter';
    glow(center, 0.45, 0.49, 0.65, '#093b2e');
    glow(center + 0.12, 0.58, 0.24, 0.30, '#15513c');
    glow(center + 0.1, 0.35, 0.26, 0.45, '#1c4936');
    glow(0.97, 0.12, 0.37, 0.5, '#07261f');
    glow(0.43, 0.62, 0.27, 0.2, '#2e2613');
    glow(0.8, 0.45, 0.16, 0.39, '#42351d');
    const gauss = () => rand() + rand() + rand() + rand() - 2;
    for (let i = 0; i < (narrow ? 6500 : 19000); i++) {
      let x = rand(),
        s = i % 5;
      let y =
        s === 1
          ? rand()
          : s === 2
            ? 0.42 + 0.23 * Math.sin(x * 6 - 1) + gauss() * 0.18
            : 0.94 - x * 0.82 + Math.sin(x * 10) * 0.055 + gauss() * (0.045 + rand() * 0.18);
      if (y < 0 || y > 0.85) continue;
      let a = rand() ** 2.7 * (narrow ? 0.58 : clamp((x - 0.11) * 1.35)) * (1 - clamp((y - 0.58) * 4.2));
      if (a < 0.016) continue;
      let size = 0.15 + rand() ** 6 * 1.02,
        px = x * w,
        py = y * h;
      ctx.fillStyle = rand() < 0.68 ? '#ffdb9f' : '#cef5e6';
      ctx.globalAlpha = a * 0.75;
      ctx.beginPath();
      ctx.arc(px, py, size, 0, 7);
      ctx.fill();
      if (size > 0.78 && a > 0.24) {
        stars.push([x, y, size, rand() * 7]);
        glow(x, y, 8 / w, 8 / h, '#bc893a65');
      }
    }
    ctx.globalAlpha = 1;
    // Fine metallic filaments sweep through the depth of the scene.
    for (let family = 0; family < 3; family++) {
      const gold = family !== 1;
      let grad = ctx.createLinearGradient(0, 0, w, 0);
      for (const [i, c] of [
        [0, '#785632'],
        [0.2, '#201d10'],
        [0.42, '#604219'],
        [0.56, '#f9c273'],
        [0.77, '#5c3816'],
        [0.92, '#ffc376'],
        [1, '#80501c'],
      ])
        grad.addColorStop(i, gold ? c : '#398d76');
      ctx.strokeStyle = grad;
      for (let j = 0; j < 42; j++) {
        const v = j / 41;
        ctx.globalAlpha = j === 0 || j === 41 ? 0.63 : 0.04 + rand() * 0.17;
        ctx.lineWidth = j === 0 ? 0.9 : 0.28 + rand() * 0.34;
        ctx.beginPath();
        for (let l = 0; l <= 240; l++) {
          const t = l / 240;
          const y =
            family === 0
              ? 0.58 +
                0.085 * Math.sin(t * 7 - 1) +
                0.037 * Math.sin(t * 12 + v) -
                0.35 * t ** 4 +
                v * (0.1 + 0.1 * Math.sin(t * 6 + 1))
              : family === 1
                ? 0.57 + 0.13 * Math.sin(t * 8 + 3 + v * 0.7) + 0.045 * v - 0.2 * t * t
                : 0.72 +
                  0.065 * Math.sin(10 * t + 1 + v) -
                  0.41 * t ** 3 +
                  0.08 * v +
                  0.09 * Math.cos(t * 6 + v);
          const yy = narrow ? 0.29 + 0.56 * y : y;
          ctx.lineTo(t * w, yy * h);
        }
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = ctx.createPattern(grain, 'repeat');
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }
  const shine = document.createElement('canvas');
  shine.className = 'shine';
  shine.setAttribute('aria-hidden', 'true');
  shine.style.pointerEvents = 'none';
  canvas.after(shine);
  const hctx = shine.getContext('2d');
  function paint(now) {
    if (stop) return;
    if (now - last > 40 && !document.hidden) {
      last = now;
      const w = shine.width,
        h = shine.height;
      hctx.clearRect(0, 0, w, h);
      hctx.globalCompositeOperation = 'source-over';
      for (const [x, y, s, k] of stars) {
        const a = (1 + Math.sin(now * 0.0016 * (0.5 + k / 4) + k * 17)) / 2;
        hctx.fillStyle = k < 3 ? '#c8f4dc' : '#ffedc6';
        hctx.globalAlpha = 0.12 + a * 0.72;
        hctx.beginPath();
        hctx.arc(w * x, h * y, s * (0.55 + a * 0.45), 0, Math.PI * 2);
        hctx.fill();
        if (k > 5.8) {
          hctx.globalAlpha = a ** 3 * 0.88;
          const d = 1.5 + a * 3;
          hctx.fillRect(w * x - d, h * y - 0.45, d * 2, 0.9);
          hctx.fillRect(w * x - 0.4, h * y - d * 1.4, 0.8, d * 2.8);
        }
      }
    }
    frame = requestAnimationFrame(paint);
  }
  function fit() {
    resize();
    shine.width = canvas.clientWidth;
    shine.height = canvas.clientHeight;
  }
  fit();
  let timer;
  const ob = new ResizeObserver(() => {
    if (shine.width === canvas.clientWidth && shine.height === canvas.clientHeight) return;
    clearTimeout(timer);
    timer = setTimeout(fit, 90);
  });
  ob.observe(canvas);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) frame = requestAnimationFrame(paint);
  return () => {
    stop = true;
    cancelAnimationFrame(frame);
    shine.remove();
    ob.disconnect();
    clearTimeout(timer);
  };
}

// A bundle of gold threads folds from a trading line into the account paths,
// then straightens into the four cash flows. All geometry follows scroll.
export function morph(canvas, t) {
  const ctx = canvas.getContext('2d'),
    w = canvas.width,
    h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  if (!w || !h || !Number.isFinite(t)) return;
  if (t < 1.18 || t > 2.82 || Math.abs(t - 2) < 0.18) return;
  const second = t > 2,
    p = (t - (second ? 2 : 1) - 0.18) / 0.64;
  const intensity = Math.sin(p * Math.PI) ** 2,
    blend = second ? p : 1 - p;
  const cx = w * (w > h ? 0.73 : 0.5),
    cy = h * (w > h ? 0.5 : 0.68);
  const size = Math.min(w * 0.22, h * 0.33);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineWidth = 0.85;
  for (let strand = 0; strand < 46; strand++) {
    const group = strand % 4,
      v = strand / 45;
    ctx.beginPath();
    for (let i = 0; i <= 138; i++) {
      const u = i / 138;
      const theta = (u * 2 + v * 0.4 + p * 0.95) * Math.PI;
      const r = size * (0.32 + 0.23 * group + Math.sin(u * 12 + v * 4) * 0.17 * intensity);
      const ringX = cx + r * Math.cos(theta),
        ringY = cy + r * Math.sin(theta);
      const lineX = (second ? 0.52 + u * 0.42 : 0.07 + u * 0.86) * w;
      const lineY = h * (second ? 0.29 + group * 0.133 : 0.74 - 0.36 * u + 0.025 * Math.sin(26 * u));
      const x = ringX * (1 - blend) + lineX * blend + intensity * Math.cos(theta * 2 + v) * size * 0.43;
      const y = ringY * (1 - blend) + lineY * blend + intensity * Math.sin(theta * 2 + v) * size * 0.65;
      ctx.lineTo(x, y);
    }
    ctx.globalAlpha = intensity * (strand % 9 === 0 ? 0.75 : 0.27);
    ctx.strokeStyle = ['#e5c58a', '#68c5a0', '#b6d7c5', '#ad8050'][group];
    ctx.stroke();
  }
  ctx.restore();
}
export function pageArt(page) {
  const title = document.querySelector('.pageTitle');
  if (!title) return () => {};
  const c = document.createElement('canvas');
  c.setAttribute('aria-hidden', 'true');
  c.className = 'tapestry';
  c.width = 1750;
  c.height = 410;
  title.prepend(c);
  const ctx = c.getContext('2d');
  let seed = 18,
    rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const glow = ctx.createRadialGradient(860, 217, 0, 860, 217, 545);
  glow.addColorStop(0, '#10513c');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4000; i++) {
    const x = rand() * 1750,
      y = rand() * 410;
    ctx.globalAlpha = rand() ** 3 * 0.82;
    ctx.fillStyle = '#ffdc98';
    ctx.beginPath();
    ctx.arc(x, y, 0.3 + rand() ** 6 * 2.4, 0, 7);
    ctx.fill();
  }
  for (let i = 0; i < 90; i++) {
    const a = i / 89;
    ctx.beginPath();
    ctx.globalAlpha = i % 17 ? 0.21 : 0.69;
    ctx.strokeStyle = i % 3 === 0 ? '#59b89a' : '#e6b76e';
    for (let j = 0; j <= 360; j++) {
      const u = j / 360,
        ang = Math.PI * u * 2;
      if (['accounts', 'board', 'evals', 'funded', 'live'].includes(page)) {
        const x = 490 * Math.cos(ang + a * 1.9),
          y = (61 + 96 * a) * Math.sin(ang * 2 + 3 * a);
        ctx.lineTo(892 + x, 198 + y + x * 0.07);
      } else if (['ledger', 'spent', 'payouts', 'withdrawals', 'vault', 'money'].includes(page)) {
        ctx.lineTo(u * 1750, 208 + (54 + 73 * a) * Math.sin(ang * 1.5 + a * 2) - 60 * Math.cos(ang));
      } else {
        ctx.lineTo(
          u * 1750,
          296 -
            u * 205 +
            Math.sin(ang * 2 + a * 2) * 65 +
            Math.sin(ang * 4 + a * 2) * 39 +
            Math.sin(ang * 13) * 5 +
            62 * a,
        );
      }
    }
    ctx.stroke();
  }
  const move = () => {
    c.style.transform =
      'translate3d(0,' +
      Math.min(60, scrollY * 0.16) +
      'px,0) scale(' +
      (1 + Math.min(0.45, scrollY / 900)) +
      ')';
  };
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches)
    window.addEventListener('scroll', move, { passive: true });
  return () => {
    window.removeEventListener('scroll', move);
    c.remove();
  };
}
