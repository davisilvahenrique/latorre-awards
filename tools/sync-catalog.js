#!/usr/bin/env node
// Gera o CATALOG dos dois Code.gs a partir de js/config.js (fonte única).
// Uso: node tools/sync-catalog.js          -> reescreve
//      node tools/sync-catalog.js --check  -> falha se estiver fora de sincronia
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const cfgSrc = fs.readFileSync(path.join(root, 'js/config.js'), 'utf8');
const cfg = vm.runInNewContext(cfgSrc + ';LATORRE_CONFIG');

const catalog = {
  voters: cfg.VOTERS.map((v) => ({ id: v.id, name: v.name })),
  categories: cfg.CATEGORIES.map((c) => ({
    id: c.id,
    title: c.title,
    nominees: c.nominees.map((n) => ({ id: n.id, label: [n.author, n.text].filter(Boolean).join(' — ') }))
  }))
};
const block = '// <CATALOG:BEGIN>\nvar CATALOG = ' + JSON.stringify(catalog, null, 2) + ';\n// <CATALOG:END>';
const re = /\/\/ <CATALOG:BEGIN>[\s\S]*?\/\/ <CATALOG:END>/;
const check = process.argv.includes('--check');
let bad = 0;
for (const f of ['backend/public/Code.gs', 'backend/admin/Code.gs']) {
  const p = path.join(root, f);
  const cur = fs.readFileSync(p, 'utf8').split('\r\n').join('\n');
  const next = cur.replace(re, () => block);
  if (cur !== next) {
    if (check) { console.error('FORA DE SINCRONIA: ' + f); bad++; } else { fs.writeFileSync(p, next); console.log('atualizado: ' + f); }
  }
}
process.exit(bad ? 1 : 0);
