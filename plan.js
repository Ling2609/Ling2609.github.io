/* Live floor plan. The rooms, junctions and corridor graph come from the Lumina
   Smart Evacuation System dashboard; the search below is a small A* over that graph. */
(() => {
  const host = document.querySelector('[data-plan]');
  if (!host) return;

  const J = {
    J1: [162.6, 331.7], J2: [162.6, 264], J3: [205.7, 264], J4: [380.6, 264], J7: [455.8, 264],
    J8: [582, 264], J9: [582, 167.4], J10: [582, 86.8], J11: [582, 357], J12: [582, 469],
    J13: [700.9, 469], J14: [474.8, 469], J15: [380.6, 469], J17: [380.6, 576.7],
    J18: [162.6, 576.7], J19: [162.6, 510.8], J20: [162.6, 464.1],
    'Exit 1': [15.4, 331.7], 'Exit 2': [582, 12.3], 'Exit 3': [751.4, 469],
  };
  const EXITS = ['Exit 1', 'Exit 2', 'Exit 3'];
  const EDGES = [
    ['J1', 'Exit 1'], ['J1', 'J2'], ['J2', 'J3'], ['J1', 'J20'], ['J3', 'J4'], ['J4', 'J7'], ['J7', 'J8'],
    ['J8', 'J9'], ['J8', 'J11'], ['J9', 'J10'], ['J10', 'Exit 2'], ['J11', 'J12'], ['J12', 'J13'],
    ['J12', 'J14'], ['J13', 'Exit 3'], ['J14', 'J15'], ['J15', 'J17'], ['J17', 'J18'], ['J18', 'J19'], ['J19', 'J20'],
  ];
  // name, outline, label position, door, nearest junction, corner between the two
  const ROOMS = [
    ['Office A', '15.4,12.3 15.4,219.1 162.6,219.1 162.6,12.3', [89, 116], [120.2, 219.1], 'J2', [120.2, 264]],
    ['Meeting 1', '162.6,12.3 162.6,219.1 248.2,219.1 248.2,12.3', [205.4, 116], [205.7, 219.1], 'J3'],
    ['Office B', '248.2,12.3 248.2,219.1 410.2,219.1 410.2,12.3', [329.2, 72], [380.6, 219.1], 'J4'],
    ['Manager', '410.2,12.3 410.2,219.1 487.2,219.1 558.6,132.3 558.6,12.3', [480, 104], [455.8, 219.1], 'J7'],
    ['Meeting 3', '660.2,12.3 660.2,126.8 751.4,126.8 751.4,12.3', [705.8, 70], [660.2, 86.8], 'J10'],
    ['Meeting 4', '660.2,126.8 751.4,126.8 751.4,251.1 660.2,251.1', [705.8, 189], [660.2, 167.4], 'J9'],
    ['CEO room', '660.2,251.1 660.2,223.4 594.3,223.4 594.3,306.5 640.5,307.7 640.5,406.8 751.4,406.8 751.4,251.1', [696, 330], [640.5, 357], 'J11'],
    ['COO room', '396.6,305.3 396.6,432 524.1,432 524.1,305.3', [461, 369], [396.6, 375.9], 'J4', [380.6, 375.9]],
    ['CTO room', '325.8,432 325.8,305.3 221.7,305.3 221.7,432', [273.8, 369], [325.8, 375.9], 'J4', [380.6, 375.9]],
    ['CFO room', '15.4,396.4 15.4,528.7 117.6,528.7 117.6,396.4', [66.5, 463], [117.6, 464.1], 'J20'],
    ['Meeting 5', '15.4,528.7 15.4,675.8 117.6,675.8 117.6,528.7', [66.5, 602], [117.6, 576.7], 'J18'],
    ['Reception', '221.7,432 325.8,432 325.8,567.4 221.7,567.4', [273.8, 500], [221.7, 510.8], 'J19'],
    ['Office C', '392.3,501.6 392.3,675.8 529.7,675.8 529.7,501.6', [461, 589], [474.8, 501.6], 'J14'],
    ['Meeting 6', '529.7,501.6 529.7,675.8 649.1,675.8 649.1,501.6', [589.4, 589], [582, 501.6], 'J12'],
    ['Office D', '649.1,501.6 649.1,675.8 751.4,675.8 751.4,501.6', [700.3, 589], [700.9, 501.6], 'J13'],
  ];
  const METRES = 50 / 760; // Lumina's scale: 760 plan units are 50 m
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * METRES;
  const NEAR = {};
  EDGES.forEach(([a, b]) => { (NEAR[a] ||= []).push(b); (NEAR[b] ||= []).push(a); });

  function aStar(from, exit, blocked) {
    if (blocked.has(from)) return null;
    const open = [{ id: from, g: 0, f: dist(J[from], J[exit]), path: [from] }];
    const best = { [from]: 0 };
    const seen = [];
    while (open.length) {
      open.sort((a, b) => a.f - b.f);
      const cur = open.shift();
      if (cur.g > best[cur.id]) continue;
      seen.push(cur.id);
      if (cur.id === exit) return { path: cur.path, cost: cur.g, seen };
      for (const n of NEAR[cur.id]) {
        if (blocked.has(n) || (EXITS.includes(n) && n !== exit)) continue;
        const g = cur.g + dist(J[cur.id], J[n]);
        if (g >= (best[n] ?? Infinity)) continue;
        best[n] = g;
        open.push({ id: n, g, f: g + dist(J[n], J[exit]), path: [...cur.path, n] });
      }
    }
    return null;
  }

  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    parent?.append(n);
    return n;
  };
  const $ = (s) => host.querySelector(s);
  const svg = $('svg');
  const status = $('[data-plan-status]');
  const picker = $('select');
  const playBtn = $('[data-plan-play]');
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  const grad = (id, x2, y2, stops, units) => {
    const g = el('linearGradient', { id, x1: 0, y1: 0, x2, y2, gradientUnits: units }, defs);
    stops.forEach(([offset, color]) => el('stop', { offset, style: `stop-color:${color}` }, g));
  };
  const defs = el('defs', {}, svg);
  grad('g-route', 752, 676, [[0, 'var(--way-a)'], [.5, 'var(--way-b)'], [1, 'var(--way-c)']], 'userSpaceOnUse');
  grad('g-floor', 1, 1, [[0, 'var(--floor-a)'], [1, 'var(--floor-b)']], 'objectBoundingBox');
  grad('g-fire', 0, 1, [[0, '#ffb02e'], [1, '#f4581c']], 'objectBoundingBox');
  const glow = el('radialGradient', { id: 'g-glow' }, defs);
  [[0, .75], [1, 0]].forEach(([offset, o]) => el('stop', { offset, style: `stop-color:#ffa63d;stop-opacity:${o}` }, glow));
  grad('g-sun', 1, 1, [[0, '#fff0ae'], [1, '#ffd44a']], 'objectBoundingBox');

  el('polygon', { points: '15.4,12.3 751.4,12.3 751.4,675.8 15.4,675.8', class: 'p-floor' }, svg);
  const roomEls = {};
  ROOMS.forEach(([name, pts, at]) => {
    const g = el('g', { class: 'p-room' }, svg);
    el('polygon', { points: pts }, g);
    const t = el('text', { x: at[0], y: at[1] }, g);
    const [first, second] = name.split(' ');
    el('tspan', { x: at[0], dy: '-.1em' }, t).textContent = first;
    if (second) el('tspan', { x: at[0], dy: '1.15em' }, t).textContent = second;
    g.addEventListener('click', (e) => { e.stopPropagation(); endDrill(); takeOver(); start = name; picker.value = name; update(); });
    roomEls[name] = g;
    picker.add(new Option(name, name));
  });
  const edgeEls = EDGES.map(([a, b]) => [a, b, el('line', { x1: J[a][0], y1: J[a][1], x2: J[b][0], y2: J[b][1], class: 'p-edge' }, svg)]);
  const ghost = el('path', { class: 'p-ghost' }, svg);
  const casing = el('path', { class: 'p-casing', pathLength: 1 }, svg);
  const line = el('path', { class: 'p-route', pathLength: 1 }, svg);
  const walkers = [0, 1, 2, 3].map(() => el('circle', { r: 6.5, class: 'p-walker' }, svg));
  const origin = el('circle', { r: 10, class: 'p-origin' }, svg);
  const exitEls = {};
  EXITS.forEach((id) => {
    const [x, y] = J[id];
    const dx = id === 'Exit 1' ? 8 : id === 'Exit 3' ? 14 : 0;
    const g = el('g', { class: 'p-exit', transform: `translate(${x + dx} ${y})` }, svg);
    el('rect', { x: -36, y: -17, width: 72, height: 34, rx: 6 }, g);
    el('text', { y: 1 }, g).textContent = id;
    exitEls[id] = g;
  });

  const junctions = Object.keys(J).filter((id) => !EXITS.includes(id));
  const nodeEls = {};
  junctions.forEach((id, i) => {
    const g = el('g', {
      class: 'p-node', transform: `translate(${J[id][0]} ${J[id][1]})`,
      role: 'button', tabindex: i ? -1 : 0, 'aria-pressed': 'false', 'aria-label': `Block corridor point ${id}`,
    }, svg);
    el('circle', { r: 21, class: 'p-hit' }, g);
    el('circle', { r: 6, class: 'p-dot' }, g);
    const h = el('g', { class: 'p-hazard' }, g);
    el('circle', { r: 17 }, h);
    el('path', { d: 'M-6-6 6 6M6-6-6 6' }, h);
    const f = el('g', { class: 'p-fire' }, g);
    el('circle', { r: 34, fill: 'url(#g-glow)' }, f);
    el('path', { d: 'M0-23C3-13 14-9 14 5A14 14 0 0 1-14 5C-14-2-9-5-8-12-4-10-2-8-2-5 1-9 2-15 0-23Z', fill: 'url(#g-fire)' }, f);
    el('path', { d: 'M1-6C2 0 7 2 7 9A7 7 0 0 1-7 9C-7 4-1 1 1-6Z', fill: '#fff3b8' }, f);
    nodeEls[id] = g;
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(id); return; }
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = nodeEls[junctions[(i + step + junctions.length) % junctions.length]];
      g.setAttribute('tabindex', -1); next.setAttribute('tabindex', 0); next.focus();
    });
  });

  svg.append(origin);   // keeps the person above the corridor points

  // A tap anywhere in a corridor blocks the nearest point, so small screens stay easy to use.
  svg.addEventListener('click', (e) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const near = junctions.map((id) => [Math.hypot(J[id][0] - p.x, J[id][1] - p.y), id]).sort((a, b) => a[0] - b[0])[0];
    if (near[0] < 60) toggle(near[1]);
  });

  let start = 'Office B';
  let blocked = new Set();
  let auto = !still.matches;   // steps through the examples until the visitor takes over
  let playing = !still.matches;
  let onScreen = true;
  let length = 0;
  let drawnAt = 0;
  let timers = [];

  function toggle(id) {
    if (drill) { ignite(id); return; }   // during a drill a click starts another fire
    takeOver();
    blocked.has(id) ? blocked.delete(id) : blocked.add(id);
    update();
  }
  /* Fire drill: someone walks the route while fire spreads along the corridors. Each time
     the fire moves, A* runs again from where that person is standing. */
  const drillBtn = $('[data-plan-drill]');
  const burning = new Set();
  let drill = null;

  function startDrill() {
    takeOver(); blocked.clear(); burning.clear(); update();
    timers.forEach(clearTimeout); timers = [];
    const [, , , door, junction, corner] = ROOMS.find((r) => r[0] === start);
    const best = EXITS.map((x) => aStar(junction, x, burning)).sort((a, b) => a.cost - b.cost)[0].path;
    drill = {
      at: door, from: null, todo: [...(corner ? [[null, corner]] : []), ...best.map((id) => [id, J[id]])],
      walked: 0, turns: 0, clock: 0, next: .9,
      seed: best.length > 2 ? best[best.length - 2] : 'J8',   // the fire starts in front of the nearest exit
    };
    host.classList.add('is-drill');
    drillBtn.textContent = 'Stop drill';
    status.textContent = `Drill: ${start} is walking to ${best.at(-1)}`;
    setPlaying(true);
    showRoute();
  }
  function endDrill(message) {
    if (!drill && !burning.size) return;
    drill = null;
    drillBtn.textContent = message ? 'Run it again' : 'Start fire drill';
    if (message) { status.textContent = message; return; }
    burning.clear(); paintFire();
    host.classList.remove('is-drill');
  }
  function paintFire() {
    junctions.forEach((id) => nodeEls[id].classList.toggle('is-fire', burning.has(id)));
    edgeEls.forEach(([a, b, e]) => e.classList.toggle('is-fire', burning.has(a) && burning.has(b)));
  }
  function showRoute() {
    const d = drill.todo.length ? 'M' + [drill.at, ...drill.todo.map((t) => t[1])].map((p) => p.join(' ')).join('L') : 'M0 0';
    line.setAttribute('d', d); casing.setAttribute('d', d);
    origin.setAttribute('cx', drill.at[0]); origin.setAttribute('cy', drill.at[1]);
    const goal = drill.todo.at(-1)?.[0];
    for (const x of EXITS) exitEls[x].classList.toggle('is-target', goal === x);
  }
  function ignite(id) {
    if (!drill || burning.has(id)) return;
    burning.add(id); paintFire();
    if (!drill.todo.some(([n]) => n === id)) return;
    // The way ahead is burning: go on from the next point, or turn back to the last one.
    const options = [];
    const ahead = drill.todo.find(([n]) => n);
    for (const from of [ahead[0], drill.from]) {
      if (!from || burning.has(from) || EXITS.includes(from)) continue;
      for (const x of EXITS) {
        const r = aStar(from, x, burning);
        if (r) options.push({ cost: r.cost + dist(drill.at, J[from]), todo: r.path.map((n) => [n, J[n]]), corner: from === ahead[0] ? drill.todo.slice(0, drill.todo.indexOf(ahead)) : [] });
      }
    }
    options.sort((a, b) => a.cost - b.cost);
    ghost.setAttribute('d', line.getAttribute('d'));
    if (!options.length) {
      drill.todo = []; showRoute();
      endDrill('Trapped by fire. This is where Lumina calls in a responder.');
      return;
    }
    drill.todo = [...options[0].corner, ...options[0].todo];
    drill.turns += 1;
    status.textContent = `Fire ahead. New route to ${drill.todo.at(-1)[0]}`;
    showRoute();
  }
  // A second fire may close the new route too, but only where another way out is left.
  function cutOff() {
    const ahead = drill.todo.find(([n]) => n)?.[0];
    const spot = drill.todo.at(-2)?.[0];
    if (!spot || !ahead || spot === ahead) return null;
    const fires = new Set([...burning, spot]);
    return EXITS.some((x) => aStar(ahead, x, fires)) ? spot : null;
  }
  function stepDrill(dt) {
    drill.clock += dt;
    if (drill.clock > drill.next) {
      drill.next = drill.clock + 2.3;
      const second = burning.size && !drill.second && cutOff();
      if (!burning.size) ignite(drill.seed);
      else if (second) { drill.second = true; ignite(second); }
      else {
        const edge = [...burning].flatMap((b) => NEAR[b]).filter((n) => !burning.has(n) && !EXITS.includes(n));
        if (edge.length) ignite(edge[Math.floor(Math.random() * edge.length)]);
      }
      if (!drill) return;
    }
    let left = 78 * dt;
    while (left > 0 && drill.todo.length) {
      const [id, p] = drill.todo[0];
      const gap = Math.hypot(p[0] - drill.at[0], p[1] - drill.at[1]);
      const go = Math.min(gap, left);
      if (gap > 0) drill.at = [drill.at[0] + (p[0] - drill.at[0]) * go / gap, drill.at[1] + (p[1] - drill.at[1]) * go / gap];
      drill.walked += go; left -= go;
      if (go < gap) break;
      drill.todo.shift();
      if (id) drill.from = id;
    }
    if (!drill.todo.length) {
      const out = drill.from, n = drill.turns;
      line.setAttribute('d', 'M0 0'); casing.setAttribute('d', 'M0 0'); ghost.setAttribute('d', 'M0 0');
      origin.setAttribute('cx', drill.at[0]); origin.setAttribute('cy', drill.at[1]);
      if (!still.matches) exitEls[out].querySelector('rect').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 700, easing: 'ease-out' });
      endDrill(`Out safely by ${out}. ${Math.round(drill.walked * METRES)} m walked, ${n ? `${n} new route${n > 1 ? 's' : ''}` : 'no change of route'}.`);
      return;
    }
    showRoute();
  }
  drillBtn.addEventListener('click', () => {
    if (drill) { endDrill(); update(); } else { endDrill(); startDrill(); }
  });

  function takeOver() { auto = false; status.setAttribute('aria-live', 'polite'); }

  function update() {
    const [, , , door, junction, corner] = ROOMS.find((r) => r[0] === start);
    const found = EXITS.map((x) => ({ exit: x, ...aStar(junction, x, blocked) }))
      .filter((r) => r.path).sort((a, b) => a.cost - b.cost)[0];

    timers.forEach(clearTimeout); timers = [];
    for (const n in roomEls) roomEls[n].classList.toggle('is-start', n === start);
    for (const id of junctions) {
      const on = blocked.has(id);
      nodeEls[id].classList.toggle('is-blocked', on);
      nodeEls[id].classList.remove('is-seen');
      nodeEls[id].setAttribute('aria-pressed', on);
    }
    for (const x of EXITS) exitEls[x].classList.toggle('is-target', found?.exit === x);
    origin.setAttribute('cx', door[0]); origin.setAttribute('cy', door[1]);
    ghost.setAttribute('d', line.getAttribute('d') || 'M0 0');
    host.classList.toggle('no-route', !found);

    if (!found) {
      line.setAttribute('d', 'M0 0'); casing.setAttribute('d', 'M0 0'); length = 0;
      status.textContent = `No open route from ${start}. This is where Lumina calls in a responder.`;
      return;
    }
    const pts = [door, ...(corner ? [corner] : []), ...found.path.map((id) => J[id])];
    const d = 'M' + pts.map((p) => p.join(' ')).join('L');
    line.setAttribute('d', d); casing.setAttribute('d', d);
    length = line.getTotalLength();
    status.textContent = `${start} to ${found.exit}: ${Math.round(length * METRES)} m`;

    if (still.matches) return;
    // Show the search first (each point as A* opens it), then draw the answer.
    const step = 45;
    found.seen.forEach((id, i) => nodeEls[id] && timers.push(setTimeout(() => nodeEls[id].classList.add('is-seen'), i * step)));
    const wait = found.seen.length * step;
    [casing, line].forEach((p) => {
      p.getAnimations().forEach((a) => a.cancel());
      p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
        { duration: 900, delay: wait, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
    });
    drawnAt = performance.now() + wait + 500;
  }

  let before = 0;
  function frame(now) {
    if (!playing || !onScreen) { before = 0; return; }
    const dt = before ? Math.min((now - before) / 1000, .1) : 0;
    before = now;
    if (drill) stepDrill(dt);
    if (host.classList.contains('is-drill')) { walkers.forEach((w) => { w.style.opacity = 0; }); requestAnimationFrame(frame); return; }
    const t = (now - drawnAt) / 1000;
    walkers.forEach((w, i) => {
      const at = t * 95 - i * 34;
      if (!length || t < 0 || at < 0) { w.style.opacity = 0; return; }
      const p = line.getPointAtLength(at % (length + 60));
      w.setAttribute('cx', p.x); w.setAttribute('cy', p.y);
      w.style.opacity = at % (length + 60) > length ? 0 : 1;
    });
    requestAnimationFrame(frame);
  }

  const EXAMPLES = [
    ['Office B', []], ['Office B', ['J2']], ['Office B', ['J2', 'J9']],
    ['Reception', []], ['Reception', ['J1']], ['Office D', []], ['Office D', ['J13']],
  ];
  let ex = 0;
  setInterval(() => {
    if (!auto || !playing || !onScreen || document.hidden) return;
    ex = (ex + 1) % EXAMPLES.length;
    start = EXAMPLES[ex][0]; blocked = new Set(EXAMPLES[ex][1]); picker.value = start;
    update();
  }, 4600);

  function setPlaying(on) {
    if (on && playing && before) return;   // already running
    playing = on;
    playBtn.textContent = on ? 'Pause' : 'Play';
    document.dispatchEvent(new CustomEvent('plan:playing', { detail: on }));
    if (on) { drawnAt = performance.now(); requestAnimationFrame(frame); }
    else walkers.forEach((w) => { w.style.opacity = 0; });
  }
  playBtn.addEventListener('click', () => setPlaying(!playing));
  $('[data-plan-clear]').addEventListener('click', () => { endDrill(); takeOver(); blocked.clear(); update(); });
  picker.addEventListener('change', () => { endDrill(); takeOver(); start = picker.value; update(); });
  new IntersectionObserver(([e]) => {
    const was = onScreen; onScreen = e.isIntersecting;
    if (onScreen && !was && playing) requestAnimationFrame(frame);
  }).observe(svg);

  picker.value = start;
  host.classList.add('is-ready');
  update();
  setPlaying(playing);
})();
