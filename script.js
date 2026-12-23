(() => {
  const $ = id => document.getElementById(id);
  const bootEl = $('boot');
  const statusLine = $('statusLine');
  const input = $('cmdInput');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  const SECTIONS = ['about', 'experience', 'projects', 'skills', 'github', 'education', 'now', 'contact'];
  const ALIAS = {
    whoami: 'about', bio: 'about', me: 'about', neofetch: 'about',
    work: 'experience', exp: 'experience', xp: 'experience',
    proj: 'projects', project: 'projects', ls: 'projects', 'ls -la': 'projects',
    skill: 'skills', stack: 'skills',
    gh: 'github', stats: 'github',
    edu: 'education', school: 'education',
    email: 'contact', hire: 'contact', mail: 'contact',
  };

  let hideTimer = null;
  function setStatus(out, type = 'muted', cmd, ttl) {
    clearTimeout(hideTimer);
    statusLine.innerHTML = '';
    statusLine.hidden = !out && !cmd;
    if (cmd) {
      const c = document.createElement('div');
      c.className = 'status-cmd';
      c.textContent = '❯ ' + cmd;
      statusLine.appendChild(c);
    }
    if (out) {
      const o = document.createElement('pre');
      o.className = 'status-out ' + type;
      o.textContent = out;
      statusLine.appendChild(o);
    }
    if (ttl) hideTimer = setTimeout(() => setStatus(''), ttl);
  }

  // ---- intro: typed boot line, name stretches open, diagram assembles ----
  const heroName = $('heroName');
  const BOOT = './portfolio.sh --profile';
  let bootTimer = null;
  function boot() {
    clearInterval(bootTimer);
    if (reduced) { bootEl.textContent = '$ ' + BOOT; return; }
    let i = 0;
    bootEl.textContent = '$ ';
    bootTimer = setInterval(() => {
      bootEl.textContent = '$ ' + BOOT.slice(0, ++i);
      if (i >= BOOT.length) clearInterval(bootTimer);
    }, 22);
    heroName.classList.remove('play');
    void heroName.offsetWidth; // restart the CSS animation
    heroName.classList.add('play');
    if (window.sys) window.sys.replay();
  }
  boot();

  // ---- navigation ----
  const behavior = reduced ? 'auto' : 'smooth';
  const toTop = () => scrollTo({ top: 0, behavior });

  function go(id, cmd) {
    const el = $('sec-' + id);
    if (!el) return;
    if (id === 'about') toTop();
    else {
      const anchor = el.querySelector('.prompt-line') || el;
      anchor.scrollIntoView({ behavior, block: 'start' });
    }
    if (cmd) setStatus('→ ' + id, 'ok', cmd, 1800);
    else setStatus('');
  }

  const navItems = [...document.querySelectorAll('.nav-item')];
  document.querySelectorAll('button[data-target]').forEach(el => el.addEventListener('click', () => go(el.dataset.target)));

  // ---- scroll-spy ----
  const nav = $('nav');
  const railFill = $('railFill');
  let current = -1, spyQueued = false;
  function updateActive() {
    spyQueued = false;
    let idx = 0;
    SECTIONS.forEach((id, i) => {
      if ($('sec-' + id).getBoundingClientRect().top <= innerHeight * 0.35) idx = i;
    });
    if (scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 4) idx = SECTIONS.length - 1;
    if (idx === current) return;
    current = idx;
    navItems.forEach((n, i) => {
      n.classList.toggle('active', i === idx);
      if (i === idx) n.setAttribute('aria-current', 'true'); else n.removeAttribute('aria-current');
    });
    railFill.style.setProperty('--i', idx);
    const it = navItems[idx];
    if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: it.offsetLeft - nav.clientWidth / 2 + it.offsetWidth / 2, behavior });
  }
  addEventListener('scroll', () => {
    if (!spyQueued) { spyQueued = true; requestAnimationFrame(updateActive); }
  }, { passive: true });
  addEventListener('resize', updateActive);
  updateActive();

  // ---- headings stretch open (and meters fill) the first time they appear ----
  if (!reduced && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.remove('narrow'); io.unobserve(en.target); }
    }), { rootMargin: '0px 0px -12% 0px' });
    document.querySelectorAll('h2').forEach(h => { h.classList.add('narrow'); io.observe(h); });
  }

  // ---- matrix rain ----
  const rain = $('rain');
  let rainOn = false;
  let rainReady = false;
  let startRain = () => {};
  if (rain && !reduced) {
    rainReady = true;
    const ctx = rain.getContext('2d');
    const CH = 'アイウエオカキクケコサシスセソタチツテト0123456789ABCDEF<>/{}[]=+*#$%'.split('');
    const fs = 14;
    let W, H, cols, drops;
    function sizeRain() {
      W = rain.width = innerWidth;
      H = rain.height = innerHeight;
      cols = Math.floor(W / fs) + 1;
      drops = Array.from({ length: cols }, () => Math.random() * -H / fs);
    }
    sizeRain();
    addEventListener('resize', sizeRain);
    let last = 0;
    function draw(t) {
      if (!rainOn) { ctx.clearRect(0, 0, W, H); return; }
      requestAnimationFrame(draw);
      if (t - last < 45) return;
      last = t;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      ctx.font = fs + 'px "JetBrains Mono", monospace';
      for (let i = 0; i < cols; i++) {
        const y = drops[i] * fs;
        if (y > 0) {
          const ch = CH[(Math.random() * CH.length) | 0];
          ctx.fillStyle = Math.random() < 0.06
            ? 'rgba(190,255,220,0.85)'
            : 'rgba(111,242,200,0.5)';
          ctx.fillText(ch, i * fs, y);
        }
        if (y > H) {
          if (Math.random() > 0.95) drops[i] = 0;
        } else {
          drops[i]++;
        }
      }
    }
    startRain = () => requestAnimationFrame(draw);
  }
  function setRain(on) {
    if (on === rainOn) return;
    rainOn = on;
    rain.classList.toggle('on', on);
    if (on) startRain();
  }

  // ---- pointer light on card edges ----
  if (finePointer) {
    document.querySelectorAll('.project-grid, .contact-grid').forEach(grid => {
      const cards = [...grid.querySelectorAll('.lit')];
      const light = (x, y) => cards.forEach(c => {
        const r = c.getBoundingClientRect();
        c.style.setProperty('--lx', x - r.left + 'px');
        c.style.setProperty('--ly', y - r.top + 'px');
      });
      grid.addEventListener('pointermove', e => light(e.clientX, e.clientY));
      grid.addEventListener('pointerleave', () => light(-9999, -9999));
    });
  }

  // ---- commands ----
  const HELP =
