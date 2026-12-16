#!/usr/bin/env node
// Fallback (só se o CORS do Apps Script impedir ler a resposta no GitHub Pages):
// gera backend/public/Frontend.html com CSS/JS inline para servir via HtmlService
// (acesse a URL /exec?app=1). Cole Frontend.html no projeto público do Apps Script.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let html = rd('index.html');
html = html.replace('<link rel="stylesheet" href="css/styles.css">', '<style>\n' + rd('css/styles.css') + '\n</style>');
for (const f of ['js/config.js', 'js/api.js', 'js/voting.js']) {
  html = html.replace(`<script src="${f}"></script>`, () => '<script>\n' + rd(f) + '\n</script>');
}
fs.writeFileSync(path.join(root, 'backend/public/Frontend.html'), html);
console.log('gerado: backend/public/Frontend.html');
