/* ===== SCROLL JOURNEY ===== */
(function () {
  const journey = document.getElementById('journey');
  if (!journey) return;
  const jframe = document.getElementById('jframe');
  const jextBg = document.getElementById('jext-bg');
  const jwarm = document.getElementById('jwarm-layer');
  const jintLayer = document.getElementById('jint-layer');
  const jflash = document.getElementById('jflash');
  const jtextExt = document.getElementById('jtext-ext');
  const jtextInt = document.getElementById('jtext-int');

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function range(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }
  function easeIn(t) { return t * t * t; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  let lastProgress = -1;
  let interiorActive = false;
  let rafId = null;

  function onScroll() {
    if (rafId) return;
    rafId = requestAnimationFrame(update);
  }

  function update() {
    rafId = null;
    const journeyH = journey.offsetHeight;
    const viewH = window.innerHeight;
    const scrollY = window.scrollY;
    // progress 0 at journey start, 1 at journey end
    const raw = scrollY / (journeyH - viewH);
    const p = clamp(raw, 0, 1.05); // small overshoot allowed

    if (Math.abs(p - lastProgress) < 0.0001) return;
    lastProgress = p;

    // ── 1. Scrub video from start → end over scroll 0..0.82
    const videoT = range(p, 0, 0.82);
    if (jextBg.readyState >= 2 && jextBg.duration) {
      jextBg.currentTime = videoT * jextBg.duration;
    }

    // ── 2. Exterior layer stays visible — video last frame is the interior bg

    jwarm.style.opacity = 0;

    // ── 4. Interior layer fades in 0.68..0.90
    const intIn = easeOut(range(p, 0.68, 0.90));
    jintLayer.style.opacity = intIn;

    // Flash disabled — transition is smooth without it
    jflash.style.opacity = 0;

    // ── 6. Exterior text: fades out + slides up 0..0.28
    const extTextOut = easeIn(range(p, 0, 0.28));
    jtextExt.style.opacity = 1 - extTextOut;
    jtextExt.style.transform = `translateY(${-extTextOut * 40}px)`;

    // ── 7. Interior text: fades in + slides up 0.78..0.96
    const intTextIn = easeOut(range(p, 0.78, 0.96));
    jtextInt.style.opacity = intTextIn;
    jtextInt.style.transform = `translateY(${(1 - intTextIn) * 30}px)`;

    // ── 8. Toggle body interior-mode at 0.88
    const shouldBeInterior = p >= 0.88;
    if (shouldBeInterior !== interiorActive) {
      interiorActive = shouldBeInterior;
      document.body.classList.toggle('interior-mode', shouldBeInterior);
      // swap logo
      const logo = document.querySelector('#navbar .logo img');
      if (logo) logo.src = shouldBeInterior ? 'logo-fosc.png' : 'logo-blanc.png';
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  update(); // run once on load
})();

/* ===== MARQUEE PROYECTOS ===== */
(function () {
  const rows = document.querySelectorAll('.mq-row');
  if (!rows.length) return;

  const SPEEDS = [0.55, 0.40, 0.50];

  rows.forEach((row, idx) => {
    const track = row.querySelector('.mq-track');
    const dir = row.dataset.dir === '-1' ? -1 : 1;
    const speed = SPEEDS[idx] ?? 0.5;

    // Clone all original items to create seamless loop
    Array.from(track.children).forEach(item => track.appendChild(item.cloneNode(true)));

    let pos = 0;
    let vel = 0;
    let dragging = false;
    let hovered = false;
    let dragStartX = 0, dragStartY = 0, dragStartPos = 0;
    let prevDragX = 0, prevDragTime = 0, dragVel = 0;

    function sw() { return track.scrollWidth / 2; }

    function wrap(p) {
      const s = sw();
      p = p % s;
      return p < 0 ? p + s : p;
    }

    function render() {
      // dir 1 (left): tx = -pos  |  dir -1 (right): tx = pos - sw
      const tx = dir === 1 ? -pos : pos - sw();
      track.style.transform = `translateX(${tx}px)`;
    }

    function startDrag(clientX, clientY) {
      dragging = true;
      dragStartX = clientX;
      dragStartY = clientY;
      dragStartPos = pos;
      prevDragX = clientX;
      prevDragTime = performance.now();
      dragVel = 0;
      vel = 0;
      row.classList.add('dragging');
    }

    function moveDrag(clientX) {
      if (!dragging) return;
      const now = performance.now();
      const dt = now - prevDragTime;
      if (dt > 0) dragVel = (prevDragX - clientX) / dt * 16 * dir;
      prevDragX = clientX;
      prevDragTime = now;
      // "grab and drag" — flip by dir so both rows feel natural
      pos = wrap(dragStartPos + (dragStartX - clientX) * dir);
      render();
    }

    function endDrag() {
      if (!dragging) return;
      dragging = false;
      vel = dragVel;
      row.classList.remove('dragging');
    }

    function tick() {
      if (!dragging) {
        if (Math.abs(vel) > 0.08) {
          // inertia always plays out, even while hovering
          pos = wrap(pos + vel);
          vel *= 0.96;
        } else {
          vel = 0;
          if (!hovered) pos = wrap(pos + speed);
        }
      }
      render();
      requestAnimationFrame(tick);
    }

    row.addEventListener('mouseenter', () => { hovered = true; });
    row.addEventListener('mouseleave', () => { hovered = false; });
    row.addEventListener('mousedown', e => { e.preventDefault(); startDrag(e.clientX, e.clientY); });
    window.addEventListener('mousemove', e => moveDrag(e.clientX));
    window.addEventListener('mouseup', e => {
      if (!dragging) return;
      const isClick = Math.abs(e.clientX - dragStartX) < 6 && Math.abs(e.clientY - dragStartY) < 6;
      endDrag();
      if (isClick && window._lightboxOpen) {
        const el = document.elementFromPoint(e.clientX, e.clientY);
        if (el && el.tagName === 'IMG' && el.closest('.mq-item'))
          window._lightboxOpen(el.src, el.alt);
      }
    });
    row.addEventListener('touchstart', e => startDrag(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
    row.addEventListener('touchmove', e => { e.preventDefault(); moveDrag(e.touches[0].clientX); }, { passive: false });
    row.addEventListener('touchend', e => {
      if (!dragging) return;
      const t = e.changedTouches[0];
      const isClick = Math.abs(t.clientX - dragStartX) < 10 && Math.abs(t.clientY - dragStartY) < 10;
      endDrag();
      if (isClick && window._lightboxOpen) {
        const el = document.elementFromPoint(t.clientX, t.clientY);
        if (el && el.tagName === 'IMG' && el.closest('.mq-item'))
          window._lightboxOpen(el.src, el.alt);
      }
    });

    tick();
  });
})();

/* ===== NAVBAR ===== */
(function () {
  const nav = document.getElementById('navbar');
  const hamburger = document.getElementById('hamburger');
  const mobileMenu = document.getElementById('mobileMenu');

  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 40);
  }, { passive: true });

  hamburger.addEventListener('click', () => {
    mobileMenu.classList.toggle('open');
    const spans = hamburger.querySelectorAll('span');
    const open = mobileMenu.classList.contains('open');
    spans[0].style.transform = open ? 'rotate(45deg) translate(5px, 5px)' : '';
    spans[1].style.opacity = open ? '0' : '1';
    spans[2].style.transform = open ? 'rotate(-45deg) translate(5px, -5px)' : '';
  });

  mobileMenu.querySelectorAll('a').forEach(a => {
    a.addEventListener('click', () => {
      mobileMenu.classList.remove('open');
      hamburger.querySelectorAll('span').forEach(s => { s.style.transform = ''; s.style.opacity = '1'; });
    });
  });
})();

/* ===== LANGUAGE ===== */
(function () {
  let currentLang = localStorage.getItem('cdg-lang') || 'es';

  function applyLang(lang) {
    currentLang = lang;
    localStorage.setItem('cdg-lang', lang);
    document.documentElement.setAttribute('data-lang', lang);

    document.querySelectorAll('[data-es]').forEach(el => {
      const text = el.getAttribute('data-' + lang);
      if (text !== null) el.textContent = text;
    });

    document.querySelectorAll('.lang-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-lang') === lang);
    });
  }

  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => applyLang(btn.getAttribute('data-lang')));
  });

  applyLang(currentLang);
})();

