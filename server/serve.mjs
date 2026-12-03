import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');
const port = Number(process.env.PORT || 5107);
const apiOrigin = (process.env.PUBLIC_API_ORIGIN || 'https://api.gatewav.com').replace(/\/$/, '');
const webOrigin = (process.env.FRONTEND_BASE_URL || 'https://gatewav.com').replace(/\/$/, '');
const crawlerRe = /(WhatsApp|facebookexternalhit|Facebot|Twitterbot|TelegramBot|LinkedInBot|Slackbot|Discordbot|Googlebot|bingbot|Applebot)/i;
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

function sendFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', webOrigin);
    const ua = String(req.headers['user-agent'] || '');
    const eventMatch = /^\/event\/([^/]+)$/.exec(url.pathname);
    if (eventMatch && crawlerRe.test(ua)) {
      const eventId = decodeURIComponent(eventMatch[1]);
      const target = `${apiOrigin}/api/gatewav2/events/${encodeURIComponent(eventId)}/share`;
      const upstream = await fetch(target, { headers: { 'User-Agent': ua } });
      if (upstream.ok) {
        let html = await upstream.text();
        const canonical = `${webOrigin}/event/${encodeURIComponent(eventId)}`;
        html = html.replace(/https:\/\/[^"']+\/api\/gatewav2\/events\/[^"']+\/share/g, canonical);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=120' });
        res.end(html);
        return;
      }
    }
    const safeRel = path.normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.(\/|\\|$))+/, '');
    let candidate = path.join(distDir, safeRel === '/' ? 'index.html' : safeRel);
    if (!candidate.startsWith(distDir) || !fs.existsSync(candidate) || fs.statSync(candidate).isDirectory()) {
      candidate = path.join(distDir, 'index.html');
    }
    sendFile(res, candidate);
  } catch {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Internal server error');
  }
}).listen(port, () => console.log(`GateWav web server listening on ${port}`));
