/* Stockage JSON local (%APPDATA%\\ZeroLag Hub\\zerolag.json) : sauvegardes avant modification, historique, réglages. */
'use strict';
const fs = require('fs');
const path = require('path');

function create(dir) {
  const file = path.join(dir, 'zerolag.json'), bak = file + '.bak';
  const read = f => { try { const d = JSON.parse(fs.readFileSync(f, 'utf8')); return d && typeof d === 'object' && !Array.isArray(d) ? d : null; } catch (e) { return null; } };
  // Fichier abîmé (coupure de courant pendant l'écriture) : copie précédente reprise, pour ne jamais perdre les sauvegardes des réglages
  const fresh = !fs.existsSync(file) && !fs.existsSync(bak); // jamais ouvert sur ce PC
  let data = read(file), good = !!data;
  if (!data) {
    data = read(bak) || {};
    if (fs.existsSync(file)) { try { fs.copyFileSync(file, file + '.abime'); } catch (e) {} }
  }
  let last = 0;
  const save = () => {
    fs.mkdirSync(dir, { recursive: true });
    const tmp = file + '.tmp', txt = JSON.stringify(data, null, 1);
    // Écrit pour de bon sur le disque avant de remplacer l'ancien : jamais de fichier de sauvegarde à moitié écrit
    const h = fs.openSync(tmp, 'w'); try { fs.writeFileSync(h, txt); fs.fsyncSync(h); } finally { fs.closeSync(h); }
    if (good && Date.now() - last > 60000) { try { fs.copyFileSync(file, bak); last = Date.now(); } catch (e) {} } // copie de la dernière version saine, au plus une fois par minute
    for (let i = 0; ; i++) { // un antivirus peut tenir le fichier un instant
      try { fs.renameSync(tmp, file); break; } catch (e) {
        if (i < 5 && /EPERM|EACCES|EBUSY/.test(e.code || '')) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 40); continue; }
        fs.writeFileSync(file, txt); break;
      }
    }
    good = true;
  };
  return {
    get: k => (data[k] === undefined ? null : JSON.parse(JSON.stringify(data[k]))),
    set: (k, v) => { if (v === null || v === undefined) delete data[k]; else data[k] = v; save(); },
    file, fresh
  };
}
module.exports = { create };
