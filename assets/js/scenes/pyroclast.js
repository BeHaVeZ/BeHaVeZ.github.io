(function() {
  "use strict";

  const { TAU, rand, pick, clamp, sprite, softDot, inside } = RowScenes.tools;

  /* Pyroclast: embers, smoke, explosions and the helicopter from the GitHub graph */
  RowScenes.pyroclast = function(stage) {
    const cloud = (light, dark) => sprite(96, 96, (ctx) => {
      for (let k = 0; k < 34; k++) {
        const a = rand(0, TAU);
        const d = Math.sqrt(Math.random()) * 25;
        const x = 48 + Math.cos(a) * d;
        const y = 48 + Math.sin(a) * d;
        const r = rand(10, 21);
        const tone = y + rand(-12, 12) < 44 ? light : dark;
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
        gradient.addColorStop(0, `rgba(${tone},0.34)`);
        gradient.addColorStop(1, `rgba(${tone},0)`);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 96, 96);
      }
    });
    const smoke = [0, 1, 2, 3].map((k) => (k % 2 ? cloud('150,157,167', '74,80,89') : cloud('176,183,193', '92,98,108')));
    const fire = softDot(64, [[0, '#fffbe0'], [0.25, '#ffd34d'], [0.55, 'rgba(255,122,24,0.75)'], [0.8, 'rgba(201,42,10,0.3)'], [1, 'rgba(122,21,3,0)']]);
    const flash = softDot(64, [[0, '#fff'], [0.35, 'rgba(255,243,196,0.9)'], [1, 'rgba(255,179,71,0)']]);
    const ember = softDot(12, [[0, '#fff1c9'], [0.35, '#ff9a3c'], [1, 'rgba(255,80,20,0)']]);

    const HULL = [
      ['M-214-70H-160L-168-60H-206Z', '#4d5763'], ['M-196-62H-178L-164-28H-206Z', '#8d99a6'],
      ['M124 4L96-8L72-26L44-40L-40-40L-150-30L-176-42H-206L-222-20L-206 4H-176L-150-12Z', '#c3ccd6'],
      ['M124 4L-150-12L-176 4L-60 10L-20 22L60 23L104 16Z', '#4d5763'],
      ['M124 4L40-10L-40-12L-60 10L-20 22L60 23L104 16Z', '#8d99a6'],
      ['M124 4L60 2L-20 22L60 23L104 16Z', '#4d5763'], ['M44-40L-40-40L-60-26L-40-12L40-10Z', '#8d99a6'],
      ['M40-37L70-24L94-7L58-9L34-22Z', '#1d3a4c'], ['M-34-40L-10-56L12-56L34-40Z', '#4d5763'],
      ['M-34-40L-10-56L0-40Z', '#c3ccd6'], ['M-4-66H4V-54H-4Z', '#4d5763'],
      ['M-20-4L30-2L22 10L-14 10Z', '#2a323b'], ['M-14 10H28L22 15H-10Z', '#c3ccd6']
    ].map(([d, color]) => [new Path2D(d), color]);

    let puffs = [];
    let embers = [];
    let sparks = [];
    let blasts = [];
    let spots = [];
    let heli = null;
    let nextBlast = 1.2;
    let nextHeli = 3;
    let nextPuff = 0;
    let time = 0;

    function resize() {
      const { w, h, media, text, small } = stage;
      spots = [];
      for (let k = 0; k < 400 && spots.length < 24; k++) {
        const x = rand(14, w - 14);
        const y = rand(h * 0.35, h - 14);
        if (!inside(media, x, y, 8) && !inside(text, x, y, small ? 2 : 10)) spots.push({ x, y });
      }
      if (!spots.length) spots.push({ x: w / 2, y: h - 12 });
      embers = Array.from({ length: small ? 22 : 46 }, () => newEmber(rand(0, h)));
      puffs = puffs.filter((p) => p.x < w && p.y < h);
    }

    function newEmber(y) {
      return { x: rand(0, stage.w), y: y ?? stage.h + rand(0, 30), v: rand(16, 46), sway: rand(0, TAU), size: rand(3, 8), life: rand(0.5, 1) };
    }

    function puff(x, y, size, vx, vy, life, alpha) {
      if (puffs.length >= (stage.small ? 34 : 70)) return;
      puffs.push({ x, y, size, vx, vy, life, age: 0, alpha, kind: pick([0, 1, 2, 3]), spin: rand(-0.4, 0.4), angle: rand(0, TAU) });
    }

    function explode(x, y, power) {
      if (blasts.length > 5) return;
      const s = power * (stage.small ? 0.7 : 1);
      blasts.push({ x, y, s, age: 0, balls: Array.from({ length: 9 }, () => ({ a: rand(0, TAU), d: rand(0, 15), r: rand(9, 19) })) });
      for (let k = 0; k < 9; k++) {
        const a = rand(0, TAU);
        puff(x + Math.cos(a) * 6, y + Math.sin(a) * 4, rand(34, 54) * s, Math.cos(a) * rand(6, 20), -rand(12, 32), rand(2.6, 4.6), 0.95);
      }
      for (let k = 0; k < 16 && sparks.length < 80; k++) {
        const a = rand(-Math.PI, 0.2);
        const v = rand(50, 190) * s;
        sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.4, 1) });
      }
      puffs.forEach((p) => {
        const dx = p.x - x;
        const dy = p.y - y;
        const d = Math.hypot(dx, dy) || 1;
        if (p.age > 0 && d < 130) {
          p.vx += dx / d * (130 - d) * 0.5;
          p.vy += dy / d * (130 - d) * 0.3;
        }
      });
    }

    function update(dt) {
      const { w, h, small, pointer } = stage;
      time += dt;

      nextBlast -= dt;
      if (nextBlast <= 0) {
        const spot = pick(spots);
        explode(spot.x, spot.y, rand(0.75, 1.1));
        nextBlast = rand(3.2, 6);
      }

      nextPuff -= dt;
      if (nextPuff <= 0) {
        puff(rand(-20, w), h + 12, rand(60, 100) * (small ? 0.7 : 1), rand(3, 10), -rand(8, 17), rand(5, 8), 0.6);
        nextPuff = small ? 0.7 : 0.36;
      }

      nextHeli -= dt;
      if (!heli && nextHeli <= 0) heli = { x: -70, y: small ? 17 : 27 };
      if (heli) {
        heli.x += dt * (small ? 62 : 96);
        if (heli.x > w + 80) {
          heli = null;
          nextHeli = rand(9, 15);
        }
      }

      embers.forEach((e) => {
        e.y -= e.v * dt;
        e.x += Math.sin(time * 1.6 + e.sway) * 9 * dt + 5 * dt;
        if (e.y < h * (1 - e.life) - 10) Object.assign(e, newEmber());
      });

      puffs = puffs.filter((p) => {
        p.age += dt;
        if (heli) {
          const dx = p.x - heli.x;
          const dy = p.y - heli.y;
          if (Math.abs(dx) < 75 && dy > -10 && dy < 130) {
            const push = (1 - Math.abs(dx) / 75) * (1 - Math.max(0, dy) / 130);
            p.vx += Math.sign(dx || 1) * push * 260 * dt;
            p.vy += push * 130 * dt;
          }
        }
        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < 85) {
            p.vx += dx / d * (85 - d) * 7 * dt + pointer.vx * 0.9 * dt;
            p.vy += dy / d * (85 - d) * 7 * dt + pointer.vy * 0.9 * dt;
          }
        }
        p.vx += (6 - p.vx) * dt * 0.9;
        p.vy += (-13 - p.vy) * dt * 0.9;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        return p.age < p.life;
      });

      sparks = sparks.filter((s) => {
        s.vy += 190 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        return (s.life -= dt) > 0;
      });
      blasts = blasts.filter((b) => (b.age += dt) < 0.9);
    }

    function dot(ctx, image, x, y, size, alpha, angle) {
      if (alpha <= 0.01) return;
      ctx.globalAlpha = alpha;
      if (!angle) {
        ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
        return;
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.drawImage(image, -size / 2, -size / 2, size, size);
      ctx.restore();
    }

    function draw(ctx) {
      puffs.forEach((p) => {
        const t = p.age / p.life;
        dot(ctx, smoke[p.kind], p.x, p.y, p.size * (0.6 + t * 1.5), p.alpha * Math.min(1, p.age * 4) * (1 - t), Math.sin(p.angle) * 0.4);
      });

      ctx.globalCompositeOperation = 'lighter';
      embers.forEach((e) => {
        const fade = clamp((e.y - stage.h * (1 - e.life)) / 80, 0, 1);
        dot(ctx, ember, e.x, e.y, e.size, fade * (0.6 + 0.4 * Math.sin(time * 9 + e.sway)));
      });
      ctx.globalCompositeOperation = 'source-over';

      blasts.forEach((b) => {
        const grow = 1 - Math.pow(1 - Math.min(1, b.age / 0.35), 3);
        b.balls.forEach((f) => {
          dot(ctx, fire, b.x + Math.cos(f.a) * f.d * grow * b.s, b.y + (Math.sin(f.a) * f.d * grow - b.age * 12) * b.s,
            f.r * 2.4 * b.s * (0.4 + grow * 0.8), clamp(1.25 - b.age * 1.7, 0, 1));
        });
        dot(ctx, flash, b.x, b.y, 92 * b.s, clamp(1 - b.age * 6, 0, 1));
        const ring = clamp(b.age / 0.55, 0, 1);
        if (ring < 1) {
          ctx.globalAlpha = (1 - ring) * 0.7;
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 0.5 + (1 - ring) * 3.5;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 58 * b.s * (1 - Math.pow(1 - ring, 3)), 0, TAU);
          ctx.stroke();
        }
      });

      ctx.strokeStyle = '#ffd37a';
      ctx.lineWidth = 1.5;
      sparks.forEach((s) => {
        ctx.globalAlpha = clamp(s.life * 2, 0, 1);
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * 0.035, s.y - s.vy * 0.035);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
      if (heli) drawHeli(ctx);
    }

    function drawHeli(ctx) {
      const scale = stage.small ? 0.16 : 0.26;
      ctx.save();
      ctx.translate(heli.x, heli.y + Math.sin(time * 2.4) * 1.5);
      ctx.rotate(0.11);
      ctx.scale(scale, scale);
      HULL.forEach(([path, color]) => {
        ctx.fillStyle = color;
        ctx.fill(path);
      });
      ctx.fillStyle = '#2a323b';
      ctx.beginPath();
      ctx.arc(-192, -19, 20, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#c9d1d9';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = time * 22 + k * Math.PI / 4;
        ctx.moveTo(-192 + Math.cos(a) * 17, -19 + Math.sin(a) * 17);
        ctx.lineTo(-192 - Math.cos(a) * 17, -19 - Math.sin(a) * 17);
      }
      ctx.stroke();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = '#c9d1d9';
      ctx.beginPath();
      ctx.ellipse(0, -64, 168, 8, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      const reach = 168 * (0.3 + 0.7 * Math.abs(Math.cos(time * 21)));
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-reach, -64);
      ctx.lineTo(reach, -64);
      ctx.stroke();
      ctx.restore();
    }

    function still() {
      heli = { x: stage.w * 0.32, y: stage.small ? 17 : 27 };
      const spot = spots.reduce((a, b) => (b.y > a.y ? b : a));
      explode(spot.x, spot.y, 1);
      update(0.16);
    }

    return { resize, update, draw, still, click: (x, y) => explode(x, y, 1.05) };
  };
})();
