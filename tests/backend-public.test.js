const test = require('node:test');
const assert = require('node:assert/strict');
const { createEnv, parse } = require('./harness');
const { fullBallot, config } = require('./helpers');

function fresh() {
  const env = createEnv('backend/public/Code.gs');
  env.ctx.setupDatabase();
  const post = (body) => parse(env.ctx.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }));
  const get = (params) => parse(env.ctx.doGet({ parameter: params }));
  const state = () => JSON.parse(env.sheets.Configuracoes.rows.find((r) => r[0] === 'estado_canonico')[1]);
  const vote = (voterId, requestId, votes = fullBallot()) => post({ action: 'submitVote', requestId, voterId, votes });
  return { env, post, get, state, vote };
}
const rid = (n) => `req-${String(n).padStart(8, '0')}`;

test('setup cria as 5 abas e 11 votantes; é idempotente e não apaga votos', () => {
  const { env, vote, state } = fresh();
  assert.deepEqual(Object.keys(env.sheets).sort(), ['Apuracao', 'Configuracoes', 'Participacao', 'Resultados', 'Votantes', 'Votos']);
  assert.equal(env.sheets.Votantes.rows.length, 12); // cabeçalho + 11
  assert.equal(vote('sofia', rid(1)).success, true);
  env.ctx.setupDatabase();
  assert.equal(Object.keys(state().participants).length, 1);
});

test('votação completa é registrada (Sofia também vota) e contadores batem', () => {
  const { vote, state } = fresh();
  const r = vote('sofia', rid(1));
  assert.equal(r.success, true);
  const s = state();
  assert.equal(Object.keys(s.participants).length, 1);
  assert.equal(Object.values(s.counts).reduce((a, b) => a + b, 0), 8);
});

test('votar em si mesmo é permitido (indicado Sofia)', () => {
  const { vote } = fresh();
  const votes = fullBallot(); votes[6] = { categoryId: 'categoria-07', nomineeId: 'indicado-07-3' };
  assert.equal(vote('sofia', rid(1), votes).success, true);
});

test('sem responder todas as categorias é rejeitado e nada é gravado', () => {
  const { vote, state } = fresh();
  const r = vote('davi', rid(1), fullBallot().slice(0, 7));
  assert.equal(r.success, false); assert.equal(r.code, 'INCOMPLETE_VOTES');
  assert.equal(Object.keys(state().participants).length, 0);
});

test('nome inválido / vazio / tipo errado', () => {
  const { vote } = fresh();
  for (const v of ['fulano', '', null, 123, 'Davi', 'DAVI', "davi' OR 1=1"]) assert.equal(vote(v, rid(1)).code, 'INVALID_VOTER', String(v));
});

test('indicação inválida e indicação de outra categoria', () => {
  const { vote, state } = fresh();
  let votes = fullBallot(); votes[0].nomineeId = 'indicado-99-9';
  assert.equal(vote('davi', rid(1), votes).code, 'INVALID_NOMINEE');
  votes = fullBallot(); votes[0].nomineeId = 'indicado-02-1';
  assert.equal(vote('davi', rid(2), votes).code, 'INVALID_NOMINEE');
  votes = fullBallot(); votes[0].categoryId = 'categoria-99';
  assert.equal(vote('davi', rid(3), votes).code, 'INVALID_CATEGORY');
  assert.equal(Object.keys(state().participants).length, 0);
});

test('categoria duplicada (8 itens, mas uma repetida) é rejeitada', () => {
  const { vote } = fresh();
  const votes = fullBallot(); votes[7] = Object.assign({}, votes[0]);
  assert.equal(vote('davi', rid(1), votes).code, 'DUPLICATE_CATEGORY');
});

test('payload malformado', () => {
  const { vote, post } = fresh();
  assert.equal(vote('davi', rid(1), 'oito').code, 'INVALID_VOTES');
  assert.equal(vote('davi', rid(2), [null, 1, 2, 3, 4, 5, 6, 7].map((x) => x)).success, false);
  assert.equal(post('não é json').code, 'BAD_REQUEST');
  assert.equal(post({ action: 'apagarTudo' }).code, 'UNKNOWN_ACTION');
  assert.equal(vote('davi', 'x').code, 'INVALID_REQUEST_ID');
});