/* ===== SCROLL REVEAL ===== */
(function () {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('visible');
        observer.unobserve(e.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

  document.querySelectorAll('.reveal, .reveal-right').forEach((el, i) => {
    el.style.transitionDelay = `${(i % 4) * 0.08}s`;
    observer.observe(el);
  });
})();

/* ===== COUNTERS ===== */
(function () {
  let done = false;
  const section = document.getElementById('stats');
  if (!section) return;

  function animateCounter(el, target, duration) {
    let start = 0;
    const step = timestamp => {
      if (!start) start = timestamp;
      const progress = Math.min((timestamp - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.floor(eased * target);
      if (progress < 1) requestAnimationFrame(step);
      else {
        el.textContent = target;
        el.closest('.stat-item')?.classList.add('stat-done');
      }
    };
    requestAnimationFrame(step);
  }

  const observer = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting && !done) {
      done = true;
      document.querySelectorAll('.counter').forEach(el => {
        animateCounter(el, parseInt(el.dataset.target), 2000);
      });
    }
  }, { threshold: 0.5 });

  observer.observe(section);
})();

/* ===== TABS ===== */
(function () {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('tab-' + tab).classList.add('active');

      document.querySelectorAll('#tab-' + tab + ' .reveal').forEach((el, i) => {
        el.classList.remove('visible');
        el.style.transitionDelay = `${i * 0.06}s`;
        setTimeout(() => el.classList.add('visible'), 50);
      });
    });
  });
})();

