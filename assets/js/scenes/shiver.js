(function() {
  "use strict";

  const { TAU, rand, pick, clamp, softDot, loadImage, freeSpots } = RowScenes.tools;

  /* Shiver Thy Timbers: the ghost from the logo haunts the card above a dark sea */
  RowScenes.shiver = function(stage) {
    const WAVES = [
      { height: 34, color: 'rgba(20, 66, 70, 0.85)', speed: 0.5, length: 74, crest: 0.14 },
      { height: 24, color: 'rgba(14, 50, 55, 0.95)', speed: -0.7, length: 58, crest: 0.22 },
      { height: 13, color: 'rgba(8, 34, 38, 1)', speed: 1, length: 46, crest: 0.36 }
    ];
    const image = loadImage(stage, 'ghost.webp');
    const aura = softDot(96, [[0, 'rgba(95,245,200,0.5)'], [0.5, 'rgba(60,200,160,0.16)'], [1, 'rgba(40,160,130,0)']]);
    const mote = softDot(12, [[0, '#d8fff2'], [0.4, 'rgba(95,235,195,0.8)'], [1, 'rgba(60,200,160,0)']]);
    const light = softDot(96, [[0, 'rgba(255,214,130,0.65)'], [0.45, 'rgba(255,160,60,0.2)'], [1, 'rgba(255,140,40,0)']]);
    let spots = [];
    let ghosts = [];
    let motes = [];
    let lamp = null;
    let unit = 1;
    let time = 0;

    function resize() {
      const { w, h, media, text, small } = stage;
      unit = small ? 0.5 : 1;
      spots = freeSpots(stage, 28 * unit, 26 * unit, -6).filter((s) => s.y < h - 36 * unit);
      ghosts = Array.from({ length: small ? 1 : 2 }, (_, k) => haunt({ size: k ? 0.72 : 1 }, rand(0, 1.5)));
      motes = Array.from({ length: small ? 14 : 30 }, () => ({ x: rand(0, w), y: rand(0, h), v: rand(5, 15), phase: rand(0, TAU), size: rand(3, 8) }));
      const gap = Math.max(media.x, text.x) - 24;
      lamp = small ? { x: w - 11, rope: 8 } : { x: gap, rope: 20 };
    }

    function haunt(ghost, delay, at) {
      const spot = at || (spots.length ? pick(spots) : { x: stage.w / 2, y: 20 });
      return Object.assign(ghost, { x: spot.x, y: spot.y, way: pick([-1, 1]), age: -delay, life: rand(5, 8), phase: rand(0, TAU), scared: 0, alpha: 0 });
    }

    function update(dt) {
      const { pointer, w, h } = stage;
      time += dt;
      ghosts.forEach((ghost) => {
        ghost.age += dt;
        if (ghost.age < 0) return;
        ghost.x += ghost.way * (ghost.scared ? 70 : 15) * unit * dt;
        if (!ghost.scared && ghost.age > 0.6 && pointer.active && Math.hypot(pointer.x - ghost.x, pointer.y - ghost.y) < 62) {
          ghost.scared = 1;
          ghost.way = Math.sign(ghost.x - pointer.x) || 1;
          ghost.life = Math.min(ghost.life, ghost.age + 0.7);
        }
        const goal = Math.min(1, ghost.age * 1.1, Math.max(0, (ghost.life - ghost.age) * 1.3));
        ghost.alpha = goal * 0.92;
        if (ghost.age >= ghost.life) haunt(ghost, rand(0.6, 2));
      });
      motes.forEach((m) => {
        m.y -= m.v * dt;
        m.x += Math.sin(time * 0.8 + m.phase) * 7 * dt;
        if (m.y < -8) {
          m.y = h - 10;
          m.x = rand(0, w);
        }
      });
    }

    function drawGhost(ctx, ghost) {
      if (ghost.age < 0 || ghost.alpha <= 0.01 || !image.naturalWidth) return;
      const size = 54 * ghost.size * unit;
      ctx.save();
      ctx.translate(ghost.x, ghost.y + Math.sin(time * 1.9 + ghost.phase) * 3 * unit);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = ghost.alpha * 0.8;
      ctx.drawImage(aura, -size, -size, size * 2, size * 2);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = ghost.alpha;
      ctx.rotate(Math.sin(time * 1.3 + ghost.phase) * 0.09);
      const squash = Math.sin(time * 3.1 + ghost.phase) * 0.035;
      ctx.scale(-ghost.way * (1 + squash), 1 - squash);
      const height = size * image.naturalHeight / image.naturalWidth;
      ctx.drawImage(image, -size / 2, -height / 2, size, height);
      ctx.restore();
    }

    function drawLamp(ctx) {
      const flicker = 0.85 + 0.15 * Math.sin(time * 9) * Math.sin(time * 3.7);
      ctx.save();
      ctx.translate(lamp.x, -2);
      ctx.rotate(Math.sin(time * 1.1) * 0.16);
      ctx.strokeStyle = '#8a7650';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, lamp.rope);
      ctx.stroke();
      ctx.translate(0, lamp.rope);
      ctx.scale(unit, unit);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = flicker;
      ctx.drawImage(light, -62, -50, 124, 124);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffd98a';
      ctx.fillRect(-5, 5, 10, 13);
      ctx.fillStyle = '#fff6d8';
      ctx.fillRect(-2, 9, 4, 8);
      ctx.fillStyle = '#4b3a22';
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(4, 0);
      ctx.lineTo(8, 6);
      ctx.lineTo(-8, 6);
      ctx.fill();
      ctx.fillRect(-7, 18, 14, 3.5);
      [-6, -0.7, 4.6].forEach((x) => ctx.fillRect(x, 5, 1.4, 14));
      ctx.restore();
    }

    function drawSea(ctx) {
      const { w, h } = stage;
      WAVES.forEach((wave, k) => {
        const top = (x) => h - wave.height * unit
          + Math.sin(x / (wave.length * unit) + time * wave.speed) * 4 * unit
          + Math.sin(x / (wave.length * unit * 0.45) - time * wave.speed * 1.7 + k) * 1.6 * unit;
        ctx.beginPath();
        for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, top(x));
        ctx.strokeStyle = `rgba(140, 240, 210, ${wave.crest})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.lineTo(w + 8, h + 2);
        ctx.lineTo(0, h + 2);
        ctx.fillStyle = wave.color;
        ctx.fill();
      });
    }

    function draw(ctx) {
      ghosts.forEach((ghost) => drawGhost(ctx, ghost));
      drawSea(ctx);
      drawLamp(ctx);
      ctx.globalCompositeOperation = 'lighter';
      motes.forEach((m) => {
        ctx.globalAlpha = clamp(0.35 + 0.45 * Math.sin(time * 1.6 + m.phase), 0, 1);
        ctx.drawImage(mote, m.x, m.y, m.size, m.size);
      });
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    function still() {
      ghosts.forEach((ghost) => {
        haunt(ghost, 0);
        ghost.alpha = 0.92;
      });
    }

    return { resize, update, draw, still, click: (x, y) => haunt(ghosts[0], 0, { x, y }) };
  };
})();
