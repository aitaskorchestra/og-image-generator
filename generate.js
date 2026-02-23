const https = require('https');
const fs = require('fs');
const path = require('path');

const API_KEY = process.env.GRABSHOT_API_KEY;
const API_URL = 'https://grabshot.dev/v1/screenshot';

const THEMES = {
  light: {
    bg: '#ffffff', text: '#1a1a2e', accent: '#6c5ce7',
  },
  dark: {
    bg: '#1a1a2e', text: '#ffffff', accent: '#a29bfe',
  },
  gradient: {
    bg: 'linear-gradient(135deg, #6c5ce7 0%, #0984e3 100%)', text: '#ffffff', accent: '#ffffff',
  },
};

function buildHTML({ title, author, date, theme = 'gradient' }) {
  const t = THEMES[theme] || THEMES.gradient;
  const bgStyle = t.bg.startsWith('linear') ? `background: ${t.bg}` : `background-color: ${t.bg}`;
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    width: 1200px; height: 630px; ${bgStyle};
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    display: flex; flex-direction: column; justify-content: center;
    padding: 80px;
  }
  h1 { font-size: 56px; color: ${t.text}; line-height: 1.2; margin-bottom: 24px; }
  .meta { font-size: 24px; color: ${t.accent}; opacity: 0.8; }
  .meta span { margin-right: 24px; }
</style></head><body>
  <h1>${title || 'Untitled'}</h1>
  <div class="meta">
    ${author ? `<span>${author}</span>` : ''}
    ${date ? `<span>${date}</span>` : ''}
  </div>
</body></html>`;
}

async function generateOGImage(opts) {
  const html = buildHTML(opts);
  const body = JSON.stringify({ html, width: 1200, height: 630, format: 'png' });

  return new Promise((resolve, reject) => {
    const url = new URL(API_URL);
    const req = https.request({
      hostname: url.hostname, path: url.pathname, method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': opts.apiKey || API_KEY,
        'Content-Length': Buffer.byteLength(body),
      },
    }, (res) => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        if (res.statusCode !== 200) {
          return reject(new Error(`API error ${res.statusCode}: ${buf.toString()}`));
        }
        if (opts.output) {
          fs.mkdirSync(path.dirname(opts.output), { recursive: true });
          fs.writeFileSync(opts.output, buf);
          console.log(`Saved: ${opts.output}`);
        }
        resolve(buf);
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

// CLI
if (require.main === module) {
  const args = process.argv.slice(2);
  const get = (flag) => { const i = args.indexOf(flag); return i > -1 ? args[i + 1] : undefined; };

  if (!API_KEY) { console.error('Set GRABSHOT_API_KEY in .env or environment'); process.exit(1); }

  generateOGImage({
    title: get('--title') || 'Hello World',
    author: get('--author'),
    date: get('--date') || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    theme: get('--theme') || 'gradient',
    output: get('--output') || 'og-image.png',
  }).then(() => console.log('Done!')).catch(e => { console.error(e.message); process.exit(1); });
}

module.exports = { generateOGImage, buildHTML };
