/**
 * Latorre Awards 2026 - PAINEL ADMINISTRATIVO (projeto Apps Script SEPARADO e PRIVADO)
 *
 * Implantar como: Executar como "Eu" (conta da Sofia) | Quem tem acesso: "Somente eu".
 * Script Properties: SPREADSHEET_ID e ADMIN_EMAIL (e-mail Google da Sofia).
 *
 * Toda função chamada pelo painel valida a autorização NO SERVIDOR (requireAdmin_),
 * independentemente de botões ou rotas visíveis na interface.
 * Este projeto só LÊ o estado canônico; a única escrita é o encerramento antecipado
 * (uma célula própria, para não competir com o lock do projeto público).
 * Não há reabertura da votação, exclusão de votos nem reinicialização.
 */

var VOTING_DEADLINE_MS = Date.UTC(2026, 11, 17, 3, 0, 0); // 2026-12-17T00:00:00-03:00 (exclusivo)
var STATE_KEY = 'estado_canonico';
var EARLY_CLOSE_KEY = 'encerrada_antecipadamente';
var CONFIG_SHEET = 'Configuracoes';
var EARLY_CLOSE_CONFIRMATION = 'ENCERRAR';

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

/* ======================= Autorização ======================= */

function isAdmin_() {
  var allowed = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAIL');
  if (!allowed) return false; // sem configuração, ninguém entra
  var email = '';
  try { email = Session.getActiveUser().getEmail() || ''; } catch (e) { email = ''; }
  if (!email) { try { email = Session.getEffectiveUser().getEmail() || ''; } catch (e2) { email = ''; } }
  return email !== '' && email.toLowerCase() === allowed.trim().toLowerCase();
}

function requireAdmin_() {
  if (!isAdmin_()) throw new Error('NÃO AUTORIZADO');
}

/* ======================= Entrada web ======================= */

function doGet() {
  if (!isAdmin_()) {
    return HtmlService.createHtmlOutput('<h1>Acesso negado</h1>').setTitle('Acesso negado');
  }
  return HtmlService.createHtmlOutputFromFile('Admin')
    .setTitle('Latorre Awards 2026 - Admin')
    .addMetaTag('viewport', 'width=device-width,initial-scale=1');
}

/* ======================= API do painel (google.script.run) ======================= */

function adminGetDashboard() {
  requireAdmin_();
  var state = readState_();
  var voted = Object.keys(state.participants);
  var voters = CATALOG.voters.map(function (v) {
    return { id: v.id, name: v.name, voted: voted.indexOf(v.id) !== -1 };
  });
  var votedCount = voters.filter(function (v) { return v.voted; }).length;
  var total = CATALOG.voters.length;
  return {
    totalVoters: total,
    voted: votedCount,
    pending: total - votedCount,
    participationPercent: total ? Math.round((votedCount / total) * 1000) / 10 : 0,
    voters: voters,
    status: statusInfo_()
  };
}

/** Só devolvida mediante chamada explícita (botão "Revelar resultados"). */
function adminGetResults() {
  requireAdmin_();
  return computeResults_(readState_(), CATALOG);
}

function adminExportCsv() {
  requireAdmin_();
  return buildCsv_(computeResults_(readState_(), CATALOG));
}

function adminCloseEarly(confirmation) {
  requireAdmin_();
  if (confirmation !== EARLY_CLOSE_CONFIRMATION) throw new Error('Confirmação inválida. Digite ' + EARLY_CLOSE_CONFIRMATION + '.');
  var st = statusInfo_();
  if (!st.open) throw new Error('A votação já está encerrada.');
  var sh = SpreadsheetApp.openById(sheetId_()).getSheetByName(CONFIG_SHEET);
  var row = findConfigRow_(sh, EARLY_CLOSE_KEY);
  var stamp = new Date().toISOString();
  if (row < 0) sh.appendRow([EARLY_CLOSE_KEY, stamp]); else sh.getRange(row, 2).setValue(stamp);
  SpreadsheetApp.flush();
  return statusInfo_();
}

/* ======================= Status ======================= */

function statusInfo_() {
  var deadlinePassed = Date.now() >= VOTING_DEADLINE_MS;
  var early = getConfig_(EARLY_CLOSE_KEY);
  var open = !deadlinePassed && !early;
  return {
    open: open,
    reason: open ? null : (deadlinePassed ? 'deadline' : 'early'),
    label: open ? 'Aberta' : (deadlinePassed ? 'Encerrada (prazo oficial)' : 'Encerrada antecipadamente'),
    deadline: new Date(VOTING_DEADLINE_MS).toISOString()
  };
}

/* ======================= Cálculos (funções puras, testadas) ======================= */

function computeResults_(state, catalog) {
  var participantsCount = Object.keys(state.participants || {}).length;
  var categories = catalog.categories.map(function (c) {
    var total = 0;
    c.nominees.forEach(function (n) { total += (state.counts || {})[c.id + '|' + n.id] || 0; });
    var nominees = c.nominees.map(function (n) {
      var votes = (state.counts || {})[c.id + '|' + n.id] || 0;
      return { id: n.id, label: n.label, votes: votes, percent: total ? Math.round((votes / total) * 1000) / 10 : 0 };
    });
    var max = nominees.reduce(function (m, n) { return Math.max(m, n.votes); }, 0);
    var winners = max > 0 ? nominees.filter(function (n) { return n.votes === max; }) : [];
    return {
      id: c.id, title: c.title, totalVotes: total, nominees: nominees,
      winners: winners.map(function (w) { return { id: w.id, label: w.label, votes: w.votes }; }),
      tie: winners.length > 1
    };
  });
  return { participants: participantsCount, categories: categories };
}

function csvCell_(v) {
  var s = String(v);
  // Evita injeção de fórmulas ao abrir no Excel
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

/** CSV com separador ";" (Excel pt-BR). O BOM UTF-8 é adicionado no download do navegador. */
function buildCsv_(results) {
  var rows = [['Categoria', 'Indicação', 'Votos', 'Percentual', 'Resultado']];
  results.categories.forEach(function (c) {
    c.nominees.forEach(function (n) {
      var isWinner = c.winners.some(function (w) { return w.id === n.id; });
      rows.push([c.title, n.label, n.votes, String(n.percent).replace('.', ',') + '%', isWinner ? (c.tie ? 'Empate' : 'Vencedor') : '']);
    });
  });
  return rows.map(function (r) { return r.map(csvCell_).join(';'); }).join('\r\n');
}

/* ======================= Planilha ======================= */

function sheetId_() {
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('SPREADSHEET_ID não configurado.');
  return id;
}

function findConfigRow_(sheet, key) {
  var last = sheet.getLastRow();
  if (last < 2) return -1;
  var keys = sheet.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < keys.length; i++) if (keys[i][0] === key) return i + 2;
  return -1;
}

function getConfig_(key) {
  var sh = SpreadsheetApp.openById(sheetId_()).getSheetByName(CONFIG_SHEET);
  var row = findConfigRow_(sh, key);
  if (row < 0) return '';
  var v = sh.getRange(row, 2).getValue();
  return v === null || v === undefined ? '' : String(v);
}

function readState_() {
  var raw = getConfig_(STATE_KEY);
  if (!raw) throw new Error('Estado canônico ausente. Execute setupDatabase() no projeto público.');
  var s = JSON.parse(raw);
  s.participants = s.participants || {};
  s.counts = s.counts || {};
  return s;
}