/* ===== FORM ===== */
(function () {
  const form = document.getElementById('contactForm');
  const success = document.getElementById('formSuccess');
  if (!form) return;

  form.addEventListener('submit', e => {
    e.preventDefault();
    const btn = form.querySelector('.btn-submit span');
    btn.textContent = '...';

    setTimeout(() => {
      success.classList.add('show');
      form.reset();
      btn.textContent = document.documentElement.dataset.lang === 'ca' ? 'Enviar missatge' : 'Enviar mensaje';
    }, 900);
  });
})();

/* ===== SMOOTH ACTIVE NAV ===== */
(function () {
  const sections = ['empresa', 'productos', 'proyectos', 'contacto'].map(id => document.getElementById(id));
  const links = document.querySelectorAll('.nav-links .nav-link');
  const journey = document.getElementById('journey');

  window.addEventListener('scroll', () => {
    // No active link while still inside the journey video
    if (journey && window.scrollY < journey.offsetHeight - window.innerHeight) {
      links.forEach(l => l.classList.remove('active-nav'));
      return;
    }

    const scrollY = window.scrollY + 120;
    sections.forEach((sec, i) => {
      if (sec && sec.offsetTop <= scrollY && sec.offsetTop + sec.offsetHeight > scrollY) {
        links.forEach(l => l.classList.remove('active-nav'));
        if (links[i]) links[i].classList.add('active-nav');
      }
    });
  }, { passive: true });
})();

/* ===== PRODUCT CARDS CLICKABLE ===== */
(function () {
  document.querySelectorAll('.product-card').forEach(card => {
    const link = card.querySelector('.product-link');
    if (!link) return;
    card.style.cursor = 'pointer';
    card.addEventListener('click', e => {
      if (e.target.closest('a')) return;
      window.location.href = link.href;
    });
  });
})();

