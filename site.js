/* Small page behaviours. Everything on the page is readable without this file. */
(() => {
  const all = (s, r = document) => [...r.querySelectorAll(s)];
  const swap = (fn) => (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches
    ? document.startViewTransition(fn) : fn());

  /* The hero says what time it is where I am; the sky behind it matches */
  const now = document.querySelector('[data-now]');
  if (now) {
    const tell = () => {
      const h = Math.floor((Date.now() / 36e5 + 8) % 24);
      const time = new Date().toLocaleTimeString('en-MY', { timeZone: 'Asia/Kuala_Lumpur', hour: 'numeric', minute: '2-digit', hour12: true });
      now.textContent = `Good ${h < 5 || h >= 18 ? 'evening' : h < 12 ? 'morning' : 'afternoon'} from Kuala Lumpur, ${time}`;
    };
    tell(); setInterval(() => { tell(); setSky(); }, 15000);
  }

  /* Skills: pick one, see the work that used it */
  const map = document.querySelector('[data-skillmap]');
  if (map) {
    const svg = map.querySelector('svg');
    const btns = all('[data-used]', map);
    const said = map.querySelector('[data-skill-said]');
    let current = btns.find((b) => b.getAttribute('aria-pressed') === 'true');
    const draw = (animate) => {
      const box = map.getBoundingClientRect();
      const a = current.getBoundingClientRect();
      const used = current.dataset.used.split(' ');
      const lane = map.querySelector('dl');
      svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
      svg.innerHTML = `<linearGradient id="g-skill" gradientUnits="userSpaceOnUse" x1="${a.left - box.left}" y1="0" x2="${box.width * .72}" y2="0"><stop style="stop-color:var(--way-a)"/><stop offset=".45" style="stop-color:var(--way-b)"/><stop offset="1" style="stop-color:var(--way-c)"/></linearGradient>`;
      all('[data-work]', map).forEach((w) => {
        const on = used.includes(w.dataset.work);
        w.classList.toggle('is-on', on);
        if (!on) return;
        const b = w.getBoundingClientRect();
        // Leave from under the chip, run along the row like a corridor, then cross to the project.
        const x0 = a.left + a.width / 2 - box.left, y0 = a.bottom - box.top, y1 = y0 + 6;
        const x1 = Math.max(lane.getBoundingClientRect().right - box.left, x0 + 8);
        const x2 = b.left - box.left, y2 = b.top + b.height / 2 - box.top;
        const bend = Math.max((x2 - x1) * 0.5, 14);
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', `M${x0} ${y0}Q${x0} ${y1} ${x0 + 6} ${y1}H${x1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`);
        p.setAttribute('pathLength', 1);
        if (animate) p.classList.add('draw');
        svg.append(p);
      });
    };
    const pick = (b) => {
      if (b === current) return;
      current.setAttribute('aria-pressed', 'false');
      current = b; b.setAttribute('aria-pressed', 'true');
      draw(true);
      said.textContent = `${b.textContent.trim()} was used in ${all('.is-on', map).map((w) => w.dataset.name).join(', ')}`;
    };
    btns.forEach((b) => {
      b.addEventListener('click', () => pick(b));
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') pick(b); });
    });
    new ResizeObserver(() => draw(false)).observe(map);
    // On phones the list on the right sticks while you scroll, so the lines follow it.
    addEventListener('scroll', () => innerWidth <= 760 && requestAnimationFrame(() => draw(false)), { passive: true });
    document.fonts?.ready.then(() => draw(false));
  }

  /* SkillMap screens */
  all('[data-screens]').forEach((box) => {
    const img = box.querySelector('img');
    const tabs = all('button', box);
    tabs.forEach((t) => t.addEventListener('click', () => {
      if (t.getAttribute('aria-pressed') === 'true') return;
      const next = new Image();
      next.src = t.dataset.src;
      next.decode().catch(() => {}).then(() => swap(() => {
        tabs.forEach((x) => x.setAttribute('aria-pressed', x === t));
        img.src = t.dataset.src; img.alt = t.dataset.alt;
      }));
    }));
  });

  /* Achievements: filter, and a preview that follows the pointer or focus */
  const list = document.querySelector('[data-certs]');
  if (list) {
    const rows = all('li', list);
    const filters = all('[data-filter]');
    const count = document.querySelector('[data-count]');
    const view = document.querySelector('[data-viewer]');
    const img = view.querySelector('img');
    const link = view.querySelector('a');
    const show = (a) => {
      const src = a?.dataset.img;
      if (!src || img.getAttribute('src') === src) return;
      all('.is-shown', list).forEach((r) => r.classList.remove('is-shown'));
      a.closest('li').classList.add('is-shown');
      img.src = src; link.href = a.href;
      img.alt = `Preview: ${a.closest('li').querySelector('h3').textContent}`;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        img.animate([{ clipPath: 'inset(0 0 100% 0 round 6px)' }, { clipPath: 'inset(0 0 0 0 round 6px)' }],
          { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)' });
      }
    };
    rows.forEach((r) => {
      r.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && show(r.querySelector('[data-img]')));
      all('[data-img]', r).forEach((a) => {
        a.addEventListener('pointerenter', (e) => { e.stopPropagation(); show(a); });
        a.addEventListener('focus', () => show(a));
      });
    });
    filters.forEach((f) => f.addEventListener('click', () => swap(() => {
      filters.forEach((x) => x.setAttribute('aria-pressed', x === f));
      const key = f.dataset.filter;
      rows.forEach((r) => { r.hidden = key !== 'all' && r.dataset.cat !== key; });
      const left = rows.filter((r) => !r.hidden);
      count.textContent = `${left.length} shown`;
      show(left.map((r) => r.querySelector('[data-img]')).find(Boolean));
    })));
  }

  /* Copy email */
  all('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    const label = b.textContent;
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; }
    catch { b.textContent = 'Press Ctrl+C to copy'; getSelection().selectAllChildren(document.querySelector('[data-email]')); }
    setTimeout(() => { b.textContent = label; }, 2200);
  }));
})();

/* Light or dark: the button in the menu. The choice is remembered on this device. */
(() => {
  const button = document.querySelector('[data-look]');
  if (!button) return;
  const root = document.documentElement;
  const name = () => { const to = root.dataset.sky === 'night' ? 'light' : 'dark'; button.setAttribute('aria-label', `Switch to ${to} colours`); button.title = `Switch to ${to} colours`; };
  new MutationObserver(name).observe(root, { attributeFilter: ['data-sky'] });
  name(); button.hidden = false;
  button.addEventListener('click', () => {
    const look = root.dataset.sky === 'night' ? 'light' : 'dark';
    const turn = () => {
      try { localStorage.setItem('look', look); } catch { /* private window: lasts until the next page */ }
      const url = new URL(location.href);
      if (url.searchParams.has('sky')) { url.searchParams.delete('sky'); history.replaceState(null, '', url); }
      setSky();
      if ((root.dataset.sky === 'night') !== (look === 'dark')) root.dataset.sky = look === 'dark' ? 'night' : 'dawn';
      document.dispatchEvent(new Event('sky'));
    };
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(turn); else turn();
  });
})();
