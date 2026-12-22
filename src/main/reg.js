/* Registre via reg.exe (outil Windows standard : pas de PowerShell, pas de code natif → rien de suspect pour un antivirus). */
'use strict';

/* Analyse la sortie de « reg query KEY /v NAME ». Exporté pour les tests. */
function parseQuery(out, name) {
  const lines = String(out || '').split(/\r?\n/), re = /^ {4}(.*?) {4}(REG_[A-Z_]+)(?: {4}(.*))?$/;
  const rows = lines.map(l => l.match(re)).filter(Boolean);
  // Nom avec accents (dossier d'un jeu…) : reg.exe l'écrit dans la page de code de la console, illisible ici. Une seule valeur demandée, une seule reçue : c'est elle.
  if (name !== undefined && rows.length === 1 && /[^\x20-\x7e]/.test(String(name))) name = undefined;
  for (const m of rows) {
    if (name !== undefined && m[1].toLowerCase() !== String(name).toLowerCase()) continue;
    return { type: m[2], data: parseData(m[2], m[3] === undefined ? '' : m[3]) };
  }
  return null;
}
function parseData(type, raw) {
  if (type === 'REG_DWORD' || type === 'REG_QWORD') return Number(BigInt(raw.trim() || '0'));
  if (type === 'REG_BINARY') return raw.trim().toUpperCase();
  return raw;
}
/* Arguments de « reg add ». */
function addArgs(key, name, type, data) {
  let d = data;
  if (type === 'REG_DWORD' || type === 'REG_QWORD') d = '0x' + BigInt(Math.trunc(Number(data))).toString(16);
  if (type === 'REG_BINARY') d = String(data).replace(/[^0-9a-f]/gi, '');
  return ['add', key, '/v', name, '/t', type, '/d', String(d), '/f'];
}

function create(run) {
  return {
    async regGet(key, name) {
      const r = await run('reg.exe', ['query', key, '/v', name]);
      if (r.code !== 0) return null;
      return parseQuery(r.out, name);
    },
    async regSet(key, name, type, data) {
      const r = await run('reg.exe', addArgs(key, name, type, data));
      if (r.code !== 0) throw Object.assign(new Error(/acc[eè]s|denied/i.test(r.out) ? 'Accès refusé par Windows' : 'Écriture refusée : ' + r.out.trim()), { code: /acc[eè]s|denied/i.test(r.out) ? 'ADMIN' : 'REG' });
    },
    async regDel(key, name) {
      const r = await run('reg.exe', ['delete', key, '/v', name, '/f']);
      if (r.code !== 0 && /acc[eè]s|denied/i.test(r.out)) throw Object.assign(new Error('Accès refusé par Windows'), { code: 'ADMIN' });
    }
  };
}

module.exports = { parseQuery, addArgs, create };
