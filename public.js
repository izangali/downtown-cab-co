// Header scroll
    const header = document.getElementById('site-header');
    const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Mobile nav
    const toggle = document.getElementById('nav-toggle');
    const menu = document.getElementById('nav-menu');
    toggle.addEventListener('click', () => {
      const open = menu.classList.toggle('open');
      toggle.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    menu.querySelectorAll('a[href^="#"]').forEach(a => {
      a.addEventListener('click', () => {
        menu.classList.remove('open');
        toggle.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });

    // Footer year
    document.getElementById('footer-year').textContent = new Date().getFullYear();

    // Reveal on scroll
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); observer.unobserve(e.target); } });
    }, { threshold: 0.12 });
    document.querySelectorAll('.about-card, .ceo-block, .contact-card, .contact-point, .value-pill, .section-header').forEach(el => {
      el.classList.add('reveal');
      observer.observe(el);
    });

    // Analytics (local, own system)
    (function trackVisit() {
      try {
        const key = 'dtc_analytics';
        const raw = localStorage.getItem(key);
        const data = raw ? JSON.parse(raw) : { visits: [], pages: {} };
        const now = new Date().toISOString();
        const day = now.slice(0, 10);
        const vidKey = 'dtc_vid';
        let vid = localStorage.getItem(vidKey);
        let unique = false;
        if (!vid) { vid = 'v_' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem(vidKey, vid); unique = true; }
        data.visits.push({
          t: now, day, page: 'Inicio', path: location.pathname || '/index.html',
          vid, unique,
          device: /Mobi|Android/i.test(navigator.userAgent) ? 'Móvil' : 'Escritorio',
          browser: (navigator.userAgent.match(/Edg|Chrome|Firefox|Safari|Opera/) || ['Otro'])[0],
          ref: document.referrer || 'Directo'
        });
        if (data.visits.length > 2000) data.visits = data.visits.slice(-2000);
        data.pages['Inicio'] = (data.pages['Inicio'] || 0) + 1;
        localStorage.setItem(key, JSON.stringify(data));
        // session time tracking
        const start = Date.now();
        window.addEventListener('beforeunload', () => {
          try {
            const d = JSON.parse(localStorage.getItem(key));
            const last = d && d.visits && d.visits[d.visits.length - 1];
            if (last && last.vid === vid) { last.dur = Math.round((Date.now() - start) / 1000); localStorage.setItem(key, JSON.stringify(d)); }
          } catch(e) {}
        });
      } catch (e) { /* silent */ }
    })();
