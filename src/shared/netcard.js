/* ZeroLag Hub — connexion : réglages utiles de la carte réseau et conseils.
 * Seulement ce qui agit vraiment et que la carte propose elle-même (propriétés avancées du pilote, comme dans le Gestionnaire de périphériques).
 * Volontairement absents, car sans effet mesurable en jeu ou risqués : Nagle, délestages, RSS, tampons, « contrôle de flux », modération des interruptions, MTU.
 * nic = { list: [{ id, n, wifi, up, sp, props: [{ k, d, v, vv, vd, df }] }], pw: { g, ac } }   (k mot-clé du pilote, v valeur, vv / vd valeurs possibles et leurs noms, df valeur d'usine)
 * net = { list: [{ id, n, sp, wifi, ix, sd, sm }], signal, bars, band, radio, pg, rx, tx, vpn, tcp, ix }   (ix : carte qui mène à Internet)
 */
(function (root) {
  'use strict';
  const lc = s => String(s === null || s === undefined ? '' : s).toLowerCase(), arr = x => (Array.isArray(x) ? x : x === null || x === undefined ? [] : [x]);
  const opts = p => { const d = arr(p.vd); return arr(p.vv).map((v, i) => ({ v: String(v), d: String(d[i] || '') })); };
  const by = (p, re, not) => { const o = opts(p).find(x => re.test(x.d) && !(not && not.test(x.d))); return o ? o.v : null; };
  const val = (p, v) => (opts(p).some(x => x.v === v) ? v : null);
  const off = p => { const o = opts(p).find(x => x.v === '0'); return o && !/^(enabled?|on$|activ|oui)/i.test(o.d) ? '0' : null; };

  // Économies d'énergie des cartes Ethernet (Intel, Realtek, Killer…) : 0 = coupée pour toutes
  const EEE = ['*eee', 'eeelinkadvertisement', 'advancedeee', 'enablegreenethernet', 'autodisablegigabit', 'powersavingmode', 'ulpmode', 'sipsenabled'];
  /* Valeur voulue pour une propriété, ou null si le réglage ne la concerne pas. Choisie d'après le nom affiché par le pilote (anglais ou français), sinon la valeur connue des cartes Intel. */
  const WANT = {
    nicEee: p => (EEE.includes(lc(p.k)) ? off(p) : null),
    wifiPower: p => {
      const k = lc(p.k), d = String(p.d || '');
      if (k === 'mimopowersavemode') return by(p, /\b(no|aucun|sans|pas de)\b.*smps/i) || val(p, '3');
      if (k === 'uapsdsupport') return off(p);
      if (k === 'ibsstxpower' || /transmi\w* power|tx power|puissance (d.?.mission|de transmission)/i.test(d)) return by(p, /highest|max|100 ?%|plus (.lev|haut|fort)/i) || (k === 'ibsstxpower' ? val(p, '100') : null);
      return null;
    },
    wifiBand: p => (/^(roamingpreferredbandtype|prefer(red)?band)$/.test(lc(p.k)) || /preferred band|bande (pr.f.r|favorite)/i.test(p.d || '') ? by(p, /(^|[^\d.,])5([.,]\d)?\s*g/i, /2[.,]4/) || (lc(p.k) === 'roamingpreferredbandtype' ? val(p, '2') : null) : null),
    wifiRoam: p => (/^(roamaggressiveness|regroamsensitivelevel)$/.test(lc(p.k)) || /roaming (aggress|sensit|tend)|(agressivit|sensibilit|tendance).{0,12}itin/i.test(p.d || '') ? by(p, /lowest|minim|plus (bas|faib)/i) || by(p, /disab|d.sactiv/i) || (lc(p.k) === 'roamaggressiveness' ? val(p, '0') : null) : null)
  };
  const good = (id, p, w) => String(p.v) === w || (id === 'wifiBand' && opts(p).some(x => x.v === String(p.v) && /(^|[^\d.,])6([.,]\d)?\s*g/i.test(x.d))); // 6 GHz choisi par l'utilisateur : encore mieux, on n'y touche pas
  const isWifi = id => id !== 'nicEee';

  /* Propriétés concernées par un réglage sur ce PC : { id, k, v (actuelle), w (voulue), df, ok } */
  function plan(id, nic) {
    const out = []; if (!WANT[id]) return out;
    for (const a of arr(nic && nic.list)) if (!!a.wifi === isWifi(id)) for (const p of arr(a.props)) { const w = WANT[id](p); if (w !== null) out.push({ id: a.id, k: p.k, v: String(p.v), w, df: p.df === undefined || p.df === null || p.df === '' ? null : String(p.df), ok: good(id, p, w) }); }
    return out;
  }
  /* true / false, ou null si aucune carte de ce PC ne propose ce réglage. */
  function state(id, nic) {
    const l = plan(id, nic), pw = id === 'wifiPower' && nic && nic.pw && arr(nic.list).some(a => a.wifi) ? nic.pw : null;
    if (!l.length && !pw) return null;
    return l.every(x => x.ok) && (!pw || pw.ac === 0);
  }

  /* 20 pings de la box : moyenne, pointe, variation d'un ping au suivant, pertes (%). */
  function ping(pg) {
    if (!pg || !pg.n || !pg.ok) return null; // certaines box ne répondent pas au ping : non mesuré, jamais « instable »
    const t = arr(pg.t).filter(x => typeof x === 'number'); let j = 0; for (let i = 1; i < t.length; i++) j += Math.abs(t[i] - t[i - 1]);
    const r = { avg: t.length ? Math.round(t.reduce((a, b) => a + b, 0) / t.length) : null, max: t.length ? Math.max(...t) : null, jit: t.length > 1 ? Math.round(j / (t.length - 1)) : 0, loss: Math.round(100 * (1 - (pg.ok || 0) / pg.n)) };
    r.bad = r.loss >= 5 || r.jit >= 10 || r.max >= 60; return r;
  }
  const speed = b => (b >= 1e9 ? (b / 1e9).toFixed(1).replace('.0', '').replace('.', ',') + ' Gb/s' : Math.round(b / 1e6) + ' Mb/s');
  const maxOf = a => Math.max(0, ...arr(a.sm).map(s => { const m = String(s).match(/([\d.,]+)\s*(g|m)/i); return m ? parseFloat(m[1].replace(',', '.')) * (/g/i.test(m[2]) ? 1e9 : 1e6) : 0; }));
  const GEN = { n: 4, ac: 5, ax: 6, be: 7 };

  /* Résumé de la connexion utilisée : carte qui mène à Internet, sinon câble, sinon Wi-Fi. */
  function link(net) {
    const l = arr(net && net.list); if (!l.length) return null;
    const a = l.find(x => net.ix && x.ix === net.ix) || l.find(x => !x.wifi) || l[0];
    const sig = typeof net.signal === 'number' ? net.signal : null, bars = typeof net.bars === 'number' ? net.bars : null;
    const band = net.band || (a.wifi && a.sp > 600e6 ? '5' : null); // plus de 600 Mb/s : impossible en 2,4 GHz
    return { wifi: !!a.wifi, name: a.n, sp: a.sp, max: maxOf(a), forced: typeof a.sd === 'string' && a.sd !== '' && a.sd !== '0', gen: a.wifi ? GEN[lc(net.radio)] || null : null, band: a.wifi ? band : null, signal: a.wifi ? sig : null, bars: a.wifi && sig === null ? bars : null,
      title: a.wifi ? 'Wi-Fi' + (GEN[lc(net.radio)] ? ' ' + GEN[lc(net.radio)] : '') + (band ? ' · ' + (band === '2.4' ? '2,4' : band) + ' GHz' : '') : 'Ethernet · ' + speed(a.sp) };
  }

  /* Conseils, du plus important au moins important. st : état des réglages (engine.states), absent dans l'analyse.
   * { id, t, d, bad (à corriger) , w (points dans l'analyse), tw (réglage à activer), run (action), go } */
  function tips(net, st) {
    const L = [], K = link(net); if (!K) return L; st = st || {};
    const lat = ping(net.pg), eth = arr(net.list).filter(a => !a.wifi), can = id => st[id] === false;
    const rx = net.rx || 0, tx = net.tx || 0, busy = rx >= 10e6 || tx >= 3e6, flow = rx >= tx ? 'réception à ' + speed(rx) : 'envoi à ' + speed(tx);
    if (!K.wifi && K.sp > 0 && K.sp <= 100e6 && K.max !== 0 && K.max <= 100e6) { /* carte limitée à 100 Mb/s : normal */ }
    else if (!K.wifi && K.sp > 0 && K.sp <= 100e6) L.push(K.forced ? { id: 'eth', bad: true, w: 4, t: 'Carte réseau bloquée à ' + speed(K.sp), d: 'La vitesse est imposée dans le pilote. En automatique, la carte et la box choisissent la plus rapide.', run: 'netSpeed' }
      : { id: 'eth', bad: true, w: 4, t: 'Ethernet à ' + speed(K.sp), d: 'Au lieu de 1 Gb/s habituellement : câble abîmé ou trop ancien, ou port de la box à vérifier.' });
    if (K.wifi && eth.length) L.push({ id: 'both', t: 'Câble branché, mais Internet passe par le Wi-Fi', d: 'Coupez le Wi-Fi dans Windows pour jouer sur le câble : plus stable.' });
    if (K.wifi && ((K.signal !== null && K.signal < 50) || (K.bars !== null && K.bars <= 2))) L.push({ id: 'wifi', bad: true, w: 3, t: 'Signal Wi-Fi faible' + (K.signal !== null ? ' (' + K.signal + ' %)' : ''), d: 'Rapprochez-vous de la box ou passez en câble pour jouer : moins de latence et de coupures.' });
    if (K.wifi && K.band === '2.4') L.push({ id: 'band', bad: true, w: 2, t: 'Wi-Fi en 2,4 GHz', d: 'Bande encombrée (voisins, Bluetooth) : pointes de ping. ' + (can('wifiBand') ? 'Le 5 GHz est plus stable si la box est proche.' : 'Choisissez le réseau 5 GHz de votre box si elle est proche.'), tw: can('wifiBand') ? 'wifiBand' : undefined });
    if (lat && lat.bad) L.push({ id: 'lat', bad: true, w: 4, t: 'Connexion à la box instable', d: 'Ping de la box : ' + (lat.avg !== null ? lat.avg + ' ms en moyenne, pointes à ' + lat.max + ' ms, variation ' + lat.jit + ' ms' : 'aucune réponse') + (lat.loss ? ', ' + lat.loss + ' % de pertes' : '') + (busy ? '. La connexion est occupée en ce moment (' + flow + ').' : K.wifi ? '. En Wi-Fi, rapprochez-vous de la box ou passez en câble pour jouer en ligne.' : '. Vérifiez le câble et les téléchargements en cours.') });
    else if (busy) L.push({ id: 'busy', t: 'Connexion occupée : ' + flow, d: 'Téléchargement, mise à jour ou vidéo en cours : mettez-les en pause avant de jouer en ligne, c’est la première cause de pointes de ping.' });
    if (net.tcp && /^(disabled|highlyrestricted|restricted)$/i.test(net.tcp)) L.push({ id: 'tcp', bad: true, w: 3, t: 'Débit bridé par un réglage de Windows', d: 'L’adaptation automatique de la réception a été coupée, souvent par un ancien logiciel d’optimisation : téléchargements plus lents.', run: 'netTcp' });
    if (net.vpn) L.push({ id: 'vpn', t: 'VPN actif', d: 'Il allonge presque toujours le trajet jusqu’aux serveurs de jeu : coupez-le pour jouer, sauf s’il vous est nécessaire.' });
    if (!K.wifi && can('nicEee')) L.push({ id: 'eee', t: 'Économies d’énergie actives sur la prise Ethernet', d: 'Sur certaines cartes, elles créent des micro-coupures et des pointes de ping.', tw: 'nicEee' });
    if (K.wifi && can('wifiPower')) L.push({ id: 'power', t: 'Le Wi-Fi peut baisser sa puissance', d: 'La carte économise l’énergie : signal et ping moins réguliers.', tw: 'wifiPower' });
    return L.filter(x => x.bad).concat(L.filter(x => !x.bad)); // à corriger d'abord
  }

  const N = { WANT, plan, state, ping, link, tips, speed, isWifi };
  if (typeof module !== 'undefined' && module.exports) module.exports = N; else root.ZL_NET = N;
})(typeof window !== 'undefined' ? window : globalThis);
