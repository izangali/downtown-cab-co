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

// PWA + theme
(function(){
  try{
    const t=localStorage.getItem('dtc_theme');
    if(t) document.documentElement.setAttribute('data-theme',t);
  }catch(e){}
  if('serviceWorker' in navigator){
    window.addEventListener('load', function(){ navigator.serviceWorker.register('/sw.js').catch(function(){}); });
  }
})();


(function(){
  var themeLink = document.getElementById('public-theme-link');
  if(themeLink){
    themeLink.addEventListener('click', function(e){
      e.preventDefault();
      var next = (localStorage.getItem('dtc_theme') === 'dark') ? 'light' : 'dark';
      localStorage.setItem('dtc_theme', next);
      if(next==='dark') document.documentElement.setAttribute('data-theme','dark');
      else document.documentElement.removeAttribute('data-theme');
    });
  }
  var installLink = document.getElementById('public-install-link');
  if(installLink){
    installLink.addEventListener('click', function(e){
      e.preventDefault();
      var msg = 'CÓMO INSTALAR LA APP\n\n'
        + '📱 iPhone/iPad (Safari):\n1. Abre la web en Safari\n2. Pulsa Compartir (cuadrado con flecha)\n3. "Añadir a pantalla de inicio"\n4. Confirmar "Añadir"\n\n'
        + '🤖 Android (Chrome):\n1. Abre la web en Chrome\n2. Menú ⋮\n3. "Instalar app" / "Añadir a pantalla de inicio"\n4. Confirmar "Instalar"\n\n'
        + '💻 PC (Chrome/Edge):\n1. Abre la web en Chrome o Edge\n2. Icono de instalar en la barra de direcciones (o menú ⋮)\n3. "Instalar Down Town Cab Co..."\n4. Se abrirá como app en su propia ventana';
      alert(msg);
    });
  }
})();


// Sync CEO / Managing Directors from portal data (Supabase + local fallback)
(async function(){
  function initials(name){
    return (name||'').trim().split(/\s+/).slice(0,2).map(function(p){return p[0]||'';}).join('').toUpperCase() || 'DT';
  }
  function applyAvatar(el, photo, name){
    if(!el) return;
    if(photo){
      el.classList.add('has-photo');
      el.innerHTML = '<img src="'+photo+'" alt="'+(name||'')+'">';
    } else {
      el.classList.remove('has-photo');
      el.innerHTML = '<span>'+initials(name)+'</span>';
    }
  }
  function renderFromUsers(users){
    var byUser = function(u){ return users.find(function(x){ return (x.username||'').toLowerCase() === u; }); };
    var ceo = users.find(function(x){ return (x.rank||'').toLowerCase() === 'ceo'; }) || byUser('frank_tower');
    if(ceo){
      var ceoName = document.getElementById('public-ceo-name');
      if(ceoName) ceoName.textContent = ceo.name || 'Frank Tower';
      applyAvatar(document.getElementById('public-ceo-photo'), ceo.photo, ceo.name || 'Frank Tower');
    }
    var cards = document.querySelectorAll('[data-username]');
    cards.forEach(function(card){
      var u = byUser((card.getAttribute('data-username')||'').toLowerCase());
      if(!u) return;
      var nameEl = card.querySelector('.leader-name');
      var avatarEl = card.querySelector('.leader-avatar');
      if(nameEl) nameEl.textContent = u.name || nameEl.textContent;
      applyAvatar(avatarEl, u.photo, u.name || '');
    });
  }
  try{
    // Try Supabase first
    if(window.supabase && window.DTC_SUPABASE_URL && window.DTC_SUPABASE_ANON_KEY){
      var supa = window.supabase.createClient(window.DTC_SUPABASE_URL, window.DTC_SUPABASE_ANON_KEY);
      var res = await supa.from('portal_data').select('data').eq('id','main').maybeSingle();
      if(!res.error && res.data && res.data.data && Array.isArray(res.data.data.users)){
        renderFromUsers(res.data.data.users);
        return;
      }
    }
  }catch(e){ /* fallback below */ }
  try{
    var raw = localStorage.getItem('dtc_data_v4');
    if(!raw) return;
    var db = JSON.parse(raw);
    var users = Array.isArray(db.users) ? db.users : [];
    renderFromUsers(users);
  }catch(e){ /* silent */ }
})();
