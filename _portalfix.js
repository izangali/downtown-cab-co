// Portal hardening: responsive shell + session preload
(function () {
  'use strict';

  // Ensure login is visible while app is not active (avoids "bad layout" flashes)
  var shell = document.getElementById('app-shell');
  var login = document.getElementById('login-screen');
  function syncVisibility() {
    if (!shell || !login) return;
    if (shell.classList.contains('active')) {
      login.style.display = 'none';
    } else {
      login.style.display = '';
    }
  }
  syncVisibility();
  window.addEventListener('resize', syncVisibility);

  // Force app shell to use a safe grid at >= 1024px and stacked at smaller widths
  var style = document.createElement('style');
  style.textContent = `
    @media (min-width: 1024px) {
      .app-shell.active { grid-template-columns: 272px minmax(0, 1fr) !important; }
      .sidebar { position: sticky !important; width: auto !important; min-height: 100vh; }
      .main { width: auto !important; }
      .sidebar-overlay { display: none !important; }
    }
    @media (max-width: 1023px) {
      .app-shell.active { grid-template-columns: minmax(0, 1fr) !important; }
      .sidebar { position: fixed !important; width: min(320px, calc(100% - 24px)) !important; }
      .main { width: 100% !important; }
    }
    .app-shell.active .main { min-width: 0; }
    .app-shell.active .sidebar { min-width: 0; }
  `;
  document.head.appendChild(style);
})();
