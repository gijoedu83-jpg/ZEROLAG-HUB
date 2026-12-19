/* Stockage JSON local (%APPDATA%\ZeroLag Hub\zerolag.json) : sauvegardes avant modification, historique, réglages. */
'use strict';
const fs = require('fs');
const path = require('path');

function create(dir) {
  const file = path.join(dir, 'zerolag.json');
  let data = {};
  try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { data = {}; }
  const save = () => {
    fs.mkdirSync(dir, { recursive: true });
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(data, null, 1));
    fs.renameSync(tmp, file); // écriture atomique : jamais de fichier de sauvegarde à moitié écrit
  };
  return {
    get: k => (data[k] === undefined ? null : JSON.parse(JSON.stringify(data[k]))),
    set: (k, v) => { if (v === null || v === undefined) delete data[k]; else data[k] = v; save(); },
    file
  };
}
module.exports = { create };
