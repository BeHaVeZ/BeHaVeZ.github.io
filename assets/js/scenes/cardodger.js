(function() {
  "use strict";

  const { TAU, rand, pick, clamp, loadImage, particles } = RowScenes.tools;

  /* Car Dodger: the game's own vehicles, with the #47 car weaving through traffic */
  RowScenes.cardodger = function(stage) {
    // Sheet column and length in metres. Cells are 160 x 110 at 25px per metre: facing right on top, left below.
    const CARS = {
      player: { cell: 0, length: 4.2 },
      police: { cell: 1, length: 3.65 },
      blue: { cell: 2, length: 3.65 },
      green: { cell: 3, length: 3.65 },
      red: { cell: 4, length: 3.65 },
      purplePickup: { cell: 5, length: 3.5 },
      redPickup: { cell: 6, length: 3.5 },
      bus: { cell: 7, length: 5.96 },
      truck: { cell: 8, length: 5.83 }
    };
    const TRAFFIC = ['blue', 'green', 'red', 'purplePickup', 'redPickup', 'bus', 'truck'];
    const ROAD_SPEED = 150;
    const CLOSING = 88;
    const sheet = loadImage(stage, 'cars.webp');
    const smoke = particles(60);
    let scale = 1;
    let road = 48;
    let lanes = [];
    let oncoming = [];
    let traffic = [];
    let others = [];
    let wrecks = [];
    let queue = [];
    let player = null;
    let scroll = 0;
    let time = 0;
    let nextCar = 0;
    let nextOther = 0;

    function resize() {
      const { w, h, small } = stage;
      scale = small ? 4.6 : 8.4;
      road = small ? 21 : 38;
      lanes = small ? [h - 15, h - 5.5] : [h - 27, h - 10];
      oncoming = small ? [11, 20.5] : [19, 36];
      traffic = [];
      others = [];
      wrecks = [];
      player = { x: w * 0.3, y: lanes[0], lane: 0, tilt: 0, home: w * 0.3 };
      nextCar = 0;
      nextOther = 0;
      for (let k = 0; k < 300; k++) update(1 / 30);
    }

    function nextKind() {
      if (!queue.length) queue = TRAFFIC.slice().sort(() => Math.random() - 0.5);
      return queue.pop();
    }

    const size = (car) => CARS[car.kind].length * scale;

    function knock(car, list) {
      list.splice(list.indexOf(car), 1);
      const up = car.y > stage.h / 2 ? -1 : 1;
      wrecks.push({ ...car, left: list === others, turn: 0, vx: rand(-60, 120), vy: up * rand(90, 150), spin: pick([-1, 1]) * rand(6, 11), life: 1.1 });
      puff(car.x, car.y, 12);
    }

    function puff(x, y, count) {
      for (let k = 0; k < count; k++) {
        smoke.add({ x, y, vx: rand(-70, 10), vy: rand(-24, 24), life: rand(0.3, 0.7), fade: 1, size: rand(3, 8) * (stage.small ? 0.6 : 1), color: pick(['#9b9fa4', '#7f848a', '#b7babd']) });
      }
    }

    function update(dt) {
      const { w, pointer, small } = stage;
      const pace = small ? 0.65 : 1;
      time += dt;
      scroll = (scroll + ROAD_SPEED * pace * dt) % 40;
      smoke.update(dt);

      nextCar -= dt;
      if (nextCar <= 0) {
        const lane = pick([0, 1]);
        const clear = traffic.every((c) => c.x < w + 70 - (c.lane === lane ? 90 : 150) * pace);
        if (clear) traffic.push({ kind: nextKind(), lane, x: w + 70, y: lanes[lane] });
        nextCar = clear ? rand(1.2, 2.6) : 0.3;
      }
      traffic.forEach((car) => { car.x -= CLOSING * pace * dt; });
      traffic = traffic.filter((car) => car.x > -80);

      nextOther -= dt;
      if (nextOther <= 0) {
        const police = Math.random() < 0.3;
        const lane = police ? 0 : 1;
        const last = others.filter((c) => c.lane === lane).pop();
        if (!last || last.x < w - 60) {
          others.push({ kind: police ? 'police' : nextKind(), lane, x: w + 70, y: oncoming[lane], speed: (police ? 230 : 120) * pace });
        }
        nextOther = rand(1, 2.4);
      }
      others.forEach((car) => { car.x -= car.speed * dt; });
      others = others.filter((car) => car.x > -80);

      drive(dt, pointer);

      wrecks = wrecks.filter((car) => {
        car.x += car.vx * dt;
        car.y += car.vy * dt;
        car.turn += car.spin * dt;
        return (car.life -= dt) > 0;
      });
    }

    function drive(dt, pointer) {
      const reach = stage.small ? 60 : 105;
      const blocked = (lane, from, to) => traffic.some((c) => c.lane === lane && c.x - player.x > from && c.x - player.x < to);
      const scared = pointer.active && Math.abs(pointer.x - player.x) < 75 && pointer.y > lanes[0] - road * 0.6;
      const other = 1 - player.lane;
      const away = scared && Math.abs(pointer.y - lanes[player.lane]) < Math.abs(pointer.y - lanes[other]);

      if ((blocked(player.lane, 0, reach) || away) && !blocked(other, -reach * 0.5, reach * 0.8)) {
        player.lane = other;
        puff(player.x - size({ kind: 'player' }) / 2, player.y, 5);
      }
      const goal = scared ? player.x + Math.sign(player.x - pointer.x || 1) * 60 : player.home + Math.sin(time * 0.5) * stage.w * 0.08;
      player.x += clamp(goal - player.x, -1, 1) * Math.min(Math.abs(goal - player.x), 70 * dt);
      player.x = clamp(player.x, 40, stage.w - 60);

      const before = player.y;
      player.y += (lanes[player.lane] - player.y) * Math.min(1, dt * 7);
      player.tilt += (clamp((player.y - before) / dt / 150, -0.45, 0.45) - player.tilt) * Math.min(1, dt * 12);

      const hit = traffic.find((c) => Math.abs(c.x - player.x) < (size(c) + size({ kind: 'player' })) / 2 - 3 && Math.abs(c.y - player.y) < 10 * (stage.small ? 0.6 : 1));
      if (hit) knock(hit, traffic);
    }

    function drawCar(ctx, kind, x, y, angle, left, alpha = 1) {
      const car = CARS[kind];
      const zoom = scale / 25;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.globalAlpha = 0.35 * alpha;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(0, scale * 0.35, car.length * scale * 0.54, scale * 0.95, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.drawImage(sheet, car.cell * 160, left ? 110 : 0, 160, 110, -80 * zoom, -77.5 * zoom, 160 * zoom, 110 * zoom);
      if (kind === 'police') {
        const red = Math.floor(time * 7) % 2;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.5 * alpha;
        ctx.fillStyle = red ? '#ff2a2a' : '#2a6bff';
        ctx.beginPath();
        ctx.arc(0, -1.5 * scale + (red ? -0.3 : 0.3) * scale, scale * 0.95, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawRoad(ctx, y, direction) {
      const { w } = stage;
      const inner = y === 0 ? road : y;
      ctx.fillStyle = 'rgba(16, 18, 21, 0.45)';
      ctx.fillRect(0, y, w, road);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.fillRect(0, inner - 1, w, 1.5);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      for (let x = -40 - (direction * scroll) % 40; x < w + 40; x += 40) ctx.fillRect(x, (y === 0 ? (oncoming[0] + oncoming[1]) / 2 : (lanes[0] + lanes[1]) / 2) - 0.75, 18, 1.5);
    }

    function draw(ctx) {
      drawRoad(ctx, 0, 0.4);
      drawRoad(ctx, stage.h - road, 1);
      if (!sheet.naturalWidth) return;
      smoke.draw(ctx);
      const me = { kind: 'player', ...player, me: true };
      [...others.map((car) => ({ ...car, left: true })), ...traffic, me]
        .sort((a, b) => a.y - b.y)
        .forEach((car) => drawCar(ctx, car.kind, car.x, car.y, car.me ? player.tilt * 0.6 : 0, car.left));
      wrecks.forEach((car) => drawCar(ctx, car.kind, car.x, car.y, car.turn, car.left, clamp(car.life * 2, 0, 1)));
    }

    function click(x, y) {
      let best = null;
      [traffic, others].forEach((list) => list.forEach((car) => {
        const d = Math.hypot(car.x - x, car.y - y);
        if (!best || d < best.d) best = { car, list, d };
      }));
      if (best) knock(best.car, best.list);
    }

    return { resize, update, draw, click };
  };
})();
