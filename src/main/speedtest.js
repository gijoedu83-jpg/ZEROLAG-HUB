/* Test de débit (lancé uniquement à la main) : seule connexion en ligne de l'application.
   Serveur : speed.cloudflare.com (aucun compte). Données échangées : octets de test, jamais de fichier ni d'information sur le PC.
   Téléchargement ≈ 100 Mo max, envoi ≈ 25 Mo max (données aléatoires en mémoire), arrêt au bout de ~8 s par phase. */
'use strict';
const HOST = 'https://speed.cloudflare.com';
const now = () => Number(process.hrtime.bigint()) / 1e6; // ms

async function timed(fetchFn, url, opt) {
  const t0 = now();
  const r = await fetchFn(url, Object.assign({ cache: 'no-store', headers: { 'User-Agent': 'ZeroLagHub' } }, opt));
  if (!r.ok) throw new Error('HTTP ' + r.status);
  let n = 0;
  if (r.body && r.body.getReader) { const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; } }
  else n = (await r.arrayBuffer()).byteLength;
  return { ms: now() - t0, n };
}

const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };

async function run({ fetch: fetchFn = globalThis.fetch, budgetMs = 8000, randomBytes = require('crypto').randomBytes } = {}) {
  try {
    // Latence : petites requêtes (la 1re ouvre la connexion et n'est pas comptée).
    await timed(fetchFn, HOST + '/__down?bytes=0');
    const lat = [];
    for (let i = 0; i < 10; i++) lat.push((await timed(fetchFn, HOST + '/__down?bytes=0')).ms);
    const ping = median(lat);
    let jit = 0; for (let i = 1; i < lat.length; i++) jit += Math.abs(lat[i] - lat[i - 1]); jit /= Math.max(1, lat.length - 1);

    // Téléchargement : tailles croissantes jusqu'au budget de temps.
    const down = []; let t = 0, tot = 0;
    for (const sz of [1e5, 1e6, 1e7, 2.5e7, 2.5e7, 2.5e7, 2.5e7]) {
      if (t > budgetMs || tot + sz > 1.05e8) break;
      const r = await timed(fetchFn, HOST + '/__down?bytes=' + sz); t += r.ms; tot += r.n;
      if (sz >= 1e6) down.push(r.n * 8 / (r.ms / 1000));
    }
    // Envoi : données aléatoires créées en mémoire.
    const buf = randomBytes(1e7); const up = []; t = 0; tot = 0;
    for (const sz of [1e5, 1e6, 5e6, 1e7, 1e7]) {
      if (t > budgetMs || tot + sz > 2.6e7) break;
      const r = await timed(fetchFn, HOST + '/__up', { method: 'POST', body: buf.subarray(0, sz), headers: { 'Content-Type': 'application/octet-stream', 'User-Agent': 'ZeroLagHub' } });
      t += r.ms; tot += sz;
      if (sz >= 1e6) up.push(sz * 8 / (r.ms / 1000));
    }
    const best = a => (a.length ? Math.max(median(a), a[a.length - 1]) : 0);
    return { ok: true, at: Date.now(), ping: Math.round(ping), jitter: Math.round(jit * 10) / 10, down: Math.round(best(down)), up: Math.round(best(up)) };
  } catch (e) {
    return { ok: false, msg: 'Test impossible : connexion bloquée ou indisponible (' + (e && e.message || 'erreur') + ').' };
  }
}

module.exports = { run, HOST };
