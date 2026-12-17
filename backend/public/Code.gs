/**
 * Latorre Awards 2026 - API PÚBLICA (Google Apps Script Web App)
 *
 * Implantar como: Executar como "Eu" | Quem tem acesso: "Qualquer pessoa".
 * Esta API NUNCA devolve resultados, totais, nem a lista de participantes.
 * Operações públicas: getStatus, checkVoter, submitVote.
 *
 * ESTRATÉGIA DE CONSISTÊNCIA
 * O estado canônico é UMA célula JSON (aba Configuracoes, chave "estado_canonico") com:
 *   { v, participants: { voterId: requestId }, counts: { "categoria|indicado": n } }
 * Ele é lido, validado e gravado com UMA única escrita (setValue) dentro de
 * LockService.getScriptLock(), então voto + participação são atômicos.
 * As abas Votos, Participacao e Resultados são PROJEÇÕES recalculadas a partir dele; se uma
 * projeção falhar, o voto continua válido e rebuildProjections() (manual) a reconstrói.
 *
 * PRIVACIDADE: nenhum nome fica ao lado das escolhas, nenhum timestamp preciso é gravado e
 * as projeções são embaralhadas/ordenadas de modo que a ordem das linhas não revela quem votou em quê.
 *
 * Script Properties necessárias: SPREADSHEET_ID
 */

var VOTING_DEADLINE_MS = Date.UTC(2026, 11, 21, 3, 0, 0); // 2026-12-21T00:00:00-03:00 (limite EXCLUSIVO)
var STATE_KEY = 'estado_canonico';
var EARLY_CLOSE_KEY = 'encerrada_antecipadamente';
var SHEETS = { VOTERS: 'Votantes', VOTES: 'Votos', PART: 'Participacao', RESULTS: 'Resultados', READABLE: 'Apuracao', CONFIG: 'Configuracoes' };

// <CATALOG:BEGIN>
var CATALOG = {
  "voters": [
    {
      "id": "bem",
      "name": "Bem"
    },
    {
      "id": "carmelita",
      "name": "Carmelita"
    },
    {
      "id": "danilo",
      "name": "Danilo"
    },
    {
      "id": "davi",
      "name": "Davi"
    },
    {
      "id": "karen",
      "name": "Karen"
    },
    {
      "id": "luisa",
      "name": "Luísa"
    },
    {
      "id": "miguel",
      "name": "Miguel"
    },
    {
      "id": "momo",
      "name": "Momo"
    },
    {
      "id": "sofia",
      "name": "Sofia"
    },
    {
      "id": "valentina",
      "name": "Valentina"
    },
    {
      "id": "vinicius",
      "name": "Vinicius"
    }
  ],
  "categories": [
    {
      "id": "categoria-01",
      "title": "Melhores momentos do ano",
      "nominees": [
        {
          "id": "indicado-01-1",
          "label": "Carmelita se mudando para um apartamento"
        },
        {
          "id": "indicado-01-2",
          "label": "Karen finalmente aposentada"
        },
        {
          "id": "indicado-01-3",
          "label": "Luísa viajando de avião pela primeira vez"
        },
        {
          "id": "indicado-01-4",
          "label": "Conhecemos o Murilo"
        }
      ]
    },
    {
      "id": "categoria-02",
      "title": "Perdeu tudo ou quase tudo",
      "nominees": [
        {
          "id": "indicado-02-1",
          "label": "A Meriva da Karen precisando de guincho NOVAMENTE"
        },
        {
          "id": "indicado-02-2",
          "label": "Luísa quebrando o dedinho"
        },
        {
          "id": "indicado-02-3",
          "label": "O pedal da bicicleta quebrando durante o passeio na praia"
        },
        {
          "id": "indicado-02-4",
          "label": "Amora e Cacau aprontando com a moto do Miguel"
        }
      ]
    },
    {
      "id": "categoria-03",
      "title": "Pérolas do Samuel",
      "nominees": [
        {
          "id": "indicado-03-1",
          "label": "Samuel desconvidando o Davi para o seu aniversário"
        },
        {
          "id": "indicado-03-2",
          "label": "Samuel e sua meia com cheiro de Doritos"
        },
        {
          "id": "indicado-03-3",
          "label": "Samuel aparecendo no Instagram da escola"
        },
        {
          "id": "indicado-03-4",
          "label": "Samuel se passando pela Momo no WhatsApp"
        }
      ]
    },
    {
      "id": "categoria-04",
      "title": "A tecnologia venceu os Latorres",
      "nominees": [
        {
          "id": "indicado-04-1",
          "label": "Momo conversando sozinha no WhatsApp"
        },
        {
          "id": "indicado-04-2",
          "label": "Dinda esquecendo o número da própria casa"
        },
        {
          "id": "indicado-04-3",
          "label": "Karen postando o vídeo da Valentina dançando no Instagram e tentando apagar"
        }
      ]
    },
    {
      "id": "categoria-05",
      "title": "Encontrando famosos como se fosse normal",
      "nominees": [
        {
          "id": "indicado-05-1",
          "label": "Sofia nas gravações com Galvão Bueno."
        },
        {
          "id": "indicado-05-2",
          "label": "Sofia com o Menzinho."
        },
        {
          "id": "indicado-05-3",
          "label": "Valentina reconhecendo a cachorra da Nah Cardoso na clínica."
        },
        {
          "id": "indicado-05-4",
          "label": "Tio Dani tirando foto com Ricardo Nunes."
        }
      ]
    },
    {
      "id": "categoria-06",
      "title": "Frases que marcaram uma geração",
      "nominees": [
        {
          "id": "indicado-06-1",
          "label": "Miguel — “Coitada, esses últimos dias a Meriva ficou muita sede.”"
        },
        {
          "id": "indicado-06-2",
          "label": "Karen — “Vou cobrar aluguel kkkkkk.”"
        },
        {
          "id": "indicado-06-3",
          "label": "Samuel — “É mentira sou eu o Samuel.”"
        },
        {
          "id": "indicado-06-4",
          "label": "Miguel — “Troca de nome igual eu troco de cueca.”"
        }
      ]
    },
    {
      "id": "categoria-07",
      "title": "Central de informações dos Latorres",
      "nominees": [
        {
          "id": "indicado-07-1",
          "label": "Momo"
        },
        {
          "id": "indicado-07-2",
          "label": "Dinda"
        },
        {
          "id": "indicado-07-3",
          "label": "Sofia"
        },
        {
          "id": "indicado-07-4",
          "label": "Miguel"
        }
      ]
    },
    {
      "id": "categoria-08",
      "title": "Velozes e Furiosos: Latorres Edition",
      "nominees": [
        {
          "id": "indicado-08-1",
          "label": "A Meriva morrendo de sede."
        },
        {
          "id": "indicado-08-2",
          "label": "Bem ressuscitando o Versalhes."
        },
        {
          "id": "indicado-08-3",
          "label": "Dinda com o pneu furado."
        },
        {
          "id": "indicado-08-4",
          "label": "Miguel e a moto atacada pelas cachorras."
        }
      ]
    }
  ]
};
// <CATALOG:END>

