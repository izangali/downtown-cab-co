const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');

const files = [
  'index.html',
  'portal.html',
  'public.js',
  'styles.css',
  'app.js',
  'supabase-config.js',
  'manifest.json',
  'sw.js',
  'favicon.ico',
  'assets/logo.png',
  'assets/elan-logo.png',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/apple-touch-icon.png',
  'assets/favicon-16.png',
  'assets/favicon-32.png',
  'assets/favicon-48.png'
];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

for (const rel of files) {
  const src = path.join(root, rel);
  const dest = path.join(out, rel);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required file: ${rel}`);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

// Clean URL: /portal resolves to portal/index.html on any static host.
const portalDir = path.join(out, 'portal');
fs.mkdirSync(portalDir, { recursive: true });
fs.copyFileSync(path.join(out, 'portal.html'), path.join(portalDir, 'index.html'));

console.log('Built static site into dist/ with /portal route');
