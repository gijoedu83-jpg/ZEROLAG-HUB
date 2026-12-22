/* ZeroLag Hub — pilotes : mise en forme des lectures Windows (partagé interface / tests).
   Aucune action ici : seulement des textes et des tris. */
(function (root) {
  /* Codes d'erreur du Gestionnaire de périphériques (ConfigManagerErrorCode). info = pas une panne. */
  const CODES = {
    1: 'Mal configuré', 3: 'Pilote endommagé ou mémoire insuffisante', 10: 'Ne démarre pas', 12: 'Ressources insuffisantes',
    14: 'Redémarrage nécessaire', 18: 'Pilote à réinstaller', 19: 'Configuration endommagée', 21: 'En cours de suppression',
    22: 'Désactivé', 24: 'Absent ou mal installé', 28: 'Aucun pilote installé', 29: 'Désactivé par le BIOS', 31: 'Fonctionne mal (pilote)',
    32: 'Service du pilote désactivé', 37: 'Le pilote n’a pas pu démarrer', 39: 'Pilote endommagé ou manquant', 43: 'Arrêté par Windows (problème signalé)',
    45: 'Débranché', 47: 'Retiré en toute sécurité', 48: 'Pilote bloqué (incompatible)', 52: 'Signature du pilote non vérifiée'
  };
  const INFO = [21, 22, 45, 47];
  const GROUPS = [['DISPLAY', 'Carte graphique'], ['NET', 'Réseau'], ['MEDIA', 'Son'], ['BLUETOOTH', 'Bluetooth'], ['SYSTEM', 'Carte mère et processeur'], ['USB', 'USB'], ['HIDCLASS', 'Souris, clavier, manettes']];
  const SKIP = /wan miniport|virtual|loopback|teredo|hyper-v|wi-?fi direct|bluetooth device \((personal|rfcomm)|\bvpn\b|tap-windows|kernel debug/i;
  const MS = /^microsoft$/i;
  const HW = typeof module !== 'undefined' && module.exports ? require('./hardware.js') : root.ZL_HW;
  const age = d => { const t = Date.parse(d); return isNaN(t) ? null : Math.max(0, Math.round((Date.now() - t) / 864e5)); };
  const fmtDate = d => { const t = Date.parse(d); return isNaN(t) ? '–' : new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }); };
  /* Numéro NVIDIA habituel : 32.0.15.6094 → 560.94 */
  function nvVer(v) { const p = String(v || '').split('.'); if (p.length < 4) return ''; const s = (p[2] + p[3]).replace(/\D/g, '').slice(-5); return s.length === 5 ? s.slice(0, 3) + '.' + s.slice(3) : ''; }
  function vendor(s) { s = String(s || ''); return /nvidia/i.test(s) ? 'nvidia' : /amd|advanced micro|radeon|ati /i.test(s) ? 'amd' : /intel/i.test(s) ? 'intel' : ''; }
  const TOOLS = {
    nvidia: { name: 'Application NVIDIA', apps: ['%ProgramFiles%\\NVIDIA Corporation\\NVIDIA App\\CEF\\NVIDIA App.exe', '%ProgramFiles%\\NVIDIA Corporation\\NVIDIA GeForce Experience\\NVIDIA GeForce Experience.exe', '%ProgramFiles(x86)%\\NVIDIA Corporation\\NVIDIA GeForce Experience\\NVIDIA GeForce Experience.exe'], url: 'https://www.nvidia.com/fr-fr/software/nvidia-app/' },
    amd: { name: 'AMD Software : Adrenalin', apps: ['%ProgramFiles%\\AMD\\CNext\\CNext\\RadeonSoftware.exe'], url: 'https://www.amd.com/fr/support/download/drivers.html' },
    intel: { name: 'Intel Driver & Support Assistant', apps: ['%ProgramFiles%\\Intel\\Intel Graphics Software\\IntelGraphicsSoftware.exe', '%ProgramFiles%\\Intel\\Intel Arc Control\\ArcControl.exe'], url: 'https://www.intel.fr/content/www/fr/fr/support/detect.html' }
  };
  /* Périphériques en erreur : pannes d'abord, puis infos (désactivé, débranché). */
  function errors(scan) {
    const L = ((scan && scan.err) || []).filter(e => e && e.n).map(e => ({ n: e.n, c: e.c || '', e: e.e, t: CODES[e.e] || ('Erreur ' + e.e), info: INFO.indexOf(e.e) >= 0 }));
    return L.filter(e => !e.info).concat(L.filter(e => e.info));
  }
  /* Pilotes utiles au jeu, regroupés ; génériques de Windows retirés (dates de 2006 trompeuses). */
  function groups(scan) {
    const seen = new Set(), out = [];
    for (const [c, label] of GROUPS) {
      const L = [];
      for (const d of (scan && scan.drv) || []) {
        if (String(d.c).toUpperCase() !== c || !d.n) continue;
        if (c !== 'DISPLAY' && (MS.test(d.p || '') || SKIP.test(d.n))) continue;
        // carte mère : un même paquet de pilotes (fabricant + version) couvre des dizaines d'éléments
        const k = (c === 'SYSTEM' || c === 'USB' ? c + '|' + d.p + '|' + d.v : d.n + '|' + d.v).toLowerCase(); if (seen.has(k)) continue; seen.add(k);
        const a = age(d.d), gpu = c === 'DISPLAY', v = vendor(d.p + ' ' + d.n), sup = gpu ? HW.support(d.n) : ''; // même règle que l'analyse de l'accueil
        L.push({ n: d.n, v: d.v, nv: gpu && v === 'nvidia' ? nvVer(d.v) : '', d: d.d, date: fmtDate(d.d), age: a, p: d.p || '', gpu, vendor: v, sup, old: gpu && v && a !== null && sup !== 'old' && a > (sup === 'sec' ? 365 : 180) });
      }
      // Puce graphique intégrée à côté d'une vraie carte : elle ne sert pas aux jeux, son âge n'est pas un problème
      if (c === 'DISPLAY' && L.some(g => HW.dedicated(g.n))) { L.forEach(g => { if (!HW.dedicated(g.n)) { g.aux = true; g.old = false; } }); L.sort((a, b) => (a.aux ? 1 : 0) - (b.aux ? 1 : 0)); }
      if (L.length) out.push({ c, label, list: L.slice(0, 12) });
    }
    return out;
  }
  /* Pilotes proposés par Windows Update : carte graphique à part (jamais installée par ZeroLag),
     pilote plus ancien que celui en place et micrologiciel (BIOS, batterie…) décochés par défaut. */
  function offers(res, scan) {
    const inst = ((scan && scan.drv) || []).filter(d => d.n);
    const L = ((res && res.list) || []).map(u => {
      const mo = String(u.mo || '').toLowerCase(), mine = mo ? inst.find(d => d.n.toLowerCase() === mo || d.n.toLowerCase().indexOf(mo) >= 0 || mo.indexOf(d.n.toLowerCase()) >= 0) : null;
      const older = !!(mine && Date.parse(u.d) && Date.parse(mine.d) && Date.parse(u.d) < Date.parse(mine.d));
      return { id: u.id, t: u.t, c: String(u.c || '').toUpperCase(), m: u.m || '', mo: u.mo || '', d: u.d, date: fmtDate(u.d), sz: u.sz || 0, eula: !!u.eula, rb: u.rb > 0, older, cur: mine ? { v: mine.v, date: fmtDate(mine.d) } : null };
    });
    return { gpu: L.filter(u => u.c === 'DISPLAY'), list: L.filter(u => u.c !== 'DISPLAY').map(u => Object.assign(u, { fw: u.c === 'FIRMWARE' || /\bfirmware\b|\bbios\b/i.test(u.t), def: !u.older })).map(u => Object.assign(u, { def: u.def && !u.fw })) };
  }
  const WHY = { busy: 'Windows Update installe déjà quelque chose : réessayez quand il a fini.', eula: 'Licence non acceptée : pilote laissé de côté.', dl: 'Téléchargement impossible (connexion ou serveur de Windows Update).', inst: 'Installation refusée par Windows.', search: 'Windows Update ne répond pas.', boost: 'Le Boost a mis Windows Update en pause : arrêtez le Boost d’abord.', admin: 'Droits administrateur requis.' };
  const api = { CODES, errors, groups, offers, nvVer, vendor, TOOLS, WHY, age, fmtDate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ZL_DRIVERS = api;
})(typeof window !== 'undefined' ? window : globalThis);