`sections  ${SECTIONS.join(' · ')}
extras    cv · date · pwd · echo <msg> · history · matrix · reboot · uname · ping · clear
keys      [1-8] jump · [/] focus · [j/k] scroll · [g/G] top/end
          [tab] complete · [esc] close`;

  const hist = [];
  let histIdx = null;

  function run(raw) {
    const c = raw.trim();
    if (!c) return;
    hist.push(c);
    if (hist.length > 50) hist.shift();
    histIdx = null;
    const lc = c.toLowerCase();

    if (lc === 'help' || lc === '?') { setStatus(HELP, 'muted', c); return; }
    if (lc === 'clear') { toTop(); setStatus('', 'muted'); return; }
    if (lc === 'top' || lc === 'cd' || lc === 'cd ~') { toTop(); setStatus('~', 'muted', c); return; }
    if (lc === 'reboot') { setStatus('', 'muted'); scrollTo({ top: 0, behavior: 'auto' }); boot(); return; }
    if (lc === 'matrix') {
      if (!rainReady) { setStatus('matrix unavailable (reduced motion enabled)', 'err', c); return; }
      setRain(true);
      setStatus('wake up, neo…  (type `matrix off` to exit)', 'ok', c);
      return;
    }
    if (lc === 'matrix off') { setRain(false); setStatus('back to reality.', 'muted', c); return; }
    if (lc === 'sudo' || lc.startsWith('sudo ')) { setStatus('permission denied: this incident will be reported.', 'err', c); return; }
    if (lc === 'rm' || lc.startsWith('rm ')) { setStatus('rm: cannot remove: portfolio is read-only (nice try)', 'err', c); return; }
    if (['exit', 'quit', ':q', ':q!', ':wq'].includes(lc)) { setStatus("you can't escape the portfolio.", 'muted', c); return; }
    if (lc === 'date') { setStatus(new Date().toLocaleString('en-GB', { timeZone: 'Asia/Kuala_Lumpur', dateStyle: 'full', timeStyle: 'long' }), 'muted', c); return; }
    if (lc === 'cv' || lc === 'resume') { $('cvLink').click(); setStatus('downloading rohan-bhosale-resume.pdf', 'ok', c, 4000); return; }
    if (lc === 'pwd') { setStatus('/home/rohan/portfolio', 'muted', c); return; }
    if (lc.startsWith('echo ')) { setStatus(c.slice(5), 'muted', c); return; }
    if (lc === 'history') {
      const last = hist.slice(-8);
      const base = hist.length - last.length;
      setStatus(last.map((h, i) => `  ${base + i + 1}  ${h}`).join('\n'), 'muted', c);
      return;
    }
    if (lc === 'uname' || lc === 'uname -a') { setStatus('RohanOS 6.2.0-lts x86_64 — powered by coffee & AWS Lambda', 'muted', c); return; }
    if (lc === 'ping') { toTop(); if (window.sys) window.sys.burst(40); setStatus('PONG — 64 bytes from kuala-lumpur: time=0.42ms ttl=∞', 'ok', c); return; }
    if (['vim', 'vi', 'nano'].includes(lc)) { setStatus('this portfolio was written in vim btw.', 'muted', c); return; }
    if (lc === 'emacs') { setStatus('emacs: command not found — try vim ;)', 'err', c); return; }

    const target = SECTIONS.includes(lc) ? lc : ALIAS[lc];
    if (target) { go(target, c); return; }
    setStatus(`command not found: ${c}  (try 'help')`, 'err', c);
  }

  const CANDIDATES = [...new Set([
    ...SECTIONS,
    'help', 'cv', 'resume', 'clear', 'date', 'pwd', 'history', 'matrix', 'matrix off', 'reboot', 'neofetch', 'uname', 'ping', 'echo ',
    ...Object.keys(ALIAS),
  ])];

  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const v = input.value;
      input.value = '';
      run(v);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!hist.length) return;
      histIdx = histIdx === null ? hist.length - 1 : Math.max(0, histIdx - 1);
      input.value = hist[histIdx];
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIdx === null) return;
      histIdx++;
      if (histIdx >= hist.length) { histIdx = null; input.value = ''; }
      else input.value = hist[histIdx];
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const v = input.value.trim().toLowerCase();
      if (!v) return;
      const m = CANDIDATES.filter(x => x.startsWith(v));
      if (m.length) {
        input.value = m[0];
        if (m.length > 1) setStatus(m.join('  '), 'muted');
      }
    } else if (e.key === 'Escape') {
      setStatus('');
      input.blur();
    }
  });

  // ---- vim-style global keys (ignored while typing) ----
  document.addEventListener('keydown', e => {
    if (e.target === input || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') setStatus('');
    else if (/^[1-8]$/.test(e.key)) go(SECTIONS[+e.key - 1]);
    else if (e.key === 'j') scrollBy({ top: 160, behavior });
    else if (e.key === 'k') scrollBy({ top: -160, behavior });
    else if (e.key === 'g') toTop();
    else if (e.key === 'G') scrollTo({ top: document.documentElement.scrollHeight, behavior });
    else if (e.key === '/') { e.preventDefault(); input.focus(); }
    else if (e.key === '?') setStatus(HELP, 'muted', 'help');
  });

  // ---- clock (Kuala Lumpur) ----
  const clock = $('clock');
  if (clock) {
    const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Asia/Kuala_Lumpur' });
    const tick = () => { clock.textContent = fmt.format(new Date()); };
    tick();
    setInterval(tick, 1000);
  }
})();