/* ===== LIGHTBOX ===== */
(function () {
  const lb    = document.getElementById('lightbox');
  const lbImg = document.getElementById('lightboxImg');
  const lbClose = document.getElementById('lightboxClose');
  if (!lb) return;

  function open(src, alt) {
    lbImg.src = src;
    lbImg.alt = alt || '';
    lb.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
  function close() {
    lb.classList.remove('open');
    document.body.style.overflow = '';
  }

  window._lightboxOpen = open;

  lbClose.addEventListener('click', close);
  lb.addEventListener('click', e => { if (e.target === lb) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
})();

/* ===== PAGE TRANSITION ===== */
(function () {
  const overlay = document.getElementById('page-trans');
  if (!overlay) return;

  // Double rAF: let browser paint dark overlay first, then fade out
  requestAnimationFrame(() => requestAnimationFrame(() => overlay.classList.add('loaded')));

  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', () => {
      overlay.classList.add('nav-flash');
      setTimeout(() => overlay.classList.remove('nav-flash'), 350);
    });
  });
})();


/* ===== COMPARADOR ===== */
(function () {
  const wrap = document.getElementById('cmpWrap');
  const after = document.getElementById('cmpAfter');
  const handle = document.getElementById('cmpHandle');
  if (!wrap) return;

  let active = false;

  function setPos(clientX) {
    const rect = wrap.getBoundingClientRect();
    const pct = Math.max(2, Math.min(98, (clientX - rect.left) / rect.width * 100));
    after.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
    handle.style.left = `${pct}%`;
  }

  wrap.addEventListener('mousedown', e => { active = true; setPos(e.clientX); });
  window.addEventListener('mousemove', e => { if (active) setPos(e.clientX); });
  window.addEventListener('mouseup', () => { active = false; });
  wrap.addEventListener('touchstart', e => { active = true; setPos(e.touches[0].clientX); }, { passive: true });
  wrap.addEventListener('touchmove', e => { e.preventDefault(); setPos(e.touches[0].clientX); }, { passive: false });
  wrap.addEventListener('touchend', () => { active = false; });

  // Initial position at 50%
  requestAnimationFrame(() => {
    const rect = wrap.getBoundingClientRect();
    setPos(rect.left + rect.width / 2);
  });
})();

/* ===== MAPA TOOLTIP ===== */
(function () {
  const tooltip = document.getElementById('mapTooltip');
  const svgWrap = document.querySelector('.mapa-svg-wrap');
  if (!tooltip || !svgWrap) return;

  function position(e) {
    const rect = svgWrap.getBoundingClientRect();
    const x = e.clientX - rect.left + 14;
    const y = e.clientY - rect.top - 48;
    tooltip.style.left = `${x}px`;
    tooltip.style.top = `${y}px`;
  }

  document.querySelectorAll('.map-dot-group').forEach(dot => {
    dot.addEventListener('mouseenter', e => {
      const city = dot.dataset.city || '';
      const desc = dot.dataset.desc || '';
      tooltip.innerHTML = `<strong>${city}</strong>${desc ? '<br>' + desc : ''}`;
      tooltip.classList.add('visible');
      position(e);
    });
    dot.addEventListener('mousemove', position);
    dot.addEventListener('mouseleave', () => tooltip.classList.remove('visible'));
  });
})();

/* ===== FAQ ===== */
(function () {
  document.querySelectorAll('.faq-item').forEach(item => {
    item.querySelector('.faq-q').addEventListener('click', () => {
      const isOpen = item.classList.contains('open');
      document.querySelectorAll('.faq-item.open').forEach(o => o.classList.remove('open'));
      if (!isOpen) item.classList.add('open');
    });
  });
})();

