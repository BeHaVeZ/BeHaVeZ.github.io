(function() {
  "use strict";

  const { TAU, rand, pick, clamp, turnTo, inside, particles } = RowScenes.tools;

  /* StrikeMania: your missile flies laps while the previous missiles replay alongside it */
  RowScenes.strikemania = function(stage) {
    const RATE = 30;
    const LOOKS = [
      { head: '#ff2d2d', trail: '#ff6a1a', alpha: 1 },
      { head: '#35f0ff', trail: '#2fd4f5', alpha: 0.6 },
      { head: '#ff6ad0', trail: '#ff4f9a', alpha: 0.45 }
    ];
    const bits = particles(130);
    let routes = [];
    let runs = [];
    let run = null;
    let blast = null;
    let pause = 0;
    let clock = 0;
    let unit = 1;

    function roundedRoute(x, y, w, h, r) {
      const points = [];
      const line = (x1, y1, x2, y2) => {
        const steps = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / 6));
        for (let k = 0; k < steps; k++) points.push({ x: x1 + (x2 - x1) * k / steps, y: y1 + (y2 - y1) * k / steps });
      };
      const corner = (cx, cy, from) => {
        for (let k = 0; k < 8; k++) {
          const a = from + k / 8 * Math.PI / 2;
          points.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
        }
      };
      line(x + r, y, x + w - r, y);
      corner(x + w - r, y + r, -Math.PI / 2);
      line(x + w, y + r, x + w, y + h - r);
      corner(x + w - r, y + h - r, 0);
      line(x + w - r, y + h, x + r, y + h);
      corner(x + r, y + h - r, Math.PI / 2);
      line(x, y + h - r, x, y + r);
      corner(x + r, y + r, Math.PI);
      return points;
    }

    function resize() {
      const { w, h, media, small } = stage;
      unit = small ? 0.62 : 1;
      const gap = small ? 11 : 23;
      const around = roundedRoute(media.x - gap, media.y - gap, media.w + gap * 2, media.h + gap * 2, small ? 14 : 30);
      const edge = roundedRoute(gap, gap, w - gap * 2, h - gap * 2, small ? 16 : 34);
      routes = [around, edge, [...around].reverse(), [...edge].reverse()];
      runs = [];
      run = null;
      blast = null;
      pause = 0;
      // Fly a few laps unseen, so there are ghosts from the start.
      const ghosts = small ? 1 : 2;
      for (let k = 0; k < 900 && runs.length < ghosts; k++) update(1 / 30);
    }

    function launch() {
      const route = pick(routes);
      const at = Math.floor(rand(0, route.length));
      const p = route[at];
      const next = route[(at + 3) % route.length];
      run = { route, at, x: p.x, y: p.y, angle: Math.atan2(next.y - p.y, next.x - p.x), life: rand(7, 12), path: [{ x: p.x, y: p.y }] };
      clock = 0;
    }

    function explode() {
      blast = { x: run.x, y: run.y, age: 0, rays: Array.from({ length: 11 }, () => ({ a: rand(0, TAU), l: rand(20, 46) })) };
      bits.burst(run.x, run.y, 34, 210 * unit, ['#fff3c0', '#ffd84a', '#ff8a2a']);
      runs.unshift(run.path);
      runs.length = Math.min(runs.length, stage.small ? 1 : 2);
      run = null;
      pause = 1.3;
    }

    function steer(dt) {
      const { w, h, media, pointer } = stage;
      const chase = pointer.active && !inside(media, pointer.x, pointer.y, 6);
      let target = pointer;
      if (!chase) {
        if (run.chased) {
          run.at = run.route.reduce((best, p, k) =>
            (Math.hypot(p.x - run.x, p.y - run.y) < Math.hypot(run.route[best].x - run.x, run.route[best].y - run.y) ? k : best), 0);
        }
        for (let k = 0; k < 12 && Math.hypot(run.route[run.at].x - run.x, run.route[run.at].y - run.y) < 20 * unit; k++) {
          run.at = (run.at + 1) % run.route.length;
        }
        target = run.route[run.at];
      }
      run.chased = chase;
      run.angle = turnTo(run.angle, Math.atan2(target.y - run.y, target.x - run.x), dt * (chase ? 5 : 9));
      const speed = stage.small ? 105 : 185;
      run.x += Math.cos(run.angle) * speed * dt;
      run.y += Math.sin(run.angle) * speed * dt;
      run.life -= dt;
      const edge = 5;
      if (run.life <= 0 || inside(media, run.x, run.y, 2) || run.x < edge || run.y < edge || run.x > w - edge || run.y > h - edge) explode();
    }

    function update(dt) {
      bits.update(dt, 40, 2);
      if (blast && (blast.age += dt) > 0.7) blast = null;
      if (!run) {
        pause -= dt;
        if (pause <= 0) launch();
        return;
      }
      clock += dt;
      steer(dt);
      if (!run) return;
      while (run.path.length < clock * RATE) run.path.push({ x: run.x, y: run.y });
      if (Math.random() < dt * 45) {
        bits.add({
          x: run.x - Math.cos(run.angle) * 14, y: run.y - Math.sin(run.angle) * 14,
          vx: rand(-34, 34), vy: rand(-34, 34), life: rand(0.4, 1), color: pick(['#ffe14a', '#ffc21c']), size: rand(1, 2.2)
        });
      }
    }

    function drawRun(ctx, path, look) {
      const end = Math.min(path.length - 1, Math.floor(clock * RATE));
      const gone = path === run?.path ? 0 : Math.max(0, clock * RATE - path.length);
      if (end < 2 || gone > 45) return;
      const start = Math.max(0, end - 52) + Math.round(gone);
      const span = Math.max(1, end - start);
      ctx.lineCap = 'round';
      [[3.4, 0.2], [1, 1]].forEach(([spread, alpha]) => {
        for (let k = start; k < end; k++) {
          const t = (k - start) / span;
          ctx.globalAlpha = alpha * look.alpha * (0.25 + t * 0.75);
          ctx.strokeStyle = alpha < 1 || t < 0.72 ? look.trail : t < 0.88 ? '#ffd84a' : '#fff6d6';
          ctx.lineWidth = (0.8 + t * 3) * spread * unit;
          ctx.beginPath();
          ctx.moveTo(path[k].x, path[k].y);
          ctx.lineTo(path[k + 1].x, path[k + 1].y);
          ctx.stroke();
        }
      });
      if (gone) return;

      const tip = path[end];
      const back = path[end - 2];
      const angle = Math.atan2(tip.y - back.y, tip.x - back.x);
      ctx.strokeStyle = '#ffe14a';
      ctx.lineWidth = 1.1 * unit;
      [5, 8, 11].forEach((k, i) => {
        const p = path[end - k];
        if (!p) return;
        ctx.globalAlpha = look.alpha * (0.8 - i * 0.2);
        ctx.beginPath();
        ctx.arc(p.x, p.y, (3.5 + i * 1.6) * unit, angle - 1.3, angle + 1.3);
        ctx.stroke();
      });

      ctx.save();
      ctx.globalAlpha = look.alpha;
      ctx.translate(tip.x, tip.y);
      ctx.rotate(angle);
      ctx.scale(unit, unit);
      ctx.fillStyle = look.head;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-4, -5.5);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-4, 5.5);
      ctx.fill();
      ctx.restore();
    }

    function drawLevel(ctx) {
      const { w, h, small } = stage;
      const inset = small ? 3 : 7;
      [[5, 0.12], [1.4, 0.6]].forEach(([width, alpha]) => {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#ffd84a';
        ctx.lineWidth = width;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(inset, inset, w - inset * 2, h - inset * 2, small ? 14 : 16);
        else ctx.rect(inset, inset, w - inset * 2, h - inset * 2);
        if (!small) {
          for (let k = 0; k < 9; k++) {
            ctx.rect(w * 0.16 + k * 9, h - inset - 8, 9, 8);
            ctx.rect(w * 0.78 + k * 9, inset, 9, 8);
          }
        }
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }

    function draw(ctx) {
      drawLevel(ctx);
      if (run) {
        runs.forEach((path, k) => drawRun(ctx, path, LOOKS[k + 1]));
        drawRun(ctx, run.path, LOOKS[0]);
      }
      ctx.globalAlpha = 1;
      bits.draw(ctx);
      if (!blast) return;
      const t = blast.age / 0.7;
      const grow = 1 - Math.pow(1 - Math.min(1, t * 2.2), 3);
      ctx.save();
      ctx.translate(blast.x, blast.y);
      ctx.scale(unit, unit);
      ctx.globalAlpha = clamp(1 - t, 0, 1) * 0.35;
      ctx.fillStyle = '#ff9a2a';
      ctx.beginPath();
      ctx.arc(0, 0, 38 * grow, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = clamp(1.3 - t * 1.5, 0, 1);
      ctx.strokeStyle = '#ffe14a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      blast.rays.forEach((r) => {
        ctx.moveTo(Math.cos(r.a) * r.l * grow * 0.5, Math.sin(r.a) * r.l * grow * 0.5);
        ctx.lineTo(Math.cos(r.a) * r.l * grow, Math.sin(r.a) * r.l * grow);
      });
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, 0, 15 * grow * clamp(1.4 - t * 1.6, 0, 1), 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    function still() {
      for (let k = 0; k < 200 && !(run && clock > 2); k++) update(1 / 30);
    }

    return { resize, update, draw, still, click: () => run && explode() };
  };
})();
