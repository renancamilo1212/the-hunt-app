// Copies ../app into www for the Android build. The desktop CSP only allows 'self' for network calls
// (Electron fetches through the main process); here fetch goes through Capacitor's native HTTP, so open it up.
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..', 'app'), out = path.join(__dirname, 'www');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(src, out, { recursive: true });
const ix = path.join(out, 'index.html');
let h = fs.readFileSync(ix, 'utf8');
h = h.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, `<meta http-equiv="Content-Security-Policy" content="default-src 'self' https: capacitor: http://localhost; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' http://localhost; img-src 'self' data: blob: https:; connect-src 'self' https: http://localhost">`);
h = h.replace('<body>', `<body class="mobile" data-ver="${require('../package.json').version}">`);
const v = require('../package.json').version; // shown in the ☰ menu so it's obvious which build is installed
h = h.replace('<small>Tibia toolkit</small>', `<small>Tibia toolkit · v${v}</small>`);
fs.writeFileSync(ix, h);
console.log('www ready');
