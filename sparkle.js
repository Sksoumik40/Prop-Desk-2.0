let canvas,
  ctx,
  power = 1,
  frame;
onmessage = ({ data: d }) => {
  if (d.canvas) {
    canvas = d.canvas;
    ctx = canvas.getContext('2d');
  }
  if (d.w) {
    canvas.width = d.w;
    canvas.height = d.h;
  }
  if ('power' in d) power = d.power;
  if (!d.event || !power) return;
  clearTimeout(frame);
  const start = performance.now(),
    w = canvas.width,
    h = canvas.height;
  const colors = d.event === 'pass' ? ['#46e5ae', '#dfffe8', '#27bb92'] : ['#fff9cb', '#e5af42', '#ffdc75'];
  const points = Array.from({ length: 110 * power }, (_, i) => [
    Math.random() - 0.5,
    Math.random(),
    Math.random() * 6,
    colors[i % 3],
  ]);
  function draw() {
    ctx.clearRect(0, 0, w, h);
    const t = (performance.now() - start) / 1650;
    if (t >= 1 || !power) return;
    for (const [x, y, a, c] of points) {
      ctx.save();
      ctx.translate(w * (0.5 + x * (1 - Math.exp(-5 * t))), h * (0.16 - y * t * 0.6 + t * t * 0.87));
      ctx.rotate(a + t * 4);
      ctx.globalAlpha = (1 - t) * (0.65 + 0.35 * Math.sin(t * 22 + a));
      ctx.fillStyle = c;
      ctx.fillRect(-1, -3, 2, 6);
      ctx.fillRect(-2, -0.5, 4, 1);
      ctx.restore();
    }
    frame = setTimeout(draw, 17);
  }
  draw();
};
