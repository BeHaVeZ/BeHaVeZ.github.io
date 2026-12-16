window.RowScenes = {};

(function() {
  "use strict";

  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const turnTo = (from, to, step) => from + clamp(((to - from + Math.PI * 3) % TAU + TAU) % TAU - Math.PI, -step, step);

  function sprite(width, height, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = width * 2;
    canvas.height = height * 2;
    const ctx = canvas.getContext('2d');
    ctx.scale(2, 2);
    paint(ctx, width, height);
    return canvas;
  }

  function softDot(size, stops) {
    return sprite(size, size, (ctx) => {
      const r = size / 2;
      const gradient = ctx.createRadialGradient(r * 0.85, r * 0.75, 0, r, r, r);
      stops.forEach(([at, color]) => gradient.addColorStop(at, color));
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, size, size);
    });
  }

  const inside = (box, x, y, pad = 0) =>
    x > box.x - pad && x < box.x + box.w + pad && y > box.y - pad && y < box.y + box.h + pad;

  function loadImage(stage, name) {
    const image = new Image();
    image.onload = () => stage.key && stage.draw();
    image.src = 'assets/img/portfolio/scenes/' + name;
    return image;
  }

  // Places where something of this half-size fits without touching the video or the text.
  function freeSpots(stage, halfW, halfH, textPad = 4) {
    const { w, h, media, text } = stage;
    const hits = (box, x, y, pad) => x + halfW > box.x - pad && x - halfW < box.x + box.w + pad
      && y + halfH > box.y - pad && y - halfH < box.y + box.h + pad;
    const spots = [];
    for (let x = halfW; x <= w - halfW; x += 9) {
      for (let y = halfH; y <= h - halfH; y += 9) {
        const corner = Math.min(x, w - x) < halfW + 12 && Math.min(y, h - y) < halfH + 8;
        if (!corner && !hits(media, x, y, 0) && !hits(text, x, y, textPad)) spots.push({ x, y });
      }
    }
    return spots;
  }

  function particles(max) {
    let list = [];
    return {
      add: (p) => { if (list.length < max) list.push({ size: 2, fade: 2.5, ...p }); },
      burst(x, y, count, force, colors, options) {
        for (let k = 0; k < count; k++) {
          const a = rand(0, TAU);
          const v = rand(0.25, 1) * force;
          this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.35, 0.9), color: pick(colors), size: rand(1.5, 3.5), ...options });
        }
      },
      update(dt, gravity = 0, drag = 1.5) {
        list = list.filter((p) => {
          p.vy += gravity * dt;
          p.vx *= 1 - dt * drag;
          p.vy *= 1 - dt * drag;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          return (p.life -= dt) > 0;
        });
      },
      draw(ctx) {
        list.forEach((p) => {
          ctx.globalAlpha = clamp(p.life * p.fade, 0, 1);
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        });
        ctx.globalAlpha = 1;
      }
    };
  }

  RowScenes.tools = { TAU, rand, pick, clamp, turnTo, sprite, softDot, inside, loadImage, freeSpots, particles };

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const stages = [];
  let modalOpen = false;
  let frame = 0;
  let last = 0;

  function createStage(row, factory) {
    const canvas = document.createElement('canvas');
    canvas.className = 'row-scene';
    canvas.setAttribute('aria-hidden', 'true');
    row.prepend(canvas);

    const ctx = canvas.getContext('2d');
    const media = row.querySelector('.project-media');
    const text = row.querySelector('.project-text');
    const softener = document.createElement('canvas');
    const stage = { row, visible: false, pointer: { x: 0, y: 0, vx: 0, vy: 0, active: false } };
    const box = (el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
    const scene = factory(stage);

    stage.resize = () => {
      const w = row.clientWidth;
      const h = row.clientHeight;
      if (!w || !h) return;
      const layout = { w, h, media: box(media), text: box(text), small: window.innerWidth < 992 && w < 700 };
      const key = JSON.stringify(layout);
      if (key === stage.key) return;
      stage.key = key;
      Object.assign(stage, layout);
      stage.ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * stage.ratio);
      canvas.height = Math.round(h * stage.ratio);

      // Drawn small and scaled up, so its edges come out soft without a blur filter.
      softener.width = Math.ceil(w / 14);
      softener.height = Math.ceil(h / 14);
      const soft = softener.getContext('2d');
      const t = stage.text;
      soft.fillStyle = `rgba(0, 0, 0, ${scene.soften ?? 0.8})`;
      soft.fillRect(t.x / 14, t.y / 14, t.w / 14, t.h / 14);

      scene.resize();
      if (reducedMotion.matches) stage.still();
      else stage.draw();
    };

    stage.draw = () => {
      ctx.setTransform(stage.ratio, 0, 0, stage.ratio, 0, 0);
      ctx.clearRect(0, 0, stage.w, stage.h);
      scene.draw(ctx);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(softener, 0, 0, softener.width * 14, softener.height * 14);
      ctx.globalCompositeOperation = 'source-over';
    };

    stage.step = (dt) => {
      scene.update(dt);
      const calm = Math.max(0, 1 - dt * 6);
      stage.pointer.vx *= calm;
      stage.pointer.vy *= calm;
      stage.draw();
    };

    stage.still = () => {
      stage.pointer.active = false;
      for (let k = 0; k < 150; k++) scene.update(1 / 30);
      scene.still?.();
      stage.draw();
    };

    const locate = (e) => {
      const rect = row.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    row.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const at = locate(e);
      const p = stage.pointer;
      if (p.active) {
        p.vx = clamp(p.vx * 0.6 + (at.x - p.x) * 16, -700, 700);
        p.vy = clamp(p.vy * 0.6 + (at.y - p.y) * 16, -700, 700);
      }
      Object.assign(p, at, { active: true });
    });
    row.addEventListener('pointerleave', () => { stage.pointer.active = false; });
    row.addEventListener('click', (e) => {
      if (!scene.click || reducedMotion.matches || e.pointerType === 'touch') return;
      if (e.target.closest('a, button, .project-media') || !window.getSelection().isCollapsed) return;
      const at = locate(e);
      scene.click(at.x, at.y);
    });

    stage.resize();
    new ResizeObserver(stage.resize).observe(row);
    return stage;
  }

  const running = () => !reducedMotion.matches && !modalOpen && !document.hidden;

  function tick(now) {
    frame = 0;
    const active = stages.filter((stage) => stage.visible);
    if (!running() || !active.length) return;
    frame = requestAnimationFrame(tick);
    if (now - last < 12) return; // fast monitors don't need more than about 80 fps
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    active.forEach((stage) => stage.step(dt));
  }

  function wake() {
    if (frame || !running()) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  // The scene files load after this one, so start once they are all in.
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.portfolio .project-row[data-row-theme]').forEach((row) => {
      const factory = RowScenes[row.dataset.rowTheme];
      if (factory) stages.push(createStage(row, factory));
    });
    if (!stages.length) return;

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          stages.find((stage) => stage.row === entry.target).visible = entry.isIntersecting;
        });
        wake();
      });
      stages.forEach((stage) => observer.observe(stage.row));
    } else {
      stages.forEach((stage) => { stage.visible = true; });
      wake();
    }

    const modal = document.getElementById('portfolio-details-modal');
    modal?.addEventListener('show.bs.modal', () => { modalOpen = true; });
    modal?.addEventListener('hidden.bs.modal', () => {
      modalOpen = false;
      wake();
    });
    document.addEventListener('visibilitychange', wake);
    reducedMotion.addEventListener?.('change', () => {
      if (reducedMotion.matches) stages.forEach((stage) => stage.still());
      else wake();
    });
  });
})();
