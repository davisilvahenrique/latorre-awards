const vm = require('vm');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const config = JSON.parse(JSON.stringify(vm.runInNewContext(fs.readFileSync(path.join(root, 'js/config.js'), 'utf8') + ';LATORRE_CONFIG')));
const fullBallot = (pick = 0) => config.CATEGORIES.map((c) => ({ categoryId: c.id, nomineeId: c.nominees[Math.min(pick, c.nominees.length - 1)].id }));
module.exports = { root, config, fullBallot };
