// Carrega um Code.gs dentro de um contexto vm com mocks em memória do Apps Script.
// Os mocks são síncronos (como o Apps Script real). `hooks.onConfigRead` permite
// simular outra execução tentando entrar no meio de uma requisição.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

function makeSheet(name) {
  const sh = {
    name, rows: [],
    getLastRow() { let n = this.rows.length; while (n > 0 && this.rows[n - 1].every((c) => c === '' || c === undefined)) n--; return n; },
    clearContents() { this.rows = []; },
    appendRow(r) { this.rows.push(r.slice()); },
    getRange(r, c, nr = 1, nc = 1) {
      const self = this;
      if (typeof r === 'string') return { setNumberFormat() {} };
      return {
        getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = (self.rows[r - 1 + i] || [])[c - 1 + j]; row.push(v === undefined ? '' : v); } out.push(row); } return out; },
        getValue() { return this.getValues()[0][0]; },
        setValues(vals) { vals.forEach((rowVals, i) => { const rr = r - 1 + i; self.rows[rr] = self.rows[rr] || []; rowVals.forEach((v, j) => { self.rows[rr][c - 1 + j] = v; }); }); },
        setValue(v) { this.setValues([[v]]); },
        setNumberFormat() {}
      };
    }
  };
  return sh;
}

function createEnv(file, opts = {}) {
  const clock = { t: Date.UTC(2026, 11, 10, 15, 0, 0) }; // 10/12/2026 12:00 BRT: votação aberta
  const sheets = {};
  const props = Object.assign({ SPREADSHEET_ID: 'fake-id' }, opts.props || {});
  const hooks = { onConfigRead: null };
  const lockState = { held: false, acquisitions: 0, maxConcurrent: 0, releases: 0 };
  const session = { email: opts.email || '' };

  class FakeDate extends Date {
    static now() { return clock.t; }
    constructor(...a) { if (a.length === 0) super(clock.t); else super(...a); }
  }

  const book = {
    getSheetByName: (n) => sheets[n] || null,
    insertSheet: (n) => (sheets[n] = makeSheet(n)),
    getSheets: () => Object.values(sheets),
    deleteSheet: (s) => { delete sheets[s.name]; }
  };
  // intercepta leitura de Configuracoes
  const origInsert = book.insertSheet;
  book.insertSheet = (n) => {
    const sh = origInsert(n);
    if (n === 'Configuracoes') {
      const orig = sh.getRange.bind(sh);
      sh.getRange = (...a) => { const rg = orig(...a); const gv = rg.getValues; if (gv) rg.getValues = function () { if (hooks.onConfigRead) hooks.onConfigRead(); return gv.call(rg); }; return rg; };
    }
    return sh;
  };

  const sandbox = {
    console: { error() {}, log() {} },
    Date: FakeDate, JSON, Math, Object, Array, String, Number, Error, RegExp,
    SpreadsheetApp: { openById: () => book, flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), deleteProperty: (k) => { delete props[k]; } }) },
    LockService: { getScriptLock: () => ({
      waitLock() { if (lockState.held) throw new Error('lock timeout'); lockState.held = true; lockState.acquisitions++; lockState.maxConcurrent = Math.max(lockState.maxConcurrent, 1); },
      releaseLock() { lockState.held = false; lockState.releases++; }
    }) },
    Utilities: { getUuid: () => crypto.randomUUID(), formatDate: () => '20260101_000000' },
    Logger: { log() {} },
    Session: { getActiveUser: () => ({ getEmail: () => session.email }), getEffectiveUser: () => ({ getEmail: () => session.email }) },
    ContentService: { MimeType: { JSON: 'JSON' }, createTextOutput: (s) => ({ s, setMimeType() { return this; }, getContent() { return this.s; } }) },
    HtmlService: { createHtmlOutputFromFile: () => ({ setTitle() { return this; }, addMetaTag() { return this; } }), createHtmlOutput: () => ({ setTitle() { return this; } }) }
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), sandbox, { filename: file });
  return { ctx: sandbox, clock, sheets, props, hooks, lockState, session, call: (fn, ...a) => vm.runInContext(`${fn}`, sandbox)(...a) };
}

/** Parse da resposta ContentService */
const parse = (out) => JSON.parse(out.getContent());

module.exports = { createEnv, parse };
