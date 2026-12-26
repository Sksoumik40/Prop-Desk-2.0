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
  if ('power' in d) {
    power = d.power;
    if (!power) ctx?.clearRect(0, 0, canvas.width, canvas.height);
  }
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
      const spin = a + t * (6 + y * 6);
      const k = (0.55 + y) * (0.6 + Math.abs(Math.sin(spin)) * 0.6);
      ctx.rotate(spin * 0.63);
      ctx.scale(k * Math.max(0.15, Math.abs(Math.cos(spin))), k);
      ctx.globalAlpha = (1 - t * t) * 0.94;
      const gem = d.event === 'pass' && a > 1.1;
      const facets = gem
        ? [
            [0, -6],
            [4, -2],
            [3, 3],
            [0, 6],
            [-4, 1],
            [-3, -3],
          ]
        : [
            [-2, -5],
            [2, -4],
            [2, 5],
            [-2, 4],
          ];
      const glint = Math.cos(spin * 2) > 0.86;
      for (let j = 0; j < facets.length; j++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(...facets[j]);
        ctx.lineTo(...facets[(j + 1) % facets.length]);
        ctx.closePath();
        ctx.fillStyle =
          j === 0 && glint
            ? '#fff'
            : j % 3 === 0
              ? gem
                ? '#087e58'
                : '#986621'
              : j % 3 === 1
                ? gem
                  ? c
                  : '#eab949'
                : gem
                  ? colors[0]
                  : '#fff3bd';
        ctx.fill();
      }
      ctx.restore();
    }
    frame = setTimeout(draw, 17);
  }
  draw();
};
