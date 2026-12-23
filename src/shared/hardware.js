/* ZeroLag Hub — reconnaissance du matériel (noms donnés par Windows). Sert à l'analyse, aux profils et aux conseils. */
(function (root) {
  'use strict';
  /* « Radeon (TM) RX 480 Graphics », « Intel(R) Arc(TM) A770 Graphics » : marques déposées retirées avant toute comparaison. */
  const norm = n => String(n || '').replace(/\((tm|r|c)\)/gi, ' ').replace(/\s+/g, ' ').trim();
  /* Carte graphique dédiée ? (Intel Arc A / B = cartes ; Arc 140V, Arc Graphics, Iris Xe, Radeon Graphics, 780M = puces intégrées) */
  const dedicated = n => { n = norm(n); return /nvidia|geforce|quadro/i.test(n) || /radeon (rx|pro|vii|r9|hd [5-7][5-9]\d\d)\b/i.test(n) || /radeon r[57] (?!graphics)(m)?[2-4]\d\d/i.test(n) || /\barc (pro )?[ab]\d{2,3}/i.test(n); };
  /* Planification GPU matérielle réellement proposée par le pilote : GeForce GTX 10 et suivantes, Radeon RX 7700 et suivantes, Arc B. */
  const hags = n => { n = norm(n); return /\brtx\b|gtx 1[06]\d\d|\brx (7[7-9]\d\d|9\d{3})|\barc (pro )?b\d{2,3}/i.test(n); };
  /* Pilotes : 'old' = plus aucun nouveau pilote, 'sec' = correctifs de sécurité seulement, '' = suivi normal. */
  function support(n) {
    n = norm(n);
    if (/\b(gt|gtx|gts)\s?([4-7]\d\d|8\d\dm)|geforce [2-9]\d\dm|quadro [k46]|radeon (hd|r[579])\b/i.test(n)) return 'old';
    if (/\bgtx\s?(9\d\d|10\d\d)|\bgt\s?10\d\d|\bmx[1-3]\d\d|\btitan (x|v)|quadro [mp]\d|\brx (4|5)\d\d\b|\brx vega|radeon vii/i.test(n)) return 'sec';
    return '';
  }
  /* Vitesse vendue, lue dans la référence des barrettes (G.Skill F4-3600…, Corsair …3200C16, Kingston KF432…, HyperX HX432…, Crucial BL16G32C…).
   * Seulement une vraie vitesse du commerce pour ce type de mémoire : « CT8G4DFS8266 » (Crucial 2666) ou « M378A5244 » (Samsung) ne sont pas des vitesses. */
  const SPD = { 26: [2400, 2666, 2800, 2933, 3000, 3200, 3300, 3333, 3400, 3466, 3600, 3733, 3800, 3866, 4000, 4133, 4200, 4266, 4400, 4500, 4600, 4800, 5000, 5066, 5133, 5333], 34: [4800, 5200, 5600, 5800, 6000, 6200, 6400, 6600, 6800, 7000, 7200, 7400, 7600, 7800, 8000, 8200, 8400, 8600, 8800] };
  const SERIE = /^(CT\d|M3|M4|HMA|HMC|MTA|\d{1,2}[AK]TF)/i; // barrettes de série : vendues à leur vitesse de base
  const ramSerie = parts => { const L = [].concat(parts || []).filter(Boolean); return L.length > 0 && L.every(p => SERIE.test(String(p).trim())); };
  function ramRated(parts, type) {
    const ok = SPD[type] || (type ? [] : SPD[26].concat(SPD[34]));
    return Math.max(0, ...[].concat(parts || []).map(pn => {
      pn = String(pn || '').toUpperCase().trim();
      if (SERIE.test(pn)) return 0;
      let m = pn.match(/^(?:KF|HX)\d(\d{2})C/) || pn.match(/^BL\d+G(\d{2})C/), v = m ? Number(m[1]) * 100 : 0;
      if (!v) { m = pn.match(/(?:^|[^0-9])(\d{4})(?:[^0-9]|$)/g) || []; v = m.map(x => Number(x.replace(/\D/g, ''))).find(x => ok.includes(x)) || 0; }
      if (v === 2600 || v === 2900) v += v === 2600 ? 66 : 33;
      return ok.includes(v) ? v : 0;
    }));
  }
  /* Intel à deux sortes de cœurs : moins de threads que deux par cœur (i5-12400 : 6 / 12, un seul type), ou Core Ultra. */
  const hybrid = (cpu, cores, threads) => { cpu = norm(cpu); return /intel/i.test(cpu) && (/core ultra/i.test(cpu) || (threads > cores && threads < 2 * cores)); };
  /* Place libre : ce qui compte est la place réelle, pas seulement le pourcentage (10 % de 4 To = 370 Go). */
  const GB = 1073741824;
  function space(v, games) {
    const pc = v.size ? v.free / v.size : 1, f = v.free;
    if (v.sys ? f < 15 * GB || (pc < 0.12 && f < 60 * GB) : f < 5 * GB || (pc < 0.05 && f < 40 * GB)) return 'low';
    return games && (f < 30 * GB || (pc < 0.1 && f < 60 * GB)) ? 'games' : '';
  }
  /* Ce qui sert à un lecteur selon son type et son format (interface et moteur).
   * opt : trim (SSD), defrag (disque dur), auto (type inconnu : RAID, disque virtuel ; Windows choisit), vide si le format ne le permet pas.
   * check : scan (NTFS, sans l'arrêter), read (FAT32 / exFAT, lecture seule), vide (ReFS se vérifie seul). fix : Windows a trouvé une erreur à réparer. */
  function diskOps(v) {
    const fs = String(v.fs || '').toUpperCase(), op = String(v.op || ''), fat = /^(EX)?FAT/.test(fs), ntfs = fs === 'NTFS';
    if (!v.size || !fs || fs === 'RAW') return { locked: true, kind: 'Lecteur', opt: '', check: '', fix: false };
    const ssd = v.media === 'SSD', hdd = v.media === 'HDD', bad = !!v.ph && v.ph !== 'Healthy' && v.ph !== 'Unknown', fix = (ntfs || fat) && /fix|repair/i.test(op); // disque en panne ou à réparer : pas d'optimisation
    return { locked: false, bad, ssd, hdd, ext: v.bus === 'USB', kind: ssd ? 'SSD' : hdd ? 'Disque dur' : 'Disque', // defrag.exe ne traite pas exFAT
      opt: bad || fix ? '' : ssd ? 'trim' : fs === 'EXFAT' ? '' : hdd ? 'defrag' : 'auto', check: ntfs ? 'scan' : fat ? 'read' : '', fix };
  }
  /* Mémoire vive presque pleine au moment de l'analyse. */
  const ramFull = (ram, free) => !!ram && !!free && (free < 1.5 * GB || (free < 3 * GB && free < ram * 0.15));
  const win11 = build => !Number(build) || Number(build) >= 22000;
  /* Définition et fréquence de chaque écran. mons : écrans branchés (nom, taille) ; disp : écrans allumés, avec leur nom (Electron) ; modes : dernières fréquences exactes notées par Windows.
   * Associés par leur nom, jamais par leur ordre : les deux listes n'ont pas le même. Rien n'est deviné ; un écran branché mais éteint est dit « off ». */
  const RATES = new Set([60, 75, 100, 120, 144, 160, 165, 170, 175, 180, 200, 240, 260, 280, 300, 320, 360, 390, 400, 480, 500, 520, 540, 600]);
  const WIDE = [1280, 1360, 1366, 1440, 1536, 1600, 1680, 1920, 2048, 2160, 2256, 2400, 2560, 2736, 2880, 3000, 3072, 3200, 3440, 3840, 5120, 7680], HIGH = [720, 768, 800, 864, 900, 960, 1024, 1050, 1080, 1200, 1280, 1440, 1504, 1536, 1600, 1620, 1800, 1824, 1920, 2000, 2160, 2560, 2880, 3840, 4320];
  const snap = (v, l) => { v = Math.round(v) || 0; const x = l.find(n => Math.abs(n - v) <= 2); return x || v; }; // l'échelle de Windows (125, 150 %) arrondit au point près
  function screens(mons, disp, modes, out) {
    const A = x => [].concat(x || []).filter(Boolean), key = n => norm(n).toLowerCase(), M = A(modes).filter(m => m.w);
    const fit = d => { if (!d || !d.w) return {}; const w = snap(d.w, WIDE.concat(HIGH)), h = snap(d.h, HIGH.concat(WIDE)); let hz = Math.round(d.hz) || 0; const m = M.find(x => x.w === w && x.h === h && Math.abs(x.hz - hz) <= 1); if (m) hz = m.hz; if (!RATES.has(hz) && RATES.has(hz + 1)) hz++; return { w, h, hz }; }; // 359,98 Hz est annoncé 359
    const L = A(mons).map(m => ({ name: m.name || '', inch: m.inch || 0 })), D = A(disp).filter(d => d.w).map(d => ({ d, name: key(d.name) }));
    if (!L.length) return (D.length ? D.map(x => Object.assign({ name: x.d.name || '', inch: 0 }, fit(x.d))) : M.length ? M.map(m => Object.assign({ name: '', inch: 0 }, fit(m))) : out && out.w ? [Object.assign({ name: '', inch: 0 }, fit(out))] : []);
    if (!D.length) return L.map(m => (L.length === 1 ? Object.assign(m, fit(M[0] || out)) : m));
    for (const m of L) { const i = m.name ? D.findIndex(x => x.name && x.name === key(m.name)) : -1; if (i >= 0) { Object.assign(m, fit(D[i].d)); D.splice(i, 1); } }
    const left = L.filter(m => !m.w); if (left.length === 1 && D.length === 1) Object.assign(left[0], fit(D[0].d)); else if (!D.length) left.forEach(m => { m.off = true; });
    return L;
  }
  const api = { screens, norm, dedicated, hags, support, ramRated, ramSerie, hybrid, space, diskOps, ramFull, win11 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ZL_HW = api;
})(typeof window !== 'undefined' ? window : this);