test('voto duplicado com outro requestId é rejeitado', () => {
  const { vote, state } = fresh();
  assert.equal(vote('karen', rid(1)).success, true);
  const r = vote('karen', rid(2), fullBallot(1));
  assert.equal(r.success, false); assert.equal(r.code, 'ALREADY_VOTED');
  assert.equal(Object.values(state().counts).reduce((a, b) => a + b, 0), 8);
});

test('retry do mesmo requestId é idempotente (não duplica) mesmo depois do prazo', () => {
  const { env, vote, state } = fresh();
  assert.equal(vote('bem', rid(1)).code, 'OK');
  const again = vote('bem', rid(1));
  assert.equal(again.success, true); assert.equal(again.code, 'ALREADY_RECORDED');
  env.clock.t = Date.UTC(2026, 11, 21, 3, 0, 5); // após o prazo
  assert.equal(vote('bem', rid(1)).success, true);
  assert.equal(Object.values(state().counts).reduce((a, b) => a + b, 0), 8);
});

test('requestId já usado por outro votante é recusado', () => {
  const { vote } = fresh();
  vote('bem', rid(1));
  assert.equal(vote('davi', rid(1)).code, 'REQUEST_ID_CONFLICT');
});

test('encerramento automático: 23:59:59 aceita, 00:00:00 rejeita (limite exclusivo)', () => {
  const { env, vote, get } = fresh();
  env.clock.t = Date.UTC(2026, 11, 21, 2, 59, 59); // 20/12 23:59:59 BRT
  assert.equal(get({ action: 'getStatus' }).data.open, true);
  assert.equal(vote('davi', rid(1)).success, true);
  env.clock.t = Date.UTC(2026, 11, 21, 3, 0, 0);   // 21/12 00:00:00 BRT
  assert.equal(get({ action: 'getStatus' }).data.open, false);
  const r = vote('luisa', rid(2));
  assert.equal(r.success, false); assert.equal(r.code, 'CLOSED');
  assert.equal(get({ action: 'checkVoter', voterId: 'luisa' }).code, 'CLOSED');
});

test('encerramento antecipado (célula de configuração) bloqueia votos', () => {
  const { env, vote, get } = fresh();
  const row = env.sheets.Configuracoes.rows.find((r) => r[0] === 'encerrada_antecipadamente');
  row[1] = '2026-12-12T10:00:00.000Z';
  assert.equal(vote('davi', rid(1)).code, 'CLOSED');
  const st = get({ action: 'getStatus' }); assert.equal(st.data.open, false); assert.equal(st.data.reason, 'early');
});

test('checkVoter informa se já votou e rejeita nome inválido', () => {
  const { vote, get } = fresh();
  assert.equal(get({ action: 'checkVoter', voterId: 'davi' }).data.hasVoted, false);
  vote('davi', rid(1));
  assert.equal(get({ action: 'checkVoter', voterId: 'davi' }).data.hasVoted, true);
  assert.equal(get({ action: 'checkVoter', voterId: 'zé' }).code, 'INVALID_VOTER');
});

test('requisições concorrentes: segunda execução é barrada pelo lock; lock sempre liberado', () => {
  const { env, vote, state } = fresh();
  let injected = null;
  env.hooks.onConfigRead = () => { // dispara no meio da 1ª execução (simula 2ª execução simultânea)
    env.hooks.onConfigRead = null;
    injected = vote('miguel', rid(2));
  };
  const first = vote('miguel', rid(1));
  assert.equal(first.success, true);
  assert.equal(injected.success, false); assert.equal(injected.code, 'BUSY');
  assert.equal(Object.keys(state().participants).length, 1);
  assert.equal(env.lockState.held, false);
  assert.equal(env.lockState.acquisitions, env.lockState.releases);
});

test('rajada de 40 envios do mesmo nome com requestIds diferentes: exatamente 1 voto', () => {
  const { vote, state } = fresh();
  const results = Array.from({ length: 40 }, (_, i) => vote('valentina', rid(100 + i)));
  assert.equal(results.filter((r) => r.success).length, 1);
  assert.equal(Object.values(state().counts).reduce((a, b) => a + b, 0), 8);
});

test('lock é liberado mesmo quando ocorre exceção interna', () => {
  const { env, vote } = fresh();
  env.sheets.Configuracoes.rows.find((r) => r[0] === 'estado_canonico')[1] = '{quebrado';
  assert.equal(vote('davi', rid(1)).code, 'SERVER_ERROR');
  assert.equal(env.lockState.held, false);
});

