/* Carte graphique, version de son pilote et version de Windows, notées avec chaque partie (suivi des FPS par jeu).
 * Quelques valeurs du registre, lues une fois au début de la partie ; elles restent sur le PC. */
'use strict';
const { IGPU } = require('../shared/session-report');
const CLS = 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\';

/* Carte dédiée d'abord ; écrans virtuels (prise en main à distance, casque) ignorés. */
function pick(list) { const l = list.filter(g => /nvidia|geforce|amd|radeon|intel|arc/i.test(g.n)); return l.find(g => !IGPU.test(g.n)) || l[0] || null; }

async function read(regGet, winVer) {
  const get = async (k, n) => { try { const v = await regGet(k, n); return v ? String(v.data).trim() : ''; } catch (e) { return ''; } }, l = [];
  for (let i = 0; i < 6; i++) { const k = CLS + String(i).padStart(4, '0'), n = await get(k, 'DriverDesc'); if (n) l.push({ n, v: await get(k, 'DriverVersion') }); else if (i) break; }
  const g = pick(l), out = {}; if (g) { out.gn = g.n; if (g.v) out.gv = g.v; }
  try { const w = await winVer(); if (w) out.win = w; } catch (e) {}
  return out;
}
module.exports = { read, pick };
