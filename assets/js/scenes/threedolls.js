(function() {
  "use strict";

  const { TAU, rand, pick, clamp, softDot } = RowScenes.tools;

  /* The Three Dolls: three pairs of eyes in the dark that watch the visitor */
  RowScenes.threedolls = function(stage) {
    const IRIS = ['#c8281e', '#4f9a3c', '#3f78c4'];
    const glow = softDot(128, [[0, 'rgba(255,186,92,0.55)'], [0.4, 'rgba(206,116,38,0.22)'], [1, 'rgba(120,50,10,0)']]);
    const mote = softDot(10, [[0, 'rgba(255,214,160,0.9)'], [1, 'rgba(255,190,120,0)']]);
    let spots = [];
    let dolls = [];
    let dust = [];
    let time = 0;
    let light = 1;
    let dip = 0;
    let nextDip = 3;

    function resize() {
      const { w, h, media, text, small } = stage;
      const s = small ? 0.62 : 1;
      spots = [];
      for (let x = 26 * s; x <= w - 26 * s; x += 14) {
        for (let y = 17 * s; y <= h - 14 * s; y += 12) {
          const hits = (b, px) => x + 22 * s > b.x - px && x - 22 * s < b.x + b.w + px && y + 10 * s > b.y - px && y - 14 * s < b.y + b.h + px;
          const corner = Math.min(x, w - x) < 40 * s && Math.min(y, h - y) < 30 * s;
          if (!corner && !hits(media, 0) && !hits(text, small ? -4 : 0)) spots.push({ x, y });
        }
      }
      dolls = IRIS.map((color, i) => ({ color, open: 0, target: 0, timer: 0.3 + i * 1.3, spot: null, look: { x: 0, y: 0 }, blink: rand(2, 5), idle: rand(0, 9) }));
      dust = Array.from({ length: small ? 16 : 34 }, () => ({ x: rand(0, w), y: rand(0, h), v: rand(3, 9), phase: rand(0, TAU), size: rand(2, 5) }));
    }

    function place(doll) {
      const free = spots.filter((p) => dolls.every((d) => d === doll || !d.spot || Math.hypot(d.spot.x - p.x, d.spot.y - p.y) > 150)
        && !(stage.pointer.active && Math.hypot(stage.pointer.x - p.x, stage.pointer.y - p.y) < 140));
      doll.spot = free.length ? pick(free) : null;
      doll.target = doll.spot ? 1 : 0;
      doll.timer = doll.spot ? rand(4.5, 9) : 1;
      doll.tilt = rand(-0.1, 0.1);
    }

    function update(dt) {
      const { pointer, w, h } = stage;
      time += dt;
      nextDip -= dt;
      if (nextDip <= 0) {
        dip = rand(0.25, 0.6);
        nextDip = rand(2.5, 7);
      }
      dip = Math.max(0, dip - dt);
      const goal = (dip > 0 ? 0.55 : 1) * (0.92 + 0.08 * Math.sin(time * 5.1) * Math.sin(time * 2.3));
      light += (goal - light) * Math.min(1, dt * 9);

      dolls.forEach((doll) => {
        doll.timer -= dt;
        doll.blink -= dt;
        if (doll.blink < -0.16) doll.blink = rand(1.8, 5);
        const near = doll.spot && pointer.active && Math.hypot(pointer.x - doll.spot.x, pointer.y - doll.spot.y) < 62;
        if (near && doll.target) {
          doll.target = 0;
          doll.timer = rand(1.4, 2.6);
        } else if (doll.timer <= 0) {
          if (doll.target) {
            doll.target = 0;
            doll.timer = rand(1, 2.6);
          } else {
            place(doll);
          }
        }
        doll.open += (doll.target - doll.open) * Math.min(1, dt * (doll.target ? 3.2 : 12));
        if (!doll.spot) return;
        let dx = Math.sin(time * 0.6 + doll.idle);
        let dy = Math.sin(time * 0.43 + doll.idle * 2) * 0.5;
        if (pointer.active) {
          const d = Math.hypot(pointer.x - doll.spot.x, pointer.y - doll.spot.y) || 1;
          dx = (pointer.x - doll.spot.x) / d;
          dy = (pointer.y - doll.spot.y) / d;
        }
        doll.look.x += (dx - doll.look.x) * Math.min(1, dt * 7);
        doll.look.y += (dy - doll.look.y) * Math.min(1, dt * 7);
      });

      dust.forEach((m) => {
        m.y -= m.v * dt;
        m.x += Math.sin(time * 0.7 + m.phase) * 5 * dt;
        if (m.y < -6) {
          m.y = h + 6;
          m.x = rand(0, w);
        }
      });
    }

    function draw(ctx) {
      const { w, h, small } = stage;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = light * 0.7;
      const reach = small ? 360 : 620;
      ctx.drawImage(glow, w - reach * 0.55, h - reach * 0.5, reach, reach);
      dust.forEach((m) => {
        const lamp = clamp(1.1 - Math.hypot(w - m.x, h - m.y) / (reach * 0.9), 0.12, 1);
        ctx.globalAlpha = lamp * light * (0.45 + 0.35 * Math.sin(time + m.phase));
        ctx.drawImage(mote, m.x, m.y, m.size, m.size);
      });
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      dolls.forEach((doll) => {
        if (doll.spot && doll.open > 0.03) drawEyes(ctx, doll, small ? 0.62 : 1);
      });
    }

    function drawEyes(ctx, doll, s) {
      const shut = doll.blink < 0 ? 0.08 : 1;
      const lid = doll.open * shut;
      ctx.save();
      ctx.translate(doll.spot.x, doll.spot.y);
      ctx.rotate(doll.tilt);
      ctx.scale(s, s);
      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.translate(side * 11, 0);
        ctx.globalAlpha = Math.min(1, doll.open * 1.4);
        ctx.beginPath();
        ctx.ellipse(0, 0, 8, Math.max(0.5, 7 * lid), 0, 0, TAU);
        ctx.fillStyle = '#d8c49c';
        ctx.fill();
        ctx.save();
        ctx.clip();
        const x = doll.look.x * 3;
        const y = doll.look.y * 2.4;
        ctx.fillStyle = doll.color;
        ctx.beginPath();
        ctx.arc(x, y, 4.9, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#080203';
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.arc(x + 1.7, y - 1.9, 1.2, 0, TAU);
        ctx.fill();
        const shade = ctx.createLinearGradient(0, -7, 0, 3);
        shade.addColorStop(0, 'rgba(20,4,2,0.75)');
        shade.addColorStop(1, 'rgba(20,4,2,0)');
        ctx.fillStyle = shade;
        ctx.fillRect(-9, -8, 18, 12);
        ctx.restore();
        ctx.strokeStyle = '#4a2c1c';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(side * 9, -12.5);
        ctx.quadraticCurveTo(side * 2, -12.5, side * -6, -7.6);
        ctx.stroke();
        ctx.restore();
      });
      ctx.restore();
    }

    function still() {
      dolls.forEach((doll) => {
        place(doll);
        doll.open = 1;
        doll.blink = 3;
      });
    }

    return { resize, update, draw, still, soften: 0.2 };
  };
})();