test('todos os 11 votam: projeções coerentes e sem correlação nome<->escolha', () => {
  const { env, vote, state } = fresh();
  config.VOTERS.forEach((v, i) => assert.equal(vote(v.id, rid(i + 1), fullBallot(i % 4)).success, true));
  assert.equal(Object.keys(state().participants).length, 11);
  assert.equal(env.sheets.Votos.rows.length, 1 + 11 * 8);
  assert.equal(env.sheets.Participacao.rows.length, 12);
  // Participacao ordenada por voter_id, não por ordem de chegada
  const ids = env.sheets.Participacao.rows.slice(1).map((r) => r[0]);
  assert.deepEqual(ids, [...ids].sort());
  // Votos: colunas somente ballot_id/categoria/indicado, sem nome de votante
  const flat = JSON.stringify(env.sheets.Votos.rows);
  config.VOTERS.forEach((v) => assert.ok(!flat.includes(v.id), 'nome vazou nos votos: ' + v.id));
  const totalPct = env.sheets.Resultados.rows.slice(1).filter((r) => r[0] === 'categoria-01').reduce((a, r) => a + r[2], 0);
  assert.equal(totalPct, 11);
});

test('API pública nunca devolve resultados, totais ou participantes', () => {
  const { vote, get, post } = fresh();
  config.VOTERS.slice(0, 3).forEach((v, i) => vote(v.id, rid(i + 1)));
  const outs = [get({}), get({ action: 'getStatus' }), get({ action: 'checkVoter', voterId: 'bem' }), get({ action: 'getResults' }), get({ action: 'results' }), post({ action: 'getResults' }), post({ action: 'exportCsv' }), vote('bem', rid(1))];
  const text = JSON.stringify(outs);
  assert.ok(!/counts|participants|total_votos|percent|winner|resultado/i.test(text), text);
  assert.equal(get({ action: 'getResults' }).code, 'UNKNOWN_ACTION');
});

test('falha na projeção não invalida o voto; rebuildProjections recupera', () => {
  const { env, vote, state } = fresh();
  const realSheet = env.sheets.Votos; delete env.sheets.Votos; // projeção quebra
  assert.equal(vote('davi', rid(1)).success, true);
  assert.equal(Object.keys(state().participants).length, 1);
  env.sheets.Votos = realSheet;
  env.ctx.rebuildProjections();
  assert.equal(env.sheets.Votos.rows.length, 9);
});

test('sem credenciais no código público (só Script Properties)', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../backend/public/Code.gs'), 'utf8');
  assert.ok(!/AKIA|AIza|-----BEGIN|password\s*=|secret\s*=|[0-9A-Za-z_-]{44}/.test(src.replace(/<CATALOG[\s\S]*?CATALOG:END>/, '')));
});

test('aba Apuracao legível: nomes, votos, percentual e líder/empate', () => {
  const { env, vote } = fresh();
  vote('bem', rid(1)); vote('davi', rid(2)); vote('karen', rid(3), fullBallot(1));
  const rows = env.sheets.Apuracao.rows;
  assert.equal(rows.length, 1 + 31);
  const first = rows[1];
  assert.equal(first[0], 'Melhores momentos do ano'); assert.equal(first[1], 'Carmelita se mudando para um apartamento');
  assert.equal(first[2], 2); assert.equal(first[3], 66.7); assert.equal(first[4], 'LÍDER');
  assert.equal(rows[2][4], '');
});

test('resetVotacao: exige confirmação, faz backup e zera tudo (inclusive encerramento)', () => {
  const { env, vote, state } = fresh();
  vote('davi', rid(1)); vote('bem', rid(2));
  assert.throws(() => env.ctx.resetVotacao(), /CONFIRMAR_RESET/);
  assert.equal(Object.keys(state().participants).length, 2);
  env.props.CONFIRMAR_RESET = 'SIM';
  env.sheets.Configuracoes.rows.find((r) => r[0] === 'encerrada_antecipadamente')[1] = 'x';
  env.ctx.resetVotacao();
  assert.equal(Object.keys(state().participants).length, 0);
  assert.equal(env.sheets.Votos.rows.length, 1);
  assert.equal(env.sheets.Apuracao.rows.every((r, i) => i === 0 || r[2] === 0), true);
  assert.ok(env.sheets.Backup_20260101_000000.rows[1][1].includes('"davi"'));
  assert.equal(env.lockState.held, false);
  assert.equal(vote('davi', rid(3)).success, true);
});
