// Servidor LOCAL de desenvolvimento: serve o frontend e emula a API com o Code.gs real em mocks
// (dados em memória, NUNCA a base de produção). Uso: node tests/mock-server.js [porta]
// Variáveis: LATENCY_MS (atraso), FAIL_NEXT=n (derruba as n próximas respostas de POST após gravar).
const http = require('http');
const fs = require('fs');
const path = require('path');
const { createEnv } = require('./harness');

const root = path.join(__dirname, '..');
const port = Number(process.argv[2] || 8080);
const env = createEnv('backend/public/Code.gs');
env.clock.t = Date.now();
env.ctx.setupDatabase();
const state = { failNext: 0, latency: Number(process.env.LATENCY_MS || 0) };
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const cors = { 'Access-Control-Allow-Origin': '*' };
  if (url.pathname === '/__fail') { state.failNext = Number(url.searchParams.get('n') || 1); res.end('ok'); return; }
  if (url.pathname === '/__time') { env.clock.t = Number(url.searchParams.get('t')); res.end('ok'); return; }
  if (url.pathname === '/api') {
    env.clock.t = env.clock.t; // relógio controlado por /__time
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => setTimeout(() => {
      const out = req.method === 'POST' ? env.ctx.doPost({ postData: { contents: body } }) : env.ctx.doGet({ parameter: Object.fromEntries(url.searchParams) });
      if (req.method === 'POST' && state.failNext > 0) { state.failNext--; res.destroy(); return; } // resposta perdida
      res.writeHead(200, Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, cors));
      res.end(out.getContent());
    }, state.latency));
    return;
  }
  let f = url.pathname === '/' ? '/index.html' : url.pathname;
  const file = path.join(root, f);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  let data = fs.readFileSync(file);
  if (f === '/js/config.js') data = Buffer.from(String(data).replace("API_URL: ''", `API_URL: 'http://localhost:${port}/api'`));
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  res.end(data);
}).listen(port, () => console.log(`Mock em http://localhost:${port}  (dados em memória)`));
