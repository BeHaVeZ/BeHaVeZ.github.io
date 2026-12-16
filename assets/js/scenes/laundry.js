(function() {
  "use strict";

  const { TAU, rand, pick, inside, sprite } = RowScenes.tools;

  // The washer and dryer icons from the app, on a 50 x 50 grid.
  const CASE = 'M9 3C7.3550302 3 6 4.3550302 6 6L6 44C6 45.64497 7.3550302 47 9 47L41 47C42.64497 47 44 45.64497 44 44L44 6C44 4.3550302 42.64497 3 41 3L9 3 z M 9 5L41 5C41.56503 5 42 5.4349698 42 6L42 44C42 44.56503 41.56503 45 41 45L9 45C8.4349698 45 8 44.56503 8 44L8 6C8 5.4349698 8.4349698 5 9 5 z M 31 8 A 2 2 0 0 0 29 10 A 2 2 0 0 0 31 12 A 2 2 0 0 0 33 10 A 2 2 0 0 0 31 8 z M 37 8 A 2 2 0 0 0 35 10 A 2 2 0 0 0 37 12 A 2 2 0 0 0 39 10 A 2 2 0 0 0 37 8 z ';
  const WASHER = CASE + 'M 25 15C18.58765 15 13.347947 20.063149 13.03125 26.398438 A 1.0003647 1.0003647 0 0 0 13.011719 26.783203C13.010406 26.856105 13 26.926791 13 27C13 33.615466 18.384534 39 25 39C31.613644 39 37 33.615686 37 27C37 26.927438 36.989577 26.8574 36.988281 26.785156 A 1.0003647 1.0003647 0 0 0 36.96875 26.390625C36.653041 20.187263 31.591575 15.26567 25.355469 15.072266 A 1.0001 1.0001 0 0 0 25 15 z M 25 17C29.728146 17 33.668186 20.265017 34.716797 24.667969C33.727371 24.214818 32.787337 24.018265 32.021484 24.001953C30.59388 23.971945 29.487301 24.586074 28.445312 25.080078C27.403325 25.574082 26.404985 26 25 26C23.595015 26 22.596676 25.574082 21.554688 25.080078C20.513209 24.586316 19.407059 23.97259 17.980469 24.001953L17.978516 24.001953C17.21168 24.017756 16.272368 24.214606 15.283203 24.667969C16.331391 20.264926 20.269992 17 25 17 z M 18.019531 26 A 1.0001 1.0001 0 0 0 18.021484 26C18.82988 25.98301 19.606254 26.369473 20.697266 26.886719C21.78823 27.403965 23.172985 28 25 28C26.827015 28 28.211723 27.403965 29.302734 26.886719C30.393746 26.369473 31.17012 25.983008 31.978516 26C32.628832 26.013851 33.818619 26.308572 34.994141 27.136719C34.92042 32.606917 30.486181 37 25 37C19.51166 37 15.079544 32.607128 15.005859 27.136719C16.181458 26.308358 17.370799 26.013159 18.019531 26 z';
  const DRYER = CASE + 'M 25 15C18.384534 15 13 20.384534 13 27C13 33.615466 18.384534 39 25 39C31.613644 39 37 33.615686 37 27C37 20.510331 31.79579 15.272004 25.355469 15.072266 A 1.0001 1.0001 0 0 0 25 15 z M 25 17C30.532356 17 35 21.465686 35 27C35 32.534314 30.532356 37 25 37C19.465466 37 15 32.534534 15 27C15 21.465466 19.465466 17 25 17 z M 20.984375 21.986328 A 1.0001 1.0001 0 0 0 20 23C20 25.324499 19.656261 25.712059 19.158203 26.488281C18.660146 27.264504 18 28.439429 18 31 A 1.0001 1.0001 0 1 0 20 31C20 28.714571 20.339854 28.350637 20.841797 27.568359C21.343739 26.786082 22 25.595501 22 23 A 1.0001 1.0001 0 0 0 20.984375 21.986328 z M 25.984375 21.986328 A 1.0001 1.0001 0 0 0 25 23C25 25.324499 24.656261 25.712059 24.158203 26.488281C23.660146 27.264504 23 28.439429 23 31 A 1.0001 1.0001 0 1 0 25 31C25 28.714571 25.339854 28.350637 25.841797 27.568359C26.343739 26.786082 27 25.595501 27 23 A 1.0001 1.0001 0 0 0 25.984375 21.986328 z M 30.984375 21.986328 A 1.0001 1.0001 0 0 0 30 23C30 25.324499 29.656261 25.712059 29.158203 26.488281C28.660146 27.264504 28 28.439429 28 31 A 1.0001 1.0001 0 1 0 30 31C30 28.714571 30.339854 28.350637 30.841797 27.568359C31.343739 26.786082 32 25.595501 32 23 A 1.0001 1.0001 0 0 0 30.984375 21.986328 z';

  /* Laundry Planner: time slots get booked in the calendar grid while soap bubbles float up */
  RowScenes.laundry = function(stage) {
    // Matches the grid in the card's CSS background.
    const SLOT_W = 60;
    const SLOT_H = 30;
    const washer = new Path2D(WASHER);
    const dryer = new Path2D(DRYER);
    const bubbleSprite = sprite(48, 48, (ctx) => {
      const fill = ctx.createRadialGradient(24, 24, 8, 24, 24, 22);
      fill.addColorStop(0, 'rgba(120, 190, 255, 0.04)');
      fill.addColorStop(0.75, 'rgba(120, 180, 255, 0.16)');
      fill.addColorStop(1, 'rgba(60, 140, 240, 0.42)');
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(24, 24, 22, 0, TAU);
      ctx.fill();
      ctx.lineWidth = 1.4;
      const rim = ctx.createLinearGradient(6, 6, 42, 42);
      rim.addColorStop(0, 'rgba(120, 200, 255, 0.9)');
      rim.addColorStop(0.5, 'rgba(190, 140, 255, 0.7)');
      rim.addColorStop(1, 'rgba(26, 115, 232, 0.8)');
      ctx.strokeStyle = rim;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(24, 24, 15, Math.PI * 1.08, Math.PI * 1.4);
      ctx.stroke();
    });
    let slots = [];
    let bubbles = [];
    let pops = [];
    let time = 0;
    let nextBooking = 0.3;

    function resize() {
      const { w, h, media, text, small } = stage;
      slots = [];
      for (let x = 0; x + SLOT_W * 0.6 < w; x += SLOT_W) {
        for (let y = 0; y + SLOT_H * 0.6 < h; y += SLOT_H) {
          const onText = x + SLOT_W > text.x - 2 && x < text.x + text.w + 2 && y + SLOT_H > text.y - 2 && y < text.y + text.h + 2;
          const middle = { x: x + SLOT_W / 2, y: y + SLOT_H / 2 };
          const corner = Math.min(middle.x, w - middle.x) < 34 && Math.min(middle.y, h - middle.y) < 18;
          if (!onText && !corner && !inside(media, middle.x, middle.y, 6)) slots.push({ x, y, booked: 0, goal: 0, hold: 0, room: '' });
        }
      }
      bubbles = Array.from({ length: small ? 9 : 20 }, () => newBubble(rand(0, h)));
      pops = [];
      for (let k = 0; k < (small ? 2 : 5); k++) book();
    }

    function newBubble(y) {
      const size = rand(8, 26) * (stage.small ? 0.7 : 1);
      return { x: rand(0, stage.w), y: y ?? stage.h + size, size, v: rand(14, 34), phase: rand(0, TAU), age: 0 };
    }

    function book(slot) {
      const open = slots.filter((s) => !s.goal && s.booked < 0.02);
      const target = slot || (open.length && pick(open));
      if (!target) return;
      target.goal = 1;
      target.hold = rand(5, 11);
      target.room = `${pick([1, 2, 3])}.${String(Math.floor(rand(1, 19))).padStart(2, '0')}`;
    }

    function pop(bubble) {
      pops.push({ x: bubble.x, y: bubble.y, size: bubble.size, age: 0 });
      Object.assign(bubble, newBubble());
    }

    function update(dt) {
      const { pointer, w, small } = stage;
      time += dt;

      nextBooking -= dt;
      if (nextBooking <= 0) {
        if (slots.filter((s) => s.goal).length < (small ? 4 : 10)) book();
        nextBooking = rand(0.6, 1.5);
      }
      slots.forEach((slot) => {
        slot.booked += (slot.goal - slot.booked) * Math.min(1, dt * 6);
        if (slot.goal && (slot.hold -= dt) <= 0) slot.goal = 0;
      });

      bubbles.forEach((b) => {
        b.age += dt;
        b.y -= b.v * dt;
        b.x += Math.sin(time * 1.2 + b.phase) * 11 * dt;
        if (b.y < b.size * 0.6) pop(b);
        else if (b.x < -30 || b.x > w + 30) Object.assign(b, newBubble());
        else if (pointer.active && Math.hypot(pointer.x - b.x, pointer.y - b.y) < b.size / 2 + 7) pop(b);
      });
      pops = pops.filter((p) => (p.age += dt) < 0.32);
    }

    function drawSlot(ctx, slot) {
      const t = slot.booked;
      ctx.save();
      ctx.translate(slot.x + SLOT_W / 2, slot.y + SLOT_H / 2);
      ctx.globalAlpha = t;
      ctx.fillStyle = '#f9d9d6';
      ctx.fillRect(-SLOT_W / 2 + 1, -SLOT_H / 2 + 1, SLOT_W - 1, SLOT_H - 1);
      ctx.scale(0.7 + t * 0.3, 0.7 + t * 0.3);
      [[washer, '#40a2d8', -27], [dryer, '#f57d1f', 13]].forEach(([icon, color, x]) => {
        ctx.save();
        ctx.translate(x, -7);
        ctx.scale(0.28, 0.28);
        ctx.fillStyle = color;
        ctx.fill(icon);
        ctx.restore();
      });
      ctx.fillStyle = '#a3322b';
      ctx.font = '700 10px Poppins, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(slot.room, 0, 0.5);
      ctx.restore();
    }

    function draw(ctx) {
      slots.forEach((slot) => { if (slot.booked > 0.02) drawSlot(ctx, slot); });
      bubbles.forEach((b) => {
        const wobble = Math.sin(time * 3 + b.phase) * 0.05;
        const width = b.size * (1 + wobble);
        const height = b.size * (1 - wobble);
        ctx.globalAlpha = Math.min(1, b.age * 2);
        ctx.drawImage(bubbleSprite, b.x - width / 2, b.y - height / 2, width, height);
      });
      ctx.strokeStyle = '#4a96f0';
      ctx.lineWidth = 1.5;
      pops.forEach((p) => {
        const t = p.age / 0.32;
        ctx.globalAlpha = 1 - t;
        ctx.beginPath();
        for (let k = 0; k < 7; k++) {
          const a = k / 7 * TAU;
          const r = p.size * (0.45 + t * 0.5);
          ctx.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
          ctx.lineTo(p.x + Math.cos(a) * (r + 4 * (1 - t)), p.y + Math.sin(a) * (r + 4 * (1 - t)));
        }
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }

    function click(x, y) {
      const slot = slots.find((s) => inside({ x: s.x, y: s.y, w: SLOT_W, h: SLOT_H }, x, y));
      if (!slot) return;
      if (slot.goal) slot.goal = 0;
      else book(slot);
    }

    return { resize, update, draw, click };
  };
})();
