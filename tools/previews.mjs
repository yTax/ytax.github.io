// makes the link previews: a 1200x630 card per post in assets/og/, and a small page per post in p/<id>/
// that carries the preview tags and drops you into the post. run it again after adding or changing posts:
//   node tools/previews.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

const SITE = 'https://ytax.cc';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const posts = JSON.parse(readFileSync(join(root, 'posts/index.json'), 'utf8'));

const browsers = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
];
const browser = browsers.find(existsSync);
if (!browser) { console.error('need edge or chrome installed to render the cards'); process.exit(1); }

const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
mkdirSync(join(root, 'assets/og'), { recursive: true });

function card(name, params) {
  const url = pathToFileURL(join(root, 'tools/card.html')).href + '?' + new URLSearchParams(params);
  const out = join(root, 'assets/og', name + '.png');
  execFileSync(browser, [
    '--headless=new', '--no-first-run', '--hide-scrollbars', '--force-prefers-reduced-motion',
    `--user-data-dir=${join(tmpdir(), 'ytax-og')}`, '--window-size=1200,630', '--virtual-time-budget=3000',
    `--screenshot=${out}`, url
  ], { stdio: 'ignore' });
  console.log('card', name);
}

function stub(p) {
  const title = p.locked ? `${p.title} · encrypted` : p.title;
  const desc = p.locked ? p.locked : p.blurb;
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(title)} · ytax.cc</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#e3355f">
<meta property="og:type" content="article">
<meta property="og:site_name" content="ytax.cc">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}/p/${p.id}/">
<meta property="og:image" content="${SITE}/assets/og/${p.id}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0; url=/#${p.id}">
<script>location.replace('/#${p.id}');</script>
<style>html{background:#000;color:#8f8989;font:14px Consolas,monospace}</style>
</head>
<body><a href="/#${p.id}" style="color:#e4e3e3">ytax.cc/#${p.id}</a></body>
</html>
`;
  mkdirSync(join(root, 'p', p.id), { recursive: true });
  writeFileSync(join(root, 'p', p.id, 'index.html'), html);
}

card('home', { title: 'ytax', blurb: 'reverse engineering, cybersecurity, malware analysis', kicker: 'ytax.cc', object: 'rose' });
for (const p of posts) {
  card(p.id, {
    title: p.title, blurb: p.locked ? p.locked : p.blurb, object: p.object, locked: p.locked ? '1' : '0',
    kicker: (p.kind === 'research' ? 'research' : 'project') + (p.date ? ' · ' + p.date : '')
  });
  stub(p);
}
console.log('done:', posts.length + 1, 'cards,', posts.length, 'post pages');
