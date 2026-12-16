(function() {
  "use strict";

  const { TAU, rand, pick, clamp, turnTo, inside, loadImage, freeSpots, particles } = RowScenes.tools;

  // Rows of the sprite sheet: top, cell width, cell height, frames.
  const CELLS = {
    ship: [0, 30, 28, 6],
    shield: [28, 32, 30, 10],
    enemy: [124, 38, 34, 9],
    enemyBoom: [158, 66, 66, 9],
    rock: [224, 98, 98, 7],
    shot: [322, 10, 18, 4],
    enemyShot: [340, 12, 14, 8],
    bar: [354, 44, 13, 6]
  };
  const FRAME_RATE = 12;

  /* Space Combat Arena: dogfights between drifting asteroids, with the prototype's own sprites */
  RowScenes.sca = function(stage) {
    const bits = particles(120);
    const sheet = loadImage(stage, 'sca.png');
    let unit = 1.2;
    let spots = [];
    let stars = [];
    let rocks = [];
    let shots = [];
    let booms = [];
    let ship = null;
    let raiders = [];
    let time = 0;

    function resize() {
      const { w, h, small } = stage;
      unit = small ? 0.8 : 1.2;
      spots = freeSpots(stage, small ? 11 : 21, small ? 11 : 21, small ? 0 : 6);
      if (!spots.length) spots = [{ x: w / 2, y: 20 }];
      stars = Array.from({ length: small ? 30 : 80 }, () => ({ x: Math.round(rand(0, w)), y: Math.round(rand(0, h)), kind: pick([0, 0, 0, 1, 1, 2]), phase: rand(0, TAU), color: pick(['#ffffff', '#9fd4ea', '#6f9fd0']) }));
      rocks = Array.from({ length: small ? 4 : 8 }, () => drift({ x: rand(0, w), y: rand(0, h) }));
      shots = [];
      booms = [];
      ship = flyer({ speed: small ? 46 : 84, turn: 3.2 });
      raiders = Array.from({ length: small ? 1 : 2 }, () => flyer({ speed: small ? 32 : 56, turn: 2, raider: true }));
    }

    function drift(at) {
      return { ...at, size: rand(0.45, 0.85), vx: pick([-1, 1]) * rand(4, 14), vy: rand(-8, 8), angle: rand(0, TAU), spin: rand(-0.6, 0.6), broken: -1 };
    }

    function flyer(base) {
      const at = pick(spots);
      return { ...base, x: at.x, y: at.y, angle: rand(0, TAU), goal: pick(spots), reload: rand(0.5, 1.5), health: 4, hurt: 0, firing: 9, age: 0, trail: [] };
    }

    function steer(f, target, dt) {
      f.age += dt;
      f.reload -= dt;
      f.hurt = Math.max(0, f.hurt - dt);
      f.firing += dt;
      f.angle = turnTo(f.angle, Math.atan2(target.y - f.y, target.x - f.x), dt * f.turn);
      f.x += Math.cos(f.angle) * f.speed * dt;
      f.y += Math.sin(f.angle) * f.speed * dt;
      f.trail.push({ x: f.x - Math.cos(f.angle) * 12 * unit, y: f.y - Math.sin(f.angle) * 12 * unit, at: time });
      while (time - f.trail[0].at > 0.5) f.trail.shift();
    }

    function patrol(f, dt) {
      if (Math.hypot(f.goal.x - f.x, f.goal.y - f.y) < 40 || Math.random() < dt * 0.12) {
        const near = spots.filter((s) => Math.hypot(s.x - f.x, s.y - f.y) < 330);
        f.goal = pick(near.length ? near : spots);
      }
      steer(f, f.goal, dt);
    }

    function fire(f) {
      const speed = f.raider ? 170 : 270;
      shots.push({
        x: f.x + Math.cos(f.angle) * 15 * unit, y: f.y + Math.sin(f.angle) * 15 * unit,
        vx: Math.cos(f.angle) * speed, vy: Math.sin(f.angle) * speed, angle: f.angle, raider: f.raider, life: 1.5
      });
      f.firing = 0;
      f.reload = f.raider ? rand(1.4, 2.6) : rand(0.5, 0.8);
    }

    function aimed(f, target) {
      const d = Math.hypot(target.x - f.x, target.y - f.y);
      const off = Math.abs(turnTo(0, Math.atan2(target.y - f.y, target.x - f.x) - f.angle, 9));
      return d < 260 && off < 0.22;
    }

    function update(dt) {
      const { pointer, media, w, h } = stage;
      time += dt;
      bits.update(dt);

      const follow = pointer.active && !inside(media, pointer.x, pointer.y);
      if (follow) steer(ship, pointer, dt);
      else {
        const prey = raiders.reduce((a, b) => (Math.hypot(b.x - ship.x, b.y - ship.y) < Math.hypot(a.x - ship.x, a.y - ship.y) ? b : a));
        if (Math.hypot(prey.x - ship.x, prey.y - ship.y) < 240 && prey.age > 0.5) steer(ship, prey, dt);
        else patrol(ship, dt);
      }
      if (ship.reload <= 0 && raiders.some((r) => aimed(ship, r))) fire(ship);

      raiders.forEach((r, k) => {
        patrol(r, dt);
        if (r.reload <= 0 && aimed(r, ship)) fire(r);
        if (r.health > 0) return;
        booms.push({ x: r.x, y: r.y, angle: r.angle, age: 0 });
        raiders[k] = flyer({ speed: r.speed, turn: r.turn, raider: true });
      });

      rocks.forEach((r) => {
        r.x = (r.x + r.vx * dt + w + 60) % (w + 40) - 20;
        r.y = (r.y + r.vy * dt + h + 60) % (h + 40) - 20;
        r.angle += r.spin * dt;
        if (r.broken >= 0 && (r.broken += dt) * FRAME_RATE >= 7) Object.assign(r, drift({ x: -20, y: rand(0, h) }));
      });

      shots = shots.filter((s) => {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const target = (s.raider ? [ship] : raiders).find((f) => f.age > 0.5 && Math.hypot(f.x - s.x, f.y - s.y) < 14 * unit);
        if (target) {
          target.hurt = s.raider ? 10 / FRAME_RATE : 0.18;
          target.health -= s.raider ? 0 : 1;
          bits.burst(s.x, s.y, 6, 70, ['#ffd24a', '#ff9a1c'], { size: 1.6 * unit });
          return false;
        }
        const struck = rocks.find((r) => r.broken < 0 && Math.hypot(r.x - s.x, r.y - s.y) < 19 * r.size * unit);
        if (struck) {
          struck.broken = 0;
          return false;
        }
        return (s.life -= dt) > 0;
      });
      booms = booms.filter((b) => (b.age += dt) * FRAME_RATE < 9);
    }

    function stamp(ctx, name, frame, x, y, angle, scale = unit) {
      const [top, w, h, count] = CELLS[name];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle + Math.PI / 2);
      ctx.drawImage(sheet, (Math.floor(frame) % count) * w, top, w, h, -w * scale / 2, -h * scale / 2, w * scale, h * scale);
      ctx.restore();
    }

    function drawFlyer(ctx, f) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = f.raider ? '#599960' : '#adfaef';
      for (let k = 1; k < f.trail.length; k++) {
        const fresh = 1 - (time - f.trail[k].at) / 0.5;
        ctx.globalAlpha = clamp(fresh, 0, 1);
        ctx.lineWidth = Math.max(0.1, fresh * 3 * unit);
        ctx.beginPath();
        ctx.moveTo(f.trail[k - 1].x, f.trail[k - 1].y);
        ctx.lineTo(f.trail[k].x, f.trail[k].y);
        ctx.stroke();
      }
      const name = f.raider ? 'enemy' : 'ship';
      const frame = f.firing * FRAME_RATE * 2;
      ctx.globalAlpha = f.raider && f.hurt > 0 ? 0.5 : clamp(f.age * 2, 0, 1);
      stamp(ctx, name, frame < CELLS[name][3] ? frame : 0, f.x, f.y, f.angle);
      if (!f.raider && f.hurt > 0) stamp(ctx, 'shield', 10 - f.hurt * FRAME_RATE, f.x, f.y, f.angle);
      ctx.globalAlpha = 1;
      if (f.raider && f.health < 4) stamp(ctx, 'bar', [0, 1, 2, 4][f.health], f.x, f.y - 25 * unit, -Math.PI / 2, unit * 0.6);
    }

    function draw(ctx) {
      const px = stage.small ? 0.6 : 1;
      stars.forEach((s) => {
        ctx.globalAlpha = 0.35 + 0.6 * Math.max(0, Math.sin(time * 1.4 + s.phase));
        ctx.fillStyle = s.color;
        ctx.fillRect(s.x, s.y, px * 2, px * 2);
        if (!s.kind) return;
        const arm = px * 2 * s.kind;
        ctx.fillRect(s.x - arm, s.y + px / 2, arm * 2 + px * 2, px);
        ctx.fillRect(s.x + px / 2, s.y - arm, px, arm * 2 + px * 2);
      });
      ctx.globalAlpha = 1;

      if (!sheet.naturalWidth) return;
      ctx.imageSmoothingEnabled = false;
      rocks.forEach((r) => stamp(ctx, 'rock', Math.max(0, r.broken) * FRAME_RATE, r.x, r.y, r.angle, r.size * unit));
      shots.forEach((s) => stamp(ctx, s.raider ? 'enemyShot' : 'shot', s.life * FRAME_RATE, s.x, s.y, s.angle));
      raiders.forEach((r) => drawFlyer(ctx, r));
      drawFlyer(ctx, ship);
      booms.forEach((b) => stamp(ctx, 'enemyBoom', b.age * FRAME_RATE, b.x, b.y, b.angle));
      ctx.imageSmoothingEnabled = true;
      bits.draw(ctx);
    }

    function click(x, y) {
      ship.angle = Math.atan2(y - ship.y, x - ship.x);
      fire(ship);
    }

    return { resize, update, draw, click };
  };
})();