/* ======================= Entradas HTTP ======================= */

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (!p.action) {
    if (p.app === '1') return serveFallbackApp_();
    return json_(ok_('OK', 'Latorre Awards API'));
  }
  return json_(route_(p));
}

function doPost(e) {
  var req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '');
  } catch (err) {
    return json_(fail_('BAD_REQUEST', 'JSON inválido.'));
  }
  return json_(route_(req));
}

// Wrappers para o frontend servido pelo HTML Service (fallback via google.script.run).
function apiGetStatus() { return route_({ action: 'getStatus' }); }
function apiCheckVoter(p) { return route_({ action: 'checkVoter', voterId: p && p.voterId }); }
function apiSubmitVote(p) { p = p || {}; p.action = 'submitVote'; return route_(p); }

function route_(req) {
  try {
    if (!req || typeof req !== 'object') return fail_('BAD_REQUEST', 'Requisição inválida.');
    switch (req.action) {
      case 'getStatus': return getStatus_();
      case 'checkVoter': return checkVoter_(req.voterId);
      case 'submitVote': return submitVote_(req);
      default: return fail_('UNKNOWN_ACTION', 'Ação desconhecida.');
    }
  } catch (err) {
    console.error(String(err && err.stack || err));
    return fail_('SERVER_ERROR', 'Erro interno. Tente novamente.');
  }
}

/* ======================= Operações ======================= */

function getStatus_() {
  var c = closure_();
  return ok_('OK', '', {
    open: !c.closed,
    reason: c.reason,
    deadline: new Date(VOTING_DEADLINE_MS).toISOString(),
    serverTime: Date.now()
  });
}

function checkVoter_(voterId) {
  var voter = findVoter_(voterId);
  if (!voter) return fail_('INVALID_VOTER', 'Nome não autorizado.');
  var c = closure_();
  if (c.closed) return fail_('CLOSED', 'A votação está encerrada.');
  var state = readState_();
  return ok_('OK', '', { voterId: voter.id, hasVoted: Object.prototype.hasOwnProperty.call(state.participants, voter.id) });
}