/* ===== CALCULADORA ===== */
(function () {
  const areaInput = document.getElementById('calcArea');
  const areaVal   = document.getElementById('calcAreaVal');
  const eurosEl   = document.getElementById('calcEuros');
  const kwhEl     = document.getElementById('calcKwh');
  const co2El     = document.getElementById('calcCo2');
  if (!areaInput) return;

  let orientFactor = 1.0;
  let typeFactor   = 1.0;

  function animateNum(el, target) {
    const from = parseInt(el.textContent) || 0;
    const diff = target - from;
    let step = 0;
    const id = setInterval(() => {
      step++;
      el.textContent = Math.round(from + diff * (step / 18));
      if (step >= 18) { el.textContent = target; clearInterval(id); }
    }, 16);
  }

  function calc() {
    const area  = parseInt(areaInput.value);
    const kwh   = Math.round(area * 1000 * orientFactor * 0.6 * 0.70 * typeFactor);
    const euros = Math.round(kwh * 0.15);
    const co2   = Math.round(kwh * 0.25);
    areaVal.textContent = area;
    animateNum(eurosEl, euros);
    animateNum(kwhEl,   kwh);
    animateNum(co2El,   co2);
  }

  areaInput.addEventListener('input', calc);

  document.querySelectorAll('.calc-orient-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.calc-orient-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      orientFactor = parseFloat(btn.dataset.val);
      calc();
    });
  });

  document.querySelectorAll('.calc-type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.calc-type-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      typeFactor = parseFloat(btn.dataset.val);
      calc();
    });
  });

  calc();
})();

/* ===== BACK TO TOP + WHATSAPP FLOAT ===== */
(function () {
  const btn = document.getElementById('back-to-top');
  const wa  = document.getElementById('whatsapp-btn');
  if (!btn) return;
  window.addEventListener('scroll', () => {
    const show = window.scrollY > 400;
    btn.classList.toggle('visible', show);
    if (wa) wa.classList.toggle('visible', show);
  }, { passive: true });
  btn.addEventListener('click', () => {
    const journey = document.getElementById('journey');
    const top = journey ? journey.offsetHeight - window.innerHeight : 0;
    window.scrollTo({ top, behavior: 'smooth' });
  });
})();

/* ===== COOKIE BANNER ===== */
(function () {
  const banner = document.getElementById('cookie-banner');
  if (!banner || localStorage.getItem('cdg-cookies')) return;
  setTimeout(() => banner.classList.add('visible'), 1400);
  function dismiss(val) {
    localStorage.setItem('cdg-cookies', val);
    banner.classList.remove('visible');
    setTimeout(() => banner.remove(), 400);
  }
  document.getElementById('cookieAccept').addEventListener('click', () => dismiss('all'));
  document.getElementById('cookieReject').addEventListener('click', () => dismiss('essential'));
})();

/* ===== TESTIMONIALS SLIDER ===== */
(function () {
  const slider = document.getElementById('testSlider');
  if (!slider) return;
  const dots = document.querySelectorAll('.test-dot');
  const total = slider.children.length;
  let cur = 0, timer;

  function goTo(n) {
    cur = (n + total) % total;
    slider.style.transform = `translateX(-${cur * 100}%)`;
    dots.forEach((d, i) => d.classList.toggle('active', i === cur));
  }

  function reset() { clearInterval(timer); timer = setInterval(() => goTo(cur + 1), 5000); }

  document.getElementById('testPrev').addEventListener('click', () => { goTo(cur - 1); reset(); });
  document.getElementById('testNext').addEventListener('click', () => { goTo(cur + 1); reset(); });
  dots.forEach(d => d.addEventListener('click', () => { goTo(+d.dataset.idx); reset(); }));
  reset();
})();

/* ===== GALLERY FILTER ===== */
(function () {
  const btns = document.querySelectorAll('.filter-btn');
  if (!btns.length) return;
  const cards = document.querySelectorAll('.proj-card');
  btns.forEach(btn => {
    btn.addEventListener('click', () => {
      btns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const cat = btn.dataset.filter;
      cards.forEach(card => card.classList.toggle('hidden', cat !== 'all' && card.dataset.category !== cat));
    });
  });
})();
