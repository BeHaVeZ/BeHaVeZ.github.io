(function() {
  "use strict";

  const { TAU, rand, pick, clamp, softDot, loadImage, particles } = RowScenes.tools;

  /* Tower Trouble: the two wizard towers from the logo trade spells under the stars */
  RowScenes.towertrouble = function(stage) {
    const TOWERS = [
      { sx: 0, height: 175, tip: 0.94, colors: ['#8fd0ff', '#4aa8ff', '#e2f4ff'] },
      { sx: 174, height: 218, tip: 0.96, colors: ['#ff9a6b', '#ff5a3c', '#ffe0c8'] }
    ];
    const image = loadImage(stage, 'towers.webp');
    const orbs = [
      softDot(48, [[0, '#ffffff'], [0.25, '#bfe6ff'], [0.55, 'rgba(74,168,255,0.5)'], [1, 'rgba(50,120,255,0)']]),
      softDot(48, [[0, '#ffffff'], [0.25, '#ffd2b0'], [0.55, 'rgba(255,90,60,0.5)'], [1, 'rgba(255,50,30,0)']])
    ];
    const bits = particles(190);
    let stars = [];
    let spells = [];
    let flashes = [];
    let shooting = null;
    let towers = [];
    let turn = 0;
    let nextSpell = 0.8;
    let nextShooting = 2;
    let time = 0;

    function resize() {
      const { w, h, text, small } = stage;
      const under = h - text.y - text.h;
      const size = small ? 44 : clamp(under - 18, 46, 128);
      const scale = size / 218;
      const from = small ? w - 112 : text.x + 85 * scale + 4;
      const to = small ? w - 24 : Math.min(w - 12, text.x + text.w + 20) - 85 * scale;
      towers = TOWERS.map((tower, k) => ({ ...tower, x: k ? to : from, scale, shake: 0, charge: 0, top: h - tower.height * scale * tower.tip }));
      stars = Array.from({ length: small ? 26 : 70 }, () => ({ x: rand(0, w), y: rand(0, h), size: rand(0.8, 2.2), phase: rand(0, TAU), speed: rand(0.8, 2.6) }));
      spells = [];
      flashes = [];
    }

    function cast() {
      const a = towers[turn];
      const b = towers[1 - turn];
      spells.push({ from: turn, x1: a.x, y1: a.top, x2: b.x, y2: b.top + 16 * b.scale * 4, lift: rand(0.35, 0.95) * (stage.small ? 26 : 62), t: 0, speed: rand(0.9, 1.3) });
      bits.burst(a.x, a.top, 9, 70, a.colors);
      a.charge = 0;
      turn = 1 - turn;
      nextSpell = rand(1.1, 2.3);
    }

    function boom(x, y, colors, power, kind) {
      flashes.push({ x, y, age: 0, kind, power });
      bits.burst(x, y, Math.round(26 * power), 150 * power, colors);
    }

    function update(dt) {
      const { pointer, w, h } = stage;
      time += dt;
      bits.update(dt, 60);

      nextSpell -= dt;
      towers[turn].charge = clamp(1 - nextSpell / 0.7, 0, 1);
      if (nextSpell <= 0) cast();

      spells = spells.filter((s) => {
        s.t += dt * s.speed;
        s.x = s.x1 + (s.x2 - s.x1) * s.t;
        s.y = s.y1 + (s.y2 - s.y1) * s.t - Math.sin(s.t * Math.PI) * s.lift;
        bits.add({ x: s.x, y: s.y, vx: rand(-16, 16), vy: rand(-16, 16), life: rand(0.25, 0.6), color: pick(TOWERS[s.from].colors), size: rand(1, 2.6) });
        if (s.t < 1) return true;
        boom(s.x2, s.y2, TOWERS[s.from].colors, stage.small ? 0.5 : 0.9, s.from);
        towers[1 - s.from].shake = 1;
        return false;
      });
      flashes = flashes.filter((f) => (f.age += dt) < 0.45);
      towers.forEach((tower) => { tower.shake = Math.max(0, tower.shake - dt * 2.4); });

      nextShooting -= dt;
      if (nextShooting <= 0) {
        shooting = { x: rand(w * 0.2, w), y: rand(0, h * 0.2), age: 0 };
        nextShooting = rand(4, 8);
      }
      if (shooting) {
        shooting.x -= 420 * dt;
        shooting.y += 150 * dt;
        if ((shooting.age += dt) > 0.8) shooting = null;
      }

      if (pointer.active && Math.hypot(pointer.vx, pointer.vy) > 25 && Math.random() < dt * 60) {
        bits.add({ x: pointer.x + rand(-5, 5), y: pointer.y + rand(-5, 5), vx: rand(-20, 20), vy: rand(-30, 5), life: rand(0.4, 0.9), color: pick(['#ffe9a8', '#8fd0ff', '#ff9a6b', '#ffffff']), size: rand(1.4, 3.2) });
      }
    }

    function drawTower(ctx, tower, k) {
      const width = 170 * tower.scale;
      const height = tower.height * tower.scale;
      const wobble = Math.sin(time * 50) * tower.shake * 0.05;
      ctx.save();
      ctx.translate(tower.x, stage.h + 2);
      ctx.rotate(wobble);
      const breathe = 1 + Math.sin(time * 1.6 + k * 2) * 0.012;
      ctx.scale(1 / breathe, breathe);
      ctx.drawImage(image, tower.sx, 0, 170, tower.height, -width / 2, -height, width, height);
      ctx.restore();
      if (tower.charge > 0) {
        const size = (stage.small ? 16 : 34) * tower.charge;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = tower.charge;
        ctx.drawImage(orbs[k], tower.x - size / 2, tower.top - size / 2, size, size);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }
    }

    function draw(ctx) {
      ctx.fillStyle = '#fff';
      stars.forEach((s) => {
        const glow = 0.5 + 0.5 * Math.sin(time * s.speed + s.phase);
        ctx.globalAlpha = 0.15 + glow * 0.75;
        ctx.fillRect(s.x, s.y, s.size, s.size);
        if (s.size > 1.9 && glow > 0.75) {
          ctx.fillRect(s.x - 2.5, s.y + s.size / 2 - 0.3, s.size + 5, 0.7);
          ctx.fillRect(s.x + s.size / 2 - 0.3, s.y - 2.5, 0.7, s.size + 5);
        }
      });
      if (shooting) {
        ctx.globalAlpha = clamp(1 - shooting.age / 0.8, 0, 1);
        ctx.strokeStyle = '#dcefff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(shooting.x, shooting.y);
        ctx.lineTo(shooting.x + 42, shooting.y - 15);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      if (image.naturalWidth) towers.forEach((tower, k) => drawTower(ctx, tower, k));
      bits.draw(ctx);

      ctx.globalCompositeOperation = 'lighter';
      const orb = stage.small ? 16 : 30;
      spells.forEach((s) => ctx.drawImage(orbs[s.from], s.x - orb / 2, s.y - orb / 2, orb, orb));
      flashes.forEach((f) => {
        const t = f.age / 0.45;
        const size = 90 * f.power * (0.4 + t);
        ctx.globalAlpha = 1 - t;
        ctx.drawImage(orbs[f.kind], f.x - size / 2, f.y - size / 2, size, size);
      });
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    function still() {
      for (let k = 0; k < 200 && !(spells[0]?.t > 0.4); k++) update(1 / 30);
      shooting = null;
    }

    function click(x, y) {
      const kind = pick([0, 1]);
      boom(x, y, TOWERS[kind].colors, 1.2, kind);
    }

    return { resize, update, draw, still, click };
  };
})();