function submitVote_(req) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
  } catch (err) {
    return fail_('BUSY', 'Servidor ocupado. Tente novamente em instantes.');
  }
  try {
    // 1) Validação estrutural (barata, sem estado)
    var voter = findVoter_(req.voterId);
    if (!voter) return fail_('INVALID_VOTER', 'Nome não autorizado.');
    var requestId = req.requestId;
    if (typeof requestId !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(requestId)) {
      return fail_('INVALID_REQUEST_ID', 'Identificador de requisição inválido.');
    }

    // 2) Estado canônico (dentro do lock)
    var state = readState_();
    var previous = state.participants[voter.id];

    // 3) Idempotência: reenvio da MESMA requisição já registrada => sucesso (mesmo após o prazo)
    if (previous !== undefined) {
      if (previous === requestId) return ok_('ALREADY_RECORDED', 'Seu voto já estava registrado.');
      return fail_('ALREADY_VOTED', 'Este nome já votou.');
    }
    if (valuesOf_(state.participants).indexOf(requestId) !== -1) {
      return fail_('REQUEST_ID_CONFLICT', 'Identificador de requisição já utilizado.');
    }

    // 4) Prazo / status (servidor é a autoridade)
    if (closure_().closed) return fail_('CLOSED', 'A votação está encerrada.');

    // 5) Validação dos votos
    var v = validateVotes_(req.votes);
    if (!v.ok) return fail_(v.code, v.message);

    // 6) Aplica e persiste com UMA escrita
    v.pairs.forEach(function (p) {
      var k = p.categoryId + '|' + p.nomineeId;
      state.counts[k] = (state.counts[k] || 0) + 1;
    });
    state.participants[voter.id] = requestId;
    writeState_(state);
    SpreadsheetApp.flush();

    // 7) Projeções administrativas (falha não invalida o voto)
    try { rebuildProjectionsFromState_(state); } catch (err) { console.error('projeção falhou: ' + err); }
    return ok_('OK', 'Voto registrado.');
  } catch (err) {
    console.error(String(err && err.stack || err));
    return fail_('SERVER_ERROR', 'Erro interno ao registrar. Tente novamente (é seguro).');
  } finally {
    lock.releaseLock();
  }
}

/* ======================= Validação ======================= */

function validateVotes_(votes) {
  if (!Array.isArray(votes)) return { ok: false, code: 'INVALID_VOTES', message: 'Votos ausentes.' };
  if (votes.length !== CATALOG.categories.length) return { ok: false, code: 'INCOMPLETE_VOTES', message: 'É preciso votar em todas as ' + CATALOG.categories.length + ' categorias.' };
  var seen = {}, pairs = [];
  for (var i = 0; i < votes.length; i++) {
    var item = votes[i];
    if (!item || typeof item.categoryId !== 'string' || typeof item.nomineeId !== 'string') return { ok: false, code: 'INVALID_VOTES', message: 'Voto malformado.' };
    var cat = findCategory_(item.categoryId);
    if (!cat) return { ok: false, code: 'INVALID_CATEGORY', message: 'Categoria inexistente.' };
    if (seen[cat.id]) return { ok: false, code: 'DUPLICATE_CATEGORY', message: 'Categoria repetida.' };
    seen[cat.id] = true;
    var nomineeOk = cat.nominees.some(function (n) { return n.id === item.nomineeId; });
    if (!nomineeOk) return { ok: false, code: 'INVALID_NOMINEE', message: 'Indicação inexistente nesta categoria.' };
    pairs.push({ categoryId: cat.id, nomineeId: item.nomineeId });
  }
  return { ok: true, pairs: pairs };
}

function findVoter_(id) {
  if (typeof id !== 'string') return null;
  for (var i = 0; i < CATALOG.voters.length; i++) if (CATALOG.voters[i].id === id) return CATALOG.voters[i];
  return null;
}
function findCategory_(id) {
  for (var i = 0; i < CATALOG.categories.length; i++) if (CATALOG.categories[i].id === id) return CATALOG.categories[i];
  return null;
}
function valuesOf_(o) { return Object.keys(o).map(function (k) { return o[k]; }); }

/* ======================= Prazo e encerramento antecipado ======================= */

function closure_() {
  if (Date.now() >= VOTING_DEADLINE_MS) return { closed: true, reason: 'deadline' };
  var early = getConfig_(EARLY_CLOSE_KEY);
  if (early) return { closed: true, reason: 'early' };
  return { closed: false, reason: null };
}

