let ctx,
  w,
  h,
  particles = [],
  shine = [],
  intensity = 1,
  x = 0,
  y = 0;
const rand = Math.random,
  tau = 2 * Math.PI;
onmessage = ({ data: d }) => {
  if (d.canvas) {
    ctx = d.canvas.getContext('2d');
    particles = Array.from({ length: 210 }, (_, i) => [
      0.5 + (rand() + rand() - 1) * 0.53,
      0.48 + (rand() + rand() - 1) * 0.5,
      rand() * tau,
      rand() * 1.4,
    ]);
    setInterval(draw, 42);
  }
  if (d.w) {
    w = ctx.canvas.width = d.w;
    h = ctx.canvas.height = d.h;
  }
  if (d.power != null) intensity = d.power;
  if (d.x != null) {
    x = d.x;
    y = d.y;
  }
  if (d.event)
    shine = Array.from({ length: 160 }, () => [
      w / 2,
      h * 0.43,
      rand() * 16 - 8,
      rand() * -13,
      rand() + 0.65,
      d.event,
      rand() * tau,
    ]);
};
function draw() {
  if (!ctx || !w) return;
  ctx.clearRect(0, 0, w, h);
  if (!intensity) return;
  const t = performance.now() / 1000;
  ctx.fillStyle = '#eab861';
  for (const [a, b, c, r] of particles) {
    ctx.globalAlpha = intensity * 0.19 * (1 + Math.cos(t + c));
    ctx.fillRect(a * w + x * r, b * h + y * r + 5 * Math.sin(t * 0.4 + c), r, r);
  }
  for (let i = 0; i < 20; i++) {
    const u = w * (0.15 + i * 0.037),
      v = h * (0.66 - i * 0.014 + 0.05 * Math.sin(t * 0.35 + i));
    ctx.globalAlpha = 0.045 * intensity;
    ctx.fillStyle = i % 3 ? '#33ce98' : '#e75461';
    ctx.fillRect(u, v, 9, 32);
    ctx.fillRect(u + 4, v - 12, 1, 55);
    ctx.fillRect(u, h - 28, 10, Math.sin(i + t) * 24 - 32);
    ctx.fillText((i % 3 ? '+' : '−') + (i + 5), u, h - 80 - ((t * 15 + i * 20) % 60));
    if (i % 2) ctx.fillText(String((i * 643) % 79), u, (t * 14 + i * 90) % h);
    ctx.beginPath();
    ctx.arc(u, h - ((t * 10 + i * 115) % h), 2 + (i % 6), 0, tau);
    ctx.fill();
  }
  for (const p of shine) {
    p[0] += p[2];
    p[1] += p[3];
    p[3] += 0.32;
    p[4] -= 0.021;
    p[6] += 0.12;
    ctx.globalAlpha = Math.min(1, Math.max(0, p[4]));
    ctx.fillStyle =
      p[5] === 'failure' ? '#ef535d' : p[5] === 'pass' ? '#10df98' : p[6] % 2 > 1 ? '#ffcf37' : '#ff9f00';
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(p[6]);
    ctx.fillRect(-2, -4, 4, 8);
    ctx.fillStyle = '#fff6ab';
    ctx.fillRect(-1, -4, 2, 2);
    ctx.restore();
  }
  shine = shine.filter((p) => p[4] > 0);
}
