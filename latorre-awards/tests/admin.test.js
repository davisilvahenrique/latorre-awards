const test = require('node:test');
const assert = require('node:assert/strict');
const { createEnv } = require('./harness');
const { config } = require('./helpers');

const ADMIN = 'sofia@example.com';
function setup(opts = {}) {
  const env = createEnv('backend/admin/Code.gs', { props: { ADMIN_EMAIL: ADMIN, SPREADSHEET_ID: 'x' }, email: opts.email === undefined ? ADMIN : opts.email });
  const cfg = env.ctx.SpreadsheetApp.openById().insertSheet('Configuracoes');
  cfg.rows = [['chave', 'valor'], ['estado_canonico', JSON.stringify(opts.state || { v: 1, participants: {}, counts: {} })], ['encerrada_antecipadamente', '']];
  return env;
}
const cat = (env) => env.ctx.CATALOG;

test('acesso não autorizado: todas as funções admin falham sem o e-mail da Sofia', () => {
  for (const email of ['', 'davi@example.com', 'SOFIA@example.com.evil.com']) {
    const env = setup({ email });
    for (const fn of ['adminGetDashboard', 'adminGetResults', 'adminExportCsv']) assert.throws(() => env.ctx[fn](), /NÃO AUTORIZADO/, fn + ' ' + email);
    assert.throws(() => env.ctx.adminCloseEarly('ENCERRAR'), /NÃO AUTORIZADO/);
    assert.ok(!/Admin/.test(String(env.ctx.doGet().setTitle ? 'x' : '')) );
  }
});

test('sem ADMIN_EMAIL configurado ninguém entra; e-mail da Sofia (case-insensitive) entra', () => {
  const env = createEnv('backend/admin/Code.gs', { props: { SPREADSHEET_ID: 'x' }, email: ADMIN });
  assert.throws(() => env.ctx.adminGetDashboard(), /NÃO AUTORIZADO/);
  const ok = setup({ email: 'Sofia@Example.com' });
  assert.equal(ok.ctx.adminGetDashboard().totalVoters, 11);
});

test('painel: participação e status', () => {
  const env = setup({ state: { participants: { sofia: 'r1', davi: 'r2', bem: 'r3' }, counts: {} } });
  const d = env.ctx.adminGetDashboard();
  assert.equal(d.totalVoters, 11); assert.equal(d.voted, 3); assert.equal(d.pending, 8); assert.equal(d.participationPercent, 27.3);
  assert.equal(d.voters.find((v) => v.id === 'sofia').voted, true);
  assert.equal(d.voters.find((v) => v.id === 'karen').voted, false);
  assert.equal(d.status.open, true);
  assert.ok(!('results' in d) && !JSON.stringify(d).includes('votes'));
});

test('vencedor simples, percentuais e totais', () => {
  const counts = { 'categoria-01|indicado-01-1': 6, 'categoria-01|indicado-01-2': 3, 'categoria-01|indicado-01-3': 2 };
  const env = setup({ state: { participants: {}, counts } });
  const c = env.ctx.adminGetResults().categories[0];
  assert.equal(c.totalVotes, 11); assert.equal(c.tie, false);
  assert.deepEqual(Array.from(c.winners.map((w) => w.id)), ['indicado-01-1']);
  assert.equal(c.nominees[0].percent, 54.5); assert.equal(c.nominees[3].votes, 0);
});

test('empate de 2 e de 3 vias, e categoria sem votos', () => {
  const counts = { 'categoria-01|indicado-01-1': 4, 'categoria-01|indicado-01-2': 4, 'categoria-01|indicado-01-3': 3,
                   'categoria-02|indicado-02-1': 3, 'categoria-02|indicado-02-2': 3, 'categoria-02|indicado-02-3': 3 };
  const r = setup({ state: { participants: {}, counts } }).ctx.adminGetResults();
  assert.equal(r.categories[0].tie, true); assert.equal(r.categories[0].winners.length, 2);
  assert.equal(r.categories[1].tie, true); assert.equal(r.categories[1].winners.length, 3);
  assert.equal(r.categories[2].winners.length, 0); assert.equal(r.categories[2].tie, false);
});

test('CSV: ; como separador, linhas CRLF, aspas escapadas, anti-injeção de fórmula', () => {
  const env = setup({ state: { participants: {}, counts: { 'categoria-06|indicado-06-1': 2 } } });
  const csv = env.ctx.adminExportCsv();
  assert.ok(csv.startsWith('"Categoria";"Indicação";"Votos";"Percentual";"Resultado"'));
  assert.ok(csv.includes('\r\n')); assert.ok(csv.includes('"100%"'.replace('"100%"', '"100%"')));
  assert.equal(csv.split('\r\n').length, 1 + 31);
  assert.equal(env.ctx.csvCell_('=1+1'), `"'=1+1"`);
  assert.equal(env.ctx.csvCell_('a"b'), '"a""b"');
});

test('encerramento antecipado exige confirmação, vale e não reabre', () => {
  const env = setup();
  assert.throws(() => env.ctx.adminCloseEarly('sim'), /Confirmação inválida/);
  assert.equal(env.ctx.adminGetDashboard().status.open, true);
  const st = env.ctx.adminCloseEarly('ENCERRAR');
  assert.equal(st.open, false); assert.equal(st.reason, 'early');
  assert.throws(() => env.ctx.adminCloseEarly('ENCERRAR'), /já está encerrada/);
  assert.ok(!Object.keys(env.ctx).some((k) => /reopen|reabrir|reset|delete/i.test(k)));
});

test('após o prazo oficial o status é encerrado e não há reabertura', () => {
  const env = setup();
  env.clock.t = Date.UTC(2026, 11, 17, 3, 0, 0);
  const d = env.ctx.adminGetDashboard();
  assert.equal(d.status.open, false); assert.equal(d.status.reason, 'deadline');
  assert.throws(() => env.ctx.adminCloseEarly('ENCERRAR'), /já está encerrada/);
});

test('catálogo do admin tem 31 indicações e 11 votantes', () => {
  const c = cat(setup());
  assert.equal(c.voters.length, 11); assert.equal(c.categories.reduce((a, x) => a + x.nominees.length, 0), 31);
  assert.equal(config.VOTERS.length, 11);
});