/* ======================= Planilha ======================= */

function ss_() {
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('SPREADSHEET_ID não configurado em Script Properties.');
  return SpreadsheetApp.openById(id);
}

function findConfigRow_(sheet, key) {
  var last = sheet.getLastRow();
  if (last < 2) return -1;
  var keys = sheet.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < keys.length; i++) if (keys[i][0] === key) return i + 2;
  return -1;
}

function getConfig_(key) {
  var sh = ss_().getSheetByName(SHEETS.CONFIG);
  var row = findConfigRow_(sh, key);
  if (row < 0) return '';
  var v = sh.getRange(row, 2).getValue();
  return v === null || v === undefined ? '' : String(v);
}

function emptyState_() { return { v: 1, participants: {}, counts: {} }; }

function readState_() {
  var raw = getConfig_(STATE_KEY);
  if (!raw) throw new Error('Estado canônico ausente. Execute setupDatabase().');
  var s = JSON.parse(raw);
  s.participants = s.participants || {};
  s.counts = s.counts || {};
  return s;
}

function writeState_(state) {
  var sh = ss_().getSheetByName(SHEETS.CONFIG);
  var row = findConfigRow_(sh, STATE_KEY);
  if (row < 0) throw new Error('Linha do estado canônico ausente.');
  sh.getRange(row, 2).setValue(JSON.stringify(state));
}

/* ======================= Projeções (abas administrativas) ======================= */

