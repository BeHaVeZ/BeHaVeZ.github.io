(function() {
  "use strict";

  const { TAU, rand, pick, inside, freeSpots, particles } = RowScenes.tools;

  /* Color-A-Cube: white numbered voxels get painted in, cube by cube */
  RowScenes.colorcube = function(stage) {
    // Light, middle and dark side of each numbered colour.
    const PAINT = [
      ['#6fb0ff', '#2f7df4', '#1f5cc4'],
      ['#ffe27a', '#ffc21c', '#e09a00'],
      ['#ffb765', '#ff8a1c', '#d96a08'],
      ['#b4e07c', '#7ac142', '#5a9a2a'],
      ['#ff8378', '#e8352e', '#b5211b'],
      ['#c79cf2', '#9a5be0', '#7439b8']
    ];
    const BLANK = ['#ffffff', '#eef2fa', '#d7deec'];
    const FIGURES = [
      { colors: { R: '#e8352e', W: '#ffb3ad' }, rows: ['.RR..RR.', 'RRRRRRRR', 'RWRRRRRR', 'RRRRRRRR', '.RRRRRR.', '..RRRR..', '...RR...'] },
      { colors: { Y: '#ffc21c', K: '#1d2b5c', O: '#ff8a1c' }, rows: ['..YYYY..', '.YYYYYY.', '.YKYYKY.', '.YYOOYY.', 'YYYYYYYY', 'YYYYYYYY', '.YYYYYY.', '..O..O..'] }
    ];
    const bits = particles(160);
    let items = [];
    let unit = 1;
    let time = 0;
    let nextPaint = 0.4;

    function resize() {
      const { small, w } = stage;
      unit = small ? 0.5 : 1;
      const spots = freeSpots(stage, 18 * unit, 20 * unit, small ? 0 : 4);
      const distance = small ? 44 : 78;
      items = [];
      for (let k = 0; k < 500 && spots.length && items.length < (small ? 9 : 15); k++) {
        const spot = pick(spots);
        if (items.some((i) => Math.hypot(i.x - spot.x, i.y - spot.y) < distance)) continue;
        items.push(blank({ x: spot.x, y: spot.y, phase: rand(0, TAU) }));
      }
      const byWidth = [...items].sort((a, b) => Math.abs(a.x - w / 2) - Math.abs(b.x - w / 2));
      [byWidth[1], byWidth[byWidth.length - 2]].forEach((item, k) => {
        if (!item || (small && k)) return;
        item.figure = FIGURES[k];
        item.cells = FIGURES[k].rows.flatMap((row, y) => [...row].map((c, x) => ({ x, y, c })).filter((cell) => cell.c !== '.'));
        blank(item);
      });
      items.forEach((item, k) => { if (k % 3 === 0) Object.assign(item, { fill: 1, state: 'done' }); });
    }

    function blank(item) {
      item.fill = 0;
      item.state = 'blank';
      item.grow = 0;
      item.hold = rand(2.5, 6);
      item.number = Math.floor(rand(0, PAINT.length));
      return item;
    }

    function paint(item) {
      if (item.state === 'blank' && item.grow >= 1) item.state = 'painting';
    }

    function pop(item) {
      bits.burst(item.x, item.y, stage.small ? 8 : 16, 120 * unit,
        item.figure ? Object.values(item.figure.colors) : PAINT[item.number], { size: 4 * unit });
      blank(item);
    }

    function update(dt) {
      const { pointer } = stage;
      time += dt;
      bits.update(dt, 170);

      nextPaint -= dt;
      if (nextPaint <= 0) {
        const waiting = items.filter((i) => i.state === 'blank' && i.grow >= 1);
        if (waiting.length) paint(pick(waiting));
        nextPaint = rand(0.2, 0.6);
      }

      items.forEach((item) => {
        item.grow = Math.min(1, item.grow + dt * 2.2);
        if (pointer.active && Math.hypot(pointer.x - item.x, pointer.y - item.y) < 26) paint(item);
        if (item.state === 'painting') {
          item.fill += dt * (item.figure ? 0.4 : 1.3);
          if (item.fill >= 1) item.state = 'done';
        } else if (item.state === 'done') {
          item.hold -= dt;
          if (item.hold <= 0) pop(item);
        }
      });
    }

    function cubePath(ctx, s, y, depth) {
      ctx.beginPath();
      ctx.moveTo(0, y - s / 2);
      ctx.lineTo(s, y);
      ctx.lineTo(s, y + depth);
      ctx.lineTo(0, y + depth + s / 2);
      ctx.lineTo(-s, y + depth);
      ctx.lineTo(-s, y);
      ctx.closePath();
    }

    function faces(ctx, s, y, depth, [light, mid, dark]) {
      const face = (color, points) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        points.forEach(([px, py]) => ctx.lineTo(px, py));
        ctx.fill();
      };
      face(light, [[0, y - s / 2], [s, y], [0, y + s / 2], [-s, y]]);
      face(mid, [[-s, y], [0, y + s / 2], [0, y + s / 2 + depth], [-s, y + depth]]);
      face(dark, [[s, y], [0, y + s / 2], [0, y + s / 2 + depth], [s, y + depth]]);
    }

    function drawCube(ctx, item) {
      const s = 15;
      const depth = 17;
      const y = -depth / 2;
      faces(ctx, s, y, depth, BLANK);

      ctx.fillStyle = '#8b96b5';
      ctx.font = '700 11px Poppins, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.transform(1, -side * 0.5, 0, 1, side * s / 2, y + s / 4 + depth / 2);
        ctx.fillText(item.number + 1, 0, 0.5);
        ctx.restore();
      });

      if (item.fill > 0) {
        const top = y - s / 2;
        const level = top + item.fill * (depth + s + 8);
        ctx.save();
        cubePath(ctx, s, y, depth);
        ctx.clip();
        ctx.beginPath();
        ctx.moveTo(-s, top);
        for (let x = -s; x <= s; x += 2) {
          const drip = Math.max(0, Math.sin(x * 0.62 + item.phase)) * 8 * Math.min(1, item.fill * 4);
          ctx.lineTo(x, item.fill >= 1 ? 99 : level - 8 + drip);
        }
        ctx.lineTo(s, top);
        ctx.clip();
        faces(ctx, s, y, depth, PAINT[item.number]);
        ctx.restore();
      }
      cubePath(ctx, s, y, depth);
      ctx.strokeStyle = '#1d2b5c';
      ctx.lineWidth = 1.6;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    function drawFigure(ctx, item) {
      const c = 4;
      const d = 2;
      const painted = Math.floor(item.fill * item.cells.length);
      const at = (cell) => [(cell.x - 4) * c - 1, (cell.y - 4) * c + 1];
      item.cells.forEach((cell, k) => {
        const [x, y] = at(cell);
        ctx.fillStyle = k < painted ? 'rgba(29, 43, 92, 0.75)' : '#8c99bd';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + d, y - d);
        ctx.lineTo(x + d + c, y - d);
        ctx.lineTo(x + d + c, y - d + c);
        ctx.lineTo(x + c, y + c);
        ctx.fill();
      });
      item.cells.forEach((cell, k) => {
        const [x, y] = at(cell);
        ctx.fillStyle = '#7f8db3';
        ctx.fillRect(x, y, c, c);
        ctx.fillStyle = k < painted ? item.figure.colors[cell.c] : '#ffffff';
        ctx.fillRect(x + 0.3, y + 0.3, c - 0.6, c - 0.6);
      });
    }

    function draw(ctx) {
      items.forEach((item) => {
        const bounce = item.grow < 1 ? Math.sin(item.grow * Math.PI * 0.7) / Math.sin(Math.PI * 0.7) : 1;
        ctx.save();
        ctx.translate(item.x, item.y + Math.sin(time * 1.3 + item.phase) * 2 * unit);
        ctx.scale(unit * bounce, unit * bounce);
        if (item.figure) drawFigure(ctx, item);
        else drawCube(ctx, item);
        ctx.restore();
      });
      bits.draw(ctx);
    }

    function click(x, y) {
      const all = PAINT.map((p) => p[1]);
      bits.burst(x, y, 26, 190, all, { size: 4 });
      items.forEach((item) => {
        if (inside({ x: item.x, y: item.y, w: 0, h: 0 }, x, y, 190)) paint(item);
      });
    }

    return { resize, update, draw, click };
  };
})();
