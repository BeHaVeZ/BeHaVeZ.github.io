(function() {
  "use strict";

  const { rand, pick, turnTo, inside, loadImage } = RowScenes.tools;

  /* Tron BattleTanks: the game's own sprites and shooting rules, patrolling around the video and the text */
  RowScenes.tron = function(stage) {
    // Sprite sheet: first row is four tanks, the turret and two bullets, 36px apart, then one animation per row.
    const KINDS = [
      { cell: 0, team: 'player' },
      { cell: 1, team: 'enemy' },
      { cell: 2, team: 'player' },
      { cell: 3, team: 'enemy' }
    ];
    const EFFECTS = {
      tank: { row: 32, size: 48, frames: 7 },
      spawn: { row: 80, size: 48, frames: 7 },
      bullet: { row: 128, size: 48, frames: 8 },
      spark: { row: 176, size: 32, frames: 8 }
    };
    const CELL = 28;
    const sheet = loadImage(stage, 'tron.png');

    let nodes = [];
    let tanks = [];
    let shots = [];
    let effects = [];
    let scale = 1;

    function resize() {
      const { w, h, media, text, small } = stage;
      scale = small ? 0.5 : 1;
      const pad = small ? 9 : 17;
      const blocked = (x, y) => inside(media, x, y, pad) || inside(text, x, y, small ? 4 : 15);

      const lanes = (length, main) => {
        const list = main.filter((v) => v > 0);
        for (let v = CELL; v < length - CELL / 2; v += CELL) {
          if (list.every((u) => Math.abs(u - v) >= 20)) list.push(v);
        }
        return list.sort((a, b) => a - b);
      };
      const stacked = media.y + media.h < text.y;
      const side = Math.round(Math.min(media.x, text.x) / 2);
      const edge = small ? 13 : 24;
      const [first, second] = media.x < text.x ? [media, text] : [text, media];
      const xs = lanes(w, [side, w - side, stacked ? -1 : Math.round((first.x + first.w + second.x) / 2)]);
      const ys = lanes(h, [edge, h - edge, stacked ? Math.round((media.y + media.h + text.y) / 2) : -1]);

      const grid = new Map();
      xs.forEach((x, i) => ys.forEach((y, j) => {
        if (!blocked(x, y)) grid.set(i + ',' + j, { x, y, links: [] });
      }));
      const clear = (a, b) => {
        const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6);
        for (let k = 1; k < steps; k++) {
          if (blocked(a.x + (b.x - a.x) * k / steps, a.y + (b.y - a.y) * k / steps)) return false;
        }
        return true;
      };
      grid.forEach((node, key) => {
        const [i, j] = key.split(',').map(Number);
        [[1, 0], [0, 1]].forEach(([dx, dy]) => {
          const other = grid.get((i + dx) + ',' + (j + dy));
          if (other && clear(node, other)) {
            node.links.push(other);
            other.links.push(node);
          }
        });
      });

      const seen = new Set();
      nodes = [];
      grid.forEach((start) => {
        if (seen.has(start)) return;
        const group = [start];
        seen.add(start);
        for (let k = 0; k < group.length; k++) {
          group[k].links.forEach((next) => {
            if (!seen.has(next)) {
              seen.add(next);
              group.push(next);
            }
          });
        }
        if (group.length > nodes.length) nodes = group;
      });

      shots = [];
      effects = [];
      tanks = [];
      if (nodes.length < 4) return;
      KINDS.slice(0, small ? 2 : 4).forEach((kind) => tanks.push(spawn({ ...kind })));
    }

    function spawn(tank) {
      let best = null;
      for (let k = 0; k < 12; k++) {
        const node = pick(nodes);
        const room = Math.min(...tanks.filter((t) => t !== tank && !t.dead).map((t) => Math.hypot(t.x - node.x, t.y - node.y)), 999);
        if (!best || room > best.room) best = { node, room };
      }
      const from = best.node;
      const to = pick(from.links);
      const angle = Math.atan2(to.y - from.y, to.x - from.x);
      effect('spawn', from.x, from.y);
      return Object.assign(tank, { x: from.x, y: from.y, from, to, angle, turret: angle, reload: rand(1, 3), dead: 0, age: 0 });
    }

    function effect(name, x, y, size = 1) {
      if (effects.length < 30) effects.push({ ...EFFECTS[name], x, y, zoom: size * scale, age: 0 });
    }

    function pivot(tank) {
      return { x: tank.x - Math.cos(tank.angle) * 4 * scale, y: tank.y - Math.sin(tank.angle) * 4 * scale };
    }

    function fire(tank) {
      const player = tank.team === 'player';
      const angle = player ? tank.turret : tank.angle;
      const from = player ? pivot(tank) : tank;
      const reach = (player ? 22 : 17) * scale;
      shots.push({
        x: from.x + Math.cos(angle) * reach,
        y: from.y + Math.sin(angle) * reach,
        vx: Math.cos(angle) * 230,
        vy: Math.sin(angle) * 230,
        team: tank.team, bounces: player ? 4 : 0, life: 4
      });
      tank.reload = player ? rand(1.8, 3.6) : rand(1.2, 2);
    }

    function nearest(x, y, team) {
      let best = null;
      tanks.forEach((t) => {
        if (t.dead || t.team !== team) return;
        const d = Math.hypot(t.x - x, t.y - y);
        if (!best || d < best.d) best = { t, d };
      });
      return best;
    }

    function playerAhead(tank) {
      const c = Math.cos(tank.angle);
      const s = Math.sin(tank.angle);
      return tanks.some((t) => {
        if (t.dead || t.team !== 'player') return false;
        const dx = t.x - tank.x;
        const dy = t.y - tank.y;
        const ahead = dx * c + dy * s;
        return ahead > 0 && ahead < 420 && Math.abs(dy * c - dx * s) < 16 * scale;
      });
    }

    function drive(tank, dt) {
      const heading = Math.atan2(tank.to.y - tank.y, tank.to.x - tank.x);
      tank.angle = turnTo(tank.angle, heading, dt * 7);
      if (Math.abs(turnTo(tank.angle, heading, 9) - tank.angle) > 0.02) return;
      const left = Math.hypot(tank.to.x - tank.x, tank.to.y - tank.y);
      const move = Math.min(left, dt * 46);
      if (left > 0.01) {
        tank.x += (tank.to.x - tank.x) / left * move;
        tank.y += (tank.to.y - tank.y) / left * move;
      }
      if (left - move > 0.5) return;
      const back = tank.from;
      const here = tank.to;
      const options = here.links.filter((n) => n !== back);
      const ahead = options.find((n) => Math.abs((n.x - here.x) * (here.y - back.y) - (n.y - here.y) * (here.x - back.x)) < 1);
      tank.x = here.x;
      tank.y = here.y;
      tank.from = here;
      tank.to = !options.length ? back : ahead && Math.random() < 0.6 ? ahead : pick(options);
    }

    function update(dt) {
      const { pointer, media, w, h } = stage;
      const aimed = pointer.active ? nearest(pointer.x, pointer.y, 'player')?.t : null;

      tanks.forEach((tank) => {
        if (tank.dead) {
          tank.dead -= dt;
          if (tank.dead <= 0) spawn(tank);
          return;
        }
        tank.age += dt;
        tank.reload -= dt;
        drive(tank, dt);
        if (tank.team === 'enemy') {
          if (tank.reload <= 0 && playerAhead(tank)) fire(tank);
          return;
        }
        const target = tank === aimed ? pointer : nearest(tank.x, tank.y, 'enemy')?.t;
        const from = pivot(tank);
        const aim = target ? Math.atan2(target.y - from.y, target.x - from.x) : tank.angle;
        tank.turret = turnTo(tank.turret, aim, dt * (tank === aimed ? 9 : 2.6));
        if (tank.reload <= 0 && tank !== aimed) fire(tank);
      });

      shots = shots.filter((s) => {
        s.life -= dt;
        const px = s.x;
        const py = s.y;
        s.x += s.vx * dt;
        s.y += s.vy * dt;

        const target = nearest(s.x, s.y, s.team === 'player' ? 'enemy' : 'player');
        if (target && target.d < 15 * scale && target.t.age > 0.5) {
          effect('tank', target.t.x, target.t.y, 1.25);
          target.t.dead = rand(0.9, 1.7);
          return false;
        }

        let hit = false;
        if (s.x < 4 || s.x > w - 4) { s.vx = Math.abs(s.vx) * (s.x < 4 ? 1 : -1); hit = true; }
        if (s.y < 4 || s.y > h - 4) { s.vy = Math.abs(s.vy) * (s.y < 4 ? 1 : -1); hit = true; }
        if (inside(media, s.x, s.y, 4)) {
          if (inside(media, px, s.y, 4)) s.vy *= -1; else s.vx *= -1;
          s.x = px;
          s.y = py;
          hit = true;
        }
        if (s.life <= 0 || (hit && s.bounces === 0)) {
          effect('bullet', s.x, s.y, 0.75);
          return false;
        }
        if (hit) {
          s.bounces--;
          effect('spark', s.x, s.y, 0.75);
        }
        return true;
      });

      effects = effects.filter((e) => (e.age += dt) * 14 < e.frames);
    }

    function stamp(ctx, cell, x, y, angle, originY = 16) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle + Math.PI / 2);
      ctx.scale(scale, scale);
      ctx.drawImage(sheet, cell * 36, 0, 32, 32, -16, -originY, 32, 32);
      ctx.restore();
    }

    function draw(ctx) {
      ctx.strokeStyle = 'rgba(40, 60, 255, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      nodes.forEach((n) => n.links.forEach((m) => {
        if (m.x > n.x || m.y > n.y) {
          ctx.moveTo(n.x + 0.5, n.y + 0.5);
          ctx.lineTo(m.x + 0.5, m.y + 0.5);
        }
      }));
      ctx.stroke();
      if (!sheet.naturalWidth) return;

      ctx.imageSmoothingEnabled = false;
      tanks.forEach((tank) => {
        if (tank.dead || tank.age < 0.2) return;
        stamp(ctx, tank.cell, tank.x, tank.y, tank.angle);
        if (tank.team !== 'player') return;
        const at = pivot(tank);
        stamp(ctx, 4, at.x, at.y, tank.turret, 24);
      });
      shots.forEach((s) => stamp(ctx, s.team === 'player' ? 5 : 6, s.x, s.y, Math.atan2(s.vy, s.vx)));
      effects.forEach((e) => {
        const size = e.size * e.zoom;
        const frame = Math.min(e.frames - 1, Math.floor(e.age * 14));
        ctx.drawImage(sheet, frame * e.size, e.row, e.size, e.size, Math.round(e.x - size / 2), Math.round(e.y - size / 2), size, size);
      });
      ctx.imageSmoothingEnabled = true;
    }

    function click(x, y) {
      const tank = nearest(x, y, 'player')?.t;
      if (!tank) return;
      const from = pivot(tank);
      tank.turret = Math.atan2(y - from.y, x - from.x);
      fire(tank);
    }

    function still() {
      tanks.forEach((tank) => {
        if (tank.dead) spawn(tank);
        tank.age = 1;
      });
      effects = [];
    }

    return { resize, update, draw, still, click };
  };
})();