function shuffle_(arr) {
  for (var i = arr.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}

function rebuildProjectionsFromState_(state) {
  var book = ss_();
  // Participacao: ordenada por voter_id (a ordem NÃO revela a ordem de chegada)
  var pRows = Object.keys(state.participants).sort().map(function (id) { return [id, state.participants[id]]; });
  writeTable_(book.getSheetByName(SHEETS.PART), ['voter_id', 'request_id'], pRows);

  // Votos: um registro anônimo por voto, ballot_id aleatório, linhas embaralhadas.
  var vRows = [];
  CATALOG.categories.forEach(function (c) {
    c.nominees.forEach(function (n) {
      var qty = state.counts[c.id + '|' + n.id] || 0;
      for (var i = 0; i < qty; i++) vRows.push([Utilities.getUuid(), c.id, n.id]);
    });
  });
  writeTable_(book.getSheetByName(SHEETS.VOTES), ['ballot_id', 'categoria_id', 'indicado_id'], shuffle_(vRows));

  // Resultados: derivados dos contadores
  var rRows = [];
  CATALOG.categories.forEach(function (c) {
    var total = 0;
    c.nominees.forEach(function (n) { total += state.counts[c.id + '|' + n.id] || 0; });
    c.nominees.forEach(function (n) {
      var q = state.counts[c.id + '|' + n.id] || 0;
      rRows.push([c.id, n.id, q, total ? Math.round((q / total) * 1000) / 10 : 0]);
    });
  });
  writeTable_(book.getSheetByName(SHEETS.RESULTS), ['categoria_id', 'indicado_id', 'total_votos', 'percentual'], rRows);

  // Apuracao: versão legível (nomes em vez de códigos) para você consultar direto na planilha.
  var aRows = [];
  CATALOG.categories.forEach(function (c) {
    var total = 0, max = 0;
    c.nominees.forEach(function (n) { var q = state.counts[c.id + '|' + n.id] || 0; total += q; if (q > max) max = q; });
    var leaders = c.nominees.filter(function (n) { return max > 0 && (state.counts[c.id + '|' + n.id] || 0) === max; }).length;
    c.nominees.forEach(function (n) {
      var q = state.counts[c.id + '|' + n.id] || 0;
      aRows.push([c.title, n.label, q, total ? Math.round((q / total) * 1000) / 10 : 0, q === max && max > 0 ? (leaders > 1 ? 'EMPATE' : 'LÍDER') : '']);
    });
  });
  var ap = book.getSheetByName(SHEETS.READABLE) || book.insertSheet(SHEETS.READABLE);
  writeTable_(ap, ['categoria', 'indicado', 'votos', 'percentual', 'situacao'], aRows);
}

function writeTable_(sheet, header, rows) {
  sheet.clearContents();
  sheet.getRange(1, 1, 1, header.length).setValues([header]);
  if (rows.length) sheet.getRange(2, 1, rows.length, header.length).setValues(rows);
}

/* ======================= Funções ADMINISTRATIVAS (rodar no editor, não expostas na web) ======================= */

/** Cria abas e estado inicial. Idempotente: NUNCA sobrescreve um estado existente. */
function setupDatabase() {
  var book = ss_();
  function ensure(name, header) {
    var sh = book.getSheetByName(name) || book.insertSheet(name);
    if (sh.getLastRow() === 0) sh.getRange(1, 1, 1, header.length).setValues([header]);
    return sh;
  }
  var votantes = ensure(SHEETS.VOTERS, ['voter_id', 'nome']);
  ensure(SHEETS.VOTES, ['ballot_id', 'categoria_id', 'indicado_id']);
  ensure(SHEETS.PART, ['voter_id', 'request_id']);
  ensure(SHEETS.RESULTS, ['categoria_id', 'indicado_id', 'total_votos', 'percentual']);
  ensure(SHEETS.READABLE, ['categoria', 'indicado', 'votos', 'percentual', 'situacao']);
  var cfg = ensure(SHEETS.CONFIG, ['chave', 'valor']);
  cfg.getRange('B:B').setNumberFormat('@'); // texto puro: o JSON não pode ser reinterpretado

  writeTable_(votantes, ['voter_id', 'nome'], CATALOG.voters.map(function (v) { return [v.id, v.name]; }));

  if (findConfigRow_(cfg, STATE_KEY) < 0) cfg.appendRow([STATE_KEY, JSON.stringify(emptyState_())]);
  if (findConfigRow_(cfg, EARLY_CLOSE_KEY) < 0) cfg.appendRow([EARLY_CLOSE_KEY, '']);
  if (findConfigRow_(cfg, 'prazo_votacao') < 0) cfg.appendRow(['prazo_votacao', '2026-12-21T00:00:00-03:00 (exclusivo)']);

  var def = book.getSheetByName('Página1') || book.getSheetByName('Planilha1') || book.getSheetByName('Sheet1');
  if (def && book.getSheets().length > 1) book.deleteSheet(def);
  Logger.log('Banco inicializado. Votantes: ' + CATALOG.voters.length + ', categorias: ' + CATALOG.categories.length);
}

/**
 * Zera a votação (use depois dos testes, ANTES de divulgar o link).
 * Só roda no editor, nunca pela web. Exige a Script Property CONFIRMAR_RESET = SIM
 * (ela é apagada ao final, então cada reset precisa ser confirmado de novo).
 * Antes de zerar, grava um backup do estado numa aba "Backup_AAAAMMDD_HHMMSS".
 */
function resetVotacao() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('CONFIRMAR_RESET') !== 'SIM') {
    throw new Error('Reset cancelado. Crie a Script Property CONFIRMAR_RESET com valor SIM e rode de novo.');
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var book = ss_();
    var cfg = book.getSheetByName(SHEETS.CONFIG);
    var stamp = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyyMMdd_HHmmss');
    var backup = book.insertSheet('Backup_' + stamp);
    backup.getRange(1, 1, 1, 2).setValues([['chave', 'valor']]);
    backup.getRange(2, 1, 1, 2).setValues([[STATE_KEY, getConfig_(STATE_KEY)]]);
    var row = findConfigRow_(cfg, STATE_KEY);
    cfg.getRange(row, 2).setValue(JSON.stringify(emptyState_()));
    var early = findConfigRow_(cfg, EARLY_CLOSE_KEY);
    if (early > 0) cfg.getRange(early, 2).setValue('');
    SpreadsheetApp.flush();
    rebuildProjectionsFromState_(emptyState_());
    props.deleteProperty('CONFIRMAR_RESET');
    Logger.log('Votação zerada. Backup em Backup_' + stamp);
  } finally {
    lock.releaseLock();
  }
}

/** Reconstrói Votos/Participacao/Resultados a partir do estado canônico (recuperação de falhas). */
function rebuildProjections() {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { rebuildProjectionsFromState_(readState_()); } finally { lock.releaseLock(); }
}

/* ======================= Fallback: frontend via HTML Service ======================= */

function serveFallbackApp_() {
  try {
    return HtmlService.createHtmlOutputFromFile('Frontend')
      .setTitle('Latorre Awards 2026')
      .addMetaTag('viewport', 'width=device-width,initial-scale=1');
  } catch (err) {
    return json_(fail_('NO_FALLBACK', 'Frontend de fallback não instalado.'));
  }
}

/* ======================= Respostas ======================= */

function ok_(code, message, data) { return { success: true, code: code, message: message || '', data: data || null }; }
function fail_(code, message) { return { success: false, code: code, message: message, data: null }; }
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
