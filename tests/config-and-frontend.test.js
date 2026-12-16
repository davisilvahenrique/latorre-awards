const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { root, config } = require('./helpers');

const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('11 votantes, 8 categorias, 31 indicações (3 na categoria 4, 4 nas demais)', () => {
  assert.equal(config.VOTERS.length, 11);
  assert.equal(config.CATEGORIES.length, 8);
  assert.equal(config.CATEGORIES.reduce((a, c) => a + c.nominees.length, 0), 31);
  config.CATEGORIES.forEach((c, i) => assert.equal(c.nominees.length, i === 3 ? 3 : 4, c.title));
});

test('votantes: exatamente os 11 nomes, em ordem alfabética, ids únicos', () => {
  const names = config.VOTERS.map((v) => v.name);
  assert.deepEqual(names, ['Bem', 'Carmelita', 'Danilo', 'Davi', 'Karen', 'Luísa', 'Miguel', 'Momo', 'Sofia', 'Valentina', 'Vinicius']);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b, 'pt-BR')));
  assert.equal(new Set(config.VOTERS.map((v) => v.id)).size, 11);
});

test('ids estáveis e únicos para categorias e indicações', () => {
  const ids = config.CATEGORIES.flatMap((c) => [c.id, ...c.nominees.map((n) => n.id)]);
  assert.equal(new Set(ids).size, ids.length);
  config.CATEGORIES.forEach((c) => assert.match(c.id, /^categoria-\d\d$/));
});

test('conteúdo bate com o index.html original (títulos, textos, autores, contextos)', () => {
  const orig = fs.readFileSync(path.join(root, '..', 'index.html'), 'utf8');
  const strings = [];
  config.CATEGORIES.forEach((c) => {
    strings.push(c.title, c.description);
    c.nominees.forEach((n) => { strings.push(n.text); if (n.author) strings.push(n.author); if (n.context) strings.push(n.context); });
  });
  const missing = strings.filter((s) => !orig.includes(s));
  assert.deepEqual(missing, []);
});

test('Momo é a campeã destacada com coroa', () => {
  const momo = config.CATEGORIES[6].nominees[0];
  assert.equal(momo.text, 'Momo'); assert.equal(momo.champion, true); assert.ok(momo.context.includes('♛ Atual campeã.'));
});

test('prazo: 17/12/2026 00:00 -03:00 (exclusivo)', () => {
  assert.equal(config.VOTING_DEADLINE, Date.UTC(2026, 11, 17, 3, 0, 0));
  assert.match(read('js/config.js'), /new Date\(\s*'2026-12-17T00:00:00-03:00'\s*\)\.getTime\(\)/);
});

test('catálogo dos backends sincronizado com config.js', () => {
  execFileSync(process.execPath, [path.join(root, 'tools/sync-catalog.js'), '--check'], { stdio: 'pipe' });
});

test('frontend sem credenciais/segredos/resultados', () => {
  const files = ['index.html', 'js/config.js', 'js/api.js', 'js/voting.js', 'css/styles.css'];
  const text = files.map(read).join('\n');
  assert.ok(!/AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|-----BEGIN|ghp_[A-Za-z0-9]{20,}|password\s*[:=]|secret\s*[:=]|token\s*[:=]|ADMIN_EMAIL|SPREADSHEET_ID|docs\.google\.com\/spreadsheets/i.test(text));
  assert.ok(!/getResults|total_votos|adminGet/.test(text));
  assert.match(config.API_URL, /^$|^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/);
});

test('api.js: POST text/plain sem headers customizados, sem no-cors e sem JSONP', () => {
  const src = read('js/api.js');
  assert.match(src, /text\/plain;charset=UTF-8/);
  assert.ok(!/mode:\s*['"]no-cors/.test(src));
  assert.ok(!/callback=|jsonp/i.test(src));
  const headerKeys = [...src.matchAll(/headers:\s*\{([^}]*)\}/g)].map((m) => m[1].trim());
  assert.deepEqual(headerKeys, ["'Content-Type': 'text/plain;charset=UTF-8'"]);
});

test('caminhos relativos (GitHub Pages em subdiretório) e respeita prefers-reduced-motion', () => {
  const html = read('index.html');
  [...html.matchAll(/(?:src|href)="([^"]+)"/g)].forEach((m) => assert.ok(!m[1].startsWith('/') && !/^https?:/.test(m[1]), m[1]));
  assert.match(read('css/styles.css'), /prefers-reduced-motion:\s*reduce/);
  assert.match(read('js/voting.js'), /prefers-reduced-motion/);
});

test('simulação do fluxo do cliente: api.js contra o backend real (mock) incluindo falha de rede', async () => {
  const { createEnv, parse } = require('./harness');
  const vm = require('vm');
  const env = createEnv('backend/public/Code.gs'); env.ctx.setupDatabase();
  const net = { down: false };
  const fakeFetch = async (url, opts = {}) => {
    if (net.down) throw new TypeError('Failed to fetch');
    let out;
    if (opts.method === 'POST') out = env.ctx.doPost({ postData: { contents: opts.body } });
    else { const u = new URL(url); out = env.ctx.doGet({ parameter: Object.fromEntries(u.searchParams) }); }
    return { text: async () => out.getContent() };
  };
  const sb = { fetch: fakeFetch, URLSearchParams, AbortController, setTimeout, clearTimeout, Date, JSON, window: {} };
  vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/config.js'), 'utf8').replace("API_URL: ''", "API_URL: 'https://script.google.com/macros/s/X/exec'"), sb);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/api.js'), 'utf8'), sb);
  const api = vm.runInContext('LatorreAPI', sb);
  const ballot = config.CATEGORIES.map((c) => ({ categoryId: c.id, nomineeId: c.nominees[0].id }));

  assert.equal((await api.getStatus()).data.open, true);
  net.down = true;
  const lost = await api.submitVote('req-00000001', 'davi', ballot);
  assert.equal(lost.success, false); assert.equal(lost.code, 'NETWORK'); assert.equal(api.isRetryable(lost.code), true);
  net.down = false;
  assert.equal((await api.submitVote('req-00000001', 'davi', ballot)).success, true);   // retry
  assert.equal((await api.submitVote('req-00000001', 'davi', ballot)).code, 'ALREADY_RECORDED');
  assert.equal((await api.submitVote('req-00000002', 'davi', ballot)).code, 'ALREADY_VOTED');
  assert.equal((await api.checkVoter('davi')).data.hasVoted, true);
});
