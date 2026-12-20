// Hero diagram: a small 3D projection of a subscription request moving through
// a serverless stack. Plain canvas 2D, no dependencies.
// Exposes window.sys = { burst(n), replay() }.
(() => {
  const canvas = document.getElementById('sys');
  const cap = document.getElementById('sysCap');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ICE = '190,212,255';
  const ION = '111,242,200';
  const FLARE = '255,122,69';

  // x runs with the request, z is depth, sizes are width / depth / layer height
  const NODES = [
    { id: 'users',   x: -5.6, z: 0,    w: 1.5, d: 1.5, h: 0.16, n: 1, label: 'users',       cap: 'Users: 1.5M+ Astro subscribers activating, renewing and cancelling.' },
    { id: 'gateway', x: -2.9, z: 0,    w: 0.4, d: 2.0, h: 1.0,  n: 1, label: 'api gateway', cap: 'API Gateway: one entry point for every subscription workflow.' },
    { id: 'lambda',  x: -0.2, z: 0,    w: 1.6, d: 1.6, h: 0.22, n: 4, label: 'lambda',      cap: 'Lambda: serverless handlers. Operational cost down 60%.' },
    { id: 'redis',   x: -0.2, z: -3.1, w: 1.2, d: 1.2, h: 0.3,  n: 2, label: 'elasticache', cap: 'ElastiCache: Redis caching helped bring API responses under 500ms.' },
    { id: 'dynamo',  x: -0.2, z: 3.1,  w: 1.3, d: 1.3, h: 0.16, n: 5, label: 'dynamodb',    cap: 'DynamoDB: storage for the subscription lifecycle.' },
    { id: 'sqs',     x: 2.7,  z: 0,    w: 1.7, d: 0.8, h: 0.4,  n: 1, label: 'sqs',         cap: 'SQS: queues the work between services.' },
  ];
  const PARTNERS = ['Netflix', 'Disney+', 'HBO GO', 'IQIYI', 'TVB', 'VIU'];
  PARTNERS.forEach((name, i) => NODES.push({
    id: 'p' + i, x: 6, z: -3.5 + i * 1.4, w: 0.55, d: 0.55, h: 0.55, n: 1,
    label: name, side: true, cap: `${name}: one of the streaming platforms integrated.`,
  }));
  const byId = {};
  NODES.forEach((n, i) => { n.glow = 0; n.hover = 0; n.order = i; byId[n.id] = n; });

  const P = id => [byId[id].x, byId[id].z];
  const TRUNK = 4.5;
  const toPartner = i => [P('sqs'), [TRUNK, 0], [TRUNK, byId['p' + i].z], P('p' + i)];
  const TRACES = [
    [P('users'), P('gateway'), P('lambda'), P('sqs')],
    [P('redis'), P('lambda'), P('dynamo')],
    ...PARTNERS.map((_, i) => toPartner(i)),
  ];

  function makeRoute() {
    const store = Math.random() < 0.5 ? 'redis' : 'dynamo';
    const i = (Math.random() * PARTNERS.length) | 0;
    const pts = [P('users'), P('gateway'), P('lambda'), P(store), P('lambda'), ...toPartner(i)];
    const seg = [];
    let len = 0;
    for (let k = 1; k < pts.length; k++) {
      const l = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
      seg.push({ a: pts[k - 1], b: pts[k], s: len, l });
      len += l;
    }
    return { seg, len, stops: ['gateway', 'lambda', store, 'lambda', 'sqs', null, null, 'p' + i] };
  }
  function at(route, d) {
    for (const s of route.seg) {
      if (d <= s.s + s.l) {
        const t = Math.max(0, (d - s.s) / s.l);
        return [s.a[0] + (s.b[0] - s.a[0]) * t, s.a[1] + (s.b[1] - s.a[1]) * t];
      }
    }
    return route.seg[route.seg.length - 1].b;
  }

  let W = 0, H = 0, S = 1;
  let yaw = -0.74, pitch = 0.74, tYaw = yaw, tPitch = pitch;
  let cy = 1, sy = 0, cp = 1, sp = 0;
  const DIST = 26;
  function project(x, y, z) {
    const x1 = x * cy - z * sy;
    const z1 = x * sy + z * cy;
    const y2 = y * cp + z1 * sp;
    const z2 = z1 * cp - y * sp;
    const k = DIST / (DIST - z2);
    return [W * (W < 520 ? 0.45 : 0.47) + x1 * k * S, H * 0.54 - (y * cp - z1 * sp) * k * S, z2, y2];
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    S = Math.min(W / (W < 520 ? 15.4 : 13.8), H / 10.2);
    if (reduced) render(0);
  }

  const ripples = [];
  let packets = [];
  let clock = 0, introAt = 0, nextSpawn = 1.5, hovered = null;

  const ease = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 4);
  const intro = n => reduced ? 1 : ease((clock - introAt - 0.15 - n.order * 0.07) / 0.9);

  function drawFloor() {
    for (let x = -8; x <= 8; x += 0.64) {
      for (let z = -6.4; z <= 6.4; z += 0.64) {
        const fade = 1 - Math.hypot(x / 8.4, z / 6.8);
        if (fade <= 0) continue;
        let y = 0, hot = 0;
        for (const r of ripples) {
          const off = Math.hypot(x - r.x, z - r.z) - r.t * 5.5;
          if (off > -1.6 && off < 0.6) {
            const a = Math.exp(-off * off * 3) * (1 - r.t / 1.6) * r.a;
            y += a * 0.3; hot += a;
          }
        }
        const p = project(x, y, z);
        const size = 1 + Math.min(1.4, hot * 1.6);
        ctx.fillStyle = hot > 0.04
          ? `rgba(${ION},${Math.min(0.9, fade * 0.35 + hot * 0.8)})`
          : `rgba(${ICE},${fade * 0.6})`;
        ctx.fillRect(p[0] - size / 2, p[1] - size / 2, size, size);
      }
    }
  }

  function drawTraces() {
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(${ICE},0.26)`;
    for (const t of TRACES) {
      ctx.beginPath();
      t.forEach((pt, i) => {
        const p = project(pt[0], 0, pt[1]);
        i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
      });
      ctx.stroke();
    }
  }

  function drawPackets() {
    ctx.lineCap = 'round';
    for (const pk of packets) {
      const STEPS = 9;
      let prev = null;
      for (let i = STEPS; i >= 0; i--) {
        const d = pk.d - i * 0.11;
        if (d < 0) continue;
        const q = at(pk.route, d);
        const p = project(q[0], 0.02, q[1]);
        if (prev) {
          ctx.strokeStyle = `rgba(${FLARE},${(1 - i / STEPS) * 0.95})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
        }
        prev = p;
      }
      if (prev) {
        const g = ctx.createRadialGradient(prev[0], prev[1], 0, prev[0], prev[1], 11);
        g.addColorStop(0, `rgba(${FLARE},0.7)`);
        g.addColorStop(1, `rgba(${FLARE},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(prev[0] - 11, prev[1] - 11, 22, 22);
      }
    }
  }

  function quad(a, b, c, d, fill, stroke) {
    // only faces wound towards the camera are visible
    if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) >= 0) return;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]);
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = stroke; ctx.stroke();
  }

  function slab(x, y, z, w, d, h, lit, alpha) {
    const l = x - w / 2, r = x + w / 2, n = z - d / 2, f = z + d / 2, t = y + h;
    const c = [
      project(l, y, n), project(r, y, n), project(r, y, f), project(l, y, f),
      project(l, t, n), project(r, t, n), project(r, t, f), project(l, t, f),
    ];
    const edge = `rgba(${lit > 0.05 ? ION : ICE},${(0.5 + lit * 0.5) * alpha})`;
    const side = `rgba(${10 + lit * 18},${17 + lit * 62},${36 + lit * 34},${0.93 * alpha})`;
    const top = `rgba(${22 + lit * 60},${33 + lit * 150},${64 + lit * 95},${0.93 * alpha})`;
    ctx.lineWidth = 1;
    quad(c[0], c[4], c[5], c[1], side, edge);
    quad(c[1], c[5], c[6], c[2], side, edge);
    quad(c[2], c[6], c[7], c[3], side, edge);
    quad(c[3], c[7], c[4], c[0], side, edge);
    quad(c[4], c[7], c[6], c[5], top, edge);
  }

  function drawNodes() {
    const small = W < 520;
    const sorted = NODES.map(n => ({ n, z: project(n.x, 0, n.z)[2] })).sort((a, b) => a.z - b.z);
    for (const { n } of sorted) {
      const k = intro(n);
      if (k <= 0) continue;
      const lit = Math.min(1, n.glow + n.hover);
      const gap = n.n > 1 ? 0.1 + lit * 0.11 : 0;
      const base = (1 - k) * 3;
      for (let i = 0; i < n.n; i++) slab(n.x, base + i * (n.h + gap), n.z, n.w, n.d, n.h, lit, k);
      n.top = base + n.n * (n.h + gap);
    }
    ctx.font = `500 ${small ? 9 : 11}px "JetBrains Mono", monospace`;
    ctx.textBaseline = 'middle';
    for (const n of NODES) {
      const k = intro(n);
      if (k < 0.5) continue;
      const lit = Math.min(1, n.glow + n.hover);
      ctx.fillStyle = `rgba(${lit > 0.3 ? '235,255,248' : '190,205,235'},${k})`;
      if (n.side) {
        const p = project(n.x + n.w / 2, n.h / 2, n.z + n.d / 2);
        ctx.textAlign = 'left';
        ctx.fillText(n.label, p[0] + (small ? 5 : 9), p[1]);
      } else {
        const a = project(n.x, n.top, n.z);
        // sit just above the far corner so the box outline never crosses the text
        const ly = project(n.x - n.w / 2, n.top, n.z - n.d / 2)[1];
        const far = Math.min(ly, project(n.x + n.w / 2, n.top, n.z - n.d / 2)[1]) - (small ? 8 : 12);
        ctx.strokeStyle = `rgba(${ICE},${0.45 * k})`;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0], far + 7); ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillText(n.label, a[0], far);
      }
    }
  }

  function render() {
    cy = Math.cos(yaw); sy = Math.sin(yaw); cp = Math.cos(pitch); sp = Math.sin(pitch);
    ctx.clearRect(0, 0, W, H);
    drawFloor(); drawTraces(); drawPackets(); drawNodes();
  }

  function spawn(delay = 0) { packets.push({ route: makeRoute(), d: -delay * 4, hit: 0 }); }

  function update(dt) {
    clock += dt;
    yaw += (tYaw + Math.sin(clock * 0.25) * 0.05 - yaw) * Math.min(1, dt * 4);
    pitch += (tPitch - pitch) * Math.min(1, dt * 4);
    if (clock > nextSpawn) { spawn(); nextSpawn = clock + 0.55 + Math.random() * 0.5; }
    for (const pk of packets) {
      pk.d += dt * 4;
      while (pk.hit < pk.route.seg.length && pk.d >= pk.route.seg[pk.hit].s + pk.route.seg[pk.hit].l) {
        const id = pk.route.stops[pk.hit++];
        if (!id) continue;
        byId[id].glow = 1;
        if (id[0] === 'p') ripples.push({ x: byId[id].x, z: byId[id].z, t: 0, a: 0.6 });
      }
    }
    packets = packets.filter(pk => pk.d < pk.route.len);
    for (const r of ripples) r.t += dt;
    while (ripples.length && (ripples[0].t > 1.6 || ripples.length > 14)) ripples.shift();
    for (const n of NODES) {
      n.glow = Math.max(0, n.glow - dt * 1.7);
      n.hover += ((n === hovered ? 1 : 0) - n.hover) * Math.min(1, dt * 10);
    }
  }

  function burst(n = 20) {
    if (reduced) return;
    ripples.push({ x: byId.users.x, z: 0, t: 0, a: 1.6 });
    for (let i = 0; i < n; i++) if (packets.length < 70) spawn(i * 0.07);
  }
  function replay() {
    if (reduced) return;
    packets = []; ripples.length = 0; introAt = clock; nextSpawn = clock + 1.5;
  }
  window.sys = { burst, replay };

  // ---- pointer ----
  const idleCap = cap.textContent;
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = null, bd = Math.max(24, S * 0.95);
    for (const n of NODES) {
      const p = project(n.x, (n.top || 0) / 2, n.z);
      const d = Math.hypot(p[0] - mx, p[1] - my);
      if (d < bd) { bd = d; best = n; }
    }
    if (best !== hovered) {
      hovered = best;
      cap.textContent = best ? best.cap : idleCap;
      if (reduced) { NODES.forEach(n => { n.hover = n === best ? 1 : 0; }); render(); }
    }
  }
  canvas.addEventListener('pointermove', pick);
  canvas.addEventListener('pointerleave', () => { hovered = null; cap.textContent = idleCap; });
  canvas.addEventListener('click', e => { pick(e); burst(); });
  if (!reduced && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    addEventListener('pointermove', e => {
      tYaw = -0.74 + (e.clientX / innerWidth - 0.5) * 0.3;
      tPitch = 0.74 + (e.clientY / innerHeight - 0.5) * 0.16;
    }, { passive: true });
  }

  // ---- loop: only runs while the diagram is on screen ----
  let running = false, last = 0;
  function frame(t) {
    if (!running) return;
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    update(dt); render();
    requestAnimationFrame(frame);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  if (reduced) {
    for (const d of [3, 7, 12, 17]) packets.push({ route: makeRoute(), d, hit: 0 });
    render();
    if (document.fonts) document.fonts.ready.then(render);
  } else {
    new IntersectionObserver(([en]) => {
      if (en.isIntersecting && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
      else if (!en.isIntersecting) running = false;
    }).observe(canvas);
  }
})();
