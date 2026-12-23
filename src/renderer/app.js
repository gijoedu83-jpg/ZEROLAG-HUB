/* ZeroLag Hub — interface. Toute action système passe par api() (pont Electron, ou simulation dans un navigateur). */
(function () {
  'use strict';
  const C = window.ZL_CATALOG, TIPS = window.ZL_TIPS || { find: () => null, tipsFor: () => [], forReport: () => [] }, DRV = window.ZL_DRIVERS, HW = window.ZL_HW, NET = window.ZL_NET, TR = window.ZL_TREND, CARD = window.ZL_CARD;
  const $ = s => document.querySelector(s);
  const esc = s => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const api = (m, ...a) => (window.zlBridge ? window.zlBridge.call(m, ...a) : window.zlMock.api[m](...a));
  /* Typographie : espaces insécables dans « … » et avant : ; ? ! % (un guillemet ou un « : » ne se retrouve plus seul en début de ligne). Textes seulement, jamais les attributs. */
  const nb = h => String(h).replace(/>[^<]+/g, x => x.replace(/« /g, '«\u00a0').replace(/ (?=[»:;?!%](?:[\s.,)»]|$))/g, '\u00a0'));
  const fold = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const GB = 1024 ** 3, MB = 1024 ** 2;
  const fmtB = n => !n ? '0' : n >= GB * 1000 ? (n / GB / 1024).toFixed(1).replace('.', ',') + ' To' : n >= GB ? (n / GB).toFixed(1).replace('.', ',') + ' Go' : n >= MB ? Math.round(n / MB) + ' Mo' : Math.max(1, Math.round(n / 1024)) + ' Ko';

  const IC = {
    gauge: '<path d="M4 17a8.5 8.5 0 1 1 16 0M12 15l4-5"/><circle cx="12" cy="15" r="1.4"/>', temp: '<path d="M10 13.5V5a2 2 0 1 1 4 0v8.5a4 4 0 1 1-4 0ZM12 9v7"/>',
    down: '<path d="M6 9l6 6 6-6"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>', eyeoff: '<path d="M4 4l16 16"/><path d="M9.6 5.4A10 10 0 0 1 12 5.1c5 0 8.4 4.1 9.5 6.9a13 13 0 0 1-2.7 3.9M6.2 7.1A13.4 13.4 0 0 0 2.5 12c1.1 2.8 4.5 6.9 9.5 6.9a9.7 9.7 0 0 0 4-.9"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>', dl: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', restart: '<path d="M4.6 15A8 8 0 1 0 6 6.3"/><path d="M4 3v4.5h4.5"/>', ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    up: '<path d="M6 15l6-6 6 6"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', fall: '<path d="M3 7l7 7 4-4 7 7M21 11v6h-6"/>', undo: '<path d="M4 9h11a5 5 0 0 1 0 10H9M4 9l4-4M4 9l4 4"/>', scale: '<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>',
    gpu: '<rect x="2" y="6" width="20" height="11" rx="2"/><circle cx="9" cy="11.5" r="3"/><path d="M15 9.5h4M15 13.5h4M5 17v3M2 6V4"/>',
    ram: '<rect x="2" y="7" width="20" height="9" rx="1.5"/><path d="M6 10v3M10 10v3M14 10v3M18 10v3M5 16v2M9 16v2M15 16v2M19 16v2"/>',
    board: '<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="7" y="7" width="6" height="6" rx="1"/><path d="M16 7h2M16 10h2M7 16h10M3 9H1M3 15H1"/>',
    screen: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
    win: '<path d="M3 5.5l7.5-1v7H3zM12.5 4.2L21 3v8.5h-8.5zM3 12.5h7.5v7L3 18.5zM12.5 12.5H21V21l-8.5-1.2z"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    bin: '<path d="M3 6h18M8 6V4h8v2M5 6l1.5 15h11L19 6"/>', update: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5"/>', image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    disk: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>', reg: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4z"/><path d="M16.5 14v6M13.5 17h6"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>', wrench: '<path d="M14.5 6.5a4 4 0 0 0 5 5L13 18a2.1 2.1 0 0 1-3-3z"/><path d="M14.5 6.5L17 4l3 3-2.5 2.5"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5"/>', save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    plug: '<path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    sort: '<path d="M8 5v14M8 19l-3-3M8 19l3-3M16 19V5M16 5l-3 3M16 5l3 3"/>', left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    play: '<path d="M7 4l13 8-13 8z"/>', bolt: '<path d="M13.5 2L5 13.5h6L9.5 22 19 9.5h-6.2z"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', folder: '<path d="M3 6h6l2 2h10v11H3z"/>'
  };
  Object.assign(IC, {
    n_accueil: '<path d="M4 11.2 12 4.5l8 6.7"/><path d="M6 9.8V19h4.2v-4.6h3.6V19H18V9.8"/>',
    n_jeux: '<path d="M7.6 7.5h8.8c2.5 0 3.9 1.9 4.3 4.6l.5 3.4c.3 2-2 3-3.300 1.5L16 14.800H8L6.100 17c-1.300 1.500-3.600.500-3.300-1.500l.500-3.400c.400-2.700 1.800-4.600 4.300-4.600z"/><path d="M8.200 9.800v2.800M6.800 11.200h2.800M15.300 10.300h.01M17.300 12.100h.01"/>',
    n_optim: '<path d="M4 7h7M15.500 7H20M4 12h2.500M11 12h9M4 17h9M17.500 17H20"/><circle cx="13.200" cy="7" r="2.200"/><circle cx="8.700" cy="12" r="2.200"/><circle cx="15.200" cy="17" r="2.200"/>',
    n_entretien: '<path d="M14.700 6.300a4.300 4.300 0 0 0-5.600 5.500L4 16.900 7.100 20l5.100-5.100a4.300 4.300 0 0 0 5.500-5.600l-2.700 2.700-2.700-.700-.700-2.700z"/>',
    n_pc: '<rect x="3.500" y="4.500" width="17" height="11.500" rx="2"/><path d="M9 20h6M12 16v4M7 11.500l2.500-2.600 2.200 2 3-3.300"/>'
  });
  /* Pictogrammes des pages : un dessin par sens (même trait que ceux du panneau de gauche). */
  Object.assign(IC, {
    pad: IC.n_jeux, sliders: IC.n_optim, wrench: IC.n_entretien,
    layers: '<path d="M12 3.500 21 8.500l-9 5-9-5z"/><path d="M3.500 13.200l8.500 4.700 8.500-4.700"/>',
    power: '<path d="M12 3v8.500"/><path d="M6.900 6.700a7.700 7.700 0 1 0 10.200 0"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c.8-4 3.800-6 7.500-6s6.700 2 7.500 6"/>',
    cloud: '<path d="M7 18.500a4.500 4.500 0 0 1-.6-9 6 6 0 0 1 11.500 1.200 4 4 0 0 1-.4 7.800z"/>',
    pause: '<circle cx="12" cy="12" r="9"/><path d="M9.700 8.800v6.400M14.300 8.800v6.400"/>',
    undo: '<path d="M8.500 13.500L4 9l4.500-4.500"/><path d="M4 9h10.200a5.500 5.500 0 0 1 0 11H10"/>',
    history: '<path d="M3.700 12.500a8.400 8.400 0 1 0 2.500-6.600"/><path d="M3.500 4v4.500H8M12 7.800V12.300l3 1.900"/>',
    alert: '<path d="M12 4 2.800 19.500h18.400z"/><path d="M12 10v4.300M12 16.900h.01"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h4"/>',
    docbug: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M12 11v3.800M12 17.500h.01"/>',
    cube: '<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z"/><path d="M4 7.500l8 4.500 8-4.500M12 12v9"/>',
    share: '<circle cx="6" cy="12" r="2.600"/><circle cx="17.500" cy="6" r="2.600"/><circle cx="17.500" cy="18" r="2.600"/><path d="M8.400 10.800l6.800-3.500M8.400 13.200l6.800 3.500"/>',
    taskbar: '<rect x="2.500" y="4" width="19" height="16" rx="2"/><path d="M2.500 15.500h19M6 17.800h2M10.500 17.800h2"/>',
    sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>', swap: '<path d="M4 8.500h15.500L16 5M20 15.500H4.500L8 19"/>',
    spark: '<path d="M10.500 4l1.900 5.600L18 11.500l-5.600 1.900-1.900 5.600-1.900-5.600L3 11.500l5.600-1.900z"/><path d="M19 16v4M17 18h4M18.500 3.500v3M17 5h3"/>',
    mouse: '<rect x="6.500" y="3" width="11" height="18" rx="5.500"/><path d="M12 7v3.500"/>',
    printer: '<path d="M7 8V3.500h10V8M7 17H4V9.500A1.500 1.500 0 0 1 5.500 8h13A1.500 1.500 0 0 1 20 9.500V17h-3"/><path d="M7 14h10v6.500H7z"/>',
    bt: '<path d="M7 7.500l10 9-5 4.500V3l5 4.500-10 9"/>',
    battery: '<rect x="2.500" y="7.500" width="16" height="9" rx="2"/><path d="M21.500 10.500v3M6 10.500v3M9.500 10.500v3"/>',
    appx: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 8.500h18M9.700 12l4.600 4.600M14.300 12l-4.600 4.600"/>',
    wifi: '<path d="M2.500 9a14 14 0 0 1 19 0M5.700 12.600a9.200 9.200 0 0 1 12.600 0M8.900 16.100a4.500 4.500 0 0 1 6.200 0"/><circle cx="12" cy="19.300" r="1"/>',
    net: '<rect x="8.500" y="3" width="7" height="5.500" rx="1"/><rect x="2.500" y="15.500" width="7" height="5.500" rx="1"/><rect x="14.500" y="15.500" width="7" height="5.500" rx="1"/><path d="M12 8.500V12M6 15.500V12h12v3.500"/>',
    keyb: '<rect x="2.500" y="6" width="19" height="12" rx="2"/><path d="M6.500 10h.01M10 10h.01M14 10h.01M17.500 10h.01M8 14h8"/>',
    bulb: '<path d="M9.500 18h5M10.500 21h3"/><path d="M8.700 14.800a6.200 6.200 0 1 1 6.600 0c-.5.300-.8.800-.8 1.400H9.500c0-.6-.3-1.100-.8-1.400z"/>'
  });
  const icon = n => '<svg viewBox="0 0 24 24">' + (IC[n] || IC.gear) + '</svg>';

  const S = { upd: {}, tab: 'accueil', sub: 'accueil', info: {}, states: {}, pending: {}, svc: null, hw: null, sys: null, startup: null, apps: null, games: null, gst: {},
    scans: {}, results: {}, history: [], boost: null, boostCfg: null, settings: {}, search: '', busy: {}, icons: {} };

  /* ---------- outils ---------- */
  function toast(msg, sub, kind) {
    const t = document.createElement('div');
    t.className = 'toast' + (kind ? ' ' + kind : '');
    t.innerHTML = nb('<span>' + esc(msg) + '</span>' + (sub ? '<small>' + esc(sub) + '</small>' : ''));
    $('#toasts').appendChild(t);
    setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 320); }, Math.max(kind === 'bad' ? 6000 : 4200, Math.min(11000, 2000 + 55 * (String(msg).length + String(sub || '').length)))); // long texte : affiché le temps de le lire
  }
  /* Clavier : l'élément choisi le reste quand la page est redessinée ; une fenêtre prend la main, puis la rend. */
  const fKey = e => e.tagName + [...e.attributes].filter(a => /^(data-|id$)/.test(a.name)).map(a => a.name + '=' + a.value).join('|');
  const fMark = (e, root) => { if (!e || !root.contains(e) || e === root) return null; const k = fKey(e), l = [...root.querySelectorAll(e.tagName)]; return { k, tag: e.tagName, n: l.filter(x => fKey(x) === k).indexOf(e), i: l.indexOf(e), len: l.length }; };
  const fBack = (f, root) => { if (!f) return; const l = [...root.querySelectorAll(f.tag)], e = l.filter(x => fKey(x) === f.k)[f.n] || (l.length === f.len ? l[f.i] : null); if (e) e.focus({ preventScroll: true }); };
  /* Interrupteurs : nom et état lus par les lecteurs d'écran, pris dans le texte de leur ligne. */
  const first = e => { const n = e && [...e.childNodes].find(x => x.nodeType === 3 && x.data.trim()); return n ? n.data.trim() : e ? e.textContent.trim() : ''; };
  function names(root) {
    for (const b of root.querySelectorAll('.sw')) {
      b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', b.classList.contains('on')); if (b.hasAttribute('aria-label')) continue;
      const l = b.closest('label[title]'), g = b.closest('.game'), r = b.closest('.row, .opt, label'), w = l ? l.title.split(' : ')[0] : r ? first(r.querySelector('.row-t') || r.querySelector('h4') || r.querySelector('span') || r) : '', c = !g && r && b.closest('.card'), t = c && r.classList.contains('opt') ? first(c.querySelector('h4')) : g ? first(g.querySelector('h4')) : '';
      if (w) b.setAttribute('aria-label', w + (t ? ', ' + t : ''));
    }
  }
  function modal(title, body, buttons, cls) {
    return new Promise(res => {
      const m = $('#modal'), app = $('#app');
      if (m.cancel) m.cancel(); // une autre fenêtre était ouverte : elle compte comme fermée
      const from = document.activeElement, mark = fMark(from, app);
      m.innerHTML = nb('<div class="dlg' + (cls ? ' ' + cls : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(title) + '" tabindex="-1"><div class="dlg-h">' + esc(title) + '</div><div class="dlg-b">' + body + '</div><div class="dlg-f">' +
        buttons.map((b, i) => '<button class="btn ' + (b.cls || '') + '" data-i="' + i + '">' + b.label + '</button>').join('') + '</div></div>');
      names(m); m.hidden = false; app.inert = true; m.firstElementChild.focus({ preventScroll: true }); // le clavier reste dans la fenêtre
      const done = v => { m.hidden = true; m.innerHTML = ''; m.cancel = null; app.inert = false; if (mark && !(from.closest && from.closest('#searchBox'))) { if (from.isConnected) from.focus({ preventScroll: true }); else fBack(mark, app); } res(v); };
      m.cancel = () => done(null); // touche Échap
      m.onclick = e => {
        const b = e.target.closest('[data-i]'), mv = e.target.closest('[data-mv]');
        if (mv) { done(mv.dataset.mv); return; } // choix dans le corps de la fenêtre (ex. jeu d'un emplacement)
        if (!b && e.target.closest('[data-act="anIgn"]')) return; // Ignorer / Rétablir : la fenêtre reste ouverte
        if (!b && e.target.closest('[data-go],[data-run],[data-act]')) { if (m.querySelector('.dlg.an') && e.target.closest('[data-go]')) S.fromAn = true; done(null); return; } // action d'une ligne : fermer puis laisser agir
        if (b) { const def = buttons[+b.dataset.i]; done(def.value === undefined ? +b.dataset.i : (typeof def.value === 'function' ? def.value(m) : def.value)); }
        else if (e.target === m) done(null);
      };
    });
  }
  const confirmDlg = (title, text, ok) => modal(title, '<p>' + esc(text) + '</p>', [{ label: 'Annuler', value: false, cls: 'ghost' }, { label: ok || 'Continuer', value: true, cls: 'pri' }]);
  const errTxt = e => String((e && e.message) || e || '').replace(/^Error invoking remote method '[^']*': (Error: )?/, '');
  // Filet de sécurité : une action refusée par Windows s'affiche toujours (avant : aucun retour à l'écran)
  addEventListener('unhandledrejection', e => { const m = errTxt(e.reason); if (m) toast('Action impossible', m, 'bad'); });
  const needAdmin = () => toast('Droits administrateur requis', 'Cliquez sur « Relancer en admin » en bas, à côté de la version.', 'warn');

  const eff = id => (id in S.pending ? S.pending[id] : S.states[id]);
  const isOn = (t, v) => (t.kind === 'choice' ? v > (t.def || 0) : v === true);
  const valOk = v => v !== undefined && !(v && v.err);

  /* ---------- en-tête et navigation ---------- */
  function renderChrome() { // morph : boutons gardés, jamais recréés ; sinon un clic tombé pendant un rafraîchissement était perdu
    morph($('#mainNav'), C.TABS.filter(t => !t.gear).map(t => '<button data-tab="' + t.id + '" class="' + (S.tab === t.id && !S.search ? 'on' : '') + '">' + icon('n_' + t.id) + '<span>' + esc(t.label) + '</span></button>').join(''));
    const tab = C.TABS.find(t => t.id === S.tab);
    document.body.dataset.tab = S.tab;
    morph($('#subNav'), S.search ? '<button class="on">Résultats</button>' : tab.subs.length < 2 ? '' : tab.subs.map(s => {
      let n = '';
      // Compteur = réglages conseillés qui restent à faire (rien quand tout est fait).
      if (S.tab === 'optim') { const c = recoList().filter(x => pageOf(x.t.sub) === s.id).length; if (c) n = '<span class="count reco" title="' + c + ' réglage' + (c > 1 ? 's' : '') + ' conseillé' + (c > 1 ? 's' : '') + ' à faire">' + c + '</span>'; }
      if (s.id === 'rapports' && sessNew()) n = '<span class="count" title="Nouveau rapport">' + sessNew() + '</span>';
      return '<button data-sub="' + s.id + '" class="' + (S.sub === s.id ? 'on' : '') + '">' + esc(s.label) + n + '</button>';
    }).join(''));
    const g = C.TABS.find(t => t.gear); morph($('#topRight'), '<button class="gear' + (S.tab === g.id && !S.search ? ' on' : '') + '" data-tab="' + g.id + '" title="Réglages de l’app, historique et restauration" aria-label="Réglages de l’app, historique et restauration">' + icon('gear') + '<span>Réglages</span></button>');
    document.body.classList.toggle('nosub', !$('#subNav').innerHTML);
    const tr = [];
    tr.push(S.info.admin ? '<span class="chip-admin ok">' + icon('shield') + 'Administrateur</span>' : '<button class="chip-admin no" data-act="relaunch">' + icon('lock') + 'Relancer en admin</button>');
    morph($('#adminChip'), tr.join('')); // statut administrateur : barre du bas
    renderBottom();
  }
  function renderBottom() {
    const n = Object.keys(S.pending).length;
    const vv = S.info.version || '0.3.0', beta = /^0\./.test(vv);
    const u = S.upd, us = u.status, ve = $('#ver');
    // Rond = étape (pastille colorée quand il y a quelque chose à faire, anneau qui se remplit au téléchargement) ; texte = ce que fait le clic
    const cur = 'v' + vv, nv = 'v' + (u.version || ''), dev = u.dev || (S.info.mock && !us);
    const [ic, l1, l2, cl, tip] = dev ? ['refresh', 'Version', cur, '', 'Mises à jour : version installée seulement']
      : us === 'checking' ? ['refresh', 'Recherche…', cur, 'busy', 'Recherche d’une mise à jour en cours']
      : us === 'available' ? [u.portable ? 'ext' : 'dl', nv + ' disponible', u.portable ? 'Ouvrir la page' : 'Télécharger', 'new', u.portable ? 'Version portable : ouvre la page de la version ' + u.version + ' pour télécharger le nouveau zip' : 'Télécharger la version ' + u.version + ' (vous avez la ' + vv + '). Rien ne s’installe sans votre accord']
      : us === 'downloading' ? ['', 'Téléchargement', nv, 'prog', 'Téléchargement de la version ' + u.version + ' : ' + (u.percent || 0) + ' %']
      : us === 'ready' ? ['restart', nv + ' prête', 'Installer', 'new rdy', 'Redémarrer ZeroLag Hub et installer la version ' + u.version]
      : us === 'latest' ? ['ok', 'À jour', cur, 'ok', 'Vous avez la dernière version. Cliquer pour vérifier à nouveau']
      : us === 'error' ? ['refresh', 'Réessayer', cur, 'err', (u.msg || 'Recherche impossible.') + ' Cliquer pour réessayer'] : ['refresh', 'Vérifier', cur, '', 'Version ' + vv + ' installée. Cliquer pour rechercher une mise à jour'];
    ve.className = 'ver' + (cl ? ' ' + cl.split(' ').map(x => 'v-' + x).join(' ') : ''); ve.title = tip; ve.setAttribute('aria-label', tip); ve.disabled = us === 'checking' || us === 'downloading';
    const vh = '<span class="ver-r"' + (us === 'downloading' ? ' style="--p:' + (u.percent || 0) + '"' : '') + '>' + (us === 'downloading' ? '<b>' + (u.percent || 0) + '</b>' : icon(ic)) + '</span><span class="ver-t"><small>' + esc(l1) + '</small><b>' + esc(l2) + '</b></span>';
    if (ve._h !== vh) { ve._h = vh; ve.innerHTML = vh; } // redessiné seulement s'il change : l'animation ne repart pas à chaque rafraîchissement
    const profName = () => { const a = presetActive(); return a === 'custom' ? 'Personnalisé' : (C.PRESETS.find(p => p.id === a) || {}).label || 'Personnalisé'; };
    const cta = $('#cta');
    cta.className = 'cta' + (n ? ' apply' : S.burning ? ' burn' : S.boost ? ' live' : ' idle');
    $('#ctaText').textContent = n ? 'APPLIQUER (' + n + ')' : S.boost && !S.burning ? 'ARRÊTER' : 'BOOST';
    $('#ctaSub').textContent = S.boost && !S.burning ? 'LE BOOST' : 'MANUEL'; $('#ctaSub').hidden = !!n; $('#cta').title = n || S.boost ? '' : 'Activer le Boost maintenant, sans attendre le lancement d’un jeu';
    /* Barre du bas : ce qui va se passer au lancement d'un jeu (profil et carte graphique, déjà sur l'accueil et qui ne changent pas, n'y sont plus). */
    const pl = (k, w) => k + ' ' + w + (k > 1 ? 's' : ''), auto = !!(S.settings && S.settings.autoBoost), fpsOn = !!(S.boostCfg && S.boostCfg.ov === true), rb = Object.keys(S.pending).filter(id => (C.byId(id) || {}).reboot).length;
    const ng = watchedGames().length, bg = S.boost && (S.boost.cfgGame || S.boost.game), nc = S.boost && S.boost.closed ? S.boost.closed.length : 0;
    const [k, t, d] = n ? ['wait', pl(n, 'modification') + ' en attente', 'Rien ne change avant « Appliquer »' + (rb ? ' · ' + rb + ' avec redémarrage' : '')]
      : S.boost ? ['on', 'Boost actif' + (bg ? ' : ' + gameLabel(bg) : ''), 'Depuis ' + new Date(S.boost.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + (nc ? ' · ' + nc + (nc > 1 ? ' applications fermées' : ' application fermée') : '') + ' · tout est rétabli à l’arrêt']
      : [auto ? 'on' : 'off', 'Boost auto ' + (auto ? 'activé' : 'désactivé'), (!auto ? 'Appuyez sur Boost avant de jouer' : ng ? ng + (ng > 1 ? ' jeux surveillés' : ' jeu surveillé') : 'Au lancement d’un jeu') + ' · compteur FPS ' + (fpsOn ? 'activé' : 'coupé')];
    const se = $('#status'); se.className = 'status ' + k; if (n) delete se.dataset.go; else se.dataset.go = 'jeux:boost'; se.title = n ? '' : 'Ouvrir la page Boost';
    morph(se, '<b>' + esc(t) + '</b><span>' + esc(d) + '</span>');
  }
  const shortGpu = () => { const g = S.sys && S.sys.gpus && S.sys.gpus.find(x => /nvidia|amd|radeon|arc/i.test(x.name)) || (S.sys && S.sys.gpus && S.sys.gpus[0]); return g ? g.name.replace(/NVIDIA |GeForce |AMD |\(R\)|\(TM\)/g, '').trim() : ''; };

  /* Fait défiler la page seulement : scrollIntoView décale aussi toute la fenêtre (en-tête coupé). */
  function intoView(e) { const v = $('#view'), r = e.getBoundingClientRect(), b = v.getBoundingClientRect(); v.scrollTop += r.top - b.top - Math.max(14, (b.height - r.height) / 2); }
  const isSec = id => C.SECS.some(x => x.id === id), pageOf = id => (isSec(id) ? 'windows' : id), tabOf = id => (C.TABS.find(t => t.subs.some(x => x.id === pageOf(id))) || C.TABS[0]).id;
  const toSec = (id, slide) => { // position recalculée à chaque image : une actualisation des mesures n'arrête pas le défilement
    const v = $('#view'); v.classList.remove('fade'); const y0 = v.scrollTop, t0 = performance.now(), ms = slide && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 260 : 0;
    const step = () => { const e = document.getElementById('sec-' + id); if (!e || S.sub !== 'windows') return; const k = ms ? Math.min(1, (performance.now() - t0) / ms) : 1, y = v.scrollTop + e.getBoundingClientRect().top - v.getBoundingClientRect().top - 14; v.scrollTop = y0 + (y - y0) * (1 - Math.pow(1 - k, 3)); if (k < 1) return requestAnimationFrame(step); e.classList.add('flash'); setTimeout(() => e.classList.remove('flash'), 1200); };
    step(); };
  function go(tab, sub) {
    if (sub && isSec(sub)) { if (S.sub === 'windows' && !S.search) { leaveSearch(); closeSearch(); return toSec(sub, true); } setTimeout(() => toSec(sub), 60); }
    const T = C.TABS.find(t => t.id === tab); S.sub = pageOf(sub || (T ? T.subs[0].id : tab)); S.tab = tabOf(S.sub); S.search = ''; $('#search').value = ''; leaveSearch(); closeSearch();
    render(true); loadFor();
  }

  /* ---------- vues ---------- */
  /* Mise à jour en place : seuls les textes et attributs qui changent sont modifiés, les éléments restent les mêmes
   * (les barres glissent grâce à leur transition au lieu de sauter, sans clignotement ni perte du survol). */
  function morph(el, html) { const t = document.createElement('template'); t.innerHTML = html; names(t.content); morphKids(el, t.content); }
  function morphKids(a, b) {
    const ac = a.childNodes, bc = [...b.childNodes];
    if (ac.length !== bc.length) { a.replaceChildren(...bc); return; }
    bc.forEach((y, i) => morphNode(ac[i], y));
  }
  function morphNode(x, y) {
    if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { x.replaceWith(y); return; }
    if (x.nodeType === 3 || x.nodeType === 8) { if (x.data !== y.data) x.data = y.data; return; }
    if (x.nodeType !== 1) return;
    for (const at of [...x.attributes]) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
    for (const at of y.attributes) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
    morphKids(x, y);
  }
  function render(anim, soft) {
    renderChrome();
    const v = $('#view');
    let h;
    if (S.search) h = vSearch();
    else h = ({ accueil: vHome, windows: vOptim, demarrage: vStartup, services: vServices, detectees: vApps, jeux: vGames, boost: vBoost, surcouche: vBoost, rapports: vBoost,
      nettoyage: vMaint, disques: vMaint, reparation: vMaint, pilotes: vDrivers, moniteur: vMonitor, infos: vSys, historique: vHistory, reglages: vSettings })[S.sub]();
    if (S.tab === 'accueil') S.fromAn = false;
    else if (S.fromAn && !S.search) h = '<button class="an-back" data-act="backAn">' + icon('left') + 'Retour à l’analyse</button>' + h;
    h = nb(h);
    const y = v.scrollTop;
    if (soft) { morph(v, h); return; } // mise à jour en place (mesures en direct) : barres animées, survol et défilement conservés
    const foc = anim ? null : fMark(document.activeElement, v); v.innerHTML = h; names(v); fBack(foc, v); { const i = document.activeElement; if (i && i.id === 'unQ') i.setSelectionRange(i.value.length, i.value.length); }
    v.style.setProperty('--t', anim ? '0ms' : '-' + Math.round(performance.now() - (S.inAt || 0)) + 'ms');
    if (anim) { const o = C.TABS.flatMap(t => t.subs.map(x => x.id)), a = o.indexOf(S.inSub), b = o.indexOf(S.sub), g = a < 0 || a === b ? 0 : b > a ? 1 : -1, sm = S.inTab === S.tab; v.style.setProperty('--dx', (sm ? g * 28 : 0) + 'px'); v.style.setProperty('--dy', (sm && g ? 0 : g ? g * 18 : 12) + 'px'); S.inSub = S.sub; S.inTab = S.tab; }
    if (anim) { S.inAt = performance.now(); v.classList.remove('fade'); void v.offsetWidth; v.classList.add('fade'); v.scrollTop = 0; clearTimeout(S.inT); S.inT = setTimeout(() => v.classList.remove('fade'), 520); } else v.scrollTop = y;
    if (S.sub === 'jeux' || S.tab === 'accueil') loadIcons();
  }

  function presetActive() { // du plus strict au plus léger : sur un portable, Compétitif contient aussi tout Équilibré
    for (const p of C.PRESETS.slice().reverse()) { const pv = adapt(p).values; if (Object.keys(pv).every(id => { const t = C.byId(id), v = eff(id); return !valOk(S.states[id]) || (t.kind === 'choice' ? v === pv[id] : !!v === pv[id]); })) return p.id; }
    return 'custom';
  }
  function recoTitle() {
    if (!S.sys) return 'Optimisez Windows pour le <em>jeu</em>';
    if (S.sys.laptop) return 'Optimisation <em>jeu</em> de votre portable';
    return 'Optimisation <em>jeu</em> pour votre ' + esc(shortGpu() || 'PC');
  }
  function control(t) {
    const v = eff(t.id), cur = S.states[t.id];
    const lock = t.admin && !S.info.admin;
    if (t.sub === 'services' && !S.svc) { ensureSvc(); return '<span class="badge">Lecture…</span>'; }
    if (t.lazy && cur === undefined) { ensureNet(); return '<span class="badge">Lecture…</span>'; }
    if (!valOk(cur)) return '<span class="badge err" title="' + esc(cur && cur.err) + '">Indisponible</span>';
    if (t.kind === 'choice') {
      const i = v < 0 ? -1 : v;
      return '<div class="cyc' + (lock ? ' locked' : '') + '"><button data-cyc="' + t.id + '" data-d="-1" aria-label="' + esc(t.title) + ' : choix précédent" ' + (i <= 0 || lock ? 'disabled' : '') + '>' + icon('left') + '</button><div><div class="cyc-v">' + esc(i < 0 ? 'Personnalisé' : t.options[i]) + '</div><div class="cyc-dots">' +
        t.options.map((o, k) => '<i class="' + (k === i ? 'on' : '') + '"></i>').join('') + '</div></div><button data-cyc="' + t.id + '" data-d="1" aria-label="' + esc(t.title) + ' : choix suivant" ' + (i >= t.options.length - 1 || lock ? 'disabled' : '') + '>' + icon('right') + '</button></div>';
    }
    // Services : allumé = service actif (la valeur interne reste « désactivé = vrai »).
    const on = t.sub === 'services' ? !v : !!v;
    return '<button class="sw' + (on ? ' on' : '') + (lock ? ' locked' : '') + '" data-tw="' + t.id + '" role="switch" aria-checked="' + on + '"' + (t.sub === 'services' ? ' title="' + (on ? 'Service actif : cliquer pour le désactiver' : 'Service désactivé : cliquer pour le réactiver') + '"' : '') + '></button>';
  }
  /* Panneaux : chaque titre « .group » d'une page ouvre un cadre qui contient ses réglages, jusqu'au titre suivant. */
  const PAN_IC = { 'Windows': 'win', 'Carte graphique': 'gpu', 'Souris': 'mouse', 'Impression': 'printer', 'Bluetooth': 'bt', 'Connexion': 'lock', 'Accès à distance': 'screen', 'Xbox': 'pad', 'Confidentialité': 'shield', 'Réseau': 'net', 'Capteurs': 'chip', 'Déclenchement': 'play', 'Pendant le Boost': 'sliders', 'Applications à fermer': 'appx', 'Général': 'sliders', 'Arrière-plan': 'layers', 'Mises à jour': 'dl', 'Restauration': 'history', 'Sécurité': 'shield', 'Périphériques': 'plug', 'Mises à jour par Windows Update': 'dl', 'Pilotes installés': 'chip', 'Ouverture de session': 'user', 'Affichage': 'screen', 'Apparence': 'image', 'Raccourci': 'keyb' };
  function pans(h) {
    return h.split(/(?=<div class="group")/).map(p => {
      const m = p.match(/^<div class="group"[^>]*>([\s\S]*?)<\/div>/);
      if (!m) return p.trim() ? '<section class="pan bare">' + p + '</section>' : '';
      return '<section class="pan"><header class="pan-h">' + icon(PAN_IC[m[1].replace(/<[\s\S]*$/, '').trim()] || (/programme/.test(m[1]) ? 'power' : 'gear')) + '<h2>' + m[1] + '</h2></header>' + p.slice(m[0].length) + '</section>';
    }).join('');
  }
  /* Droits administrateur : déjà accordés = simple écusson (inutile de le répéter en toutes lettres) ; absents = cadenas bien visible. */
  const admB = () => S.info.admin ? '<i class="adm-i" title="Réglage administrateur : droits déjà accordés">' + icon('shield') + '</i>' : '<span class="badge adm">🔒 Admin</span>';
  function rowHtml(t) {
    const v = eff(t.id), pend = t.id in S.pending;
    const b = [];
    const done = valOk(S.states[t.id]) && isOn(t, v), todo = !done || pend; // réglage déjà fait : l'interrupteur le dit, plus de « Redémarrage » à annoncer
    if (t.kind === 'choice' && done) b.push('<span class="badge bact">Actif</span>');
    if (recoIds().has(t.id)) b.push('<span class="badge reco" title="Le profil ' + esc(homePreset().label) + ' modifierait ce réglage">Conseillé</span>');
    if (t.sub === 'services' && S.svc && S.svc[t.id] && S.svc[t.id].start) b.push(svcBadge(S.svc[t.id]));
    if (t.comfort) b.push('<span class="badge comf" title="Confort de Windows : aucun effet sur les performances en jeu">Confort</span>');
    if (t.admin && t.sub !== 'services') b.push(admB());
    if (t.reboot && todo) b.push('<span class="badge rb" title="Prend effet au prochain redémarrage du PC">Après redémarrage</span>');
    if (t.cut && todo) b.push('<span class="badge rb" title="La carte réseau redémarre : Internet se coupe quelques secondes au moment d’appliquer">Courte coupure</span>');
    if (t.session && todo) b.push('<span class="badge rb" title="Prend effet à la prochaine ouverture de votre session Windows">Prochaine session</span>');
    if (pend) b.push('<span class="badge pend">En attente</span>');
    return '<div class="row' + (pend ? ' pending' : '') + '" id="row-' + t.id + '"><div><div class="row-t">' + esc(t.title) + b.join('') + '</div><div class="row-d">' + esc(t.desc) + '</div>' + (t.warn ? '<div class="row-warn">' + icon('x') + esc(t.warn) + '</div>' : '') + '</div>' + control(t) + '</div>';
  }
  /* Jauge pleine = réglage optimal de CE PC : le profil Compétitif adapté au matériel (adapt), sans les réglages jamais conseillés
   * (DNS, hibernation…) ni ceux indisponibles ici. Chaque réglage compte au plus jusqu'à sa valeur optimale :
   * aller au-delà (ex. Performances ultimes sur portable) ne compense pas un autre réglage manquant. */
  function gains(useEff) {
    const g = { f: 0, l: 0, r: 0 }, max = { f: 0, l: 0, r: 0 };
    const best = adapt(C.PRESETS.find(p => p.id === 'compet') || { id: 'compet', values: {} }).values;
    const gOf = (t, v) => t.kind === 'choice' ? (v >= 0 ? t.gain[v] : null) : (v ? t.gain : null);
    for (const t of C.TWEAKS) {
      if (!t.gain || !(t.id in best) || !valOk(S.states[t.id])) continue;
      const w = hwW(t); if (!w.f && !w.l && !w.r) continue;
      const gm = gOf(t, best[t.id]); if (!gm) continue;
      for (const k in g) max[k] += gm[k] * w[k];
      const gv = gOf(t, useEff ? eff(t.id) : S.states[t.id]);
      if (gv) for (const k in g) g[k] += Math.min(gv[k], gm[k]) * w[k];
    }
    return { g, max };
  }

  /* Jauge en crans : vide = Windows d'origine, pleine = réglage optimal pour CE PC. Gris = état actuel ;
   * modifications en attente : crans verts = amélioration, crans rouges = partie perdue (dégradation). Pourcentage = après validation. */
  function meter(label, now, next, max) {
    const N = 20, pc = v => max > 0 ? Math.max(0, Math.min(100, v / max * 100)) : 0, a = pc(now), b = pc(next);
    const ca = Math.round(a / 100 * N), cb = Math.round(b / 100 * N), lo = Math.min(ca, cb), hi = Math.max(ca, cb), up = cb > ca;
    let bar = ''; for (let i = 0; i < N; i++) bar += '<i class="' + (i < lo ? 'n' : i < hi ? (up ? 'up' : 'dn') : '') + '"></i>';
    const dv = Math.round(b) - Math.round(a);
    return '<div class="meter st2"><div class="meter-h"><span>' + label + '</span><b>' + (dv ? '<em class="' + (dv > 0 ? 'up' : 'dn') + '">' + (dv > 0 ? '+' : '−') + Math.abs(dv) + '</em>' : '') + Math.round(b) + ' %</b></div><div class="meter-bar">' + bar + '</div></div>';
  }
  function hwSum(pr) {
    const s = S.sys, a = [];
    a.push(pr.dgpu ? (pr.main.name || '').replace(/^(NVIDIA|AMD|Intel\(R\))\s*(GeForce\s*)?/i, '') : 'graphique intégré');
    a.push(Math.round((s.ram || 0) / GB) + ' Go');
    if (pr.laptop) a.push('portable'); if (pr.hdd) a.push('disque dur'); if (pr.weakCpu) a.push(s.threads + ' threads');
    return a.join(', ');
  }
  function sidePanelBody() {
    const a = gains(false), b = gains(true);
    const n = Object.keys(S.pending).length;
    const pr = pcProf();
    const ri = recoIds(); // sommaire : saut direct à une section, avec ce qui reste conseillé
    let h = '<div class="card toc"><h3>Sommaire</h3>' + C.SECS.map(x => { const c = C.TWEAKS.filter(t => t.sub === x.id && ri.has(t.id)).length; return '<button data-go="optim:' + x.id + '">' + icon(x.icon) + '<span>' + esc(x.label) + '</span>' + (c ? '<i class="count reco" title="' + c + ' conseillé' + (c > 1 ? 's' : '') + ' à faire">' + c + '</i>' : '') + '</button>'; }).join('') + '<div class="sub">Chaque valeur est sauvegardée avant d’être modifiée.' + (S.sys ? ' ' + esc(S.sys.cores + ' cœurs / ' + S.sys.threads + ' threads · écran ' + (((S.sys.gpus || [])[0] || {}).hz || '?') + ' Hz') + '.' : '') + '</div></div>';
    h += '<div class="card"><h3>Impact estimé</h3><div class="sub">' + (pr ? 'Estimation pour votre PC (' + esc(hwSum(pr)) + ') · jauge pleine = tout est optimisé' : 'Estimation générale · jauge pleine = tout est optimisé') + '</div>' +
      meter('Fluidité en jeu', a.g.f, b.g.f, a.max.f) + meter('Temps de réaction', a.g.l, b.g.l, a.max.l) + meter('Réactivité de Windows', a.g.r, b.g.r, a.max.r) +
      (['f', 'l', 'r'].some(k => Math.abs(b.g[k] - a.g[k]) / (a.max[k] || 1) >= 0.005) ? '<div class="st-leg"><span><i class="n"></i>Actuel</span><span><i class="up"></i>Amélioration</span><span><i class="dn"></i>Dégradation</span></div>' : '') + '</div>';
    h += '<div class="side-btns">';
    h += '<button class="btn" data-act="diff"' + (n ? '' : ' disabled') + '>Voir les modifications <span class="n">(' + n + ')</span></button>';
    h += '<button class="btn out" data-go="reglages:historique">' + icon('history') + 'Restaurer mon PC d’origine…</button>';
    if (n) h += '<button class="btn out warn" data-act="cancelPending">' + icon('x') + 'Annuler les modifications en attente</button>';
    return h + '</div>';
  }
  /* Filtre Tout / Conseillés seulement de la page Réglages Windows. */
  function recoFilter(n) {
    return '<div class="bmodes rf"><button class="' + (S.recoOnly ? '' : 'on') + '" data-act="recoAll">Tout</button><button class="' + (S.recoOnly ? 'on' : '') + '" data-act="recoOnly">Conseillés seulement' + (n ? ' (' + n + ')' : '') + '</button></div>';
  }
  function recoRow(t) {
    const x = recoList().find(y => y.t.id === t.id);
    return x ? rowHtml(t).replace('</div></div>', ' <span class="pd-v">' + esc(x.from) + ' → <i>' + esc(x.to) + '</i></span></div></div>') : rowHtml(t);
  }
  function applyRecoSub(sec) {
    const pv = adapt(homePreset()).values;
    for (const x of recoList()) if ((sec ? x.t.sub === sec : isSec(x.t.sub)) && !x.lock) S.pending[x.t.id] = pv[x.t.id];
    render();
  }
  /* ---------- Connexion (Réglages Windows › Réseau) : mesure, conseils, réglages de la carte ---------- */
  const lazyOk = t => !t.lazy || (S.states[t.id] !== undefined && !(S.states[t.id] || {}).none); // réglage que la carte de ce PC propose
  function loadNet(again) {
    if (S.netP) return S.netP; if (again) { S.netBusy = true; render(false, true); }
    return (S.netP = api('netInfo').then(r => { S.net = (r && r.net) || { list: [] }; S.nst = (r && r.st) || {}; Object.assign(S.states, S.nst); S.netAt = Date.now(); }).catch(() => { S.net = S.net || { list: [] }; }).then(() => { S.netP = null; S.netBusy = false; render(false, true); }));
  }
  const ensureNet = () => { if (!S.net && !S.netP) setTimeout(() => loadNet(), 0); };
  function netCard() {
    const N = S.net, btn = '<button class="btn out sm' + (S.netBusy ? ' busy' : '') + '" data-act="netAgain">' + icon('refresh') + (S.netBusy ? 'Mesure…' : 'Mesurer') + '</button>';
    if (!N) { ensureNet(); return '<div class="net-c"><div class="net-h"><span class="ri">' + icon('net') + '</span><div class="net-t"><b>Votre connexion</b><small>Mesure en cours : vitesse, signal et ping de la box…</small></div></div></div>'; }
    const K = NET.link(N); if (!K) return '<div class="net-c"><div class="net-h"><span class="ri">' + icon('net') + '</span><div class="net-t"><b>Aucune connexion</b><small>Branchez un câble ou connectez le Wi-Fi, puis relancez la mesure.</small></div>' + btn + '</div></div>';
    const P = NET.ping(N.pg), T = NET.tips(N, S.states), k = (l, v, bad) => '<div' + (bad ? ' class="bad"' : '') + '><span>' + l + '</span><b>' + v + '</b></div>', ms = x => (x < 1 ? '< 1' : x) + ' ms';
    const act = x => x.tw ? (S.pending[x.tw] ? '<span class="badge pend">En attente</span>' : '<button class="btn out sm" data-nettw="' + x.tw + '">Activer</button>') : x.run ? '<button class="btn out sm' + (S.busy[x.run] ? ' busy' : '') + '" data-run="' + x.run + '">Corriger</button>' : '';
    return '<div class="net-c"><div class="net-h"><span class="ri on">' + icon(K.wifi ? 'wifi' : 'net') + '</span><div class="net-t"><b>' + esc(K.title) + '</b><small title="' + esc(K.name) + '">' + esc(String(K.name || '').replace(/\((R|TM)\)/gi, '')) + '</small></div>' + btn + '</div>' +
      '<div class="net-k">' + (K.wifi ? k('Signal', K.signal !== null ? K.signal + ' %' : K.bars !== null ? K.bars + ' / 5' : 'Non lu', (K.signal !== null && K.signal < 50) || (K.bars !== null && K.bars <= 2)) : '') + k('Vitesse avec la box', NET.speed(K.sp), T.some(x => x.id === 'eth')) +
      (P ? k('Ping de la box', P.avg === null ? 'Sans réponse' : ms(P.avg), P.bad) + k('Pointe', P.max === null ? '–' : ms(P.max), P.max >= 60) + k('Pertes', P.loss + ' %', P.loss >= 5) : k('Ping de la box', 'Non mesuré')) + '</div>' +
      (T.length ? T.map(x => '<div class="net-i' + (x.bad ? ' bad' : '') + '">' + icon(x.bad ? 'alert' : 'bulb') + '<div><b>' + esc(x.t) + '</b><small>' + esc(x.d) + '</small></div>' + act(x) + '</div>').join('') : '<div class="net-i good">' + icon('ok') + '<div><b>Rien à corriger de ce côté</b><small>La liaison entre votre PC et la box est bonne. En jeu, le reste dépend de votre fournisseur et du serveur choisi : préférez une région proche.</small></div></div>') + '</div>';
  }
  function vOptim() {
    const ri = recoIds(), all = C.TWEAKS.filter(t => isSec(t.sub) && lazyOk(t)), act = presetActive(), pl = act === 'custom' ? 'Personnalisé' : (C.PRESETS.find(p => p.id === act) || {}).label;
    const nr = all.filter(t => ri.has(t.id)).length, hp = homePreset().label, ok = recoList().filter(x => isSec(x.t.sub) && !x.lock);
    const bar = '<div class="hint-bar">' + icon('sliders') + '<span>Profil actuel : <b>' + esc(pl) + '</b>. ' + (nr ? '<b class="c-reco">' + nr + ' réglage' + (nr > 1 ? 's' : '') + ' conseillé' + (nr > 1 ? 's' : '') + '</b> ici pour le profil ' + esc(hp) + '.' : 'Rien de conseillé ici pour le profil ' + esc(hp) + '.') +
      ' <span class="legend-i"><span class="badge reco">Conseillé</span> le profil le modifierait</span></span>' + '<button class="btn out sm" data-go="accueil">Changer de profil</button></div>';
    const secs = C.SECS.map(x => { const l = all.filter(t => t.sub === x.id), v = S.recoOnly ? l.filter(t => ri.has(t.id)) : l, n = l.filter(t => valOk(S.states[t.id]) && isOn(t, S.states[t.id])).length, k = ok.filter(y => y.t.sub === x.id).length; if (!v.length) return '';
      return '<section class="pan" id="sec-' + x.id + '"><header class="pan-h">' + icon(x.icon) + '<h2>' + esc(x.label) + '<span class="pan-n' + (n ? ' on' : '') + '">' + n + ' / ' + l.length + ' actif' + (n > 1 ? 's' : '') + '</span></h2>' +
        (S.recoOnly ? (k ? '<button class="btn sm pan-b1" data-act="applyRecoSub" data-sub="' + x.id + '">' + icon('ok') + 'Appliquer (' + k + ')</button>' : '') : '') + '<button class="pan-r" data-act="resetSub" data-sub="' + x.id + '" title="Rétablir Windows pour cette section : ' + esc(x.label) + '" aria-label="Rétablir Windows pour cette section">' + icon('undo') + '</button></header>' + (x.id === 'reseau' && !S.recoOnly ? netCard() : '') + v.map(t => S.recoOnly ? recoRow(t) : rowHtml(t)).join('') + '</section>'; }).join('');
    return '<div class="bar-top"><h1 class="h1">' + recoTitle() + '</h1><span class="grow"></span>' + recoFilter(nr) + '</div>' + bar + '<div class="cols"><div>' + (S.recoOnly && ok.length ? '<div class="reco-apply"><button class="btn pri" data-act="applyRecoSub">' + icon('ok') + 'Appliquer ' + (ok.length > 1 ? 'ces ' + ok.length + ' réglages' : 'ce réglage') + '</button></div>' : '') +
      (secs || '<div class="empty">Rien de conseillé pour le profil ' + esc(hp) + '.</div>') + '</div><aside class="side long">' + sidePanelBody() + '</aside></div>';
  }
  /* ---------- Optimisation › Services ---------- */
  const SVC_ST = { auto: 'Automatique', 'delayed-auto': 'Automatique (différé)', demand: 'Manuel', disabled: 'Désactivé', boot: 'Démarrage', system: 'Système' };
  function svcBadge(x) {
    if (x.start === 'disabled') return '<span class="badge sv off">Désactivé</span>';
    return '<span class="badge sv' + (x.run ? ' run' : '') + '" title="Type de démarrage : ' + esc(SVC_ST[x.start] || x.start) + '">' + (x.run ? 'En cours' : 'À l’arrêt') + '</span>';
  }
  async function loadSvc() {
    S.svcLoading = true;
    try {
      const l = await api('svcList'); S.svc = {};
      for (const x of l) { S.svc[x.id] = x; S.states[x.id] = x.start === null ? { err: 'Absent de ce PC' } : x.start === 'disabled'; }
      for (const id in S.pending) if (S.pending[id] === S.states[id]) delete S.pending[id];
    } finally { S.svcLoading = false; }
  }
  function ensureSvc() { if (S.info.admin && !S.hw && !S.hwP) S.hwP = api('svcHw').then(r => (S.hw = r)).catch(() => null); if (!S.svc && !S.svcLoading) loadSvc().then(() => render()).catch(e => toast('Lecture des services impossible', e.message, 'bad')); }
  const svcPresent = () => C.TWEAKS.filter(t => t.sub === 'services' && S.svc && S.svc[t.id] && S.svc[t.id].start !== null);
  function vServices() {
    let h = '<div class="bar-top"><h1 class="h1">Services <em>Windows</em></h1></div><p class="lead">Chaque service est expliqué. Interrupteur allumé = service actif ; éteint = service désactivé : il ne démarre plus et ne consomme plus rien. Son réglage d’avant est enregistré et rétabli à l’identique quand vous le rallumez. Les services essentiels ou sensibles de Windows ne sont jamais proposés.</p>';
    if (!S.info.admin) h += '<div class="row ov-need"><div><div class="row-t">' + icon('lock') + 'Services en lecture seule</div><div class="row-d">Windows demande les droits administrateur pour activer ou désactiver un service.</div></div><button class="btn pri" data-act="relaunch">' + icon('shield') + 'Relancer en admin</button></div>';
    if (!S.svc) { ensureSvc(); return h + '<div class="cols"><div><div class="card"><div class="sub" style="margin:0">Lecture des services de ce PC…</div></div></div><aside class="side">' + svcSide() + '</aside></div>'; }
    // Un service « Manuel » déjà à l'arrêt ne consomme rien : replié. Restent visibles : en cours, désactivés, modifiés pendant cette visite.
    const all = svcPresent(), keep = S.svcKeep = S.svcKeep || new Set(); for (const t of all) if (S.svc[t.id].run || S.svc[t.id].start === 'disabled' || t.id in S.pending) keep.add(t.id);
    const idle = all.filter(t => !keep.has(t.id)), list = S.svcAll ? all : all.filter(t => keep.has(t.id)), groups = [...new Set(list.map(t => t.group))];
    const absent = C.TWEAKS.filter(t => t.sub === 'services').length - all.length;
    return h + '<div class="cols"><div><div class="pans2">' + pans(groups.map(g => { const l = list.filter(t => t.group === g), G = all.filter(t => t.group === g), n = G.filter(t => !eff(t.id)).length; return '<div class="group">' + esc(g) + '' + (S.svcAll ? '<span class="pan-n">' + n + ' / ' + G.length + ' actif' + (n > 1 ? 's' : '') + '</span>' : '') + '</div>' + l.map(rowHtml).join(''); }).join('')) + '</div>' +
      (idle.length ? '<div class="svc-idle"><span><b>' + idle.length + ' autre' + (idle.length > 1 ? 's services' : ' service') + ' déjà à l’arrêt</b> : Windows ne ' + (idle.length > 1 ? 'les' : 'le') + ' lance qu’en cas de besoin, ' + (idle.length > 1 ? 'les' : 'le') + ' couper ne change rien.</span><button class="lk" data-act="svcAll" aria-expanded="' + !!S.svcAll + '">' + (S.svcAll ? 'Masquer' : 'Afficher') + ' ›</button></div>' : '') +
      (absent ? '<div class="foot-n">' + absent + ' service' + (absent > 1 ? 's' : '') + ' absent' + (absent > 1 ? 's' : '') + ' de ce PC (non affiché' + (absent > 1 ? 's' : '') + ').</div>' : '') +
      '</div><aside class="side">' + svcSide() + '</aside></div>';
  }
  function svcSide() {
    const n = Object.keys(S.pending).length, list = S.svc ? svcPresent() : [];
    const off = list.filter(t => S.states[t.id] === true).length, run = list.filter(t => S.svc[t.id].run).length;
    let h = '<div class="card wiz"><h3>' + icon('bolt') + 'Tri guidé des services</h3><div class="sub">Une seule page : gardez ce que vous utilisez, le reste est coupé. Seuls les services qui tournent sur ce PC sont proposés. Gain : un peu de mémoire, pas d’images par seconde.</div>' +
      (S.hwBusy ? '<button class="btn pri busy" disabled>' + icon('refresh') + 'Détection de votre matériel…</button>' : '<button class="btn pri" data-act="svcWizard"' + (S.svc ? '' : ' disabled') + '>Commencer</button>') + (S.info.admin ? '' : '<div class="sub" style="margin:8px 0 0">🔒 Droits administrateur requis.</div>') + '</div>';
    h += '<div class="card"><h3>Ce PC</h3><div class="kv"><span>Services listés</span><b>' + (S.svc ? list.length : '…') + '</b></div><div class="kv"><span>En cours</span><b>' + (S.svc ? run : '…') + '</b></div><div class="kv"><span>Désactivés par vous</span><b>' + (S.svc ? off : '…') + '</b></div></div>';
    h += '<div class="side-btns">';
    h += '<button class="btn" data-act="diff"' + (n ? '' : ' disabled') + '>Voir les modifications <span class="n">(' + n + ')</span></button>';
    h += '<button class="btn out" data-act="resetSub" data-sub="services">' + icon('undo') + 'Réactiver tous ces services</button>';
    h += '<button class="btn out" data-go="reglages:historique">' + icon('history') + 'Restaurer mon PC d’origine…</button>';
    if (n) h += '<button class="btn out warn" data-act="cancelPending">' + icon('x') + 'Annuler les modifications en attente</button>';
    return h + '</div>';
  }
  async function svcWizard() {
    if (!S.info.admin) return needAdmin();
    if (S.hwBusy) return;
    if (!S.svc || !S.hw) {
      S.hwBusy = true; render();
      try { if (!S.svc) await loadSvc(); if (!S.hw) S.hw = await (S.hwP || api('svcHw')); } catch (e) { S.hw = null; } finally { S.hwBusy = false; render(); }
    }
    // Seulement ce qui tourne ou se lance avec Windows : couper un service déjà à l'arrêt ne change rien
    const live = t => S.svc[t.id].run || /auto/.test(S.svc[t.id].start), qs = Object.keys(C.SVC_Q).map(k => ({ k, q: C.SVC_Q[k], tw: svcPresent().filter(t => t.q === k && eff(t.id) === false && live(t)) })).filter(x => x.tw.length);
    if (!qs.length) { render(); toast('Rien à couper', 'Les services facultatifs de ce PC sont déjà à l’arrêt.'); return; }
    const hint = x => { const n = x.q.hw && S.hw ? S.hw[x.q.hw] : undefined; return n === undefined ? '' : '<span class="wz-h' + (n ? ' ok' : '') + '">' + (n ? n + ' ' + x.q.one + (n > 1 ? 's' : '') + ' détecté' + (x.q.f ? 'e' : '') + (n > 1 ? 's' : '') : (x.q.f ? 'Aucune ' : 'Aucun ') + x.q.one + ' détecté' + (x.q.f ? 'e' : '')) + '</span>'; };
    const cut = x => !!(x.q.hw && S.hw && S.hw[x.q.hw] === 0 && !x.q.keep); // matériel absent : proposé à couper d'office
    const lbl = n => (n ? 'Couper ' + n + ' service' + (n > 1 ? 's' : '') : 'Tout garder');
    const nCut = m => [...m.querySelectorAll('.wz-r .sw:not(.on)')].reduce((a, b) => a + qs[+b.dataset.wz].tw.length, 0), n0 = qs.filter(cut).reduce((a, x) => a + x.tw.length, 0);
    const p = modal('Que faites-vous avec ce PC ?', '<p class="row-d" style="margin:0 0 12px">Laissez allumé ce que vous utilisez. Chaque service coupé se rallume d’un clic sur cette page.</p><div class="wz-l">' +
      qs.map((x, i) => '<div class="wz-r"><div><b>' + esc(x.q.use) + '</b>' + hint(x) + '<small>' + esc(x.q.d) + '</small></div><button class="sw' + (cut(x) ? '' : ' on') + '" data-wz="' + i + '" role="switch" aria-checked="' + !cut(x) + '" aria-label="' + esc(x.q.use) + '"></button></div>').join('') + '</div>',
      [{ label: 'Annuler', value: null, cls: 'ghost' }, { label: lbl(n0), value: m => [...m.querySelectorAll('.wz-r .sw:not(.on)')].map(b => +b.dataset.wz), cls: 'pri' }], 'wz');
    const m = $('#modal'); m.querySelector('.wz-l').onclick = e => { const b = e.target.closest('.sw'); if (!b) return; b.classList.toggle('on'); b.setAttribute('aria-checked', b.classList.contains('on')); m.querySelector('.dlg-f .pri').textContent = lbl(nCut(m)); };
    const r = await p; if (!r) return; const off = r.flatMap(i => qs[i].tw);
    if (!off.length) { render(); toast('Aucun service coupé', 'Tout ce que vous utilisez reste actif.'); return; }
    for (const t of off) S.pending[t.id] = true;
    await applyPending();
  }
  /* Noms lisibles des programmes de démarrage courants (le nom technique reste au survol). */
  const ST_NAMES = { securityhealth: 'Sécurité Windows', rtkauduservice: 'Audio Realtek', rthdvcpl: 'Audio Realtek', wavessvc: 'Audio Waves', igfxtray: 'Graphiques Intel', iastoricon: 'Intel Rapid Storage',
    nvbackend: 'NVIDIA (mise à jour)', amdnoisesuppression: 'AMD Noise Suppression', radeonsoftware: 'AMD Adrenalin', ituneshelper: 'iTunes', synapticstouchpad: 'Pavé tactile Synaptics', etdctrl: 'Pavé tactile Elan',
    lghub: 'Logitech G HUB', 'com.squirrel.teams.teams': 'Microsoft Teams', 'msteams': 'Microsoft Teams', cortana: 'Cortana', 'windowsdefender': 'Sécurité Windows', 'googledrivesync': 'Google Drive', 'dropbox': 'Dropbox' };
  function stName(s) {
    const n = String(s.name || '').replace(/\.lnk$/i, '');
    const k = n.toLowerCase().replace(/\s+/g, '');
    if (ST_NAMES[k]) return ST_NAMES[k];
    if (/[0-9a-f]{16,}/i.test(n)) { const m = String(s.cmd || '').match(/([^\\"]+)\.exe/i); if (m) return m[1] + '.exe'; }
    return n;
  }
  /* « "C:\\Program Files\\Steam\\steam.exe" -silent » → steam.exe (commande complète au survol) */
  const cmdFile = c => ((String(c || '').match(/([^\\/":*?<>|]+\.(?:exe|lnk|bat|cmd|vbs|js|ps1|url|appref-ms))(?=["\s,]|$)/i) || [])[1] || String(c || '')).trim();
  function vStartup() {
    const t = C.byId('startupDelay');
    let h = '<div class="bar-top"><h1 class="h1">Applications au <em>démarrage</em></h1><span class="grow"></span><button class="btn" data-act="reloadStartup">' + icon('refresh') + 'Actualiser</button></div>';
    h += '<p class="lead">Moins de programmes au démarrage = Windows prêt plus vite et plus de mémoire libre pour vos jeux. Rien n’est supprimé : un programme désactivé peut être réactivé à tout moment.</p>';
    const own = '<div class="group">Ouverture de session</div>' + rowHtml(t), top = recoIds().has(t.id); let b = top ? own : ''; // conseillé : en haut, visible tout de suite
    if (!S.startup) b += '<div class="empty">Lecture des programmes de démarrage…</div>';
    else if (!S.startup.length) b += '<div class="empty">Aucun programme au démarrage.</div>';
    else {
      const on = S.startup.filter(s => s.enabled).length;
      b += '<div class="group">' + on + ' programme' + (on > 1 ? 's' : '') + ' sur ' + S.startup.length + ' lancé' + (on > 1 ? 's' : '') + ' avec Windows</div>';
      b += S.startup.map((s, i) => {
        const app = C.APPS.find(a => a.run.test(s.name) || a.procs.some(p => s.cmd.toLowerCase().indexOf(p.toLowerCase()) >= 0));
        const lock = s.hive === 'HKLM' && !S.info.admin;
        const sys = /securityhealth|rtk|realtek|igfx|nvidia|amd|synaptics|ctfmon/i.test(s.name + s.cmd);
        const nm = app ? app.name : stName(s); return '<div class="row st-row' + (s.enabled ? '' : ' is-off') + '"><span class="app-logo">' + esc((nm || '?')[0].toUpperCase()) + '</span><div><div class="row-t">' + esc(nm) + (s.enabled ? '<i class="dot"></i>' : '') +
          (app && app.heavy ? '<span class="badge adm">Gourmand</span>' : '') + (sys ? '<span class="badge rb">Système / pilote</span>' : '') + (s.hive === 'HKLM' ? '<span class="badge">Tous les utilisateurs</span>' : '') +
          '</div><div class="cmd" title="' + esc(s.cmd) + '">' + esc(cmdFile(s.cmd)) + '</div></div><button class="sw' + (s.enabled ? ' on' : '') + (lock ? ' locked' : '') + '" data-st="' + i + '"></button></div>';
      }).join('');
    }
    if (!top) b += own;
    return h + '<div class="cols"><div>' + pans(b) + '</div><aside class="side"><div class="card"><h3>Conseil</h3><div class="sub" style="margin:0">Gardez actifs l’antivirus, les pilotes audio et graphiques (« Système / pilote »). Les lanceurs de jeux, Discord ou Spotify peuvent être ouverts à la demande.</div></div></aside></div>';
  }

  /* Nettoyages cochés pour « Tout nettoyer » / « Nettoyage rapide » (choix conservés). */
  const actTags = a => (a.admin ? admB() : '') + (a.reboot ? '<span class="badge rb">Redémarrage</span>' : '') + (a.console ? '<span class="badge">Fenêtre séparée</span>' : '') + (a.ext ? '<span class="badge">Outil Windows</span>' : '');
  const cleanAct = id => C.ACTIONS.find(a => a.id === id) || {}, scanB = id => (S.scans[id] && S.scans[id].bytes) || 0;
  const cleanSel = () => (S.settings.cleanSel || C.CLEAN_DEF).filter(id => { const a = C.ACTIONS.find(x => x.id === id) || {}; return a.scan && !a.repairOnly && (S.info.admin || !a.admin); }); // dépannage (shaders) : jamais dans « Tout nettoyer »
  const bMode = () => C.BROWSER_MODES.find(m => m.id === (S.settings.browserMode || 'cache')) || C.BROWSER_MODES[0];
  function vMaint() {
    const list = C.ACTIONS.filter(a => a.sub === S.sub && !a.hidden);
    let h = '';
    if (S.sub === 'nettoyage') {
      const sel = cleanSel(), tot = list.filter(a => sel.includes(a.id)).reduce((s, a) => s + ((S.scans[a.id] && S.scans[a.id].bytes) || 0), 0);
      h += '<div class="bar-top"><div><h1 class="h1">Nettoyage</h1></div><span class="grow"></span><div class="total"><b>' + (Object.keys(S.scans).length ? fmtB(tot) : '…') + '</b><span>sélectionnés</span></div>' +
        '<button class="btn pri" data-act="cleanAll"' + (S.busy.cleanAll ? ' disabled' : '') + '>' + icon('trash') + 'Tout nettoyer</button></div>';
    } else h += '<h1 class="h1">' + esc(C.TABS.find(t => t.id === 'entretien').subs.find(s => s.id === S.sub).label) + '</h1>';
    if (S.sub === 'disques') h += volsHtml() + '<h3 class="sec-t">Outils Windows</h3>';
    // Disques : outils Windows présentés comme les lecteurs (même carte)
    if (S.sub === 'disques') return h + '<div class="vols">' + list.map(a => '<div class="card vol"><div class="vol-h"><span class="vol-l ico">' + icon(a.icon) + '</span><div class="vol-t"><b>' + esc(a.title) + '</b><small>Outil Windows</small></div></div>' +
      '<p class="vol-note">' + esc(a.desc) + '</p>' + (a.id === 'indexOptions' ? idxHtml() : careHtml(a.id)) + (S.results[a.id] ? '<div class="res' + (S.results[a.id].ok === false ? ' bad' : '') + '">' + esc(S.results[a.id].msg) + '</div>' : '') + '<div class="vol-a">' + (a.id === 'diskAuto' && S.care && S.care.ok && (!S.care.trim || S.care.task === false) ? '<button class="btn pri' + (S.info.admin ? '' : ' locked') + '" data-run="trimOn">Réactiver</button>' : '') + '<button class="btn" data-run="' + a.id + '">Ouvrir</button></div></div>').join('') + '</div>';
    const sets = S.sub === 'reparation' ? [...new Set(list.map(a => a.group))].map(g => [g, list.filter(a => a.group === g)]) : [['', list]];
    h += sets.map(([ti, L]) => (ti ? '<h3 class="sec-t">' + ti + '</h3>' : '') + '<div class="grid even' + (S.sub === 'nettoyage' ? '' : ' noinc') + '">' + L.map(a => {
      const sc = S.scans[a.id], r = S.results[a.id], busy = S.busy[a.id], lock = a.admin && !S.info.admin;
      let left = '';
      const big = Math.max(1, ...list.map(x => (S.scans[x.id] && S.scans[x.id].bytes) || 0)), share = a.scan && sc ? '<i class="sz-b' + (cleanSel().includes(a.id) ? ' on' : '') + '"><i style="width:' + Math.round(100 * (sc.bytes || 0) / big) + '%"></i></i>' : '';
      const hold = sc && sc.hold ? C.CLEAN_HOLD[sc.hold] : a.id === 'cleanmgr' && (S.scans.wuClean || {}).old ? 'Ancien Windows présent (souvent plus de 10 Go) : dans l’outil, « Nettoyer les fichiers système », puis « Installations précédentes de Windows ».' : '';
      if (a.scan) left = sc ? '<div class="size' + (sc.bytes ? '' : ' zero') + '">' + fmtB(sc.bytes) + '</div>' : '<div class="size zero">…</div>';
      if (r) left = '<div class="res' + (r.ok === false ? ' bad' : '') + '">' + esc(r.msg) + '</div>';
      const lbl = a.label || (a.open ? 'Ouvrir' : a.scan ? 'Nettoyer' : 'Lancer'), rb = a.reboot && r && r.ok && !busy;
      const more = rb ? '<button class="btn pri" data-act="drvReboot">Redémarrer</button>' : a.more ? '<button class="btn out" data-run="' + a.more.id + '">' + esc(a.more.label) + '</button>' : '', rp = a.id === 'restorePoint' && S.rp && S.rp.ok ? (S.rp.n ? 'Dernier point : ' + (S.rp.days > 1 ? 'il y a ' + S.rp.days + ' jours' : S.rp.days === 1 ? 'hier' : 'aujourd’hui') + '.' : 'Aucun point pour l’instant.') : '';
      const inc = a.scan && !a.repairOnly && S.sub === 'nettoyage' ? '<button class="incl' + (cleanSel().includes(a.id) ? ' on' : '') + (lock ? ' locked' : '') + '" data-ckclean="' + a.id + '" title="Inclure dans « Tout nettoyer » et « Nettoyage rapide » (choix conservé)" aria-label="Inclure dans Tout nettoyer"><i>' + icon('ok') + '</i></button>' : '';
      return '<div class="card act">' + inc + '<div class="act-h"><span class="ico">' + icon(a.icon) + '</span><div><h4>' + esc(a.title) + '</h4>' + (a.desc ? '<p>' + esc(a.desc) + '</p>' : '') + (a.hint || hold ? '<p class="hint">' + esc(a.hint || hold) + '</p>' : '') + (a.note || rp ? '<p class="note">' + esc(a.note || rp) + '</p>' : '') + '</div></div>' + (a.modes ? browserBox(sc) : '') +
        // Vignettes (Admin, Redémarrage, Fenêtre séparée…) toujours au même endroit : en bas à gauche, à côté du bouton (ou juste au-dessus quand une taille y est affichée)
        ((tg => left && tg ? '<div class="act-tags">' + tg + '</div>' : '')(actTags(a))) +
        '<div class="act-f">' + (left || (actTags(a) ? '<div class="act-tags in">' + actTags(a) + '</div>' : '<span></span>')) + more + '<button class="btn' + (busy ? ' busy' : '') + (lock ? ' locked' : '') + '" data-run="' + a.id + '">' + (busy ? 'En cours' : lbl) + '</button></div>' + share + '</div>';
    }).join('') + '</div>').join('');
    return h;
  }

  /* Lecteurs : chacun ne propose que ce qui sert à son type et à son format (HW.diskOps, aussi appliqué par le moteur) */
  function volNote(v, o) {
    if (o.locked) return 'Lecteur verrouillé (BitLocker) ou illisible : ouvrez-le dans l’Explorateur pour le déverrouiller.';
    if (o.bad) return '!<b>Windows signale ce disque comme défaillant</b> : sauvegardez vos fichiers dès maintenant et prévoyez son remplacement.';
    if (o.fix) return '!<b>Erreurs trouvées sur ce lecteur</b> : lancez la réparation. ' + (v.sys ? 'Elle se fait au prochain démarrage du PC : répondez O dans la fenêtre.' : 'Fermez d’abord les jeux et fichiers ouverts depuis ce lecteur.');
    if (volLow(v)) return '!<b>Presque plein</b> : ' + (v.sys ? 'Windows et les mises à jour manquent de place.' : o.ssd ? 'un SSD plein écrit moins vite.' : 'il reste peu de place pour les mises à jour des jeux.');
    if (o.ssd) return '<b>TRIM</b> : garde le SSD rapide en écriture, sans l’user. Windows le fait aussi tout seul.';
    if (o.hdd) return (o.opt ? '<b>Défragmenter</b> : regroupe les morceaux des fichiers. Utile après de grosses installations, peut durer des heures.' : 'Format ' + esc(v.fs) + ' : Windows ne le défragmente pas.') + (v.sys ? ' Windows sur un SSD serait bien plus rapide.' : '');
    return o.opt ? 'Type non précisé par Windows : il choisit lui-même entre TRIM et défragmentation.' : 'Rien à optimiser sur ce disque externe.';
  }
  function volsHtml() {
    if (!S.vols) return '<div class="empty">Lecture des lecteurs…</div>';
    if (!S.vols.length) return '<div class="empty">Aucun lecteur interne trouvé.</div>';
    const lock = S.info.admin ? '' : ' locked';
    return '<div class="vols">' + S.vols.map(v => {
      const o = HW.diskOps(v), used = v.size ? Math.round((v.size - v.free) / v.size * 100) : 0, low = !o.locked && volLow(v), k = 'vol' + v.l, r = S.results[k], b = S.busy[k];
      const tag = o.bad ? 'En panne ?' : o.fix ? 'À réparer' : !o.locked && v.health && v.health !== 'Healthy' && v.health !== 'Unknown' ? 'À vérifier' : '';
      const btn = (kd, label, tip, pri) => '<button class="btn' + (pri ? ' pri' : '') + lock + (b && kd === 'optimize' ? ' busy' : '') + '" data-vol="' + v.l + '" data-vk="' + kd + '" title="' + tip + '">' + (b && kd === 'optimize' ? 'En cours' : label) + '</button>';
      const n = volNote(v, o), warn = n[0] === '!', sant = [v.temp > 0 ? v.temp + ' °C' : '', o.ssd && (v.wear > 0 || (v.wear === 0 && v.temp > 0)) ? 'usé à ' + v.wear + ' %' : ''].filter(Boolean).join(' · ');
      return '<div class="card vol"><div class="vol-h"><span class="vol-l">' + esc(v.l) + ':</span><div class="vol-t"><b>' + esc(v.label || 'Disque local') + '</b><small title="' + esc([v.disk, v.fs].filter(Boolean).join(' · ')) + '">' + o.kind + (o.ext ? ' externe' : '') + (v.bus && !o.locked && v.bus !== 'Unknown' ? ' ' + esc(v.bus) : '') + (v.sys ? ' · Windows' : '') + '</small></div>' + (tag ? '<span class="badge adm">' + tag + '</span>' : '') + '<button class="btn ghost vol-open" data-vol="' + v.l + '" data-vk="open" title="Ouvrir dans l’Explorateur">' + icon('folder') + '</button></div>' +
        (o.locked ? '' : '<div class="vol-bar' + (low ? ' low' : '') + '"><i style="width:' + used + '%"></i></div><div class="vol-s"><span>' + fmtB(v.free) + ' libres</span>' + (sant ? '<span title="Température et usure lues dans le disque">' + sant + '</span>' : '') + '<span>sur ' + fmtB(v.size) + '</span></div>') +
        '<p class="vol-note' + (warn ? ' warn' : '') + '">' + (warn ? n.slice(1) : n) + '</p>' +
        (r ? '<div class="res' + (r.ok === false ? ' bad' : '') + '">' + esc(r.msg) + '</div>' : '') +
        (o.locked ? '' : '<div class="vol-a">' +
          (o.fix ? btn('fix', 'Réparer', 'Corrige les erreurs trouvées (CHKDSK), dans une fenêtre séparée', true) : low && v.sys ? '<button class="btn" data-go="entretien:nettoyage">Nettoyer</button>' : '') +
          (o.opt ? btn('optimize', o.opt === 'trim' ? 'TRIM' : o.opt === 'defrag' ? 'Défragmenter' : 'Optimiser', o.opt === 'trim' ? 'Rapide, garde le SSD performant' : o.opt === 'defrag' ? 'Longue sur un disque dur, dans une fenêtre séparée' : 'Windows choisit : TRIM ou défragmentation, dans une fenêtre séparée') : '') +
          (o.check && !o.fix ? btn('check', 'Chercher les erreurs', 'CHKDSK, sans redémarrer ni rien modifier') : '') + (!o.opt && !o.check ? '<span></span>' : '') + '</div>') + '</div>';
    }).join('') + '</div>';
  }
  /* Entretien automatique de Windows : état lu, bouton pour le remettre en marche */
  function careHtml(id) {
    const c = S.care; if (c === undefined) return '<div class="idx">Vérification…</div>'; if (!c || !c.ok) return '';
    const line = (ok, t) => '<div class="idx ' + (ok ? 'ok' : 'warn') + '">' + icon(ok ? 'ok' : 'alert') + '<span>' + t + '</span></div>';
    if (id === 'storageSense') return c.ss ? line(true, 'Activé.') : '<div class="idx">Coupé. À activer si votre disque Windows se remplit souvent.</div>';
    return c.trim && c.task !== false ? line(true, c.task ? 'Active, rien à faire.' : 'TRIM actif.') : line(false, '<b>' + (c.trim ? 'Coupée' : 'TRIM coupé') + '</b> : vos disques ralentissent avec le temps.');
  }
  /* Indexation : ce qui est indexé en plus des dossiers personnels (lecture seule) */
  function idxHtml() {
    const x = S.idx;
    if (x === undefined) return '<div class="idx">Vérification…</div>';
    if (!x || !x.ok) return '<div class="idx">État illisible : ouvrez le réglage pour vérifier.</div>';
    if (/stopped/i.test(x.svc || '') || /disabled/i.test(x.start || '')) return '<div class="idx ok">' + icon('ok') + '<span>Indexation désactivée : rien à faire.</span></div>';
    const low = p => String(p).toLowerCase().replace(/[\\*]+$/, '');
    const exc = (x.exc || []).map(low);
    const personal = p => /^[a-z]:\\users(\\|$)/.test(p) || /\\start menu(\\|$)/.test(p) || /\\programdata\\microsoft\\windows(\\|$)/.test(p);
    const extra = [...new Set((x.inc || []).map(low))].filter(p => p && !personal(p) && !exc.includes(p));
    if (!extra.length) return '<div class="idx ok">' + icon('ok') + '<span><b>Recherche classique</b> : seuls vos dossiers personnels sont indexés. Rien à faire.</span></div>';
    const show = extra.map(p => p.length === 2 ? p.toUpperCase() + '\\ (disque entier)' : p.replace(/^[a-z]:/, m => m.toUpperCase()));
    return '<div class="idx warn">' + icon('alert') + '<span><b>Indexé en plus de vos dossiers</b> : ' + esc(show.slice(0, 4).join(', ')) + (show.length > 4 ? '…' : '') + '.<br>Si c’est un disque de jeux : bouton ci-dessous, puis « Classique », ou ajoutez-le dans « Exclure des dossiers ».</span></div>';
  }
  const getRp = () => api('rpLast').then(r => { S.rp = r; render(); }).catch(() => { S.rp = null; }); // dernier point de restauration (administrateur)
  const getCare = () => api('volCare').then(r => { S.care = r; render(); }).catch(() => { S.care = null; });
  async function volRun(l, k) {
    const v = (S.vols || []).find(x => x.l === l); if (!v) return;
    if (k !== 'open' && !S.info.admin) return needAdmin();
    const key = 'vol' + l;
    if (k === 'optimize' && HW.diskOps(v).opt === 'trim') { S.busy[key] = true; render(); }
    try { const r = await api('volAction', l, k, { media: v.media, bus: v.bus, fs: v.fs, op: v.op, ph: v.ph, size: v.size }); if (k !== 'open') { S.results[key] = { ok: r.ok !== false, msg: r.ok === false ? (r.msg || 'Échec') : r.msg, con: r.con }; conWatch(); } }
    catch (e) { S.results[key] = { ok: false, msg: e.message }; }
    S.busy[key] = false; render();
  }

  /* Choix du mode des navigateurs + détail par navigateur */
  function browserBox(sc) {
    const m = bMode();
    const seg = C.BROWSER_MODES.length < 2 ? '<p class="bmode-d">' + esc(m.d) + '</p>' : '<div class="bmodes">' + C.BROWSER_MODES.map(x => '<button class="' + (x.id === m.id ? 'on' : '') + (x.id === 'deep' ? ' warn' : '') + '" data-bmode="' + x.id + '" title="' + esc(x.d) + '">' + esc(x.label) + '</button>').join('') + '</div>';
    const list = sc && sc.list ? (sc.list.length ? '<div class="blist">' + sc.list.map(b => '<span class="' + (b.open ? 'open' : '') + '" title="' + (b.open ? 'Ouvert : fermez-le pour le nettoyer' + (b.n === 'Edge' ? ' (Edge peut rester ouvert en arrière-plan : « Démarrage rapide » dans ses paramètres)' : '') : '') + '"><b>' + esc(b.n) + '</b>' + (b.open ? 'ouvert, ignoré' : fmtB(b.bytes)) + '</span>').join('') + '</div>' : '<div class="blist"><span>Aucun navigateur compatible trouvé</span></div>') : '';
    return seg + (m.id !== 'cache' ? '<p class="bmode-d' + (m.id === 'deep' ? ' warn' : '') + '">' + esc(m.d) + '</p>' : '') + list;
  }
  /* Navigateurs ouverts : leur cache ne peut pas être vidé. Proposer de les fermer (fermeture normale, comme la croix), ou de les ignorer.
     Renvoie false si l'utilisateur annule. */
  async function browserOpenAsk() {
    let sc = null; try { sc = await api('action', 'browserClean', 'scan'); S.scans.browserClean = sc; } catch (e) { return true; }
    const o = ((sc && sc.list) || []).filter(b => b.open);
    if (!o.length) return true;
    const many = o.length > 1, names = o.map(b => b.n);
    const r = await modal(many ? 'Navigateurs ouverts' : names[0] + ' est ouvert',
      '<p>' + (many ? names.slice(0, -1).join(', ') + ' et ' + names[names.length - 1] + ' sont ouverts' : names[0] + ' est ouvert') + ' : ' + (many ? 'leur' : 'son') + ' cache ne peut pas être vidé tant qu' + (many ? '’ils tournent' : '’il tourne') + '.</p>' +
      '<div class="bo-list">' + o.map(b => '<span>' + icon('globe') + '<b>' + esc(b.n) + '</b>' + fmtB(b.bytes) + '</span>').join('') + '</div>' +
      '<p class="mut">ZeroLag ' + (many ? 'les ferme' : 'le ferme') + ' normalement, comme avec la croix. Pensez à enregistrer un formulaire ou un téléchargement en cours. Vos onglets reviennent à la réouverture si le navigateur est réglé pour les restaurer.</p>',
      [{ label: 'Ignorer', cls: 'out', value: 'skip' }, { label: icon('x') + 'Fermer et nettoyer', cls: 'pri', value: 'close' }], 'bodlg');
    if (r === null || r === undefined) return false;
    if (r !== 'close') return true;
    const c = await api('browserClose', names) || {};
    if (c.left && c.left.length) { const pl = c.left.length > 1; toast(c.left.join(', ') + ' toujours ouvert' + (pl ? 's' : ''), (pl ? 'Ils tournent' : 'Il tourne') + ' en arrière-plan : cache ignoré.' + (c.left.includes('Edge') ? ' Pour Edge, désactivez « Démarrage rapide » dans ses paramètres (Système et performances).' : ''), 'warn'); }
    return true;
  }
  async function browserConfirm() {
    const m = bMode();
    if (m.id === 'cache') return true;
    return confirmDlg('Navigateurs : ' + m.label.replace('+ ', 'cache + ').toLowerCase(), (m.c || m.d) + ' Continuer ?');
  }

  /* ---------- Applications : tout ce qui est installé (désinstaller, restes) et celles à régler pour le jeu ---------- */
  const UN_SORT = { nom: ['Nom', (a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base', numeric: true })], taille: ['Taille', (a, b) => b.size - a.size], date: ['Date', (a, b) => (b.date || 0) - (a.date || 0)] };
  const UN_CARE = { driver: ['Pilote', 'Votre matériel peut en avoir besoin.'], runtime: ['Utile à d’autres programmes', 'Des jeux ou d’autres programmes peuvent s’en servir.'], anti: ['Anti-triche', 'Certains jeux refusent de se lancer sans lui.'], xbox: ['Jeux Xbox', 'Utile aux jeux du Microsoft Store et du Game Pass.'] };
  const unSel = () => (S.unSel = S.unSel || new Set());
  const unOk = a => a.st !== 'lock' && a.st !== 'off';
  const unList = () => { const q = fold((S.unQ || '').trim()).split(/\s+/).filter(Boolean), k = UN_SORT[S.unSort || 'nom'][1], n = UN_SORT.nom[1]; return (S.un || []).filter(a => { const f = fold(a.name + ' ' + a.pub); return q.every(w => f.includes(w)); }).sort((a, b) => k(a, b) || n(a, b)); };
  function vAll() {
    if (!S.un) return S.unErr ? '<div class="empty">' + esc(S.unErr) + '</div>' : '<div class="empty">Lecture des applications installées…</div>';
    const L = unList(), sel = unSel(), on = S.un.filter(a => sel.has(a.id)), sz = on.reduce((t, a) => t + a.size, 0);
    const row = a => { const c = UN_CARE[a.care], s = sel.has(a.id), i = S.un.indexOf(a);
      return '<div class="un-r' + (s ? ' sel' : '') + (unOk(a) ? '' : ' off') + '"' + (unOk(a) ? ' data-unc="' + i + '"' : '') + '>' + (unOk(a) ? '<button class="cx" role="checkbox" aria-checked="' + s + '" aria-label="Choisir ' + esc(a.name) + '" data-unc="' + i + '">' + icon('ok') + '</button>' : '<span></span>') + '<span class="app-logo">' + esc((a.name.match(/[\p{L}\p{N}]/u) || ['?'])[0].toUpperCase()) + '</span>' +
        '<div class="nm"><b title="' + esc(a.name) + '">' + esc(a.name) + '</b>' + (a.st === 'lost' ? '<span class="badge adm" title="Le programme de désinstallation n’existe plus : ZeroLag peut retirer ce qu’il en reste">Désinstalleur absent</span>' : '') + (a.store ? '<span class="badge rb">Microsoft Store</span>' : '') + (c ? '<span class="badge rb" title="' + esc(c[1]) + '">' + esc(c[0]) + '</span>' : '') + (a.run ? '<span class="badge live">En cours</span>' : '') + '<small>' + esc([a.pub || 'Éditeur inconnu', a.ver].filter(Boolean).join(' · ')) + '</small></div>' +
        '<span class="sz">' + (a.size ? fmtB(a.size) : '') + '</span><span class="dt">' + (a.date ? new Date(a.date).toLocaleDateString('fr-FR') : '') + '</span>' +
        (a.st === 'lock' ? '<span class="un-n">Gardée par Windows</span>' : a.st === 'off' ? '<span class="un-n" title="Branchez le disque où elle est installée">Disque débranché</span>' : '<button class="btn out" data-un="' + i + '">' + icon('trash') + (a.st === 'lost' ? 'Retirer' : 'Désinstaller') + '</button>') + '</div>'; };
    return '<div class="card un-l">' + (L.length ? L.map(row).join('') : '<div class="empty">Aucune application ne correspond à « ' + esc((S.unQ || '').trim()) + ' ».</div>') + '</div>' +
      (on.length ? '<div class="un-f"><b>' + on.length + (on.length > 1 ? ' choisies' : ' choisie') + '</b><span>' + (sz ? fmtB(sz) : '') + (on.length > 1 ? (sz ? ' · ' : '') + 'désinstallées l’une après l’autre' : '') + '</span><button class="btn" data-act="unNone">Annuler</button><button class="btn pri" data-act="unGo">' + icon('trash') + 'Désinstaller</button></div>' : '');
  }
  async function unLoad() {
    return share('un', async () => {
      S.unAt = Date.now(); try { S.un = await api('unList'); S.unErr = ''; } catch (e) { S.unErr = 'Windows n’a pas donné la liste. Cliquez sur « Actualiser ».'; if (S.sub === 'detectees') render(false, true); return; }
      const ids = new Set(S.un.map(a => a.id)); for (const x of [...unSel()]) if (!ids.has(x)) S.unSel.delete(x); if (S.sub === 'detectees') render(false, true);
      const put = z => { let n = 0; for (const a of S.un || []) if (z && z[a.id]) { a.size = z[a.id]; n++; } if (n && S.sub === 'detectees' && S.tab === 'optim') render(false, true); }; api('unSizes').then(z => { put(z); return api('unSizes', 1); }).then(put).catch(() => {});
    });
  }
  const unNames = L => L.map(a => a.name).join(', ');
  /* Demande l'accord, lance les programmes de désinstallation l'un après l'autre, puis cherche ce qu'ils ont laissé. */
  async function unAsk(L) {
    if (S.unBusy || !L.length) return; const one = L.length === 1 ? L[0] : null, go = L.filter(a => a.st !== 'lost'), direct = go.filter(a => a.direct), care = L.filter(a => a.care), run = go.filter(a => a.run && !a.direct);
    if (go.length) {
      const p = t => '<p>' + t + '</p>', b = l => '<b>' + esc(unNames(l)) + '</b>';
      const h = one ? p(one.direct ? 'Attention : ' + esc(one.name) + ' se désinstalle directement, sans autre fenêtre. La suppression commence dès que vous cliquez sur « Désinstaller maintenant ».' + (one.run ? ' Il sera fermé.' : '') + ' Ses réglages locaux peuvent être supprimés.' : 'Le programme de désinstallation de ' + esc(one.name) + ' va s’ouvrir : suivez ses étapes, rien n’est supprimé avant votre validation.' + (one.run ? ' Fermez d’abord ' + esc(one.name) + '.' : '')) + p('ZeroLag cherche ensuite ce qui a été laissé, et vous choisissez.')
        : p('Les programmes de désinstallation s’ouvrent l’un après l’autre : suivez leurs étapes. ZeroLag cherche ensuite ce qu’ils ont laissé, et vous choisissez.') + '<ul class="ret-l">' + L.map(a => '<li>' + esc(a.name) + '</li>').join('') + '</ul>' + (direct.length ? p('Sans autre fenêtre, supprimé dès leur tour : ' + b(direct) + '.') : '') + (run.length ? p('À fermer d’abord : ' + b(run) + '.') : '');
      const w = care.length ? '<div class="un-w">' + icon('alert') + '<span>' + care.map(a => (one ? '' : '<b>' + esc(a.name) + '</b> : ') + UN_CARE[a.care][1]).join('<br>') + '</span></div>' : '';
      if (!(await modal(one ? 'Désinstaller ' + one.name + ' ?' : 'Désinstaller ' + L.length + ' applications ?', h + w, [{ label: 'Annuler', value: false, cls: 'ghost' }, { label: one && one.direct ? 'Désinstaller maintenant' : 'Désinstaller', value: true, cls: 'pri' }]))) return;
    }
    S.unBusy = true; const res = L.map(() => ''); let stop = false;
    try {
      for (let i = 0; i < L.length && !stop; i++) for (let again = true; again;) {
        again = false; const a = L[i]; let r; try { r = await api('unStart', a.id); } catch (e) { r = { ok: false, msg: errTxt(e) }; }
        if (!r.ok) { toast('Désinstallation impossible', a.name + ' : ' + (r.msg || 'refus de Windows'), 'bad'); res[i] = 'err'; break; }
        if (r.settings) { toast('Paramètres de Windows ouverts', 'Cherchez ' + a.name + ' dans la liste, puis « Désinstaller ».'); res[i] = 'set'; stop = L.length > 1; break; }
        const s = await unWait(a, i, L, res); res[i] = s.st; if (s.st === 'gone') break; if (s.st === 'stop') { stop = true; break; } if (s.st === 'skip') break;
        const more = i < L.length - 1; again = await modal(a.name + ' est toujours installé', '<p>' + (s.st === 'err' ? 'Windows a refusé : ' + esc(String(s.msg || '').slice(0, 300)) : 'L’opération a été annulée, ou s’est arrêtée avant la fin.') + '</p>', [{ label: more ? 'Passer à la suivante' : 'Fermer', value: false, cls: 'ghost' }, { label: 'Réessayer', value: true, cls: 'pri' }]) === true;
      }
    } finally { S.unBusy = false; }
    const done = L.filter((a, i) => res[i] === 'gone'); for (const a of done) unSel().delete(a.id);
    if (done.length) await unRest(); S.appsAt = 0; S.startupAt = 0; await unLoad(); loadFor();
  }
  /* Attend la fin du programme de l'éditeur ; se ferme toute seule. */
  async function unWait(a, i, L, res) {
    const direct = a.direct, n = L.length, txt = s => (direct ? 'Suppression en cours, sans autre fenêtre.' : s && s.idle ? 'La réponse se donne dans la fenêtre du lanceur du jeu.' : s && s.wait ? 'Désinstallé. Fermez la dernière fenêtre pour continuer.' : 'Suivez les étapes dans la fenêtre qui s’est ouverte. ZeroLag continue tout seul à la fin.');
    for (;;) {
      let fin = null; const w = modal(n > 1 ? 'Désinstallation ' + (i + 1) + ' sur ' + n : 'Désinstallation en cours', '<div class="un-p"><i></i><div><b>' + esc(a.name) + '</b><span>' + txt() + '</span></div></div>' + (n > 1 ? '<ul class="un-ql">' + L.map((x, k) => '<li class="' + (k < i ? (res[k] === 'gone' ? 'ok' : 'no') : k === i ? 'cur' : '') + '">' + (k < i ? icon(res[k] === 'gone' ? 'ok' : 'x') : '<i></i>') + esc(x.name) + '</li>').join('') + '</ul>' : ''),
        [{ label: n > 1 ? 'Tout arrêter' : 'Ne plus attendre', value: 'stop', cls: 'ghost' }].concat(n > 1 ? [{ label: 'Passer', value: 'skip' }] : [], direct ? [] : [{ label: 'C’est terminé', value: 'end' }])), box = $('#modal').firstElementChild;
      (async () => { while (box.isConnected) { await new Promise(r => setTimeout(r, 600)); const s = await api('unState').catch(() => null); if (!box.isConnected) return; if (s && s.st !== 'run') { fin = s; $('#modal').cancel(); return; } const t = box.querySelector('.un-p span'), v = nb(esc(txt(s))); if (t && t.innerHTML !== v) t.innerHTML = v; } })();
      const v = await w; if (fin) return fin; if (v === 'stop' || v === 'skip') { await api('unStop'); return { st: v }; } // le programme de l'éditeur reste ouvert : ZeroLag ne l'attend plus
      if (v === 'end') { const s = await api('unState', true); if (s.st !== 'run') return s; }
    }
  }
  /* Restes : rien n'est nettoyé sans une case cochée. */
  async function unRest() {
    const w = modal('Recherche des restes', '<div class="un-p"><i></i><div><b>Dossiers, registre, raccourcis…</b><span>Quelques secondes. Rien n’est modifié.</span></div></div>', []), box = $('#modal').firstElementChild; let R; try { R = await api('unLeft'); } catch (e) { R = null; } if (box.isConnected) $('#modal').cancel(); await w;
    const names = (R && R.apps) || [], who = names.length > 1 ? names.length + ' applications' : names[0] || '', it = (R && R.items) || [], lost = it.some(x => x.t === 'Entrée dans la liste de Windows');
    if (!it.length) { await api('unKeep'); return toast(names.length > 1 ? who + ' désinstallées' : who ? who + ' désinstallé' : 'Désinstallation terminée', R ? 'Aucun reste trouvé.' : 'La recherche des restes a échoué.', R ? '' : 'warn'); }
    S.unX = { R, sel: new Set(it.filter(x => x.safe).map(x => x.n)) };
    const row = x => '<button class="un-x' + (x.sure ? '' : ' w') + (S.unX.sel.has(x.n) ? ' sel' : '') + '" role="checkbox" aria-checked="' + S.unX.sel.has(x.n) + '"' + (x.need ? ' disabled' : ' data-unx="' + x.n + '"') + '><span class="cx">' + icon(x.need ? 'lock' : 'ok') + '</span><span class="ic">' + icon(x.k === 'dir' ? 'folder' : x.k === 'reg' ? 'gear' : 'ext') + '</span><span class="tx"><b>' + esc(x.t) + '</b><small title="' + esc(x.p) + '">' + (names.length > 1 ? esc(names[x.i]) + ' · ' : '') + esc(x.p) + (x.d ? ' : ' + esc(x.d) : '') + '</small></span><em>' + (x.k === 'reg' ? (x.vals ? x.vals + (x.vals > 1 ? ' valeurs' : ' valeur') : '') : x.bytes ? (x.more ? '> ' : '') + fmtB(x.bytes) : '') + '</em></button>';
    const grp = (t, l) => (l.length ? '<div class="un-g">' + t + '</div>' + l.map(row).join('') : ''), n = it.length, need = it.filter(x => x.need), pl = names.length > 1;
    const v = await modal((lost && !pl ? 'Retirer ' : 'Restes de ') + who, '<p>' + (lost && !pl ? esc(who) + ' n’a plus de désinstalleur. Voici ce qu’il en reste' : pl ? 'Elles ont laissé ' + n + ' éléments' : esc(who) + ' est désinstallé, mais il a laissé ' + n + (n > 1 ? ' éléments' : ' élément')) + '. Les dossiers vont à la Corbeille et le registre est enregistré avant : rien n’est perdu.</p>' +
      grp('Sûrs', it.filter(x => x.sure && !x.need)) + grp('À vous de voir', it.filter(x => !x.sure && !x.need)) + grp('Droits administrateur requis', need), [{ label: 'Tout garder', value: false, cls: 'ghost' }].concat(need.length ? [{ label: icon('lock') + 'Relancer en admin', value: 'admin' }] : [], [{ label: '<span id="unXb">' + unXl() + '</span>', value: true, cls: 'pri' }]), 'un');
    const sel = [...S.unX.sel]; S.unX = null;
    if (v === 'admin') { await api('unPend'); return relaunch(); }
    if (v !== true || !sel.length) { await api('unKeep'); return toast(lost && !pl ? 'Rien n’a été changé' : pl ? 'Applications désinstallées' : who + ' désinstallé', lost && !pl ? '' : 'Les restes sont gardés.'); }
    const box2 = modal('Nettoyage des restes', '<div class="un-p"><i></i><div><b>' + esc(who) + '</b><span>Envoi à la Corbeille…</span></div></div>', []), b2 = $('#modal').firstElementChild; let c; try { c = await api('unClean', sel); } catch (e) { c = { left: [errTxt(e)] }; } if (b2.isConnected) $('#modal').cancel(); await box2;
    const t = [c.bytes ? fmtB(c.bytes) + ' à la Corbeille' : c.dirs || c.links ? 'Mis à la Corbeille' : '', c.keys ? 'registre enregistré (Réglages › Historique)' : ''].filter(Boolean).join(' · '), l = (c.left || []).length;
    toast(l ? 'Restes nettoyés en partie' : 'Restes nettoyés', (t ? t + '.' : '') + (l ? ' Gardé' + (l > 1 ? 's' : '') + ' : ' + c.left.slice(0, 2).join(', ') + (l > 2 ? '…' : '') + ' (utilisé, ou trop gros pour la Corbeille).' : ''), l ? 'warn' : '');
  }
  /* Relance en administrateur demandée depuis la fenêtre des restes : elle revient toute seule. */
  async function unBack() {
    let n = 0; try { n = await api('unPending'); } catch (e) {} if (!n) return; while (!$('#modal').hidden) await new Promise(r => setTimeout(r, 500));
    S.unTab = 'tout'; go('optim', 'detectees'); await unRest(); S.unAt = 0; loadFor();
  }
  const unXl = () => { const s = S.unX.sel, b = S.unX.R.items.filter(x => s.has(x.n)).reduce((t, x) => t + x.bytes, 0); return icon('trash') + (b ? 'Nettoyer (' + fmtB(b) + ')' : 'Nettoyer'); };
  const unTab = () => S.unTab || 'tout';

  function vApps() {
    const all = unTab() === 'tout', tab = (k, t, n) => '<button data-untab="' + k + '" class="' + (unTab() === k ? 'on' : '') + '">' + t + (n === undefined ? '' : '<i>' + n + '</i>') + '</button>';
    let h = '<div class="bar-top"><h1 class="h1">Vos <em>applications</em></h1><span class="grow"></span><button class="btn" data-act="reloadApps">' + icon('refresh') + 'Actualiser</button></div>';
    h += '<p class="lead">' + (all ? 'Tout ce qui est installé sur ce PC. La désinstallation passe par le programme de l’éditeur, puis ZeroLag cherche ce qu’il a laissé.' : 'Lanceurs, messageries, logiciels de périphériques : réglez leur démarrage, fermez-les pendant le jeu et appliquez les bons réglages.') + '</p>';
    h += '<div class="un-bar"><div class="un-seg">' + tab('jeu', 'À régler pour le jeu', S.apps ? S.apps.length : undefined) + tab('tout', 'Toutes', S.un ? S.un.length : undefined) + '</div>' + (all ? '<label class="un-q">' + icon('search') + '<input id="unQ" type="text" spellcheck="false" autocomplete="off" placeholder="Chercher une application" aria-label="Chercher une application" value="' + esc(S.unQ || '') + '"></label><button class="un-so" data-act="unSort" title="Changer l’ordre : nom, taille, date d’installation">' + icon('sort') + UN_SORT[S.unSort || 'nom'][0] + '</button>' : '') + '</div>';
    if (all) return h + vAll();
    if (!S.apps) return h + '<div class="empty">Recherche des applications installées…</div>';
    if (!S.apps.length) return h + '<div class="empty">Aucune application connue détectée.</div>';
    return h + '<div class="grid apps-g">' + S.apps.map(a => {
      const st = a.startup || [];
      return '<div class="card app-card"><div class="app-h"><span class="app-logo">' + esc(a.name[0]) + '</span><div><h4>' + esc(a.name) + (a.version ? '<span class="app-v">v' + esc(a.version) + '</span>' : '') + '</h4><div class="meta"><span class="badge">' + esc(a.cat) + '</span>' +
        (a.running ? '<span class="badge live">En cours</span>' : '') + (a.heavy ? '<span class="badge adm">Gourmand</span>' : '') + '</div></div></div>' +
        st.map(s => { const i = (S.startup || []).findIndex(x => x.name === s.name && x.hive === s.hive && x.src === s.src); return '<div class="opt"><span>Lancement avec Windows<small title="' + esc(s.name + ' — ' + s.cmd) + '">' + esc(/^[\w.-]*[0-9A-F]{16,}/i.test(s.name) ? (s.cmd.split(/[\\/]/).pop().replace(/"/g, '').split(' ')[0] || 'Entrée de démarrage') : s.name) + '</small></span><button class="sw sm' + (s.enabled ? ' on' : '') + '" data-st="' + i + '" data-apps="1"></button></div>'; }).join('') +
        '<div class="opt"><span>Fermer pendant le Boost</span><button class="sw sm' + (a.boostClose ? ' on' : '') + '" data-bclose="' + a.id + '"></button></div>' +
        (a.tips.length ? '<button class="lk ap-t" data-atips="' + a.id + '">' + a.tips.length + ' conseil' + (a.tips.length > 1 ? 's' : '') + ' ›</button>' : '') +
        '<div class="app-f">' + (a.installed ? '<button class="btn out" data-uninst="' + a.id + '" title="Ouvre le programme de désinstallation de ' + esc(a.name) + '">' + icon('trash') + 'Désinstaller</button>' : '') + (a.running ? '<button class="btn" data-close="' + a.id + '" title="Fermer ' + esc(a.name) + ' maintenant">' + icon('x') + 'Fermer</button>' : '') + '</div></div>';
    }).join('') + '</div>';
  }

  /* ---------- Réglages du Boost propres à un jeu (fenêtre ouverte depuis Jeux › Mes jeux) ---------- */
  const gkey = exe => String(exe || '').split('\\').pop().toLowerCase();
  const gbase = p => String(p || '').split('\\').pop().toLowerCase();
  const noAuto = () => (S.settings && S.settings.noAuto) || [];
  const watchedGames = () => (S.games || []).filter(g => !noAuto().includes(gkey(g.exe))); // jeux dont le lancement déclenche le Boost automatique
  const noOv = () => (S.settings && S.settings.noOv) || []; // jeux sans compteur FPS // jeux exclus du Boost automatique (« Jouer » boost toujours)
  const gcfgOf = exe => (S.gameCfgs || {})[gkey(exe)] || null;
  const gameLabel = k => { const g = (S.games || []).find(x => gkey(x.exe) === k); return g ? g.name : String(k).replace(/\.exe$/i, ''); };
  const GC_OPTS = [['plan', 'Mettre l’alimentation à pleine puissance'], ['pauseUpdate', 'Mettre Windows en pause (mises à jour, indexation)'], ['sync', 'Suspendre la synchronisation cloud'], ['back', 'Faire passer les programmes de fond après ce jeu'], ['net', 'Donner la priorité réseau à ce jeu']];
  function gcfgBody() {
    const exe = S.gcfgExe, c = gcfgOf(exe), gen = S.boostCfg || {};
    let h = '<div class="row hl gc-main"><div><div class="row-t">Réglages propres à ce jeu</div><div class="row-d">' + (c ? 'Activé : ces réglages remplacent ceux de la page Boost quand ce jeu lance le Boost (bouton Jouer ou Boost automatique).' : 'Désactivé : le jeu suit les réglages généraux de la page Boost.') + '</div></div><button class="sw' + (c ? ' on' : '') + '" data-gcfg="on"></button></div>';
    if (!c) return h;
    h += '<div class="gc-opts">' + GC_OPTS.map(([k, t]) => '<div class="row"><div><div class="row-t">' + t + (c[k] !== !!gen[k] ? ' <span class="badge prof">Différent du général</span>' : '') + '</div></div><button class="sw sm' + (c[k] ? ' on' : '') + '" data-gcfg="' + k + '"></button></div>').join('') + '</div>';
    const sel = new Set(c.close || []), apps = S.cands || [];
    h += '<div class="group" style="margin:14px 0 8px">Applications à fermer pour ce jeu</div><div class="chips">' +
      (S.cands ? apps.map(a => '<button class="chipt' + (sel.has(a.id) ? ' on' : '') + '" data-gclose="' + esc(a.id) + '">' + esc(a.name) + (a.running ? ' <small>● ouvert</small>' : '') + '</button>').join('') : '<span class="row-d">Détection des applications…</span>') + '</div>';
    return h;
  }
  async function gcfgOpen(g) {
    S.gcfgExe = g.exe;
    if (!S.boostCfg) { try { S.boostCfg = await api('boostConfig'); } catch (e) {} }
    if (!S.cands) getCands().then(() => { if (S.gcfgExe === g.exe) gcfgPaint(); });
    const p = modal('Boost pour ' + g.name, gcfgBody(), [{ label: 'Fermer', cls: 'pri' }], 'gcfg'); await p;
    S.gcfgExe = null; render(false, true);
  }
  function gcfgPaint() { const b = $('#modal .dlg-b'); if (!b) return; const f = fMark(document.activeElement, b); b.innerHTML = nb(gcfgBody()); names(b); fBack(f, b); }
  async function gcfgSet(k) {
    const exe = S.gcfgExe; if (!exe) return; const c = gcfgOf(exe);
    if (k === 'on') await api('gameCfg', exe, c ? null : {});
    else if (c) await api('gameCfg', exe, { [k]: !c[k] });
    S.gameCfgs = await api('gameCfgs'); gcfgPaint();
  }
  async function gcfgClose(id) {
    const exe = S.gcfgExe, c = exe && gcfgOf(exe); if (!c) return;
    const l = new Set(c.close || []); if (l.has(id)) l.delete(id); else l.add(id);
    await api('gameCfg', exe, { close: [...l] }); S.gameCfgs = await api('gameCfgs'); gcfgPaint();
  }
  /* Vraies cartes graphiques de ce PC (affichages virtuels et pilote de base de Windows exclus). */
  const gpuCount = () => ((S.sys && S.sys.gpus) || []).filter(g => /nvidia|geforce|amd|radeon|intel|arc\b/i.test(g.name || '')).length;
  const hues = {};
  function hue(g) {
    const ic = S.icons[g.exe], k = g.exe + (ic ? '+' : ''); if (hues[k] !== undefined) return hues[k];
    if (ic) { hues[k] = hueName(g.name); const im = new Image(); im.onload = () => { const h = hueOf(im); if (h !== null && h !== hues[k]) { hues[k] = h; if (S.sub === 'jeux' || S.sub === 'accueil') render(); } }; im.src = ic; return hues[k]; }
    return hues[k] = hueName(g.name);
  }
  const hueName = n => { let x = 7; for (const c of n) x = (x * 33 + c.charCodeAt(0)) >>> 0; return x % 360; };
  function hueOf(im) { // moyenne des pixels vifs, en cercle (rouge = 0 et 360)
    const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 24, 24); let a = 0, b = 0;
    const d = x.getImageData(0, 0, 24, 24).data; for (let i = 0; i < d.length; i += 4) { const R = d[i], G = d[i + 1], B = d[i + 2], M = Math.max(R, G, B), m = Math.min(R, G, B), w = (M - m) * d[i + 3] / 65025; if (w < .15) continue; const h = (M === R ? ((G - B) / (M - m) + 6) % 6 : M === G ? (B - R) / (M - m) + 2 : (R - G) / (M - m) + 4) * Math.PI / 3; a += Math.cos(h) * w; b += Math.sin(h) * w; }
    return Math.hypot(a, b) < 1 ? null : Math.round((Math.atan2(b, a) * 180 / Math.PI + 360) % 360);
  }
  /* Réglages Windows d'un jeu : sur son vrai programme (le magasin déclare parfois un simple lanceur, sur lequel ils n'auraient aucun effet). */
  const gReal = g => g.real || g.exe;
  const gTips = g => TIPS.find(g.exe, g.orig || g.name); // conseils : nom d'origine, même si le jeu est renommé
  const gstLoad = async g => { S.gst[g.exe] = await api('exeStates', gReal(g)); };
  const hiddenLine = () => { const n = (S.hidden || []).length; return n ? '<div class="g-hid">' + icon('eyeoff') + n + ' jeu' + (n > 1 ? 'x masqués' : ' masqué') + '<button class="lk" data-act="hiddenGames">Voir et réafficher</button></div>' : ''; };
  const getHidden = () => api('hiddenGames').then(l => { S.hidden = l || []; }).catch(() => {});
  async function hiddenDlg() {
    await getHidden(); const L = S.hidden; if (!L.length) return render();
    const v = await modal('Jeux masqués', '<p class="row-d" style="margin:0 0 10px">Un jeu masqué n’apparaît plus dans l’app et ne déclenche plus rien. Cliquez dessus pour le réafficher.</p><div class="procs">' + L.map((g, i) => '<button class="proc" data-mv="' + i + '"><span><b>' + esc(g.name) + '</b><small title="' + esc(g.exe) + '">' + esc(g.store) + ' · ' + esc(g.exe) + '</small></span><em>Réafficher</em></button>').join('') + '</div>', [{ label: 'Fermer', value: null, cls: 'pri' }]);
    if (v === null || v === undefined || !L[v]) return;
    await api('unhideGame', L[v].exe); await gamesNow(); toast('Jeu réaffiché', L[v].name);
  }
  async function renameDlg(g) {
    const p = modal('Renommer le jeu', '<label class="fld"><span>Nom affiché dans ZeroLag</span><input type="text" id="gName" maxlength="60" spellcheck="false" autocomplete="off" value="' + esc(g.name) + '"></label>' + (g.orig ? '<p class="row-d" style="margin:10px 0 0">Nom d’origine : ' + esc(g.orig) + '</p>' : ''),
      [{ label: 'Annuler', value: null, cls: 'ghost' }].concat(g.orig ? [{ label: 'Nom d’origine', value: '' }] : [], [{ label: 'Enregistrer', value: m => m.querySelector('#gName').value, cls: 'pri' }]));
    const f = $('#gName'); f.focus(); f.select(); f.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#modal .btn.pri').click(); } };
    const v = await p; if (v === null || v === undefined || v.trim() === g.name) return;
    const r = await api('renameGame', g.exe, v); if (!r.ok) return toast('Jeu non renommé', r.msg, 'warn');
    if (S.sessions) S.sessions = (await api('sessions').catch(() => null)) || S.sessions; await gamesNow(); toast('Jeu renommé', r.name);
  }
  /* Liste gardée par l'app, sans refaire la recherche sur les disques. */
  const seenPage = () => S.tab === 'accueil' || (S.tab === 'jeux' && S.sub === 'jeux');
  const getSeen = () => api('gamesSeen').then(l => { const was = JSON.stringify(S.gSeen || []); S.gSeen = l || []; if (seenPage() && JSON.stringify(S.gSeen) !== was) render(); }).catch(() => {});
  /* Jeu reconnu à l'écran pendant un Boost mais absent de la liste : ajouté en un clic, ou ignoré pour de bon. */
  function seenHtml() {
    const g = (S.gSeen || [])[0]; if (!g) return '';
    return '<div class="card lost seen"><span class="ri">' + icon('pad') + '</span><div class="tx"><b>' + esc(g.name) + ' n’est pas dans votre liste</b><small title="' + esc(g.exe) + '">ZeroLag l’a reconnu pendant un Boost. Ajoutez-le pour profiter du Boost automatique, du compteur FPS et des rapports.</small></div>' +
      '<div class="home-btns"><button class="btn out" data-act="seenNo" title="Ne plus proposer ce programme">Ignorer</button><button class="btn pri" data-act="seenAdd">' + icon('plus') + 'Ajouter</button></div></div>';
  }
  async function gamesNow() { S.games = await api('gamesKnown'); await Promise.all([getHidden()].concat(S.games.filter(g => !S.gst[g.exe]).map(gstLoad))); render(); loadIcons(); }
  function vGames() {
    let h = '<div class="bar-top"><h1 class="h1">Vos <em>jeux</em></h1><span class="grow"></span><button class="btn" data-act="addGameProc" title="Lancez le jeu, puis choisissez-le parmi les applications ouvertes">' + icon('plus') + 'Jeu ouvert</button><button class="btn out" data-act="addGame" title="Choisir le fichier .exe du jeu">' + icon('plus') + 'Fichier du jeu…</button></div>';
    h += '<p class="lead">Jeux Steam, Epic, EA, Ubisoft, GOG, Battle.net, Xbox, Riot, Rockstar et HoYoverse, Roblox et Minecraft trouvés automatiquement. Réglages appliqués au programme du jeu, annulables à tout moment. <button class="lk" data-act="gHelp" aria-expanded="' + !!S.gHelp + '">' + (S.gHelp ? 'Masquer l’aide' : 'À quoi servent ces réglages ?') + '</button></p>';
    // « GPU dédié » : seulement avec deux cartes graphiques (ou s'il est déjà activé pour un jeu, pour pouvoir l'enlever)
    const two = gpuCount() > 1 || (S.games || []).some(g => (S.gst[g.exe] || {})['exe:gpu:' + gReal(g)]);
    if (S.gHelp) h += '<div class="legend' + (two ? ' l4' : '') + '">' +
      (two ? '<div><b>' + icon('chip') + 'GPU dédié</b><span>Windows lance le jeu sur la carte graphique la plus puissante de ce PC, qui en a deux.</span></div>' : '') +
      '<div><b>' + icon('image') + 'Plein écran classique</b><span>Désactive les « optimisations plein écran » de Windows pour ce jeu : à essayer si l’image saccade ou si le jeu se fige en Alt+Tab.</span></div>' +
      '<div><b>' + icon('bolt') + 'Boost auto</b><span>Le Boost s’active tout seul au lancement de ce jeu. « Jouer » le lance toujours.</span></div>' +
      '<div><b>' + icon('screen') + 'Compteur FPS</b><span>Affiche le compteur pendant ce jeu, s’il est activé dans Jeux › Compteur FPS.</span></div></div>';
    h += seenHtml();
    if (!S.games) return h + '<div class="empty">Recherche des jeux installés…</div>';
    if (!S.games.length) return h + '<div class="empty">Aucun jeu trouvé. Ajoutez le .exe de votre jeu.</div>' + hiddenLine();
    const anyTips = S.games.some(g => gTips(g));
    const hd = '<div class="games-h"><span></span><span></span>' + (two ? '<span>GPU dédié</span>' : '') + '<span>Plein écran classique</span><span>Boost auto</span><span>Compteur FPS</span><span></span></div>';
    return h + '<div class="games" style="--gn:' + (two ? 4 : 3) + '">' + hd + S.games.map((g, i) => {
      const st = S.gst[g.exe] || {}, ic = S.icons[g.exe];
      const opt = (k, l, tip) => { const id = 'exe:' + k + ':' + gReal(g); return '<label title="' + esc(l + ' : ' + (tip || '')) + '"><button class="sw sm' + (st[id] ? ' on' : '') + '" data-exe="' + i + '" data-k="' + k + '"></button></label>'; };
      // interrupteurs « par jeu » enregistrés dans les réglages de l'app (liste des jeux exclus, clé = nom du programme)
      const ex = (lst, attr, l, tOn, tOff) => (k => { const on = !lst.includes(k); return '<label title="' + esc(l + ' : ' + (on ? tOn : tOff)) + '"><button class="sw sm' + (on ? ' on' : '') + '" ' + attr + '="' + esc(k) + '"></button></label>'; })(gbase(g.exe));
      return '<div class="card game" style="--h:' + hue(g) + '"><span class="game-ic"' + (ic ? ' style="background-image:url(' + ic + ')"' : '') + '>' + (ic ? '' : esc(g.name[0])) + '</span><div style="min-width:0"><h4 title="' + esc(g.name) + '"><span>' + esc(g.name) + '</span><button class="g-pen" data-rngame="' + i + '" title="Renommer" aria-label="Renommer ' + esc(g.name) + '">' + icon('pen') + '</button></h4><div class="path' + (g.gone ? ' gone' : '') + '" title="' + esc(g.gone ? 'Fichier déplacé, supprimé ou disque débranché. Retirez ce jeu puis ajoutez-le de nouveau : ' + g.exe : g.exe) + '"><b>' + (g.gone ? 'Introuvable' : esc(g.store)) + '</b> ' + esc(g.exe) + '</div></div>' +
        '<div class="game-opts">' + (two ? opt('gpu', 'GPU dédié', 'Windows lance ce jeu sur la carte graphique la plus puissante.') : '') + opt('fso', 'Plein écran classique', 'Désactive les « optimisations plein écran » de Windows pour ce jeu : utile si l’image saccade ou si le jeu se fige en Alt+Tab.') +
          // Boost auto et Compteur FPS : actifs par défaut, désactivables jeu par jeu (choix gardé si le jeu est détecté de nouveau). « Jouer » lance toujours le Boost.
          ex(noAuto(), 'data-noauto', 'Boost auto', 'le lancement de ce jeu déclenche le Boost automatique. Cliquer pour l’exclure.', 'exclu. Le bouton « Jouer » lance toujours le Boost.') +
          ex(noOv(), 'data-noov', 'Compteur FPS', 'affiché pendant ce jeu (si le compteur est activé dans Jeux › Compteur FPS). Cliquer pour le masquer pour ce jeu.', 'jamais affiché pendant ce jeu.') + '</div>' +
        '<div class="game-btns">' + '<button class="btn ghost gcfg-b' + (gcfgOf(g.exe) ? ' on' : '') + '" data-gcfgopen="' + i + '" title="Réglages du Boost pour ce jeu">' + icon('bolt') + '<span class="tips-lbl">Boost' + (gcfgOf(g.exe) ? ' perso' : '') + '</span></button>' + (gTips(g) ? '<button class="btn ghost" data-tips="' + i + '" title="Réglages conseillés dans ce jeu">' + icon('bulb') + '<span class="tips-lbl">Conseils</span></button>' : anyTips ? '<button class="btn ghost ph" tabindex="-1" aria-hidden="true">' + icon('bulb') + '<span class="tips-lbl">Conseils</span></button>' : '') + '<button class="btn ghost" data-rmgame="' + i + '" title="' + (g.store === 'Ajouté' ? 'Retirer de la liste' : 'Masquer ce jeu : plus de Boost auto ni de compteur FPS') + '">' + icon(g.store === 'Ajouté' ? 'x' : 'eyeoff') + '</button>' + '<button class="btn pri" data-play="' + i + '">' + icon('play') + 'Jouer</button></div></div>';
    }).join('') + '</div>' + hiddenLine();
  }


  /* ---------- Accueil : analyse du PC, Boost, jeux ---------- */
  function presetPending(p) {
    let skipped = 0; const pv = adapt(p).values;
    for (const id in pv) { const t = C.byId(id); if (!valOk(S.states[id])) continue; if (t.admin && !S.info.admin) { if (pv[id] !== S.states[id]) skipped++; continue; }
      if (pv[id] === S.states[id]) delete S.pending[id]; else S.pending[id] = pv[id]; }
    for (const id in S.pending) if (!(id in pv) && C.byId(id) && C.byId(id).sub !== 'services') delete S.pending[id];
    return skipped;
  }
  const homePreset = () => C.PRESETS.find(p => p.id === S.homePreset) || recoPreset();
  /* Profil conseillé : Compétitif seulement avec un jeu compétitif installé (effets visuels coupés et souris sans accélération n'apportent rien aux autres). */
  const compGame = () => (S.games || []).find(g => TIPS.competitive(g.exe, g.orig || g.name));
  const recoPreset = () => C.PRESETS.find(p => p.id === (compGame() ? 'compet' : 'perf')) || C.PRESETS[C.PRESETS.length - 1];
  const recoWhy = () => { const g = compGame(); return g ? 'Conseillé : jeu compétitif installé (' + g.name + ')' : 'Conseillé : aucun jeu compétitif trouvé sur ce PC'; };
  /* ---------- Profil matériel (analyse adaptée à chaque PC) ---------- */
  function pcProf() {
    const s = S.sys; if (!s) return null;
    const g = s.gpus || [], ram = s.ram || 0;
    const dOut = g.filter(x => HW.dedicated(x.name)), iOut = g.filter(x => !dOut.includes(x)), dgpu = dOut.length > 0;
    const main = dOut[0] || g[0] || {}, hagsOk = dOut.some(x => HW.hags(x.name));
    const scr = g.find(x => x.w && x.hz) || main, topHz = scr.modeHz || scr.maxHz || 0; // carte qui affiche l'image (portable : souvent la puce intégrée) ; fréquence maximale à la définition actuelle
    const mhz = s.ramMhz || 0, rt = s.ramType || 0, rated = HW.ramRated(s.ramParts, rt), sup = HW.support(main.name);
    return {
      dgpu, igpu: !dgpu, hagsOk, main,
      lowRam: ram > 0 && ram <= 8.6 * GB, ramPct: ram && s.ramFree ? Math.round((1 - s.ramFree / ram) * 100) : null,
      hdd: /hdd/i.test(s.sysMedia || ''), ssd: /ssd/i.test(s.sysMedia || ''),
      weakCpu: (s.threads || 8) <= 4, hybrid: HW.hybrid(s.cpu, s.cores, s.threads), win11: HW.win11(s.build), scr, topHz,
      laptop: !!s.laptop, onBat: !!s.onBattery,
      hzLow: scr.hz >= 24 && topHz && scr.hz <= 75 && topHz >= scr.hz + 20 ? topHz : 0,
      xmp: !s.laptop && mhz > 0 && !HW.ramSerie(s.ramParts) && (rated ? rated >= mhz + 200 : ((rt === 26 || (!rt && mhz < 3000)) ? mhz <= 2400 : (rt === 34 || mhz >= 4000) ? mhz <= 4800 : false)) ? mhz : 0,
      ramRated: rated,
      // Écran relié à la carte mère : sur un PC fixe, l'image sort du processeur graphique intégré alors qu'une carte graphique est présente
      igpuOut: !s.laptop && dOut.length && iOut.some(x => x.w > 0) && !dOut.some(x => x.w > 0) ? dOut[0].name : '',
      drvSup: sup, drvOld: dgpu && sup !== 'old' && main.drvAge > (sup === 'sec' ? 365 : 180) ? main.drvAge : 0,
      vbs: s.vbs || 0
    };
  }
  /* Valeurs d'un profil ajustées au matériel (+ raisons affichées). back : réglages d'un profil plus strict, activés par ZeroLag, à remettre comme avant
   * (sans cela, passer de Compétitif à Équilibré laissait les effets coupés et la souris sans accélération). */
  function adapt(p) {
    const pr = pcProf(), values = Object.assign({}, p.values), notes = [], back = new Set(), mine = new Set(S.mine || []);
    // Windows ou le pilote ont pu les activer d'eux-mêmes : « Réglages d’origine » ne les coupe que si c'est ZeroLag qui les a activés
    if (p.id === 'eco') { for (const id of ['hags', 'windowedOpt']) if (S.states[id] === true && !mine.has(id)) delete values[id]; return { values, notes, back }; }
    if (pr) {
      if (C.x3dDual(S.sys && S.sys.cpu) && values.powerPlan) { values.powerPlan = 0; notes.push('mode Équilibré gardé pour ce Ryzen X3D (le pilote AMD y place le jeu sur les cœurs à cache 3D)'); }
      if (pr.laptop && values.powerPlan) { values.powerPlan = 0; notes.push('mode Équilibré gardé sur portable, le Boost monte la puissance pendant le jeu'); }
      if (!pr.win11) { delete values.windowedOpt; delete values.widgets; notes.push('sans les réglages propres à Windows 11'); }
      if (!pr.hagsOk && 'hags' in values) { delete values.hags; notes.push('planification GPU non proposée par cette carte graphique'); }
      if (pr.hdd && values.startupDelay) { delete values.startupDelay; notes.push('programmes toujours lancés l’un après l’autre au démarrage (disque dur)'); }
      if ((pr.igpu || pr.weakCpu) && p.id === 'perf') { values.visualFx = values.transparency = true; notes.push('effets visuels allégés (' + (pr.igpu ? 'graphique intégré' : 'processeur ' + S.sys.threads + ' threads') + ')'); }
      if ((pr.lowRam || pr.weakCpu) && p.id === 'perf') { values.bgApps = true; notes.push('applications du Store en arrière-plan coupées (' + (pr.lowRam ? Math.round(S.sys.ram / GB) + ' Go de mémoire' : 'processeur ' + S.sys.threads + ' threads') + ')'); }
    }
    for (const id in C.PRESETS[C.PRESETS.length - 1].values) if (!(id in values) && S.states[id] === true && mine.has(id)) { values[id] = false; back.add(id); }
    return { values, notes, back };
  }
  /* Poids d'un réglage sur CE PC, jauge par jauge (f = fluidité, l = temps de réaction, r = réactivité de Windows).
   * Un réglage compte plus là où il agit vraiment sur ce matériel, 0 s'il n'y sert à rien (il ne compte alors ni dans l'optimal ni dans le gain). */
  function hwW(t) {
    const pr = pcProf(), W = (f, l, r) => ({ f, l: l === undefined ? f : l, r: r === undefined ? (l === undefined ? f : l) : r });
    if (!pr) return W(1);
    const s = S.sys || {}, thr = s.threads || 8, ramGo = (s.ram || 0) / GB, hiHz = (pr.topHz || pr.scr.hz || 60) >= 120;
    const roomy = !pr.lowRam && ramGo >= 24 && thr >= 12 && !pr.hdd; // PC large : le fond pèse peu
    const busy = pr.ramPct != null && pr.ramPct >= 80; // mémoire déjà presque pleine
    switch (t.id) {
      case 'gameMode': return W(pr.weakCpu ? 1.6 : pr.hybrid ? 1.3 : thr >= 16 ? 0.7 : 1); // ordonnancement : utile surtout avec peu de cœurs
      case 'gameDvr': return pr.igpu ? W(1.6, 1.4) : W(1); // capture : partage le graphique intégré
      case 'hags': return pr.hagsOk ? W(pr.weakCpu ? 1.4 : 1, pr.weakCpu ? 1.4 : 1, 0) : W(0);
      case 'windowedOpt': return W(1, hiHz ? 1.3 : 0.9, 0); // file d'images réduite : se sent plus sur écran rapide
      case 'mouseAccel': return W(0, 1, 0);
      case 'powerPlan': {
        if (C.x3dDual(s.cpu)) return W(0); // X3D : Équilibré est le bon réglage (pilote AMD)
        if (pr.laptop) return pr.onBat ? W(0.4) : W(1.4);
        return W(pr.hybrid ? 1.2 : 1, pr.hybrid ? 1.3 : 1, 1);
      }
      case 'hibernate': return W(0, 0, pr.hdd ? 1.3 : 0.6);
      case 'visualFx': case 'transparency': return pr.igpu || pr.weakCpu ? W(1.8, 0, 1.5) : pr.dgpu ? W(0.4, 0, 0.9) : W(1, 0, 1);
      case 'dns': return W(0, 0, 0.6); // DNS : chargement des pages et connexions, jamais le ping en partie
      case 'deliveryOpt': return W(0, 1, 0.5); // envoi P2P des mises à jour : occupe la connexion montante
      case 'bgApps': case 'widgets': case 'startupDelay': case 'telemetry': {
        const k = (pr.lowRam || busy ? 1.8 : 1) * (pr.hdd ? 1.4 : 1) * (pr.weakCpu ? 1.4 : 1) * (roomy ? 0.5 : 1);
        return W(Math.min(2.5, k), Math.min(2.5, k), Math.min(2.5, k * (pr.hdd ? 1.2 : 1)));
      }
      case 'menuDelay': return W(0, 0, pr.hdd ? 1.2 : 1);
      default: return W(1);
    }
  }
  const recoList = () => presetDiff(homePreset()).filter(x => !x.back); // revenir en arrière n'est jamais un conseil
  const recoIds = () => new Set(recoList().map(x => x.t.id));
  function adaptNote(p) {
    const pr = pcProf(); if (!pr || p.id === 'eco') return '';
    const n = adapt(p).notes; if (n.length) return 'Adapté à ce PC : ' + n.join(' · ') + '.';
    const why = [pr.laptop ? 'portable' : 'PC de bureau'];
    if (pr.hagsOk) why.push('carte graphique récente'); if (!pr.weakCpu) why.push('processeur ' + (S.sys.threads || '?') + ' threads'); if (!pr.lowRam) why.push(Math.round((S.sys.ram || 0) / GB) + ' Go de RAM');
    return 'Aucun ajustement nécessaire pour ce PC (' + why.join(', ') + ') : profil standard.';
  }
  async function analyze() {
    if (S.analyzing) return; S.analyzing = true; render();
    try {
      await Promise.all([
        refreshStates(),
        scanAll(),
        api('startupList').then(r => { S.startup = r; S.startupAt = Date.now(); }),
        (S.apps && Date.now() - (S.appsAt || 0) < 60000 ? Promise.resolve() : api('detectApps').then(r => { S.apps = r; S.appsAt = Date.now(); })),
        (S.games ? Promise.resolve() : api('games').then(r => { S.games = r; })),
        api('sysinfo').then(r => { S.sys = r; }).catch(() => {}),
        api('volumes').then(r => { S.vols = r; }).catch(() => {}),
        api('health').then(r => { S.health = r; }).catch(() => { S.health = null; })
      ]);
      await loadRebar();
      S.analysis = Date.now();
    } catch (e) { toast('Analyse incomplète', e.message, 'warn'); }
    S.analyzing = false; if (S.tab === 'accueil') { scPlay(); render(); }
  }
  /* Analyse = bilan de santé du PC (entretien, composants). Elle ne parle jamais des réglages : c'est le rôle des profils. */
  const CLEAN_LBL = { tempClean: 'Fichiers temporaires', recycleClean: 'Corbeille', browserClean: 'Navigateurs', pkgClean: 'Installateurs de pilotes', wuClean: 'Windows Update', werClean: 'Rapports d’erreurs', shaderClean: 'Shaders' };
  /* Reste après nettoyage (fichiers utilisés par Windows ou une application ouverte) : mis de côté 7 jours pour ne pas
   * laisser « Nettoyage recommandé » affiché alors qu'il n'y a rien de plus à supprimer. */
  const LEFT_K = 'zl.cleanLeft', LEFT_MS = 7 * 864e5;
  const leftGet = () => { try { const o = JSON.parse(localStorage.getItem(LEFT_K)) || {}; for (const k in o) if (Date.now() - o[k].at > LEFT_MS) delete o[k]; return o; } catch (e) { return {}; } };
  function leftSet(id, b) { const o = leftGet(); if (b > 0) o[id] = { b, at: Date.now() }; else delete o[id]; try { localStorage.setItem(LEFT_K, JSON.stringify(o)); } catch (e) {} }
  function cleanPlan() {
    const left = leftGet(), ids = cleanSel(), bytes = id => Math.max(0, ((S.scans[id] && S.scans[id].bytes) || 0) - ((left[id] || {}).b || 0));
    const all = ids.filter(id => bytes(id) > 0); // seulement ce qui est coché : la corbeille n'est jamais vidée sans que l'utilisateur l'ait choisi
    return { ids: all, total: all.reduce((t, id) => t + bytes(id), 0), parts: all.filter(id => bytes(id) >= 100 * MB).sort((x, y) => bytes(y) - bytes(x)).map(id => (CLEAN_LBL[id] || id) + ' ' + fmtB(bytes(id))) };
  }
  /* Lecteur presque plein : même règle partout (analyse, Disques, Infos). */
  const volLow = v => !!HW.space(v, (S.games || []).some(g => String(g.exe || '').slice(0, 1).toUpperCase() === String(v.l).toUpperCase()));
  const NO_IGN = /^(clean|admin|av|health|wear|rerr|reboot)/; // sécurité et nettoyage : jamais ignorables
  function checks() {
    const L = [];
    const cp = cleanPlan(), need = cp.total >= 500 * MB;
    L.push({ id: 'clean', ok: !need, icon: 'trash', t: need ? 'Nettoyage recommandé' : 'Fichiers inutiles', d: need ? fmtB(cp.total) + ' récupérables' + (cp.parts.length ? ' : ' + cp.parts.slice(0, 3).join(' · ') : '') : 'Rien d’important à nettoyer', go: 'entretien:nettoyage', w: cp.total > 5 * GB ? 10 : need ? 5 : 0 });
    if (scanB('recycleClean') >= GB && !cleanSel().includes('recycleClean')) L.push({ id: 'bin', info: true, ok: true, icon: 'trash', t: 'Corbeille : ' + fmtB(scanB('recycleClean')), d: 'Regardez ce qu’elle contient, puis videz-la : c’est définitif, ZeroLag Hub ne le fait pas à votre place', go: 'entretien:nettoyage' });
    if ((S.scans.wuClean || {}).old) L.push({ id: 'winold', info: true, ok: true, icon: 'disk', t: 'Ancien Windows encore présent', d: 'Le dossier Windows.old occupe souvent plus de 10 Go et ne sert plus. L’outil « Nettoyage de disque Windows » le supprime', go: 'entretien:nettoyage' });
    const heavy = (S.startup || []).filter(x => x.enabled).map(x => C.APPS.find(a => a.heavy && (a.run.test(x.name) || a.procs.some(p => String(x.cmd || '').toLowerCase().indexOf(p.toLowerCase()) >= 0)))).filter(Boolean);
    const hn = [...new Set(heavy.map(a => a.name))];
    L.push({ id: 'startup', ok: !hn.length, icon: 'power', t: 'Démarrage de Windows', d: hn.length ? hn.length + ' programme' + (hn.length > 1 ? 's' : '') + ' gourmand' + (hn.length > 1 ? 's' : '') + ' : ' + hn.slice(0, 3).join(', ') + (hn.length > 3 ? '…' : '') : 'Aucun programme gourmand au démarrage', go: 'optim:demarrage', w: Math.min(12, hn.length * 3) });
    if (S.sys) {
      const vols = (S.vols || []).filter(v => v.size > 0);
      if (vols.length) {
        for (const v of vols) {
          const pc = v.free / v.size, low = HW.space(v) === 'low', bad = v.health && !/healthy/i.test(v.health);
          if (bad) L.push({ id: 'health' + v.l, ok: false, icon: 'disk', t: 'Disque ' + v.l + ': à surveiller', d: 'Windows signale un problème sur ce disque (' + v.health + ') : sauvegardez vos données et lancez une analyse du lecteur', go: 'entretien:disques', w: 12 });
          if (low) L.push({ id: 'space' + v.l, ok: false, icon: 'disk', t: 'Disque ' + v.l + ': presque plein', d: fmtB(v.free) + ' libres (' + Math.round(pc * 100) + ' %)' + (v.sys ? (/ssd/i.test(v.media || '') ? ' : un SSD presque plein ralentit nettement' : ' : Windows ralentit quand la place manque') : ''), go: 'entretien:nettoyage', w: v.sys ? 10 : 3 });
        }
        // Disques qui contiennent des jeux : alerte plus tôt (mises à jour de jeux de plusieurs dizaines de Go)
        const gl = new Set((S.games || []).map(g => String(g.exe || '').slice(0, 1).toUpperCase()).filter(x => /[A-Z]/.test(x)));
        for (const v of vols) if (gl.has(String(v.l).toUpperCase()) && !L.some(x => x.id === 'space' + v.l)) {
          if (HW.space(v, true)) L.push({ id: 'gspace' + v.l, ok: false, icon: 'disk', t: 'Disque des jeux ' + v.l + ': presque plein', d: fmtB(v.free) + ' libres : les mises à jour de jeux (souvent 20 à 50 Go) risquent d’échouer' + (/ssd/i.test(v.media || '') ? ', et un SSD presque plein ralentit les chargements' : ''), go: 'entretien:nettoyage', w: v.free < 10 * GB ? 8 : 4 });
        }
        // Jeux installés sur un disque dur : chargements longs et saccades (le SSD est le vrai gain)
        for (const v of vols) if (gl.has(String(v.l).toUpperCase()) && /^hdd$/i.test(v.media || '') && !(v.sys && S.sys && /hdd/i.test(S.sys.sysMedia || ''))) {
          const n = (S.games || []).filter(g => String(g.exe || '').slice(0, 1).toUpperCase() === String(v.l).toUpperCase()).length;
          L.push({ id: 'ghdd' + v.l, ok: false, icon: 'disk', t: 'Jeux sur disque dur (' + v.l + ':)', d: n + ' jeu' + (n > 1 ? 'x' : '') + ' sur un disque dur : chargements longs et saccades dans les grands jeux. Déplacez-' + (n > 1 ? 'les' : 'le') + ' sur un SSD (Steam, Epic : « Déplacer le dossier d’installation »)', go: 'jeux:jeux', w: 5 });
        }
        if (!L.some(x => /^(health|space|gspace)/.test(x.id))) L.push({ id: 'disk', ok: true, icon: 'disk', t: 'Disques', d: vols.length + ' disque' + (vols.length > 1 ? 's' : '') + ' en bon état, espace suffisant' });
      } else {
        const tot = S.sys.cFree + S.sys.cUsed, pc = tot ? S.sys.cFree / tot : 1, low = HW.space({ size: tot, free: S.sys.cFree, sys: true }) === 'low';
        L.push({ id: 'disk', ok: !low, icon: 'disk', t: 'Espace sur C:', d: fmtB(S.sys.cFree) + ' libres (' + Math.round(pc * 100) + ' %)', go: 'entretien:nettoyage', w: low ? 10 : 0 });
      }
      // Démarrage rapide de Windows : « Arrêter » met Windows en veille prolongée, seul « Redémarrer » repart de zéro
      L.push({ id: 'uptime', ok: S.sys.uptime <= 10080, icon: 'restart', t: 'Dernier redémarrage', d: S.sys.uptime > 10080 ? 'Il y a ' + Math.floor(S.sys.uptime / 1440) + ' jours : ' + (S.sys.fastBoot ? 'avec le démarrage rapide de Windows, « Arrêter » ne repart pas de zéro. Choisissez « Redémarrer » de temps en temps pour libérer la mémoire' : 'redémarrez pour libérer la mémoire') : 'Récent', go: 'pc:infos', w: S.sys.uptime > 10080 ? 5 : 0 });
    }
    const pr = pcProf();
    if (pr) {
      const s = S.sys;
      if (pr.hzLow) L.push({ id: 'hz', ok: false, icon: 'screen', t: 'Fréquence de l’écran', d: 'Réglé à ' + pr.scr.hz + ' Hz alors que l’écran semble accepter ' + pr.hzLow + ' Hz : image plus fluide et moins de latence en le changeant', run: 'displaySettings', w: 8 });
      if (HW.ramFull(s.ram, s.ramFree)) L.push({ id: 'ramsat', ok: false, icon: 'ram', t: 'Mémoire saturée', d: fmtB(s.ramFree) + ' libres seulement (' + pr.ramPct + ' % utilisés) au moment de l’analyse : fermez les applications gourmandes (Moniteur) ou utilisez le Boost', go: 'pc:moniteur', w: 6 });
      else if (pr.lowRam) L.push({ id: 'lowram', ok: false, icon: 'ram', t: 'Mémoire limitée', d: Math.round(s.ram / GB) + ' Go de RAM : le Boost (fermeture des applis) et l’arrêt des applis en arrière-plan comptent beaucoup', go: 'jeux:boost', w: 3 });
      if (pr.hdd) L.push({ id: 'hdd', ok: false, icon: 'disk', t: 'Windows sur disque dur', d: 'Un SSD est le plus gros gain possible (démarrage, chargements). Windows le défragmente de lui-même chaque semaine : rien d’autre à régler', go: 'entretien:disques', w: 6 });
      if (pr.igpuOut) L.push({ id: 'igpu', ok: false, icon: 'screen', t: 'Écran branché sur la carte mère ?', d: 'L’image passe par le processeur graphique intégré alors que vous avez une ' + pr.igpuOut.replace(/^(NVIDIA|AMD)\s+/i, '') + ' : branchez le câble de l’écran sur la carte graphique (prises horizontales, plus bas à l’arrière du boîtier). Sinon vos jeux perdent des images, ou tournent sur la puce intégrée', w: 15 });
      if (!pr.laptop && s.modules === 1) L.push({ id: 'chan', ok: false, icon: 'ram', t: 'Une seule barrette de mémoire', d: 'Le processeur n’utilise que la moitié du débit mémoire (simple canal). Une 2e barrette identique (même référence) donne souvent 10 à 25 % d’images par seconde en plus dans les jeux limités par le processeur', go: 'pc:infos', w: 8 });
      if (pr.xmp && !pr.ramRated) L.push({ id: 'xmp', info: true, ok: true, icon: 'ram', t: 'Vitesse de la mémoire à vérifier', d: 'RAM à ' + pr.xmp + ' MHz (vitesse de base) : si vos barrettes sont vendues plus rapides, activez le profil XMP (Intel) ou EXPO (AMD) dans le BIOS', go: 'pc:infos' });
      else if (pr.xmp) L.push({ id: 'xmp', ok: false, icon: 'ram', t: 'Vitesse de la mémoire', d: pr.ramRated ? 'Barrettes vendues pour ' + pr.ramRated + ' MHz mais réglées à ' + pr.xmp + ' MHz : activez le profil XMP (Intel) ou EXPO (AMD) dans le BIOS, souvent 5 à 15 % de FPS en plus' : 'RAM à ' + pr.xmp + ' MHz (vitesse de base) : si vos barrettes sont vendues plus rapides, activez le profil XMP/EXPO dans le BIOS', go: 'pc:infos', w: pr.ramRated ? 8 : 4 });
      if (rebarOff()) L.push({ id: 'rebar', info: true, ok: true, icon: 'gpu', t: 'Resizable BAR inactif', d: 'Le processeur n’accède qu’à 256 Mo de la mémoire de la carte graphique à la fois : ' + REBAR_HOW, go: 'pc:infos' });
      const pf = s.pf;
      if (pf && !pf.auto) {
        const none = !(pf.use || []).length, sysMan = (pf.set || []).some(x => !x.m), maxMb = (pf.set || []).reduce((t, x) => t + (x.m || 0), 0);
        if (none) L.push({ id: 'pf', ok: false, icon: 'disk', t: 'Fichier d’échange désactivé', d: 'Quand la mémoire est pleine, les jeux gourmands plantent au lieu de ralentir : laissez Windows le gérer (réglage d’origine, redémarrage requis)', go: 'optim:fond', w: 6 });
        else if (!sysMan && maxMb < 4096) L.push({ id: 'pf', ok: false, icon: 'disk', t: 'Fichier d’échange trop petit', d: 'Limité à ' + maxMb + ' Mo : plantages possibles dans les jeux gourmands. Laissez Windows le gérer (réglage d’origine, redémarrage requis)', go: 'optim:fond', w: 4 });
      }
      if (pr.drvOld) L.push({ id: 'drv', ok: false, icon: 'gpu', t: 'Pilote graphique', d: 'Installé il y a ' + Math.round(pr.drvOld / 30) + ' mois : ' + (pr.drvSup === 'sec' ? 'cette carte ne reçoit plus que des correctifs de sécurité, une mise à jour par an suffit' : 'mettez-le à jour (' + (/nvidia|geforce/i.test(pr.main.name) ? 'application NVIDIA' : /radeon/i.test(pr.main.name) ? 'AMD Adrenalin' : 'Intel Graphics Software') + ') pour les optimisations des jeux récents'), go: 'entretien:pilotes', w: pr.drvSup !== 'sec' && pr.drvOld > 365 ? 5 : 3 });
      if (!pr.win11 && !/ltsc|server|iot/i.test(s.os || '')) L.push({ id: 'w10', info: true, ok: true, icon: 'win', t: 'Windows 10', d: Date.now() < Date.UTC(2027, 9, 13) ? 'Windows 10 ne reçoit plus que des correctifs de sécurité, gratuits si ce PC est inscrit (Paramètres › Windows Update), jusqu’au 12 octobre 2027. Windows 11 est gratuit si votre PC est compatible' : 'Windows 10 ne reçoit plus aucun correctif de sécurité : passez à Windows 11 (gratuit si votre PC est compatible)' });
      if (s.saver && !pr.onBat) L.push({ id: 'saver', ok: false, icon: 'battery', t: 'Économiseur d’énergie actif', d: 'Windows bride le processeur même sur secteur : à couper dans Paramètres › Système › Alimentation', w: 6, run: 'powerSettings' });
      if (pr.onBat) L.push({ id: 'bat', ok: false, icon: 'battery', t: 'Sur batterie', d: 'Branchez le secteur pour jouer : sur batterie, Windows bride le processeur et la carte graphique', go: 'optim:alim', w: 0 });
      if (pr.vbs === 2) L.push({ id: 'vbs', info: true, ok: true, icon: 'lock', t: 'Intégrité de la mémoire active', d: 'Protection de Windows (coût de 0 à 5 % en jeu selon les PC). ZeroLag Hub ne la désactive pas : c’est votre choix, dans Sécurité Windows › Isolation du noyau' });
    }
    healthChecks(L);
    if (!S.info.admin) L.push({ id: 'admin', ok: false, icon: 'lock', t: 'Mode administrateur', d: 'Certains nettoyages et réparations demandent les droits administrateur', act: 'relaunch', w: 0 });
    // Points ignorés par l'utilisateur (matériel qu'il ne changera pas, choix personnel) : affichés à part, hors score
    const ign = S.settings.anIgnore || [];
    for (const x of L) { x.canIgn = !x.ok && !x.info && !NO_IGN.test(x.id); if (x.canIgn && ign.includes(x.id)) Object.assign(x, { ok: true, info: true, ignored: true, canIgn: false, w: 0 }); }
    return L;
  }
  /* Bilan de santé : disques physiques, plantages, périphériques, mises à jour, antivirus, restauration, batterie, TRIM, réseau local. */
  function healthChecks(L) {
    const H = S.health; if (!H) return;
    const nv = (id, icon, t) => L.push({ id, info: true, ok: true, icon, t, d: 'Non vérifié : droits administrateur requis', act: 'relaunch' });
    if (H.disks) {
      const known = H.disks.filter(d => d.temp || d.wear || d.rerr !== null && d.rerr !== undefined);
      let bad = 0;
      for (const d of H.disks) {
        const ssd = /ssd/i.test(d.m || ''), nm = String(d.n || 'Disque').trim();
        if (ssd && d.wear >= 80) { bad++; L.push({ id: 'wear' + nm, ok: false, icon: 'disk', t: nm + ' : usé à ' + d.wear + ' %', d: 'Le SSD approche de sa fin de vie : sauvegardez vos données et prévoyez son remplacement', go: 'entretien:disques', w: 8 }); }
        const lim = d.tmax > 0 ? d.tmax - 5 : ssd ? 70 : 55;
        if (d.temp > 0 && d.temp >= lim) { bad++; L.push({ id: 'temp' + nm, ok: false, icon: 'disk', t: nm + ' à ' + d.temp + ' °C', d: 'Température élevée : ventilation insuffisante ou boîtier trop chaud', go: 'entretien:disques', w: 4 }); }
        if (d.rerr > 0) { bad++; L.push({ id: 'rerr' + nm, ok: false, icon: 'disk', t: nm + ' : erreurs de lecture', d: d.rerr + ' erreur' + (d.rerr > 1 ? 's' : '') + ' de lecture non corrigée' + (d.rerr > 1 ? 's' : '') + ' : sauvegardez vos données', go: 'entretien:disques', w: 8 }); }
      }
      if (!bad) { if (known.length) L.push({ id: 'phys', ok: true, icon: 'disk', t: 'Usure et température des disques', d: 'Normales' }); else if (!S.info.admin) nv('phys', 'disk', 'Usure et température des disques'); }
    }
    if (H.events) {
      const b2 = H.events.bsod || 0, pw = H.events.power || 0;
      if (b2) L.push({ id: 'bsod', ok: false, icon: 'x', t: b2 + ' écran' + (b2 > 1 ? 's' : '') + ' bleu' + (b2 > 1 ? 's' : '') + ' en 30 jours', d: 'Souvent un pilote ou la mémoire : mettez à jour les pilotes, et si ça continue, testez la mémoire (Diagnostic de mémoire Windows)', run: 'devMgr', w: Math.min(15, b2 * 5) });
      if (pw) L.push({ id: 'power', ok: false, icon: 'plug', t: pw + ' arrêt' + (pw > 1 ? 's' : '') + ' brutal' + (pw > 1 ? 'aux' : '') + ' en 30 jours', d: 'Coupure de courant, bouton maintenu ou PC figé : si ce n’était pas vous, vérifiez l’alimentation et les températures', w: Math.min(8, pw * 2) });
      if (!b2 && !pw) L.push({ id: 'crash', ok: true, icon: 'ok', t: 'Plantages', d: 'Aucun écran bleu ni arrêt brutal en 30 jours' });
    }
    const Y = H.sys;
    if (Y) {
      if (Y.pnp.length) L.push({ id: 'pnp', ok: false, icon: 'gear', t: Y.pnp.length + ' périphérique' + (Y.pnp.length > 1 ? 's' : '') + ' en erreur', d: Y.pnp.slice(0, 2).map(x => x.n + ' (' + ((DRV && DRV.CODES[x.c]) || 'code ' + x.c).toLowerCase() + ')').join(', ') + (Y.pnp.length > 2 ? '…' : '') + ' : voir Entretien › Pilotes', go: 'entretien:pilotes', w: Math.min(9, Y.pnp.length * 3) });
      else L.push({ id: 'pnp', ok: true, icon: 'plug', t: 'Périphériques', d: 'Aucun en erreur', go: 'entretien:pilotes' });
      const wo = S.drvWu && S.drvWu.ok && DRV ? DRV.offers(S.drvWu, S.drv).list.filter(u => u.def) : [];
      if (wo.length) L.push({ id: 'wudrv', info: true, ok: true, icon: 'update', t: wo.length + ' pilote' + (wo.length > 1 ? 's' : '') + ' proposé' + (wo.length > 1 ? 's' : '') + ' par Windows Update', d: 'Installation depuis Entretien › Pilotes, par Windows Update lui-même', go: 'entretien:pilotes' });
      if (Y.reboot) L.push({ id: 'reboot', ok: false, icon: 'restart', t: 'Redémarrage en attente', d: 'Redémarrez pour terminer l’installation des mises à jour', run: 'winUpdate', w: 4 });
      const av = Y.av;
      if (av && /normal|edr/i.test(av.mode || '')) {
        if (!av.rt) L.push({ id: 'av', ok: false, icon: 'shield', t: 'Protection en temps réel désactivée', d: 'L’antivirus de Windows ne surveille plus les fichiers : réactivez-la', run: 'winSecurity', w: 10 });
        else if (av.age > 7) L.push({ id: 'av', ok: false, icon: 'shield', t: 'Antivirus pas à jour', d: 'Définitions vieilles de ' + av.age + ' jours : lancez Windows Update', run: 'winUpdate', w: 5 });
        else L.push({ id: 'av', ok: true, icon: 'shield', t: 'Antivirus', d: 'Microsoft Defender actif et à jour' });
      } else if (av && /passive/i.test(av.mode || '')) L.push({ id: 'av', ok: true, icon: 'shield', t: 'Antivirus', d: 'Un autre antivirus protège ce PC (Microsoft Defender en veille)' });
      if (Y.rp) {
        if (!Y.rp.n) L.push({ id: 'rp', ok: false, icon: 'history', t: 'Aucun point de restauration', d: 'Activez la protection du système sur C: pour pouvoir revenir en arrière après un problème', run: 'sysProtect', w: 4 });
        else if (Y.rp.days > 60) L.push({ id: 'rp', ok: false, icon: 'history', t: 'Point de restauration ancien', d: 'Le dernier date de ' + Y.rp.days + ' jours : créez-en un (Entretien › Réparation)', go: 'entretien:reparation', w: 2 });
        else L.push({ id: 'rp', ok: true, icon: 'history', t: 'Points de restauration', d: Y.rp.n + ' disponible' + (Y.rp.n > 1 ? 's' : '') });
      } else if (!Y.admin) nv('rp', 'save', 'Points de restauration');
      if (Y.bat && Y.bat.design > 0) {
        const pc = Math.round(Y.bat.full / Y.bat.design * 100);
        L.push({ id: 'batw', ok: pc >= 70, icon: 'battery', t: 'Batterie', d: pc + ' % de sa capacité d’origine' + (pc < 70 ? ' : autonomie réduite, remplacement à envisager' : ''), w: pc < 70 ? 3 : 0 });
      }
      const ssds = (S.vols || []).some(v => /ssd/i.test(v.media || '')) || (H.disks || []).some(d => /ssd/i.test(d.m || ''));
      if ((ssds && Y.trimOff) || Y.careOff) L.push({ id: 'trim', ok: false, icon: 'disk', t: ssds && Y.trimOff ? 'TRIM désactivé' : 'Entretien automatique des disques coupé', d: ssds && Y.trimOff ? 'Les SSD ne sont plus informés des données effacées : ils ralentissent avec le temps' : 'Windows ne fait plus le TRIM des SSD ni la défragmentation des disques durs', run: 'trimOn', w: 6 });
    }
    if (H.gpu && !(pcProf() || {}).laptop) { // port de la carte graphique (NVIDIA)
      const G = H.gpu, nm = String(G.name).replace(/^NVIDIA (GeForce )?/i, '');
      if (G.w && G.wmax >= 8 && G.w <= 4) L.push({ id: 'pcie', ok: false, icon: 'gpu', t: 'Carte graphique bridée par son port', d: 'Votre ' + nm + ' ne communique que sur ' + G.w + ' voie' + (G.w > 1 ? 's' : '') + ' au lieu de ' + G.wmax + ' : PC éteint, vérifiez qu’elle est bien enfoncée dans le premier port long de la carte mère', w: 6 });
    }
    if (H.net && H.net.list.length) { // mêmes conseils que la page Réseau
      const K = NET.link(H.net), P = NET.ping(H.net.pg), T = NET.tips(H.net);
      for (const x of T) L.push(Object.assign({ id: x.id, ok: !x.bad, info: !x.bad, icon: K.wifi ? 'wifi' : 'net', t: x.t, d: x.d, w: x.w || 0, jeu: true }, x.run ? { run: x.run } : { go: 'optim:reseau' }));
      if (!T.some(x => x.bad)) L.push({ id: 'net', ok: true, icon: 'net', t: 'Connexion locale', d: K.title + (K.signal !== null ? ', signal ' + K.signal + ' %' : '') + (P && P.avg !== null ? ' · box à ' + P.avg + ' ms, stable' : '') });
    }
  }
  /* Bilan rangé par utilité : ce qui menace les données, ce qui freine les jeux, la santé du PC, le ménage ; puis ce qui va bien. */
  const AN_G = ['À traiter d’abord', 'Ce qui freine vos jeux', 'Santé du PC', 'Entretien', 'Bon à savoir', 'En ordre', 'Ignorés'];
  const AN_JEU = /^(igpu|pcie|hz|saver|bat$|chan|xmp|ramsat|lowram|hdd|ghdd|pf|drv)/, anGrp = x => (x.ignored ? 6 : x.ok ? (x.info ? 4 : 5) : /^(health|rerr|wear)/.test(x.id) ? 0 : x.jeu || AN_JEU.test(x.id) ? 1 : /^(clean|startup|uptime|disk|admin)/.test(x.id) ? 3 : 2);
  function checksHtml(L) {
    let g = -1; const tt = x => { const n = anGrp(x); if (n === g) return ''; g = n; return '<div class="group">' + AN_G[n] + '</div>'; };
    return '<div class="checks one">' + L.map(x => tt(x) + '<div class="card chk' + (x.info ? ' info' : x.ok ? ' ok' : ' warn') + '"><span class="chk-ic">' + icon(x.ok && !x.info ? 'ok' : x.icon) + '</span><div class="chk-t"><b>' + esc(x.t) + (x.ignored ? ' <em class="chk-ign">ignoré</em>' : '') + '</b><small>' + esc(x.d) + '</small></div>' +
      (x.ignored ? '<button class="btn ghost sm" data-act="anIgn" data-id="' + esc(x.id) + '" title="Compter à nouveau ce point">Rétablir</button>' : '') +
      (x.canIgn ? '<button class="btn ghost sm" data-act="anIgn" data-id="' + esc(x.id) + '" title="Ne plus compter ce point (matériel que vous ne changerez pas, choix personnel)">Ignorer</button>' : '') +
      (x.ok ? '' : x.run ? '<button class="btn out sm" data-run="' + x.run + '">' + (x.run === 'trimOn' ? 'Réactiver' : /^net(Tcp|Speed)$/.test(x.run) ? 'Corriger' : x.run === 'displaySettings' ? 'Régler' : 'Ouvrir') + '</button>' : x.act ? '<button class="btn out sm" data-act="' + x.act + '">Relancer</button>' : x.go ? '<button class="btn out sm" data-go="' + x.go + '">Voir</button>' : '') + '</div>').join('') + '</div>';
  }
  function anSorted() { return checks().sort((a, b) => anGrp(a) - anGrp(b) || (b.w || 0) - (a.w || 0)); }
  async function anIgn(id) {
    const ign = new Set(S.settings.anIgnore || []); ign.has(id) ? ign.delete(id) : ign.add(id);
    S.settings = await api('settings', { anIgnore: [...ign] });
    const box = document.querySelector('#modal .checks'); if (box) box.outerHTML = checksHtml(anSorted());
    render();
  }
  async function anDetail() {
    const L = anSorted();
    const clean = L.find(x => x.id === 'clean'), can = clean && !clean.ok;
    const r = await modal('Bilan de santé du PC', '<p class="an-sub">' + new Date(S.analysis).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + ' · lecture seule, rien n’a été modifié. ' + (L.some(x => anGrp(x) === 1) ? '' : 'Rien ne freine vos jeux sur ce PC. ') + 'Les réglages de Windows se choisissent avec les profils.</p>' + checksHtml(L),
      [{ label: 'Fermer', value: 0, cls: 'ghost' }].concat(can ? [{ label: icon('bolt') + 'Tout entretenir', value: 1, cls: 'pri' }] : []), 'wide an');
    if (r === 1) optimizeAll();
  }
  function scoreRing(sc) {
    const r = 52, c = 2 * Math.PI * r, col = sc >= 85 ? 'url(#zlg)' : sc >= 65 ? '#ffd24d' : '#ff8a4d';
    return '<svg class="ring" viewBox="0 0 128 128"><defs><linearGradient id="zlg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#19d3f0"/><stop offset="1" stop-color="#39f08a"/></linearGradient></defs>' +
      '<circle cx="64" cy="64" r="' + r + '" class="ring-bg"/><circle cx="64" cy="64" r="' + r + '" class="ring-fg" stroke="' + col + '" stroke-dasharray="' + (c * sc / 100).toFixed(1) + ' ' + c.toFixed(1) + '"/></svg>';
  }
  const scK = () => { const k = Math.min(1, (performance.now() - (S.scAt || -9e9)) / 900); return 1 - Math.pow(1 - k, 3); };
  function scPlay() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; S.scAt = performance.now();
    const f = () => { const b = $('.sc-n b'), c = $('.home-score .ring-fg'); if (b && c && b.dataset.v) { const v = +b.dataset.v * scK(); b.textContent = Math.round(v); c.setAttribute('stroke-dasharray', (2 * Math.PI * 52 * v / 100).toFixed(1) + ' 326.7'); } if (scK() < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }
  function vHome() {
    const done = !!S.analysis, L = done ? anSorted() : [];
    const sc = done ? Math.round(100 * Math.exp(-L.reduce((t, x) => t + (x.w || 0), 0) / 70)) : null; // décroissance douce : plus de vérifications sans score écrasé
    const todo = L.filter(x => !x.ok && !x.info && x.id !== 'admin').length, cb = S.busy.cleanAll, cr = S.cleanRes && Date.now() - S.cleanRes.at < 15 * 60e3 ? S.cleanRes : null;
    const clean = L.find(x => x.id === 'clean');
    let h = (S.boost ? '' : seenHtml()) + '<div class="home-top"><div class="card home-an">' +
      '<div class="home-score">' + (done ? scoreRing(sc * scK()) + '<div class="sc-n"><b data-v="' + sc + '">' + Math.round(sc * scK()) + '</b><small>/ 100</small></div>' : '<div class="sc-wait' + (S.analyzing ? ' spin' : '') + '">' + icon(S.analyzing ? 'refresh' : 'search') + '</div>') + '</div>' +
      '<div class="home-an-t"><div class="g-t">Santé du PC</div><h2>' + (cb ? 'Nettoyage en cours…' : S.analyzing ? 'Analyse en cours…' : !done ? 'Analysez votre PC' : !todo ? 'PC en bonne santé' : todo + ' point' + (todo > 1 ? 's' : '') + ' à améliorer') + '</h2>' +
      '<p>' + (cb ? esc(CLEAN_LBL[S.cleanCur] || 'Préparation') + '…' : cr && !S.analyzing ? '<b class="an-res">' + icon('ok') + fmtB(cr.freed) + ' libérés</b>' + (cr.left >= 50 * MB ? ' · <span title="Fichiers utilisés par Windows ou une application ouverte : ils ne sont plus comptés comme à nettoyer">' + fmtB(cr.left) + ' en cours d’utilisation</span>' : '') : S.analyzing ? 'Fichiers inutiles, disques, démarrage, mémoire, pilote graphique…' : !done ? 'Fichiers inutiles, disques, démarrage, mémoire, pilote graphique. Rien n’est modifié.' : !todo ? 'Rien à entretenir pour le moment.' : 'Score indicatif. « Tout entretenir » fait le nettoyage recommandé.') + '</p>' +
      // Points de l'analyse : repliés sur une ligne (le plus important + « +N ▾ ») pour garder la case à la hauteur de celle du Boost ; dépliables
      (done ? (bad => { const chip = x => '<button class="an-chip" data-act="anDetail">' + icon(x.icon) + '<span>' + esc(x.t) + '</span></button>', okc = '<button class="an-chip ok" data-act="anDetail">' + icon('ok') + (n => n + (n > 1 ? ' points OK' : ' point OK'))(L.filter(x => x.ok && !x.info).length) + '</button>';
        if (bad.length <= 1 || !S.anOpen) return '<div class="an-chips fold">' + (bad[0] ? chip(bad[0]) : '') + (bad.length > 1 ? '<button class="an-chip more" data-act="anChips" title="Afficher les points à améliorer">+ ' + (bad.length - 1) + ' ' + icon('down') + '</button>' : '') + okc + '</div>';
        return '<div class="an-chips">' + bad.slice(0, bad.length > 6 ? 5 : 6).map(chip).join('') + (bad.length > 6 ? '<button class="an-chip more" data-act="anDetail">+ ' + (bad.length - 5) + ' autres</button>' : '') + okc + '<button class="an-chip more" data-act="anChips" title="Réduire">' + icon('up') + '</button></div>'; })(L.filter(x => !x.ok && !x.info && x.id !== 'admin')) : '') +
      '<div class="home-btns">' + (done && clean && (!clean.ok || cb) ? '<button class="btn pri" data-act="optimizeAll"' + (cb ? ' disabled' : '') + '>' + icon(cb ? 'refresh' : 'bolt') + (cb ? 'Nettoyage…' : 'Tout entretenir') + '</button>' : '') +
      (done ? '<button class="btn out" data-act="anDetail">' + icon('chart') + '<span>Détail<span class="lg-only"> de l’analyse</span></span></button><button class="btn out sq" data-act="analyze" title="Relancer l’analyse"' + (S.analyzing ? ' disabled' : '') + '>' + icon('refresh') + '</button>' :
        '<button class="btn pri" data-act="analyze"' + (S.analyzing ? ' disabled' : '') + '>' + icon('search') + 'Analyser mon PC</button>') +
      '</div></div></div>';
    const live = !!S.boost;
    h += '<div class="card home-boost' + (live ? ' live' : '') + '"><div class="boost-top"><div class="boost-state"><i></i>' + (live ? 'Boost actif' : 'Boost inactif') + '</div></div>' +
      '<h3>Boost</h3><p>' + (live ? 'Votre PC est en configuration jeu : tout sera rétabli à l’arrêt.' : 'Le jeu d’abord : pleine puissance, programmes de fond en retrait, mises à jour en pause. Tout est rétabli après.') + '</p>' +
      '<div class="hb-opts"><label class="hb-auto" title="Boost automatique : un jeu de votre liste démarre → Boost ; il se ferme → tout est rétabli."><button class="sw sm' + (S.settings.autoBoost ? ' on' : '') + '" data-set="autoBoost" role="switch" aria-checked="' + !!S.settings.autoBoost + '"></button><span>Boost auto</span></label>' +
      '<label class="hb-auto hb-rep" title="Rapports de partie : après chaque partie avec le Boost (jeu de votre liste détecté), indique ce qui a limité votre PC : processeur, carte graphique, mémoire. Mesures légères, rien n’est envoyé en ligne."><button class="sw sm' + ((S.boostCfg || {}).report ? ' on' : '') + '" data-bcfg="report" role="switch" aria-checked="' + !!(S.boostCfg || {}).report + '"></button><span>Rapports</span></label>' +
        '<label class="hb-auto hb-rep" title="Compteur FPS en jeu : images par seconde, 1% low, durée d’image, processeur et carte graphique par-dessus le jeu. Réglages dans Jeux › Compteur FPS."><button class="sw sm' + ((S.boostCfg || {}).ov === true ? ' on' : '') + '" data-bcfg="ov" role="switch" aria-checked="' + ((S.boostCfg || {}).ov === true) + '"></button><span>FPS en jeu</span></label></div>' +
      '<div class="home-btns"><button class="btn out" data-act="boost">' + icon('bolt') + (live ? 'Arrêter le Boost' : 'Activer maintenant') + '</button><button class="btn out ico" data-go="jeux:boost" title="Réglages du Boost" aria-label="Réglages du Boost">' + icon('gear') + '</button>' + ((S.sessions || []).length ? '<button class="btn out rp-btn" data-go="jeux:rapports" title="' + (sessNew() ? sessNew() + ' rapport' + (sessNew() > 1 ? 's' : '') + ' de partie non lu' + (sessNew() > 1 ? 's' : '') : 'Ce qui a limité votre PC pendant les dernières parties') + '"><span class="bell">' + icon('bell') + (sessNew() ? '<i class="unread">' + (sessNew() > 9 ? '9+' : sessNew()) + '</i>' : '') + '</span><em class="rp-l">Rapports</em></button>' : '') + '</div></div></div>';
    { const sel = cleanSel(), names = sel.map(id => (C.ACTIONS.find(a => a.id === id) || {}).title).filter(Boolean), known = sel.filter(id => S.scans[id]), tot = known.reduce((t, id) => t + (S.scans[id].bytes || 0), 0);
      // Épuré : total à libérer + nombre de catégories ; leur liste au survol
      // Titres des deux cadres sur une même ligne, au-dessus (même style que « Profil d'optimisation »)
      h += '<div class="hrow2"><div class="group">Nettoyage rapide</div><div class="group">Performances en direct</div></div>';
      h += '<div class="home-row2"><div class="card home-clean"><div class="hc-t"><b>' + (!names.length ? 'Aucun nettoyage coché' : known.length ? '<em class="hc-v">' + fmtB(tot) + '</em> à libérer' : 'Fichiers à nettoyer') + '</b><span title="' + esc(names.join(' · ')) + '">' + (names.length ? names.length + ' catégorie' + (names.length > 1 ? 's' : '') : 'Choisissez quoi nettoyer (roue dentée)') + '</span></div>' +
        '<button class="btn out ico" data-go="entretien:nettoyage" title="Modifier la sélection" aria-label="Modifier la sélection">' + icon('gear') + '</button><button class="btn out" data-act="homeClean"' + (S.busy.cleanAll || !names.length ? ' disabled' : '') + '>' + icon('trash') + (S.busy.cleanAll ? 'Nettoyage…' : 'Nettoyer') + '</button></div>'; }
    // Performances : un seul bloc de mesures, distinct de la carte d'action du nettoyage (même ligne, même hauteur)
    h += '<div class="card home-perf" data-go="pc:moniteur" title="Ouvrir le moniteur détaillé" role="link" tabindex="0"><div class="mini" id="mini">' + miniHtml() + '</div></div></div>';
    h += homeProfiles() + driftHtml();
    const games = (S.games || []).map((g, i) => ({ g, i, at: ((S.settings.played || {})[g.exe]) || 0 })).sort((a, b) => b.at - a.at || a.g.name.localeCompare(b.g.name, 'fr'));
    h += '<div class="bar-top hsec"><div class="group" style="margin:0;padding:0">Jouer avec Boost<span class="slots-n">' + homeSlots(games).filter(Boolean).length + ' / 4 emplacements</span></div><span class="grow"></span><button class="btn out sm" data-go="jeux:jeux">' + icon('plus') + 'Gérer les jeux</button></div>';
    const slots = homeSlots(games);
    h += !S.games ? '<div class="empty">Recherche de vos jeux…</div>' : !games.length ? '<div class="empty">Aucun jeu trouvé. Ajoutez-en dans Jeux › Mes jeux.</div>' :
      '<div class="home-games slots">' + slots.map((o, k) => !o ? '<button class="slot-e" data-hgslot="' + k + '" title="Choisir un jeu pour cet emplacement">' + icon('plus') + 'Choisir un jeu</button>' :
        '<div class="hg-slot" style="--h:' + hue(o.g) + '">' + (({ g, i, at }) => { const ic = S.icons[g.exe]; return '<button class="card hg" data-play="' + i + '" title="Lancer ' + esc(g.name) + ' avec le Boost"><span class="game-ic"' + (ic ? ' style="background-image:url(' + ic + ')"' : '') + '>' + (ic ? '' : esc(g.name[0])) + '</span><span class="hg-t"><b>' + esc(g.name) + '</b><small>' + esc(g.store) + (at ? ' · joué le ' + new Date(at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '') + '</small></span><span class="hg-play">' + icon('play') + '</span></button>'; })(o) + '<button class="hg-ed" data-hgslot="' + k + '" title="Changer de jeu" aria-label="Changer de jeu">' + icon('pen') + '</button></div>').join('') + '</div>';
    return h;
  }
  /* Accueil : 4 emplacements de jeux choisis ; par défaut, le dernier jeu lancé seul (les autres montrent qu'on peut les remplir) */
  function homeSlots(games) {
    const saved = S.settings.homeGames, byExe = e => e && games.find(o => o.g.exe === e);
    if (!Array.isArray(saved)) return [games[0] || null, null, null, null];
    return [0, 1, 2, 3].map(k => byExe(saved[k]) || null);
  }
  async function pickSlot(k) {
    const games = (S.games || []).map((g, i) => ({ g, i })), cur = homeSlots((S.games || []).map((g, i) => ({ g, i, at: ((S.settings.played || {})[g.exe]) || 0 })).sort((a, b) => b.at - a.at || a.g.name.localeCompare(b.g.name, 'fr')));
    const body = '<div class="slot-pick">' + games.map(({ g, i }) => '<button class="sp-g' + (cur[k] && cur[k].g.exe === g.exe ? ' on' : '') + '" style="--h:' + hue(g) + '" data-mv="' + i + '"><span class="game-ic"' + (S.icons[g.exe] ? ' style="background-image:url(' + S.icons[g.exe] + ')"' : '') + '>' + (S.icons[g.exe] ? '' : esc(g.name[0])) + '</span><span><b>' + esc(g.name) + '</b><small>' + esc(g.store || '') + '</small></span></button>').join('') + '</div>';
    const v = await modal('Emplacement ' + (k + 1) + ' : choisir un jeu', body, [{ label: 'Vider l’emplacement', value: 'clear', cls: 'ghost' }, { label: 'Annuler', value: null, cls: 'ghost' }], 'slotdlg');
    if (v === null || v === undefined) return;
    const pick = v === 'clear' ? -1 : +v;
    const arr = cur.map(o => o ? o.g.exe : null);
    if (v === 'clear') arr[k] = null; else if (S.games[pick]) { const e = S.games[pick].exe; const was = arr.indexOf(e); if (was >= 0) arr[was] = arr[k]; arr[k] = e; } // déjà placé ailleurs : les deux échangent
    S.settings = await api('settings', { homeGames: arr }); render();
  }
  /* Profils dans l'Accueil : choix, liste exacte des changements (tous onglets), puis application. */
  function presetDiff(p) {
    const out = [], ad = adapt(p), pv = ad.values;
    for (const id in pv) {
      const t = C.byId(id), st = S.states[id]; if (!t || !valOk(st)) continue;
      const want = pv[id], same = t.kind === 'choice' ? st === want : !!st === want; if (same) continue;
      const lab = v => t.kind === 'choice' ? (t.options[v] || '?') : v ? 'Optimisé' : 'Réglage Windows';
      out.push({ t, from: lab(st), to: lab(want), back: ad.back.has(id), lock: t.admin && !S.info.admin, sub: (C.SECS.find(x => x.id === t.sub) || {}).label });
    }
    return out;
  }
  function homeProfiles() {
    const sel = homePreset(), reco = recoPreset(), act = presetActive();
    let h = '<div class="bar-top hsec"><div class="group" style="margin:0;padding:0">Profil d’optimisation</div><span class="grow"></span></div>';
    const tag = id => (act === id ? '<em class="pbadge cur">Actuel</em>' : '') + (id === reco.id ? '<em class="pbadge" title="' + esc(recoWhy()) + '">Conseillé</em>' : '');
    h += '<div class="presets home-presets">' + C.PRESETS.map(p => '<button class="preset' + (act === p.id ? ' cur' : '') + (sel.id === p.id && act !== p.id ? ' sel' : '') + '" data-hpreset="' + p.id + '" title="' + (act === p.id ? 'Profil appliqué sur ce PC' : 'Voir ce que ce profil changerait') + '"><i class="wmc"><i class="wm"></i></i><span><b>' + esc(p.label) + '</b><small>' + esc(p.hint) + '</small></span><span class="pbadges">' + tag(p.id) + '</span></button>').join('') +
      '<button class="preset custom' + (act === 'custom' ? ' cur' : '') + '" data-go="optim:jeu" title="Régler chaque option dans Optimisation"><i class="wmc"><i class="wm"></i></i><span><b>Personnalisé</b><small>Réglage par réglage</small></span><span class="pbadges">' + tag('custom') + '</span></button></div>';
    const skip = S.pdSkip || new Set(), d = presetDiff(sel), lk = d.filter(x => x.lock), ok = d.filter(x => !x.lock && !skip.has(x.t.id)), nSkip = d.filter(x => !x.lock && skip.has(x.t.id)).length;
    const cost = sel.id === 'eco' ? [] : ok.filter(x => !x.back && C.COSTS[x.t.id] && (x.t.kind !== 'choice' || adapt(sel).values[x.t.id])).map(x => C.COSTS[x.t.id]); // contreparties des seuls réglages qui vont changer
    if (S.pdHide) return h; // profil appliqué : cadre replié (la rangée de jeux remonte) jusqu'au prochain choix de profil
    h += '<div class="card pdiff"><div class="pdiff-h"><div><b>' + esc(sel.label) + ' : ' + (d.length ? d.length + ' réglage' + (d.length > 1 ? 's' : '') + ' à modifier' : 'déjà appliqué') + '</b>' + (lk.length ? '<small>' + lk.length + ' demande' + (lk.length > 1 ? 'nt' : '') + ' les droits administrateur.</small>' : '') + '<small>Tout est sauvegardé et réversible.' + (cost.length ? ' <span class="pd-cost">À savoir : ' + esc(cost.join(', ')) + '.</span>' : '') + '</small>' + (nSkip ? '<small class="pd-skip">' + nSkip + ' décoché' + (nSkip > 1 ? 's' : '') + ' : votre PC passera en profil <b>Personnalisé</b>.</small>' : '') + (adapt(sel).notes.length ? '<small class="pd-adapt">' + icon('chip') + esc(adaptNote(sel)) + '</small>' : '') + '</div>' +
      '<div class="home-btns">' + (d.length ? '<button class="btn out" data-act="pdToggle">' + (S.pdOpen ? 'Masquer le détail' : 'Voir le détail') + '</button>' : '') + (lk.length ? '<button class="btn out" data-act="relaunch">' + icon('lock') + 'Relancer en admin</button>' : '') + (ok.length ? '<button class="btn pri" data-act="applyHomePreset"' + (S.applying ? ' disabled' : '') + ' title="' + esc(adaptNote(sel)) + '">' + icon('ok') + (nSkip ? 'Appliquer ' + ok.length + ' réglage' + (ok.length > 1 ? 's' : '') : lk.length ? 'Appliquer ' + ok.length + ' sur ' + d.length : 'Appliquer ce profil (' + ok.length + ')') + '</button>' : '') + '</div></div>' +
      (d.length && S.pdOpen ? '<div class="pdiff-l">' + d.map(x => '<div class="' + (x.lock ? 'lk' : skip.has(x.t.id) ? 'off' : '') + '">' + (x.lock ? '<span class="pd-ck lk" title="Droits administrateur requis">🔒</span>' : '<button class="incl pd-ck' + (skip.has(x.t.id) ? '' : ' on') + '" data-pdskip="' + x.t.id + '" title="Inclure ce réglage quand vous appliquez le profil"><i>' + icon('ok') + '</i></button>') + '<span class="pd-sub">' + esc(x.sub || '') + '</span><b>' + esc(x.t.title) + '</b><span class="pd-v">' + esc(x.from) + ' → <i>' + esc(x.to) + '</i>' + (x.lock ? ' · admin' : '') + '</span></div>').join('') + '</div>' : '') + '</div>';
    return h;
  }
  /* Réglages posés par ZeroLag et revenus en arrière en dehors de l'app. L'app dit quand, jamais qui : Windows, un pilote ou un autre logiciel ont pu le faire. */
  function driftHtml() {
    const L = (S.drift || []).map(x => ({ x, t: C.byId(x.id) })).filter(o => o.t), n = L.length; if (!n || S.boost) return '';
    const low = x => { const t = x.split(' : ')[0].replace(/^(Désactiver|Couper|Supprimer|Bloquer|Préférer) (les |la |le |l’)?/, ''); return /[A-Z-]/.test(t[1] || '') ? t : t[0].toLowerCase() + t.slice(1); }, nm = L.slice(0, n > 4 ? 3 : 4).map(o => '<u>' + esc(low(o.t.title)) + '</u>').join(', ') + (n > 4 ? ' et ' + (n - 3) + ' autres' : '');
    const up = L.every(o => o.x.win), d = up && L[0].x.d ? new Date(L[0].x.d + 'T12:00') : null, lk = L.filter(o => o.t.admin && !S.info.admin).length, ok = n - lk;
    return '<div class="card pdiff lost"><span class="ri">' + icon(up ? 'win' : 'undo') + '</span><div class="tx"><b>' + (n > 1 ? n + ' de vos réglages ont été annulés' : '1 de vos réglages a été annulé') + '</b><small>' +
      (up ? 'Depuis la ' + (d ? 'mise à jour de Windows du ' + d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : 'dernière mise à jour de Windows') : 'En dehors de ZeroLag') + ' : ' + nm + '.' + (lk ? ' ' + (ok ? lk + ' demande' + (lk > 1 ? 'nt' : '') : 'Les remettre demande') + ' les droits administrateur.' : '') + '</small></div>' +
      '<div class="home-btns"><button class="btn out" data-act="driftKeep" title="Garder l’état actuel : ce message ne revient pas">Garder ainsi</button>' + (lk ? '<button class="btn ' + (ok ? 'out' : 'pri') + '" data-act="relaunch">' + icon('lock') + 'Relancer en admin</button>' : '') + (ok ? '<button class="btn pri" data-act="driftFix"' + (S.applying ? ' disabled' : '') + '>' + icon('undo') + 'Remettre (' + ok + ')</button>' : '') + '</div></div>';
  }
  const driftLoad = () => api('drift').then(l => { const was = JSON.stringify(S.drift || []); S.drift = l || []; if (S.tab === 'accueil' && JSON.stringify(S.drift) !== was) render(); }).catch(() => {});
  async function driftFix() {
    if (S.applying) return; const keep = S.pending, mine = {}; // les autres réglages en attente ne partent pas avec
    for (const x of S.drift || []) { const t = C.byId(x.id); if (t && !(t.admin && !S.info.admin)) mine[x.id] = x.v; }
    if (!Object.keys(mine).length) return; S.pending = mine; await applyPending();
    S.pending = Object.fromEntries(Object.entries(keep).filter(([id]) => !(id in mine))); render();
  }
  async function applyHomePreset() {
    if (S.applying) return; // double clic pendant l'application : ignoré (sinon 2 notifications identiques)
    const p = homePreset(); presetPending(p);
    for (const id of S.pdSkip || []) delete S.pending[id];
    if (!Object.keys(S.pending).length) return toast('Rien à modifier', 'Le profil ' + p.label + ' est déjà appliqué.');
    await applyPending(p.label); S.pdHide = true; S.pdOpen = false; render(); if (S.analysis) await analyze();
  }
  /* Mini-moniteur : mesure seulement quand l'Accueil est affiché et la fenêtre visible ; mise à jour de la bande seule. */
  function miniHtml() {
    const q = S.quick || {}, vt = vramTotal();
    const bars = S.settings && S.settings.homeBars; let ck = 0; const KEYS = ['cpu', 'ram', 'gpu', 'vram'];
    const cell = (t, v, pct, sub) => { const p = Math.max(0, Math.min(100, Math.round(pct || 0))), k = KEYS[ck++]; return '<div class="mini-c' + (p >= 90 ? ' hot' : p >= 75 ? ' warm' : '') + '"><span>' + t + '</span><b>' + v + '</b>' + (bars ? '<i><i style="width:' + p + '%"></i></i>' : spark(k)) + '<small>' + sub + '</small></div>'; };
    return cell('Processeur', q.cpu == null ? '…' : q.cpu + ' %', q.cpu, (S.sys ? S.sys.threads + ' threads' : '')) +
      cell('Mémoire vive', q.ramUsed ? fmtB(q.ramUsed) : '…', q.ramTotal ? q.ramUsed / q.ramTotal * 100 : 0, q.ramTotal ? 'sur ' + fmtB(q.ramTotal) : '') +
      cell('Carte graphique', q.gpu == null ? '…' : q.gpu + ' %', q.gpu, 'utilisation 3D') +
      cell('Mémoire vidéo', q.vram == null ? '…' : fmtB(q.vram), vt && q.vram ? q.vram / vt * 100 : 0, vt ? 'sur ' + fmtB(vt) : '') +
      // Bascule courbes ↔ jauges (même réglage que « Jauges à la place des courbes ») ; l'icône montre ce que le clic affichera
      '<button class="mini-go mini-sw" data-set="homeBars" title="' + (bars ? 'Afficher les courbes des 60 dernières secondes' : 'Afficher des jauges') + '">' +
      (bars ? '<svg viewBox="0 0 24 24"><path d="M3 17l4-5 4 3 5-8 5 6"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h10M4 17h13"/></svg>') + '</button>';
  }
  /* Historique commun Accueil / Moniteur : une case par seconde, 60 dernières secondes (une mesure par seconde).
   * Trou court : ligne droite entre les deux mesures. Pause (fenêtre réduite, autre page) : rien n'a été mesuré, la courbe repart de zéro à cet endroit. */
  const HIST_N = 60, histAt = {};
  function histPush(k, v) {
    if (v == null || !isFinite(v)) return; v = Math.max(0, Math.min(100, v));
    const h = S.hist || (S.hist = {}), a = h[k] || (h[k] = []), t = Math.floor(Date.now() / 1000), d = histAt[k] === undefined ? 1 : t - histAt[k]; histAt[k] = t;
    if (d <= 0 && a.length) { a[a.length - 1] = v; return; }
    const p = a.length ? a[a.length - 1] : v; for (let i = 1; i < Math.min(d, HIST_N); i++) a.push(d <= 5 ? p + (v - p) * i / d : 0);
    a.push(v); if (a.length > HIST_N) a.splice(0, a.length - HIST_N);
  }
  /* Une seconde entre deux lectures (ou ms) ; fenêtre cachée ou réduite : plus aucun réveil jusqu'au retour. Rend la durée de la pause (ms). */
  const beat = ms => new Promise(r => setTimeout(() => { if (!document.hidden) return r(0); const t = Date.now(), f = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', f); r(Date.now() - t); }; document.addEventListener('visibilitychange', f); }, ms || 1000));
  /* Réseau : 100 % = plus haut débit déjà mesuré sur cet adaptateur (mémorisé, au moins 1 Mo/s), la vitesse de liaison
   * (1 ou 2,5 Gb/s) dépassant de loin celle de la connexion Internet ; la courbe utilise ainsi toute sa hauteur. */
  function netMax(name, v) {
    let M = S.netMax; if (!M) { try { M = JSON.parse(localStorage.getItem('zl.netMax') || '{}'); } catch (e) { M = {}; } S.netMax = M; }
    const k = String(name || ''), cur = Math.max(M[k] || 0, 1048576);
    if (v > cur) { M[k] = v; try { localStorage.setItem('zl.netMax', JSON.stringify(M)); } catch (e) {} return v; }
    return cur;
  }
  /* Courbe façon surcouche (dégradé bleu → vert, remplissage léger), échelle fixe 0–100 %. */
  function spark(k, cls) {
    // Tracé par défaut à 0 sur toute la largeur : les mesures le remplacent par la droite au fil des secondes (jamais de cadre vide)
    const h = (S.hist && S.hist[k]) || [], n = HIST_N, a = new Array(Math.max(0, n - h.length)).fill(0).concat(h.slice(-n)); let d = '';
    a.forEach((v, i) => { d += (i ? 'L' : 'M') + (i * 200 / (n - 1)).toFixed(1) + ' ' + (30 - Math.min(29, v / 100 * 29)).toFixed(1); });
    return '<div class="spark' + (cls ? ' ' + cls : '') + '"><svg viewBox="0 0 200 30" preserveAspectRatio="none"><path class="sp-a" d="' + d + 'L200 30L0 30Z"/><path class="sp-l" d="' + d + '"/></svg></div>';
  }
  function histQuick(q) { const vt = vramTotal(); histPush('cpu', q.cpu); histPush('ram', q.ramTotal ? q.ramUsed / q.ramTotal * 100 : null); histPush('gpu', q.gpu); histPush('vram', vt && q.vram != null ? q.vram / vt * 100 : null); }
  let miniBusy = false, miniLast = 0;
  async function miniLoop() {
    if (miniBusy) return; miniBusy = true; let n = 0;
    try {
      while (S.tab === 'accueil' && !S.search) {
        if (!document.hidden) {
          try { const r = await api('quickStats', true); S.quick = Object.assign({}, S.quick, r); histQuick(S.quick); } catch (e) {} // instantané : carte graphique = dernière mesure du PowerShell continu
          const el = document.getElementById('mini');
          if (el) { // durée du glissement = temps réel entre deux actualisations (+15 %) : la barre est toujours en mouvement, sans arrêt entre deux valeurs
            const tn = performance.now(), dt = miniLast ? tn - miniLast : 1000; miniLast = tn;
            el.style.setProperty('--mt', Math.max(800, Math.min(3000, dt * 1.15)).toFixed(0) + 'ms'); morph(el, nb(miniHtml()));
          }
          n++;
        }
        if (await beat()) miniLast = 0; // processeur et mémoire : lecture Node sans coût ; carte graphique mesurée en continu (1,5 s)
      }
    } finally { miniBusy = false; }
  }
  /* « Tout entretenir » : nettoyage recommandé par l'analyse (jamais de réglage). */
  async function optimizeAll() {
    const cp = cleanPlan();
    if (cp.total < 50 * MB) return toast('Rien à entretenir', 'Votre PC est propre.');
    const lab = id => (CLEAN_LBL[id] || (C.ACTIONS.find(a => a.id === id) || {}).title || id);
    const ok = await modal('Tout entretenir', '<p>Nettoyage de ' + esc(fmtB(cp.total)) + ' :</p><ul class="mod-list">' + cp.ids.map(id => '<li>' + esc(lab(id)) + ' : ' + esc(fmtB((S.scans[id] || {}).bytes || 0)) + (id === 'recycleClean' ? ' (vidage définitif)' : '') + '</li>').join('') + '</ul><p class="row-d">Aucun réglage de Windows n’est modifié.</p>',
      [{ label: 'Annuler', value: false, cls: 'ghost' }, { label: 'Nettoyer', value: true, cls: 'pri' }]);
    if (!ok) return;
    await cleanAll(cp.ids);
    await analyze();
  }

  /* ---------- Moniteur : processeur, mémoire, mémoire vidéo par application ---------- */
  function vramTotal() { const v = (S.sys && S.sys.vram) || []; return v.reduce((m, x) => Math.max(m, x.bytes || 0), 0); }
  function gauge(t, pct, big, sub, cls, hk) {
    const p = Math.max(0, Math.min(100, Math.round(pct || 0)));
    return '<div class="card gauge ' + (cls || '') + (p >= 90 ? ' hot' : p >= 70 ? ' warm' : '') + '"><div class="g-t">' + t + '</div><div class="g-big">' + big + '</div>' + (hk && !(S.settings && S.settings.homeBars) ? spark(hk, 'g-sp') : '<div class="g-bar"><i style="width:' + p + '%"></i></div>') + '<div class="g-sub">' + sub + '</div></div>';
  }
  function vMonitor() {
    const m = S.mon;
    let h = '<div class="bar-top"><h1 class="h1">Moniteur</h1><span class="grow"></span><span class="row-d">' + (m ? 'Mesure chaque seconde, seulement quand cet écran est ouvert' : 'Mesure en cours…') + '</span></div>';
    if (!m) { const q = S.quick || {};
      return h + '<div class="gauges">' + gauge('Processeur', q.cpu || 0, q.cpu != null ? q.cpu + ' %' : '…', 'mesure rapide', '', 'cpu') + gauge('Mémoire vive', q.ramTotal ? q.ramUsed / q.ramTotal * 100 : 0, q.ramUsed ? fmtB(q.ramUsed) : '…', q.ramTotal ? 'sur ' + fmtB(q.ramTotal) : '', '', 'ram') +
        gauge('Mémoire vidéo', 0, '—', '', '', 'vram') + gauge('Carte graphique', 0, '—', '', '', 'gpu') + '</div>' + monWait(); }
    const vt = vramTotal();
    h += '<div class="gauges">' +
      gauge('Processeur', m.cpu, m.cpu + ' %', m.cores + ' threads', '', 'cpu') +
      gauge('Mémoire vive', m.ramUsed / m.ramTotal * 100, fmtB(m.ramUsed), 'sur ' + fmtB(m.ramTotal) + ' · ' + fmtB(m.ramTotal - m.ramUsed) + ' libres', '', 'ram') +
      gauge('Mémoire vidéo', vt ? m.vramUsed / vt * 100 : 0, fmtB(m.vramUsed), vt ? 'sur ' + fmtB(vt) : 'carte graphique dédiée', '', 'vram') +
      gauge('Carte graphique', m.gpu, m.gpu + ' %', 'utilisation 3D', '', 'gpu') + '</div>';
    h += ioHtml(m);
    const bs = S.boost && S.boost.before;
    if (bs) {
      const d = (a, b2, f) => { const x = a - b2; return '<b class="' + (x > 0 ? 'good' : x < 0 ? 'bad' : '') + '">' + (x > 0 ? '−' : x < 0 ? '+' : '') + f(Math.abs(x)) + '</b>'; };
      h += '<div class="card delta"><h3>Depuis le Boost</h3><div class="delta-g">' +
        '<div><span>Processeur</span>' + d(bs.cpu, m.cpu, v => v + ' pts') + '</div>' +
        '<div><span>Mémoire vive</span>' + d(bs.ramUsed, m.ramUsed, fmtB) + '</div>' +
        '<div><span>Mémoire vidéo</span>' + d(bs.vramUsed, m.vramUsed, fmtB) + '</div></div>' +
        '<div class="row-d">Comparaison avec la mesure prise juste avant le Boost. Le jeu lui-même consomme : une hausse pendant la partie est normale.</div></div>';
    }
    const key = S.monSort || 'cpu', dir = S.monDir || 'd', sg = dir === 'a' ? 1 : -1; // un second clic sur la colonne inverse l'ordre
    let apps = m.apps.filter(a => S.monSys || !a.sys);
    apps = apps.slice().sort((a, b2) => { const nm = a.name.localeCompare(b2.name, 'fr', { sensitivity: 'base' }); if (key === 'name') return sg * nm;
      const no = x => (key === 'vram' || key === 'gpu') && !x[key]; // « — » (rien d'utilisé) : toujours en bas, dans les deux sens
      return (no(a) - no(b2)) || sg * (a[key] - b2[key]) || nm; });
    // Souris sur la liste : les valeurs changent, les lignes ne bougent pas (le bouton « Fermer » visé reste sous la souris)
    if (S.monHold) { const at = new Map(S.monHold.map((n, i) => [n, i])), k = a => (at.has(a.name) ? at.get(a.name) : 1e6); apps = apps.map((a, i) => [k(a), i, a]).sort((a, b2) => a[0] - b2[0] || a[1] - b2[1]).map(x => x[2]); }
    apps = apps.slice(0, 40);
    const th = (k, l) => { const on = key === k, tx = k === 'name' ? ['A à Z', 'Z à A'] : ['croissant', 'décroissant'], now = on && dir === 'a' ? 0 : 1;
      return '<button class="th' + (on ? ' on' : '') + (k === 'name' ? ' th-n' : '') + '" data-msort="' + k + '" title="' + (on ? 'Classé : ' + tx[now] + '. Cliquer pour ' + tx[1 - now] + '.' : 'Classer par ' + l.toLowerCase()) + '">' + l + '<svg class="th-i" viewBox="0 0 8 12" aria-hidden="true"><path d="M4 1 7 4.6H1Z"' + (on && dir === 'a' ? ' class="k"' : '') + '/><path d="M4 11 1 7.4h6Z"' + (on && dir === 'd' ? ' class="k"' : '') + '/></svg></button>'; };
    const bar = (v, max) => '<i class="mbar"><i style="width:' + Math.min(100, max ? v / max * 100 : 0) + '%"></i></i>';
    const mx = { cpu: 100, ram: m.ramTotal, vram: vt || Math.max(1, ...m.apps.map(a => a.vram)) };
    h += '<div class="card mon"><div class="mon-h">' + th('name', 'Application') + th('cpu', 'Processeur') + th('ram', 'Mémoire') + th('vram', 'Mém. vidéo') + th('gpu', 'GPU') + '<span></span></div>' +
      apps.map(a => '<div class="mon-r' + (a.sys ? ' sys' : '') + '"><span class="mon-n" title="' + esc(a.path || a.name) + '"><b>' + esc(a.name) + '</b>' + (a.n > 1 ? '<small>×' + a.n + '</small>' : '') + (a.sys ? '<small class="tag">Windows</small>' : '') + (a.game ? '<small class="tag game">Jeu</small>' : '') + '</span>' +
        '<span>' + bar(a.cpu, mx.cpu) + a.cpu.toFixed(1).replace('.', ',') + ' %</span><span>' + bar(a.ram, mx.ram) + fmtB(a.ram) + '</span><span>' + bar(a.vram, mx.vram) + (a.vram ? fmtB(a.vram) : '—') + '</span><span>' + (a.gpu ? a.gpu + ' %' : '—') + '</span>' +
        '<span>' + (a.sys || a.self || a.game ? '' : '<button class="btn out sm" data-kill="' + esc(a.name) + '" title="Fermer ' + esc(a.name) + '">' + icon('x') + 'Fermer</button>') + '</span></div>').join('') +
      '</div><label class="mon-sys"><button class="sw sm' + (S.monSys ? ' on' : '') + '" data-act="monSys"></button>Afficher les processus Windows (non fermables ici)</label>';
    return h;
  }
  /* Moniteur en attente des compteurs de Windows : tous les cadres sont déjà là, remplis de « — ». */
  function monWait() {
    const io = (t, s2) => '<div class="io wait"><div class="io-h"><b>' + esc(t) + '</b><span>—</span></div><i class="mbar"><i></i></i><div class="io-s"><span>' + s2 + '</span></div></div>';
    const vols = (S.vols || []).map(v => v.l + ':' + (v.label ? ' ' + v.label : ''));
    let h = '<div class="io-g"><div class="card"><h3>Disques</h3><div class="io-l">' + (vols.length ? vols : ['Disques']).map(l => io(l, '↓ Lecture —</span><span>↑ Écriture —')).join('') + '</div></div>' +
      '<div class="card"><h3>Réseau</h3><div class="io-l">' + io('Connexion', '↓ —</span><span>↑ —') + '</div></div></div>';
    h += '<div class="card mon"><div class="mon-h"><span>Application</span><span class="th">Processeur</span><span class="th">Mémoire</span><span class="th">Mém. vidéo</span><span class="th">GPU</span><span></span></div>' +
      [0, 1, 2, 3, 4].map(() => '<div class="mon-r wait"><span class="mon-n"><b>—</b></span><span>—</span><span>—</span><span>—</span><span>—</span><span></span></div>').join('') +
      '<div class="row-d mon-wait">Lecture des applications, des disques et du réseau : une à deux secondes à l’ouverture.</div></div>';
    return h;
  }
  /* Disques (par lecteur) et réseau (par carte active) */
  function ioHtml(m) {
    const sp = v => fmtB(v || 0) + '/s';
    const lab = l => { const v = (S.vols || []).find(x => x.l === l); return l + ':' + (v && v.label ? ' ' + v.label : ''); };
    const disks = (m.disks || []).map(d => '<div class="io"><div class="io-h"><b>' + esc(lab(d.l)) + '</b><span>' + d.a + ' % actif</span></div><i class="mbar"><i style="width:' + Math.min(100, d.a) + '%"></i></i><div class="io-s"><span>↓ Lecture ' + sp(d.r) + '</span><span>↑ Écriture ' + sp(d.w) + '</span></div></div>').join('');
    const virt = /virtual|vethernet|hyper-v|wan miniport|vmware|virtualbox|bluetooth|tap-|wintun|loopback/i;
    let nets = (m.net || []).filter(n => !virt.test(n.n) || n.rx + n.tx > 0);
    if (!nets.length) nets = (m.net || []).slice(0, 1);
    const net = nets.map(n => { const nm = String(n.n).replace(/\[R\]|\(R\)|\[TM\]/g, '').replace(/\s+/g, ' ').trim(); const kind = /wi-?fi|wireless|802\.11|wlan/i.test(nm) ? 'Wi-Fi' : 'Ethernet';
      const crv = !(S.settings && S.settings.homeBars), mx = netMax(n.n, 0);
      return '<div class="io"><div class="io-h"><b title="' + esc(nm) + '">' + kind + '</b><span>' + (crv ? 'max mesuré ' + sp(mx) + ' · ' : '') + (n.bw ? (n.bw >= 1e9 ? (n.bw / 1e9).toFixed(1).replace('.0', '').replace('.', ',') + ' Gb/s' : Math.round(n.bw / 1e6) + ' Mb/s') : '') + '</span></div>' + (crv ? spark('net:' + n.n, 'io-sp') : '') + '<div class="io-s big"><span>↓ ' + sp(n.rx) + '</span><span>↑ ' + sp(n.tx) + '</span></div><div class="io-n">' + esc(nm) + '</div></div>'; }).join('');
    return '<div class="io-g">' + (disks ? '<div class="card"><h3>Disques</h3><div class="io-l">' + disks + '</div></div>' : '') + (net ? '<div class="card"><h3>Réseau</h3><div class="io-l">' + net + '</div></div>' : '') + '</div>';
  }
  let monBusy = false, monWarmAt = 0;
  document.addEventListener('mouseover', e => { const on = !!(e.target.closest && e.target.closest('.mon-r')); if (on !== !!S.monHold) S.monHold = on ? [...document.querySelectorAll('.mon-r .mon-n b')].map(x => x.textContent) : null; });
  // Survol de « Mon PC » ou du raccourci du moniteur : la mesure démarre déjà, le moniteur s'ouvre avec des valeurs.
  document.addEventListener('mouseover', e => {
    if (!e.target.closest || !e.target.closest('[data-tab="pc"],[data-go^="pc:moniteur"]') || Date.now() - monWarmAt < 10000 || S.boost) return;
    monWarmAt = Date.now(); api('monitor').then(r => { if (r) { S.mon = r; S.monAt = Date.now(); } }).catch(() => {});
  });
  async function monLoop() {
    if (monBusy) return; monBusy = true;
    // Affichage immédiat (processeur / mémoire mesurés par l'app) pendant que Windows prépare ses compteurs
    const quick = async () => { try { S.quick = Object.assign({}, S.quick, await api('quickStats', true)); if (!S.mon && S.sub === 'moniteur') render(); } catch (e) {} };
    if (S.mon && Date.now() - (S.monAt || 0) > 30000) S.mon = null; // vieille mesure (page quittée depuis longtemps) : jamais affichée comme actuelle
    if (!S.mon) await quick();
    if (!S.vols) api('volumes').then(v => { S.vols = v; }).catch(() => {});
    try {
      while (S.sub === 'moniteur' && !S.search) {
        // La réponse arrive dès que Windows a fini une nouvelle mesure (une par seconde) : affichée aussitôt, jamais deux fois la même
        const t1 = Date.now(); if (!document.hidden) { let m = null; try { m = await api('monitor', S.mon ? S.mon.sample : 0); S.boost = await api('boostState'); } catch (e) {}
          if (m && (!S.mon || m.sample !== S.mon.sample)) { const first = !S.mon; S.mon = m; S.monAt = Date.now(); { const vt = vramTotal(); histPush('cpu', m.cpu); histPush('ram', m.ramTotal ? m.ramUsed / m.ramTotal * 100 : null); histPush('gpu', m.gpu); histPush('vram', vt ? m.vramUsed / vt * 100 : null);
            for (const n of m.net || []) { const v = Math.max(n.rx || 0, n.tx || 0), mx = netMax(n.n, v); histPush('net:' + n.n, v / mx * 100); } } /* réseau : % du plus haut débit mesuré */ if (S.sub === 'moniteur') render(false, !first); } }
        if (await beat(Math.max(50, 950 - (Date.now() - t1))) > 15000 && S.sub === 'moniteur') { S.mon = null; await quick(); } // retour après une pause : l'ancienne liste d'applications n'est plus vraie
      }
    } finally { monBusy = false; }
  }

  /* Limite d'images conseillée avec un écran à fréquence variable : un peu sous la fréquence (même règle que NVIDIA Reflex : Hz − Hz² / 3600). */
  function fpsCap() { const pr = pcProf(), hz = pr && pr.scr.hz; return hz >= 75 && hz <= 600 && !pr.hzLow ? { hz, n: Math.floor(hz - hz * hz / 3600) } : null; }
  /* Resizable BAR (GeForce RTX 30 et suivantes) : information seulement, il s'active dans le BIOS. */
  const REBAR_HOW = 'il s’active dans le BIOS (« Resizable BAR » ou « Above 4G Decoding »). Gain variable selon les jeux, jusqu’à 12 % selon NVIDIA.';
  const rebarGpu = () => ((S.sys && S.sys.gpus) || []).some(g => /rtx\s*(pro\s*)?[345]0[5-9]0/i.test(g.name || ''));
  const rebarOff = () => !!(S.rebar && !S.rebar.on && rebarGpu());
  async function loadRebar() { if (S.rebar === undefined && rebarGpu()) { S.rebar = null; try { S.rebar = await api('rebar'); } catch (e) {} if (S.rebar) render(false, true); } }
  /* Réglages du pilote graphique : un vrai gain, mais réglés une fois dans le panneau du fabricant (pas modifiés par l'app). */
  function gpuGuide() {
    const g = ((S.sys && S.sys.gpus) || []).map(x => x.name).join(' ');
    const nv = /nvidia|geforce|rtx|gtx/i.test(g), amd = /amd|radeon/i.test(g);
    const st = nv ? ['Ouvrez le Panneau de configuration NVIDIA (clic droit sur le bureau) ou l’application NVIDIA.', 'Gérer les paramètres 3D > Paramètres globaux.', 'Mode de faible latence : Activé (ou Ultra si le jeu n’a pas NVIDIA Reflex).', 'Mode de gestion de l’alimentation : Performances maximales de préférence.', 'Taille du cache des nuanceurs : 10 Go ou plus.', 'Dans le jeu : activez NVIDIA Reflex s’il est proposé.']
      : amd ? ['Ouvrez AMD Software : Adrenalin Edition (clic droit sur le bureau).', 'Jeux > Graphiques : profil « eSport » ou « Performances ».', 'Radeon Anti-Lag : Activé.', 'Radeon Chill : Désactivé pendant le jeu.', 'Dans le jeu : activez Anti-Lag 2 s’il est proposé.']
      : ['Mettez à jour le pilote graphique depuis le site du fabricant.', 'Paramètres Windows > Affichage > Graphiques : choisissez « Hautes performances » pour vos jeux.'];
    const cap = fpsCap(); if (cap) st.push('Écran G-Sync / FreeSync à ' + cap.hz + ' Hz : limitez le jeu à ' + cap.n + ' images par seconde. Au-delà, l’écran ne suit plus et la latence remonte.');
    if (rebarOff()) st.push('Resizable BAR est inactif : ' + REBAR_HOW);
    return '<div class="card"><h3>Carte graphique' + (nv ? ' NVIDIA' : amd ? ' AMD' : '') + '</h3><div class="sub">À régler une fois dans le pilote : souvent le plus gros gain de latence.</div><ol class="steps">' + st.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol>' +
      '<button class="btn out" data-run="gpuSettings">Réglages graphiques Windows</button></div>';
  }

  /* Rapports de partie : ce qui a limité le PC pendant les dernières parties (sous-onglet Boost › Rapports). */
  const sessNew = () => (S.sessions || []).filter(r => r.at > ((S.settings && S.settings.sessSeen) || 0)).length;
  async function sessSeen() { const L = S.sessions || []; if (L.length && sessNew()) { S.settings = await api('settings', { sessSeen: Math.max(...L.map(r => r.at)) }); renderChrome(); } }
  /* FPS mesurables : mode admin, ou tâche installée une fois (mesure des FPS sans mode administrateur) */
  const fpsOk = () => !!(S.info && S.info.admin) || !!(S.fpsTask && S.fpsTask.ok);
  const ONCE = 'Une seule fois : ZeroLag installe alors la mesure des FPS sans mode administrateur, et les prochains lancements n’auront plus besoin de ce mode.';
  /* Boost › Surcouche : réglages et conditions d'utilisation (indépendante du rapport de partie). */
  const OV_SCR = [['auto', 'Automatique'], ['main', 'Principal'], ['other', 'Secondaire']];
  const OV_POS = [['tl', 'Haut gauche'], ['tr', 'Haut droite'], ['bl', 'Bas gauche'], ['br', 'Bas droite']];
  const OV_KEYS = ['Alt+Shift+Z', 'Ctrl+Shift+Z', 'Ctrl+Alt+O'];
  const OV_SIZES = [0.5, 0.75, 1, 1.25, 1.5], OV_OPAC = [0, 0.25, 0.5, 0.75, 1];
  const ovOp = c => { const v = Number(c && c.ovOpacity); return v >= 0 && v <= 1 && c.ovOpacity !== undefined ? OV_OPAC.reduce((b, k) => Math.abs(k - v) < Math.abs(b - v) ? k : b) : 0.75; }; // valeur la plus proche des choix
  /* Dernière mesure : quel programme a été suivi, et combien d'images par seconde Windows a signalées pour chacun */
  function fpsDiagBox() {
    const d = S.fpsDiag; if (!d || !d.top || !d.top.length) return '';
    return '<div class="card" style="margin-top:12px"><div class="group">Dernière mesure</div><div style="font-size:12.5px;line-height:1.7">Programme suivi : <b>' + esc(d.app) + '</b><br>' + (d.disp ? 'Images affichées' : 'Images présentées par le jeu') + ' : ' + d.shown + '/s' + (d.gen ? ' (dont ' + d.gen + ' générées)' : '') + '<br>' + d.top.map(x => esc(x.app) + ' : ' + x.ips + ' images/s').join('<br>') + '</div></div>';
  }
  function ovPreview(cfg) { // même disposition et même courbe que la vraie surcouche (durées d'image, pics rouges au-dessus du seuil)
    const top = 46, Y = v => 29.5 - Math.min(29, v / top * 29), yt = Y(30).toFixed(1);
    let d = ''; for (let i = 0; i < 60; i++) { let v = 7 + Math.sin(i * 1.7) * 0.4 + Math.sin(i * 0.37) * 0.6; if (i === 23) v = 41; if (i === 43) v = 35; d += (i ? 'L' : 'M') + (i * 200 / 59).toFixed(1) + ' ' + Y(v).toFixed(1); }
    const op = ovOp(cfg);
    return '<div class="ovp-bg"><div class="ovp' + (op < 0.3 ? ' clear' : '') + '" style="zoom:' + (cfg.ovScale || 1) + ';background:' + (op ? 'linear-gradient(170deg,rgba(20,29,40,' + op + '),rgba(8,12,18,' + op + '))' : 'transparent') + '"><div class="hd"><img src="assets/icon64.png" alt=""><b>ZERO<em>LAG</em></b><i class="on">BOOST</i></div>' +
      '<div class="big"><span>142</span><small>FPS</small><em>1% low <b>98</b></em></div>' +
      (cfg.ovSys !== false ? '<div class="row"><span>CPU <b>41 %</b></span><span>GPU <b>96 %</b></span><span><b>71 °C</b></span></div>' : '') +
      '<div class="gr"><svg viewBox="0 0 200 30" preserveAspectRatio="none"><defs><linearGradient id="ovk" x1="0" x2="1"><stop offset="0" stop-color="#12d2ff"/><stop offset="1" stop-color="#2cff8c"/></linearGradient><clipPath id="ovhi"><rect x="0" y="0" width="200" height="' + yt + '"/></clipPath></defs>' +
      '<path d="' + d + 'L200 30L0 30Z" fill="url(#ovk)" stroke="none" opacity=".12"/><path d="' + d + '" fill="none" stroke="url(#ovk)" stroke-width="1.3" vector-effect="non-scaling-stroke"/>' +
      '<path d="' + d + 'L200 ' + yt + 'L0 ' + yt + 'Z" fill="#ff5d5d" stroke="none" opacity=".3" clip-path="url(#ovhi)"/><path d="' + d + '" fill="none" stroke="#ff5d5d" stroke-width="1.6" vector-effect="non-scaling-stroke" clip-path="url(#ovhi)"/></svg></div>' +
      '<div class="lg"><span>image <b>7,0 ms</b></span><span class="hot">2 saccades</span></div></div></div>';
  }
  /* Surcouches en jeu : mémoire vidéo et saccades. Guide (l'app ne modifie pas les réglages des autres logiciels). */
  function overlayGuide() {
    const run = n => (S.ovRun || []).some(x => n.test(x)); // programmes ouverts, relus à l'ouverture de la page
    const L = [
      ['Xbox Game Bar', /^gamebar/i, 'Paramètres Windows › Jeux › Game Bar : désactiver l’ouverture par la manette. La capture en arrière-plan se coupe dans Optimisation › Réglages Windows.', '<button class="btn out sm" data-run="gamebarSettings">' + icon('ext') + 'Ouvrir</button>'],
      ['Steam', /^gameoverlayui/i, 'Steam › Paramètres › En jeu : décocher « Activer la surcouche Steam en jeu ».', ''],
      ['Discord', /^discord/i, 'Discord › Paramètres › Surcouche de jeu : désactiver.', ''],
      ['NVIDIA', /^nvidia overlay|^nvcontainer/i, 'Application NVIDIA › Paramètres : désactiver la surcouche en jeu (sauf si vous enregistrez vos parties).', ''],
      ['AMD', /^radeonsoftware|^amdrsserv/i, 'AMD Adrenalin › Paramètres › Préférences : désactiver la surcouche en jeu.', '']
    ];
    return '<div class="card ov-oth"><h3>Autres surcouches</h3><div class="sub">Chaque surcouche garde de la mémoire vidéo et peut causer des saccades. Gardez seulement celles que vous utilisez.</div><div class="ovg">' +
      L.map(x => '<div class="row"><div><div class="row-t">' + x[0] + (run(x[1]) ? ' <span class="badge">● ouvert</span>' : '') + '</div><div class="row-d">' + x[2] + '</div></div>' + x[3] + '</div>').join('') + '</div></div>';
  }
  function vOverlay() {
    const cfg = S.boostCfg || {}, on = cfg.ov === true;
    const sw = (k, t, d, dis) => '<div class="row' + (dis ? ' off' : '') + '"><div><div class="row-t">' + t + '</div><div class="row-d">' + d + '</div></div><button class="sw' + ((k === 'ov' || k === 'ovLag' ? cfg[k] === true : cfg[k] !== false) ? ' on' : '') + '" data-bcfg="' + k + '"' + (dis ? ' disabled' : '') + '></button></div>';
    let h = '<div class="page-head"><div><h1 class="h1">Compteur <em>FPS</em></h1><p class="lead">Images par seconde, 1% low, durée d’image et charge du PC par-dessus le jeu, avec ou sans Boost ni rapport de partie. Une fenêtre Windows ordinaire : rien n’est injecté dans le jeu.</p></div></div>';
    const head = h; h = '';
    if (!fpsOk()) h += '<div class="row ov-need"><div><div class="row-t">' + icon('lock') + 'Images par seconde : mode administrateur requis</div><div class="row-d">Sans lui, le compteur FPS n’affiche que le processeur et la carte graphique. Relancez ZeroLag en administrateur une seule fois : la mesure des FPS sans mode administrateur s’installe, et vous n’aurez plus à le refaire.</div></div><button class="btn pri" data-act="relaunch">' + icon('shield') + 'Relancer en admin</button></div>';
    h += '<div class="group">Affichage</div>' + sw('ov', 'Afficher le compteur FPS pendant les parties', 'Dès qu’un jeu de votre liste est à l’écran, avec ou sans Boost. Il se masque quand vous passez sur une autre fenêtre ou sur le bureau, et revient avec le jeu. Images affichées à l’écran, images générées (frame generation) comprises.') +
      sw('ovSys', 'Processeur, carte graphique et température', 'Ligne sous les images par seconde (température : cartes NVIDIA).', !on) +
      sw('ovLag', 'Masquer s’il ralentit l’affichage', 'Désactivé par défaut. Si Windows doit recomposer l’image du jeu à cause du compteur FPS (une image de latence en plus, G-Sync / FreeSync coupé), il se masque pour la partie et une notification le signale.', !on);
    if (S.fpsTask && S.fpsTask.ok && S.fpsTask.old && !(S.info && S.info.admin)) h += '<div class="row ov-need"><div><div class="row-t">' + icon('lock') + 'Mesure des FPS à mettre à jour</div><div class="row-d">L’outil installé date d’une ancienne version : il peut s’arrêter quand le processeur est chargé et ne voit pas toutes les images. Relancez ZeroLag en administrateur une seule fois : la mise à jour se fait toute seule.</div></div><button class="btn pri" data-act="relaunch">' + icon('shield') + 'Relancer en admin</button></div>';
    { const ft = S.fpsTask || {}, ok = !!ft.ok, want = ft.on !== false;
      h += '<div class="row"><div><div class="row-t">Mesure des FPS sans mode administrateur' + (ok ? ' <span class="badge ok">Autorisée</span>' : '') + '</div><div class="row-d">' +
        (ok ? 'Installée : les FPS sont mesurés même quand ZeroLag n’est pas en admin. Désactiver retire l’autorisation (Windows demande votre accord).' : 'Recommandé. Windows demande votre accord une seule fois (relance en admin), puis plus jamais pour les FPS. Seul l’outil de mesure (PresentMon, signé Intel, copié dans un dossier protégé) reçoit les droits, uniquement pendant vos parties.') +
        '</div></div><button class="sw' + (want ? ' on' : '') + '" data-fpstask="' + (want ? 0 : 1) + '"></button></div>'; }
    h += '<div class="group">Apparence</div>';
    h += '<div class="row' + (on ? '' : ' off') + '"><div><div class="row-t">Écran</div><div class="row-d">Principal par défaut. Automatique : l’écran du jeu (là où reste la souris pendant la partie).</div></div><div class="chips">' + OV_SCR.map(([k, l]) => '<button class="chipt' + ((cfg.ovScreen || 'main') === k ? ' on' : '') + '" data-ovscr="' + k + '"' + (on ? '' : ' disabled') + '>' + l + '</button>').join('') + '</div></div>';
    h += '<div class="row' + (on ? '' : ' off') + '"><div><div class="row-t">Position</div><div class="row-d">Dans un coin de l’écran choisi.</div></div><div class="chips">' + OV_POS.map(([k, l]) => '<button class="chipt' + ((cfg.ovPos || 'tl') === k ? ' on' : '') + '" data-ovpos="' + k + '"' + (on ? '' : ' disabled') + '>' + l + '</button>').join('') + '</div></div>';
    h += '<div class="row' + (on ? '' : ' off') + '"><div><div class="row-t">Taille</div><div class="row-d">De 50 % à 150 % de la taille normale.</div></div><div class="chips">' + OV_SIZES.map(k => '<button class="chipt' + ((cfg.ovScale || 1) === k ? ' on' : '') + '" data-ovsize="' + k + '"' + (on ? '' : ' disabled') + '>' + Math.round(k * 100) + ' %</button>').join('') + '</div></div>';
    h += '<div class="row' + (on ? '' : ' off') + '"><div><div class="row-t">Opacité du fond</div><div class="row-d">Fond plus ou moins transparent ; les chiffres et la courbe restent nets.</div></div><div class="chips">' + OV_OPAC.map(k => '<button class="chipt' + (ovOp(cfg) === k ? ' on' : '') + '" data-ovop="' + k + '"' + (on ? '' : ' disabled') + '>' + Math.round(k * 100) + ' %' + '</button>').join('') + '</div></div>';
    h += '<div class="row' + (on ? '' : ' off') + '"><div><div class="row-t">Raccourci pour masquer / afficher</div><div class="row-d">Fonctionne pendant la partie, sans quitter le jeu.</div></div><div class="chips">' + OV_KEYS.map(k => '<button class="chipt' + ((cfg.ovKey || OV_KEYS[0]) === k ? ' on' : '') + '" data-ovkey="' + k + '"' + (on ? '' : ' disabled') + '>' + k.replace(/Ctrl/, 'Ctrl') + '</button>').join('') + '</div></div>';
    h = head + '<div class="ov-grid"><div>' + pans(h) + '</div><div class="ov-side"><div class="card ov-prev"><h3>Aperçu</h3>' + ovPreview(cfg) + '</div>' + fpsDiagBox() + '</div></div>';
    h += '<div class="card ov-cond' + (S.ovCond ? ' open' : '') + '"><button class="ov-ch" data-act="ovCond" aria-expanded="' + !!S.ovCond + '">' + icon('shield') + '<b>Conditions d’utilisation</b><span>Jeux, images générées, plein écran, anti-triche, coût, captures</span>' + icon(S.ovCond ? 'up' : 'down') + '</button><ul class="ov-cl"' + (S.ovCond ? '' : ' hidden') + '>' +
      '<li><b>Jeux de votre liste</b> (Jeux › Mes jeux) : elle s’affiche dès que l’un d’eux tourne (détection toutes les 8 s environ), sans Boost ni rapport nécessaires. Mesures arrêtées dès la fermeture du jeu.</li>' +
      '<li><b>Seulement devant le jeu</b> : ZeroLag regarde deux fois par seconde quelle fenêtre est au-dessus des autres (l’ordre et le titre, rien n’est capturé ni enregistré). Autre application, bureau, menu Démarrer : le compteur se masque. La surcouche d’un autre logiciel peut le masquer au début : revenez une fois dans le jeu avec Alt+Tab, elle est alors reconnue.</li>' +
      '<li><b>Images générées</b> : comptées quand le jeu ou le pilote les présente à Windows. Celles ajoutées par un programme à part (Lossless Scaling, par exemple) ne le sont pas. Le chiffre peut être plus bas que celui du jeu si Windows n’affiche pas toutes ses images.</li>' +
      '<li><b>Rapport de partie</b> : l’activer allume aussi le compteur FPS ; vous pouvez ensuite le désactiver seul ici, le rapport continue.</li>' +
      '<li><b>Images par seconde</b> : lues par PresentMon (outil Intel signé). Il faut le mode administrateur, ou la « mesure des FPS sans mode administrateur » installée une fois (tâche planifiée Windows qui ne démarre jamais seule). Sans lui, le compteur n’affiche que le processeur et la carte graphique : relancez ZeroLag en administrateur (bouton en bas à gauche), même pendant la partie : le jeu continue et le Boost en cours est gardé.</li>' +
      '<li><b>Mode d’affichage du jeu</b> : plein écran sans bordure ou fenêtré. En plein écran exclusif (anciens jeux, ou réglage « Plein écran classique » activé pour ce jeu), Windows n’affiche rien par-dessus : elle reste invisible, sans gêner.</li>' +
      '<li><b>Écran</b> : celui où se trouve la souris au lancement du jeu (le jeu la garde au centre).</li>' +
      '<li><b>Coût</b> : environ 1 à 2 % du processeur et de la carte graphique.</li>' +
      '<li><b>Anti-triche</b> : rien n’est injecté ni lu dans le jeu ; le compteur FPS est une fenêtre que les clics traversent, comme une notification.</li>' +
      '<li><b>Captures et diffusions</b> : absente d’une capture du jeu seul, visible dans une capture de l’écran entier.</li></ul></div>';
    return h + overlayGuide();
  }
  function vReports() {
    const L = S.sessions || [], on = !!(S.boostCfg || {}).report;
    const T = S.btest;
    return '<div class="bar-top"><h1 class="h1">Rapports de <em>partie</em></h1><span class="grow"></span><button class="btn out bt-go" data-act="boostTest">' + icon('scale') + (!T ? 'Tester le Boost' : T.step === 'done' ? 'Résultat du test' : 'Test du Boost : ' + (T.step === 'on' ? '1 partie sur 2' : 'en cours')) + '</button><label class="rp-on"><span>' + (on ? 'Rapport à chaque partie avec le Boost' : 'Rapport désactivé') + '</span><button class="sw' + (on ? ' on' : '') + '" data-bcfg="report"></button></label></div>' +
      '<p class="lead">Vos FPS partie après partie, et ce qui a limité votre PC. Tout reste sur ce PC.</p>' + trendHtml() +
      (L.length ? sessionsHtml(L) : '<div class="empty">' + (on ? 'Aucun rapport pour l’instant. Jouez au moins 2 minutes avec le Boost : il arrive à la fermeture du jeu.' : 'Activez le rapport, puis jouez au moins 2 minutes avec le Boost : il arrive à la fermeture du jeu.') + '</div>') +
      '<div class="foot-n">Mesures légères : processeur et mémoire toutes les 5 s, le reste toutes les 15 s en priorité basse. FPS lus par PresentMon (Intel). Rien n’est envoyé en ligne.</div>';
  }
  /* ---------- suivi des FPS par jeu ---------- */
  const dMois = t => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }), dur = ms => { const m = Math.round(ms / 60000); return m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') : m + ' min'; };
  const sinceDay = t => { const n = Math.round((new Date().setHours(12, 0, 0, 0) - new Date(t).setHours(12, 0, 0, 0)) / 864e5); return n <= 0 ? 'aujourd’hui' : n === 1 ? 'hier' : n < 7 ? new Date(t).toLocaleDateString('fr-FR', { weekday: 'long' }) : 'le ' + new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }); };
  const trChanges = (a, b) => TR.changes(a, b, S.history, id => !!C.byId(id));
  /* Baisse à signaler, sauf si elle a déjà été fermée par la croix. */
  const trDrop = g => { const d = TR.drop(g.list); return d && ((S.settings.trendOk || {})[g.key] || 0) !== d.since ? d : null; };
  function trendHtml() {
    const G = TR.games(S.trend).slice(0, 6); if (!G.length) return '';
    const g = G.find(x => x.key === S.trGame) || G[0], L = g.list.slice(-TR.SHOWN), n = L.length, d = trDrop(g);
    let h = '<section class="card trend"><div class="tr-h"><b class="t">Suivi par jeu</b>' + G.map(x => '<button class="chipt' + (x === g ? ' on' : '') + '" data-trg="' + esc(x.key) + '" aria-pressed="' + (x === g) + '">' + esc(x.name) + (x !== g && trDrop(x) ? '<i class="dot" title="Baisse constatée"></i>' : '') + '</button>').join('') + '<span class="grow"></span><span class="tr-n">' + (g.list.length > n ? n + ' dernières parties' : n + ' partie' + (n > 1 ? 's' : '')) + '</span></div>';
    if (d) {
      const ch = trChanges(d.a, d.b), drv = ch.find(x => x.k === 'drv'), v = x => nvDrv(x.gn, x.gv);
      h += '<div class="tr-a"><span class="ri">' + icon('fall') + '</span><div class="tx"><b>' + d.pct + (d.k === 'avg' ? ' % d’images en moins depuis ' : ' % de moins dans les pires moments depuis ') + sinceDay(d.since) + '</b><span>' + d.was + (d.k === 'avg' ? ' FPS en moyenne' : ' FPS (1% low)') + ' avant, ' + d.now + ' depuis, sur ' + d.n + ' parties. ' +
        (ch.length ? 'Changé entre-temps : ' + ch.map(x => '<b>' + esc(x.t) + '</b>' + (x === drv ? ' (' + esc(v(d.a)) + ' → ' + esc(v(d.b)) + ')' : '')).join(', ') + '.' : 'Aucun changement relevé sur le PC : voyez les réglages graphiques du jeu ou sa dernière mise à jour.') + '</span></div>' + (drv ? '<button class="btn out" data-go="entretien:pilotes">Voir les pilotes</button>' : '') + '<button class="tr-x" data-trok="' + esc(g.key) + '" data-at="' + d.since + '" title="Ne plus signaler cette baisse" aria-label="Ne plus signaler cette baisse">' + icon('x') + '</button></div>';
    }
    if (n < 3) return h + '<div class="tr-few">Encore ' + (3 - n) + ' partie' + (n < 2 ? 's' : '') + ' de ' + esc(g.name) + ' avec le rapport activé pour voir la courbe.</div></section>';
    const top = Math.max(...L.map(r => r.f)) * 1.16, x = i => i * 100 / (n - 1), y = v => 100 - v / top * 100, grid = niceTop(top), step = Math.max(1, Math.ceil((n - 1) / 7));
    const line = (k, c) => '<path class="' + c + '" d="M' + L.map((r, i) => (x(i) * 10).toFixed(1) + ' ' + (y(r[k]) * 1.78).toFixed(1)).join('L') + '"/>', dots = (k, c) => L.map((r, i) => '<i class="' + c + '" style="left:' + x(i).toFixed(2) + '%;top:' + y(r[k]).toFixed(2) + '%"></i>').join('');
    let last = -99; const marks = L.slice(1).map((r, i) => { const c = trChanges(L[i], r); if (!c.length) return ''; const at = x(i + 0.5), warn = !!d && r.at === d.since, show = at - last > 17 || warn; if (show) last = at;
      return '<div class="mk' + (warn ? ' w' : '') + (at > 82 ? ' r' : '') + '" style="left:' + at.toFixed(2) + '%" title="' + esc(c.map(q => q.t).join(', ')) + '">' + (show ? '<em>' + esc(c[0].s) + (c.length > 1 ? ' +' + (c.length - 1) : '') + '</em>' : '') + '</div>'; }).join('');
    let ld = ''; const dates = L.map((r, i) => { const t = dMois(r.at), on = t !== ld && (i % step === 0 || i === n - 1) && !(i !== n - 1 && n - 1 - i < step * 0.7); if (on) ld = t; return on ? '<span class="x" style="left:' + x(i).toFixed(2) + '%">' + t + '</span>' : ''; }).join('');
    return h + '<div class="ch" data-trend="' + esc(g.key) + '" role="img" aria-label="' + esc(g.name) + ' : ' + n + ' parties, de ' + L[0].f + ' à ' + L[n - 1].f + ' FPS en moyenne, 1% low de ' + L[0].l + ' à ' + L[n - 1].l + '"><svg viewBox="0 0 1000 178" preserveAspectRatio="none">' + [grid, grid / 2].map(v => '<path class="gr" d="M0 ' + (y(v) * 1.78).toFixed(1) + 'H1000"/>').join('') + line('l', 'lo') + line('f', 'av') + '</svg>' + marks +
      [grid, grid / 2].map(v => '<span class="y" style="top:' + y(v).toFixed(2) + '%">' + v + '</span>').join('') + dots('l', 'lo') + dots('f', 'av') + dates + '<u hidden></u><strong hidden></strong></div><div class="lg"><span><s class="av"></s>FPS moyen</span><span><s class="lo"></s>1% low (les pires moments)</span></div></section>';
  }
  /* ---------- test du Boost ---------- */
  const everyT = r => { if (!r.s) return 'aucune'; const s = r.d / 1000 / r.s; return '1 / ' + (s < 90 ? Math.max(1, Math.round(s)) + ' s' : Math.round(s / 60) + ' min'); };
  const pcLine = () => { try { const p = S.sys && sysParts(); return p ? [String(p.gpu.name || '').replace(/\((R|TM)\)/gi, '').replace(/^NVIDIA (GeForce )?|^AMD (?=Radeon)/i, '').trim(), cpuName(p.s).replace(/^(AMD|Intel) (Core )?/i, '').replace(/ CPU.*$/i, ''), p.s.ram ? Math.round(p.s.ram / GB) + ' Go' + (p.rt ? ' ' + p.rt : '') : ''].filter(Boolean) : []; } catch (e) { return []; } };
  async function copyCard(f) { let ok = false; try { ok = await api('copyImage', await f()); } catch (e) {} toast(ok ? 'Image copiée' : 'Copie impossible', ok ? 'Collez-la dans Discord ou un message (Ctrl+V). Elle ne contient ni votre nom ni celui du PC.' : 'Réessayez dans un instant.', ok ? '' : 'warn'); }
  const jourMois = t => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  const copyReport = r => copyCard(() => CARD.report({ game: r.game || 'Partie', sub: jourMois(r.at) + ', ' + dur(r.dur) + ' de jeu', fps: r.fps.fps, low1: r.fps.low1, every: everyT({ s: r.fps.long || 0, d: r.dur }), curve: r.c && r.c.f, pc: pcLine() }));
  function copyTest(T, R) {
    const g = R.id === 'gain', a = T.off, b = T.on, m = r => r.d / 60000 / r.s, both = a.s && b.s, min = both && m(a) >= 1.5 && m(b) >= 1.5, u = r => String(Math.max(1, Math.round(m(r) * (min ? 1 : 60))));
    return copyCard(() => CARD.test({ game: T.name, sub: 'Test du Boost, ' + jourMois(b.at), big: g ? '+' + R.pct + ' %' : '', line: g ? (R.main === 'low' ? 'd’images dans les pires moments' : 'd’images en moyenne') : R.t, note: 'avec le Boost, sur le même jeu et le même PC', pc: pcLine(),
      rows: [['1% low', String(b.l), String(a.l)], ['FPS moyen', String(b.f), String(a.f)], both ? ['Une saccade toutes les', u(b) + (min ? ' min' : ' s'), u(a)] : ['Saccades', String(b.s), String(a.s)]] }));
  }
  const btLoad = () => api('boostTest').then(t => { S.btest = t || null; }).catch(() => {});
  async function boostTestDlg() {
    await btLoad(); if (!S.games) await getGames();
    if (!fpsOk() && !(S.btest && S.btest.step === 'done')) {
      if (await modal('Relancer en administrateur ?', '<p class="row-d" style="margin:0">Le test compare vos images par seconde. Windows réserve leur lecture au mode administrateur.</p>' + (S.fpsTask && S.fpsTask.on === false ? '' : '<p class="row-d" style="margin:10px 0 0">' + ONCE + '</p>'), [{ label: 'Pas maintenant', value: false, cls: 'ghost' }, { label: 'Relancer en admin', value: true, cls: 'pri' }])) relaunch();
      return;
    }
    for (;;) {
      const T = S.btest; render();
      if (T && T.step === 'done') {
        const R = TR.result(T.off, T.on), a = T.off, b = T.on, au = S.settings.autoBoost && !noAuto().includes(T.key), sure = R.id === 'gain' || R.id === 'loss', pc = (v, min) => '<td class="' + (!sure ? '' : v >= min ? 'up' : v <= -min ? 'down' : '') + '">' + (Math.abs(v) < min ? 'stable' : (v > 0 ? '+' : '−') + Math.abs(v) + ' %') + '</td>', f = v => String(v).replace('.', ',');
        const rt = R.ratio === 99 ? ['up', 'plus aucune'] : R.ratio >= 1.25 ? ['up', f(R.ratio) + ' fois moins'] : R.ratio <= -1.25 ? ['down', R.ratio === -99 ? 'en plus' : f(-R.ratio) + ' fois plus'] : ['', 'stable'];
        const v = await modal('Résultat : ' + T.name, '<div class="res r-' + R.id + '">' + (R.id === 'gain' ? '<span class="big">+' + R.pct + ' %</span><div><b>' + (R.main === 'low' ? 'd’images dans les pires moments (1% low)' : 'd’images par seconde en moyenne') + '</b><span>' + esc(R.t) + '. ' + esc(R.d) + '</span></div>' : '<span class="ri">' + icon(R.id === 'loss' ? 'fall' : R.id === 'cap' ? 'screen' : 'scale') + '</span><div><b>' + esc(R.t) + '</b><span>' + esc(R.d) + '</span></div>') + '</div>' +
          '<table class="tb"><tr><th></th><th>Sans Boost</th><th>Avec Boost</th><th>Écart</th></tr><tr><td>1% low</td><td>' + a.l + '</td><td><b>' + b.l + '</b></td>' + pc(R.low, 3) + '</tr><tr><td>FPS moyen</td><td>' + a.f + '</td><td><b>' + b.f + '</b></td>' + pc(R.avg, 3) + '</tr><tr><td>Saccades</td><td>' + everyT(a) + '</td><td><b>' + everyT(b) + '</b></td><td class="' + (sure ? rt[0] : '') + '">' + rt[1] + '</td></tr></table>' +
          '<div class="nt">Parties de ' + dur(a.d) + ' et ' + dur(b.d) + '. Deux parties ne sont jamais identiques : si l’écart est trop faible, ZeroLag affiche « Aucun gain mesurable ».</div>',
          [{ label: 'Refaire le test', value: 'again', cls: 'ghost' }, { label: icon('image') + 'Copier en image', value: 'copy', cls: 'out' }, R.id === 'gain' && !au ? { label: icon('bolt') + 'Activer le Boost automatique', value: 'auto', cls: 'pri' } : { label: 'Fermer', value: null, cls: 'pri' }]);
        if (v === 'copy') { await copyTest(T, R); return; }
        if (v === 'auto') { S.settings = await api('settings', { autoBoost: true, noAuto: noAuto().filter(k => k !== T.key) }); toast('Boost automatique activé', 'Il démarre et s’arrête avec vos jeux.'); return render(); }
        if (v === 'again') { S.btest = await api('boostTestStart', T.exe); if (S.btest) continue; toast('Test impossible', 'Ce jeu n’est plus dans votre liste.', 'warn'); }
        return render();
      }
      const L = (S.games || []).slice().sort((a, b) => ((S.settings.played || {})[b.exe] || 0) - ((S.settings.played || {})[a.exe] || 0) || a.name.localeCompare(b.name, 'fr')), on = T && T.step === 'on', run = !!T && T.run; if (!T && !L.length) { toast('Aucun jeu dans votre liste', 'Ajoutez-en un dans Jeux › Mes jeux.', 'warn'); return; }
      if (!L.some(g => g.exe === S.btGame)) S.btGame = (L[0] || {}).exe;
      const play = run ? '<span class="st-r">' + icon('clock') + 'Mesure en cours</span>' : '<button class="btn pri" data-mv="play">' + icon('play') + 'Jouer</button>', step = (k, t, x, right, cl) => '<div class="st' + cl + '"><span class="nb">' + k + '</span><div class="tx"><b>' + t + '</b><span>' + x + '</span></div>' + right + '</div>';
      const v = await modal('Le Boost sert-il vraiment sur votre PC ?', '<p class="bt-i">Deux parties du même jeu, une sans et une avec. ZeroLag mesure, puis compare.</p>' + (T ? '' : '<div class="chips bt-g" role="group" aria-label="Jeu à tester">' + L.map(g => '<button class="chipt' + (g.exe === S.btGame ? ' on' : '') + '" data-btg="' + esc(g.exe) + '">' + esc(g.name) + '</button>').join('') + '</div>') +
        (on ? step(icon('ok'), 'Partie sans Boost', esc(T.name) + ', ' + dur(T.off.d), '<div class="r"><b>' + T.off.f + '</b> FPS<br>1% low ' + T.off.l + '</div>', ' ok') : step('1', 'Partie sans Boost', (T ? esc(T.name) + ' : jouez' : 'Jouez') + ' au moins 10 minutes. Le Boost automatique attend, pour ce jeu seulement.', play, ' cur')) +
        step('2', 'Partie avec Boost', on ? 'Jouez au moins 10 minutes. ZeroLag active le Boost pour vous.' : 'Même jeu, au moins 10 minutes. ZeroLag active le Boost pour vous.', on ? play : '', on ? ' cur' : ' wait') +
        '<div class="nt">Gardez le même mode, la même carte et les mêmes réglages graphiques. Vous pouvez faire la deuxième partie plus tard, même demain.</div>', (T ? [{ label: 'Abandonner le test', value: 'stop', cls: 'ghost' }] : []).concat({ label: 'Fermer', value: null }), 'bt');
      if (v === 'stop') { await api('boostTestStop'); S.btest = null; toast('Test abandonné', 'Rien n’est gardé.'); return render(); }
      if (v !== 'play') return render();
      if (!T) { S.btest = await api('boostTestStart', S.btGame); if (!S.btest) { toast('Test impossible', 'Ce jeu n’est plus dans votre liste.', 'warn'); return render(); } }
      const r = await api('boostTestPlay'); S.boost = await api('boostState'); render();
      if (r && r.ok) toast('Lancement de ' + S.btest.name, on ? 'Avec le Boost. Jouez au moins 10 minutes.' : 'Sans Boost. Jouez au moins 10 minutes.'); else toast('Lancement impossible', ((r && r.msg) || '') + ' Vous pouvez aussi lancer le jeu vous-même : ZeroLag le détecte.', 'warn');
      return;
    }
  }
  /* Carte NVIDIA présente ? undefined tant que le matériel n'est pas lu : textes NVIDIA gardés. */
  const hasNv = () => S.sys && (S.sys.gpus || []).length ? S.sys.gpus.some(g => /nvidia|geforce/i.test(g.name || '')) : undefined;
  /* Partie précédente du même jeu (la liste est de la plus récente à la plus ancienne). */
  const sessKey = r => (r.exe || r.game || '').toLowerCase();
  const sessPrev = (L, i) => { const k = sessKey(L[i]); if (!k) return null; for (let j = i + 1; j < L.length; j++) if (sessKey(L[j]) === k) return L[j]; return null; };
  /* Réglages ZeroLag changés entre deux parties (Boost, rapports et fermetures exclus). */
  const histBetween = (a, b) => (S.history || []).filter(h => h.at > a && h.at < b && !/^(boost|session|kill:|close:)/.test(h.id || ''));
  /* Courbe des FPS de la partie : une ligne, saccades en rouge sous la courbe. c = { f: [moyennes], s: [saccades], d: durée d'un point (ms) } */
  function sessCurve(r) {
    const c = r.c; if (!c || c.f.length < 8) return '';
    const W = 1000, H = 84, n = c.f.length, mx = Math.max(...c.f) * 1.08, x = i => +(i * W / (n - 1)).toFixed(1), y = v => +(H - v / mx * H).toFixed(1), top = niceTop(mx);
    const pts = c.f.map((v, i) => x(i) + ' ' + y(v)), mn = k => { const m = Math.round(k * c.d / 60000); return m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') : m + ' min'; };
    return '<div class="sc" data-curve="' + r.at + '"><div class="sc-y"><span style="top:' + (100 - top / mx * 100) + '%">' + top + '</span><span style="top:' + (100 - top / 2 / mx * 100) + '%">' + top / 2 + '</span></div><div class="sc-p"><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none"><path class="g" d="M0 ' + y(top) + 'H' + W + 'M0 ' + y(top / 2) + 'H' + W + '"/><path class="a" d="M' + pts.join('L') + 'L' + W + ' ' + H + 'L0 ' + H + 'Z"/><path class="l" d="M' + pts.join('L') + '"/></svg>' +
      '<div class="sc-s">' + c.s.map((k, i) => k ? '<i style="left:' + (i * 100 / (n - 1)).toFixed(1) + '%;height:' + Math.min(9, 4 + k) + 'px"></i>' : '').join('') + '</div><u hidden></u><em hidden></em></div>' +
      '<div class="sc-x"><span>FPS pendant la partie</span><span class="k"><i></i>saccades</span><span class="grow"></span><span>' + mn(n) + '</span></div></div>';
  }
  const niceTop = m => { const L = [30, 60, 80, 100, 120, 144, 160, 200, 240, 300, 360, 400, 500, 600, 800, 1000]; return L.filter(v => v <= m).pop() || 20; };
  const VI = { gpu: 'gpu', cpu: 'chip', ram: 'ram', vram: 'ram', thr: 'gauge', net: 'net', dl: 'dl', stutter: 'chart', cul: 'appx', bg: 'appx', cap: 'screen', gtemp: 'temp', ok: 'ok', nogpu: 'gpu', bat: 'battery', chip: 'gpu' };
  function sessionsHtml(L) {
    const when = t => { const d = new Date(t); return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
    const why = { admin: 'FPS non mesurés : ouvrez ZeroLag en administrateur', missing: 'FPS non mesurés : composant PresentMon absent', start: 'FPS non mesurés : lecture impossible pour ce jeu' };
    const num = v => v !== null && v !== undefined, open = S.sessOpen === undefined ? (L[0] || {}).at : S.sessOpen;
    /* Saccades rapportées à la durée : deux parties de longueur différente restent comparables. */
    const every = r => { const k = (r.fps || {}).long || 0; if (!k) return 'aucune'; const s = r.dur / 1000 / k; return '1 / ' + (s < 90 ? Math.max(1, Math.round(s)) + ' s' : Math.round(s / 60) + ' min'); };
    return '<div class="sess-list">' + L.map((r, i) => {
      const v = r.verdicts || [], main = v[0] || {}, F = r.fps, T = r.thr, N = r.net, isO = r.at === open;
      const g = (S.games || []).find(x => gkey(x.exe) === gkey(r.exe) || x.name === r.game), ic = g && S.icons[g.exe];
      const end = (main.t ? '<em class="sess-m v-' + main.id + '">' + icon(VI[main.id] || 'chart') + esc(main.t) + '</em>' : '') + icon('down');
      const who = '<span class="game-ic"' + (ic ? ' style="background-image:url(' + ic + ')"' : '') + '>' + (ic ? '' : esc((r.game || 'P')[0])) + '</span><div><b>' + esc(r.game || 'Partie') + '</b><span>' + when(r.at) + ' · ' + dur(r.dur) + '</span></div>',
        head = who + '<span class="sess-q">' + (F ? '<b>' + F.fps + '</b> FPS<i></i>1% low <b>' + F.low1 + '</b>' : '') + '</span>' + end;
      if (!isO) return '<article class="card sess fold"><button class="sess-h" data-sess="' + r.at + '">' + head + '</button></article>';
      const p = sessPrev(L, i), P = p && p.fps && p.v === r.v ? p.fps : null, tips = TIPS.forReport(r, 2, hasNv());
      /* Écart de moins de 3 % : même résultat, une partie n'est jamais identique à la suivante. */
      const cmp = (a, b) => { if (!num(b) || !b) return ''; const d = a - b, same = Math.abs(d) < b * 0.03; return '<small class="' + (same ? '' : d > 0 ? 'up' : 'down') + '">' + (same ? 'stable' : (d > 0 ? '+' : '−') + Math.abs(d)) + ' <i>avant : ' + b + '</i></small>'; };
      const rate = x => ((x.fps || {}).long || 0) / Math.max(1, x.dur), sr = P ? rate(r) / (rate(p) || 1e-9) : 1;
      const kpi = (l, a, s) => '<div class="kpi"><span>' + l + '</span><b>' + a + '</b>' + (s || '') + '</div>';
      const bar = (l, x, hot, prev) => { const d = num(prev) && num(x) ? x - prev : null; return '<div class="ub' + (hot ? ' hot' : '') + '"><span>' + l + '</span><i><i style="width:' + Math.min(100, x || 0) + '%"></i></i><b>' + (num(x) ? x + ' %' : '–') + '</b><small>' + (d ? (d > 0 ? '+' : '−') + Math.abs(d) + ' pt' : '') + '</small></div>'; };
      const fact = (l, t, hot) => '<span class="fact' + (hot ? ' hot' : '') + '">' + l + ' <b>' + t + '</b></span>', has = id => v.some(x => x.id === id), ch = p ? histBetween(p.at, r.at) : [];
      return '<article class="card sess open"><div class="sess-h"><button class="sess-t" data-sess="' + r.at + '" aria-expanded="true">' + who + '</button>' + (F ? '<button class="btn out sm" data-img="' + r.at + '">' + icon('image') + 'Copier en image</button>' : '') + '<button class="sess-e" data-sess="' + r.at + '" tabindex="-1" aria-label="Replier ce rapport">' + end + '</button></div>' +
        '<div class="sess-g"><div class="kpis">' + (F ? kpi('FPS moyen', F.fps, cmp(F.fps, P && P.fps)) + kpi('1% low', F.low1, cmp(F.low1, P && P.low1)) + kpi('Saccades', F.long || 0, '<small class="' + (sr < 0.8 ? 'up' : sr > 1.25 ? 'down' : '') + '">' + every(r) + (P ? ' <i>avant : ' + every(p) + '</i>' : '') + '</small>') : '<div class="sess-why">' + esc(why[r.fpsWhy] || 'FPS non mesurés') + '</div>') + '</div>' +
          '<div class="ubs">' + bar('Processeur', r.cpu, false, p && p.cpu) + bar('Carte graphique', r.gpu, false, p && p.gpu) + bar('Mémoire max', r.ram, has('ram'), p && p.ram) + (num(r.vram) ? bar('Mémoire vidéo max', r.vram, has('vram'), p && p.vram) : '') + '</div></div>' + sessCurve(r) +
        '<div class="facts">' + (T ? fact('Bridage du processeur', T.pct ? T.pct + ' % du temps' : 'aucun', has('thr')) : '') + (N && num(N.avg) ? fact('Ping de la box', N.avg + ' ms' + (N.loss ? ' · ' + N.loss + ' % perdus' : ''), has('net')) : '') + (r.dl ? fact(r.dl.up ? 'Envoi en fond' : 'Téléchargement en fond', r.dl.mb + ' Mb/s · ' + r.dl.min + ' min', true) : '') + (r.gtemp ? fact('Carte graphique', r.gtemp.avg + ' °C, max ' + r.gtemp.max + ' °C', has('gtemp')) : '') +
          (p ? '<span class="fact cmp">Comparé au ' + new Date(p.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + (ch.length ? ' · changé depuis : ' + ch.slice(0, 3).map(h => esc(h.title) + (h.what ? ' (' + esc(h.what) + ')' : '')).join(', ') + (ch.length > 3 ? ' et ' + (ch.length - 3) + ' autre' + (ch.length > 4 ? 's' : '') : '') : ' · aucun réglage ZeroLag changé depuis') + '</span>' : '') + '</div>' +
        '<div class="vds">' + v.map(x => '<div class="vd v-' + x.id + '"><span class="ri">' + icon(VI[x.id] || 'chart') + '</span><div><b>' + esc(x.t) + '</b><span>' + esc(x.d) + '</span></div></div>').join('') +
        (tips.length ? '<div class="vd tip"><span class="ri">' + icon('bulb') + '</span><div><b>Conseils pour ce jeu</b>' + tips.map(t => '<span>' + esc(t) + '</span>').join('') + '</div></div>' : '') + '</div></article>';
    }).join('') + '</div>';
  }
  /* Applications gourmandes ouvertes et pas encore choisies. Jamais proposées : discussion (vocal en cours), périphériques (profils de la souris), capture, lanceurs ; le cloud a son réglage. */
  const heavyOpen = cfg => (S.cands || []).filter(x => x.running && !(cfg.close || []).includes(x.id)).map(x => C.APPS.find(p => p.id === x.id)).filter(p => p && p.heavy && ['Navigateur', 'Personnalisation', 'Création', 'Musique'].includes(p.cat));
  function vBoost() {
    if (S.sub === 'rapports') { sessSeen(); return vReports(); }
    if (S.sub === 'surcouche') return vOverlay();
    const cfg = S.boostCfg || { plan: true, memCheck: true, pauseUpdate: true, sync: true, back: true, net: true, awake: true, report: false, relaunch: true, close: [] };
    // Alimentation choisie selon le PC : portable, Ryzen X3D à deux blocs, PC fixe (même règle que le moteur)
    const live = !!S.boost, B = S.boost || {}, x3d = C.x3dDual(S.sys && S.sys.cpu), lap = !!(S.sys && S.sys.laptop), pw = x3d ? 'Équilibré' : lap && S.states.powerPlan !== 2 ? 'Meilleures performances' : 'Performances ultimes', nb = (B.back || {}).c || 0;
    let h = '<div class="boost-hero' + (live ? ' live' : '') + '"><i class="bg"></i><div><div class="boost-top"><div class="boost-state"><i></i>' + (live ? 'Boost actif' : 'Boost inactif') + '</div>' + (S.settings.autoBoost ? '<span class="auto-chip on">' + icon('bolt') + 'Automatique</span>' : '<span class="auto-chip">Manuel</span>') + '</div><h2>BOOST</h2><p>' +
      (live ? 'Votre PC est en configuration jeu. Arrêtez le Boost après la partie pour tout remettre comme avant.' : 'Pendant la partie, votre PC sert le jeu d’abord : pleine puissance, programmes de fond en retrait, mises à jour en pause. Tout est rétabli à l’arrêt. (Le profil, lui, règle Windows une fois pour toutes.)') +
      '</p></div><div class="bh-k">' + [['bolt', 'Alimentation', ((live ? B.pw : cfg.plan && pw) || 'Inchangée').replace('Meilleures performances', 'Pleine puissance')], ['x', 'Applications fermées', live ? (B.closed || []).length : (cfg.close || []).length], ['layers', 'Programmes de fond', live ? (nb ? nb + ' en retrait' : 'Aucun à ralentir') : cfg.back ? 'Après le jeu' : 'Inchangés'], ['update', 'Windows Update', !cfg.pauseUpdate ? 'Inchangé' : S.info.admin ? 'En pause' : 'Admin requis']].map(x => '<div>' + icon(x[0]) + '<span>' + x[1] + '</span><b>' + x[2] + '</b></div>').join('') + '</div></div>';
    const prof = { plan: !x3d && S.states.powerPlan === 2 };
    const OI = { plan: 'bolt', memCheck: 'ram', pauseUpdate: 'pause', report: 'chart', sync: 'cloud', back: 'layers', net: 'wifi', awake: 'screen', relaunch: 'restart' };
    const opt = (k, t, d, full) => '<div class="row ric' + (OI[k] ? '' : ' subo') + (cfg[k] ? ' is-on' : '') + '"><span class="ri">' + (OI[k] ? icon(OI[k]) : '') + '</span><div><div class="row-t">' + t + (prof[k] ? '<span class="badge prof">Déjà réglé par votre profil</span>' : '') + '</div><div class="row-d"' + (full && !prof[k] ? ' title="' + esc(full) + '"' : '') + '>' + (prof[k] ? 'Le Boost n’y change rien.' : d) + '</div></div><button class="sw' + (cfg[k] ? ' on' : '') + '" data-bcfg="' + k + '"></button></div>';
    const nGames = watchedGames().length, nOut = (S.games || []).length - nGames;
    let b = '<div class="group">Déclenchement</div>' +
      '<div class="row hl"><div><div class="row-t">Boost automatique au lancement d’un jeu</div><div class="row-d" title="À la fermeture du jeu, tout est rétabli. Contrôle léger toutes les 8 s.">' + (S.settings.autoBoost ? 'S’active quand un jeu de votre liste démarre.' : 'Désactivé : seulement avec le bouton Boost ou « Jouer ».') + '</div></div><button class="sw' + (S.settings.autoBoost ? ' on' : '') + '" data-set="autoBoost"></button></div>' +
      '<div class="row"><div><div class="row-t">' + (S.games ? nGames + ' jeu' + (nGames > 1 ? 'x' : '') + ' surveillé' + (nGames > 1 ? 's' : '') + (nOut ? ' <span class="badge">' + nOut + ' exclu' + (nOut > 1 ? 's' : '') + '</span>' : '') : 'Jeux surveillés') + '</div><div class="row-d">Tous les jeux de la page Mes jeux, vos ajouts compris.</div></div><button class="btn out sm" data-go="jeux:jeux">' + icon('pad') + 'Gérer</button></div>' +
      (() => { const k = Object.keys(S.gameCfgs || {}); return k.length ? '<div class="row"><div><div class="row-t">' + k.length + ' jeu' + (k.length > 1 ? 'x' : '') + ' avec réglages personnalisés</div><div class="row-d">' + k.map(x => esc(gameLabel(x))).join(', ') + ' : ' + (k.length > 1 ? 'leurs propres réglages remplacent ceux ci-dessous quand ils lancent' : 'ses propres réglages remplacent ceux ci-dessous quand il lance') + ' le Boost.</div></div><button class="btn out sm" data-go="jeux:jeux">' + icon('bolt') + 'Modifier</button></div>' : ''; })() +
      '<div class="group" style="margin-top:24px">Pendant le Boost</div>' +
      // Une ligne par fonction ; le détail est dans l'info-bulle
      opt('plan', x3d ? 'Garder le mode Équilibré' : 'Passer en ' + pw, x3d ? 'Nécessaire à votre Ryzen X3D pour bien placer le jeu.' : lap ? 'Le mode prévu pour les portables branchés.' : 'Processeur à pleine vitesse, images plus régulières.', x3d ? 'En Équilibré, le pilote AMD place le jeu sur les cœurs à cache 3D.' : lap ? 'Processeur et carte graphique se partagent l’énergie : ce mode pousse les deux sans priver la carte graphique. Sur batterie, rien ne change. Le mode précédent est rétabli à l’arrêt.' : 'Le processeur ne descend plus en fréquence ni ne met de cœurs en veille. Le mode précédent est rétabli à l’arrêt.') +
      opt('pauseUpdate', 'Mettre Windows en pause' + (S.info.admin ? '' : ' <span class="badge adm">Admin</span>'), 'Ni mise à jour ni indexation pendant la partie.', 'Windows Update (téléchargement et installation, sauf si elle est déjà en cours) et la recherche Windows sont arrêtés, puis relancés à l’arrêt.') +
      opt('sync', 'Suspendre la synchronisation cloud', 'OneDrive, Dropbox, Google Drive relancés après.', 'Fermés pendant la partie s’ils tournent : plus d’envoi ni de téléchargement de fichiers.') +
      opt('back', 'Programmes de fond après le jeu', 'Navigateur, cloud, bureautique… : le jeu est servi en premier.', 'Priorité basse pendant la partie, comme le « mode d’efficacité » du Gestionnaire des tâches, y compris pour un programme qui devient gourmand. Une vidéo ouverte à côté peut saccader si le processeur est à fond. Jamais : le jeu, les lanceurs, la voix (Discord, Teams), le son, la capture, la souris et la manette, l’antivirus. Tout revient à l’arrêt.') +
      opt('net', 'Priorité réseau au jeu' + (S.info.admin ? '' : ' <span class="badge adm">Admin</span>'), 'Ses données passent en premier, surtout utile en Wi-Fi.', 'Utile surtout en Wi-Fi chargé, ou avec une box qui gère les priorités. Règle temporaire de Windows pour le jeu en cours, retirée à l’arrêt : rien n’est ajouté dans le jeu. Désactivable pour un jeu précis dans Mes jeux.') +
      opt('awake', 'Garder l’écran allumé', 'À la manette, Windows peut croire le PC inactif.', 'Seulement quand un jeu de votre liste tourne pendant le Boost. La mise en veille redevient normale dès qu’il se ferme.') +
      opt('memCheck', 'Surveiller la mémoire', 'Dit quelles applications fermer si elle manque.', 'Mémoire vive : moins de 15 % libres. Mémoire vidéo : plus de 1 Go pris hors du jeu, sur une carte de 8 Go ou moins.') +
      opt('report', 'Rapport de partie', 'À la fin : FPS, saccades et ce qui a limité votre PC.', 'Images par seconde, applications en fond, température (NVIDIA) et latence vers la box. Mesures légères toutes les 5 à 15 s, en priorité basse. Reste sur le PC.');
    b += '<div class="group">Applications à fermer<span class="pan-n' + ((cfg.close || []).length ? ' on' : '') + '">' + (cfg.close || []).length + ' choisie' + ((cfg.close || []).length > 1 ? 's' : '') + '</span></div>';
    const hv = heavyOpen(cfg);
    if (hv.length) b += '<div class="row hl"><div><div class="row-t">' + hv.length + (hv.length > 1 ? ' applications gourmandes ouvertes' : ' application gourmande ouverte') + '</div><div class="row-d">' + esc(hv.map(x => x.name).join(', ')) + '. Souvent le plus gros gain pendant une partie.' + (hv.some(x => x.cat === 'Navigateur') ? ' Pour retrouver vos onglets, activez leur réouverture dans le navigateur.' : '') + '</div></div><button class="btn out sm" data-act="pickHeavy">' + icon('plus') + (hv.length > 1 ? 'Les choisir' : 'La choisir') + '</button></div>';
    b += '<div class="row-d pan-p">Fermées au lancement du Boost. Une application absente de la liste s’ajoute avec « Ajouter ».</div><div class="chips pan-c">';
    const apps = S.cands || [];
    const chip = a => '<button class="chipt' + ((cfg.close || []).indexOf(a.id) >= 0 ? ' on' : '') + '" data-bclose="' + esc(a.id) + '">' + esc(a.name) + (a.running ? ' <small>● ouvert</small>' : '') + '</button>';
    b += S.cands ? apps.filter(a => !a.other).map(chip).join('') + (apps.some(a => a.other) ? '<span class="chips-sep">Autres applications</span>' + apps.filter(a => a.other).map(chip).join('') : '') +
      '<button class="chipt add" data-act="addClose">' + icon('plus') + 'Ajouter…</button><button class="chipt add" data-act="reloadCands" title="Actualiser la liste">' + icon('refresh') + '</button>' : '<span class="row-d">Détection des applications…</span>';
    b += '</div>' + opt('relaunch', 'Relancer ces applications à l’arrêt', 'Elles reviennent après la partie.');
    h += '<div class="cols"><div>' + pans(b) + '</div><aside class="side">' +
      gpuGuide() + '</aside></div>';
    return h;
  }

  const RAMT = { 20: 'DDR', 21: 'DDR2', 24: 'DDR3', 26: 'DDR4', 30: 'LPDDR4', 34: 'DDR5', 35: 'LPDDR5' };
  const cpuName = s => String(s.cpu || '').replace(/\(R\)|\(TM\)/g, '').replace(/\s+\d+-Core Processor$|\s+Processor$/i, '').replace(/\s+/g, ' ').trim();
  const brandName = m => String(m || '').replace(/\s*(Co\.,?\s*Ltd\.?|Corporation|Inc\.?|Technology|International|Intl|COMPUTER INC\.?)\s*/gi, ' ').replace(/Micro-Star/i, 'MSI').replace(/ASUSTeK/i, 'ASUS').replace(/Gigabyte/i, 'Gigabyte').trim();
  const frDate = d => /^\d{4}-\d\d-\d\d$/.test(d || '') ? d.split('-').reverse().join('/') : (d || '');
  /* Configuration du PC : toutes les infos, et un texte prêt à coller (forum, ami, support) */
  function sysParts() {
    const s = S.sys, gl = s.gpus || [];
    const gpu = gl.find(g => /nvidia|amd|radeon|arc/i.test(g.name) && g.w) || gl.find(g => /nvidia|amd|radeon|arc/i.test(g.name)) || gl[0] || {};
    const vram = (s.vram || []).find(v => v.name === gpu.name) || (s.vram || [])[0];
    const out = gl.find(g => g.w) || gpu;
    const rt = RAMT[s.ramType] || '';
    const mods = s.ramMods || [], msz = mods.length && mods.every(m => m.size === mods[0].size) ? Math.round(mods[0].size / 1073741824) : 0;
    const disks = (s.disks || []).map(d => {
      const vs = (S.vols || []).filter(v => v.disk && v.disk === d.name);
      return { name: d.name, info: fmtB(d.size) + ' · ' + ({ SSD: 'SSD', HDD: 'Disque dur' }[d.media] || d.media || 'Disque') + (d.bus ? ' ' + d.bus : ''), free: vs.map(v => v.l + ': ' + fmtB(v.free) + ' libres').join(' · ') };
    });
    return { s, gpu, vram, out, rt, mods, msz, disks, board: s.board && s.board.model ? brandName(s.board.maker) + ' ' + s.board.model : '', mons: s.monitors || [] };
  }
  /* « Copier ma configuration » : texte mis en forme pour Discord / Reddit (gras, citation). Aucune donnée personnelle (ni utilisateur, ni nom du PC). */
  function nvDrv(gpu, v) { // pilote NVIDIA : numéro Windows 32.0.15.6614 → 566.14, comme sur le site du fabricant
    const m = /nvidia/i.test(gpu || '') && String(v || '').match(/^\d+\.\d+\.(\d+)\.(\d+)$/);
    if (!m) return v; const x = (m[1] + m[2].padStart(4, '0')).slice(-5); return x.slice(0, 3) + '.' + x.slice(3);
  }
  /* Capacité vendue (2 To) plutôt que celle comptée par Windows (1,8 To) : c'est celle qu'on lit sur la boîte et dans le nom du disque. */
  const soldB = b => { const n = b / 1e9; return n >= 950 ? String(Math.round(n / 100) / 10).replace('.', ',') + ' To' : Math.round(n) + ' Go'; };
  function sysLines() { // [titre, valeur] ou [titre, [valeurs]] : une ligne par écran et par disque
    const p = sysParts(), s = p.s, L = [], g = b => fmtB(b).replace(/,0 /, ' '), J = l => l.filter(Boolean).join(' · ');
    const add = (k, v) => { if (v && v.length) L.push([k, Array.isArray(v) && v.length === 1 ? v[0] : v]); };
    add('Processeur', J([cpuName(s), s.cores + ' cœurs / ' + s.threads + ' threads']));
    add('Carte graphique', J([p.gpu.name || '?', p.vram ? g(p.vram.bytes) : '', p.gpu.driver ? 'pilote ' + nvDrv(p.gpu.name, p.gpu.driver) : '', S.rebar && rebarGpu() ? 'Resizable BAR ' + (S.rebar.on ? 'actif' : 'inactif') : '']));
    const sold = (pcProf() || {}).ramRated || 0;
    add('Mémoire', J([g(s.ram) + (p.rt ? ' ' + p.rt : ''), s.modules ? (p.msz ? s.modules + ' × ' + p.msz + ' Go' : s.modules + ' barrette' + (s.modules > 1 ? 's' : '')) : '', s.ramMhz ? s.ramMhz + ' MHz' + (sold >= s.ramMhz + 200 ? ' (vendue ' + sold + ')' : '') : '']));
    if (p.board) add('Carte mère', J([p.board.replace(/\s*\([^)]*\)\s*$/, ''), s.bios && s.bios.ver ? 'BIOS ' + s.bios.ver + (s.bios.date ? ' (' + frDate(s.bios.date) + ')' : '') : '']));
    const sc = HW.screens(p.mons, s.displays, s.modes, p.out).filter(m => !m.off).map(m => J([(m.name || (m.w ? '' : 'Écran')) + (m.inch ? ' ' + m.inch + '"' : ''), m.w ? m.w + ' × ' + m.h + (m.hz ? ' à ' + m.hz + ' Hz' : '') : ''].map(x => x.trim())));
    add(sc.length > 1 ? 'Écrans' : 'Écran', sc);
    add('Stockage', (s.disks || []).map(d => J([d.name, ({ SSD: 'SSD', HDD: 'Disque dur' }[d.media] || d.media || 'Disque') + (d.bus ? ' ' + d.bus : ''), d.size ? soldB(d.size) : ''])));
    add('Système', J([String(s.os || '').replace(/^Microsoft\s+/, '') + ' ' + (s.ver || ''), 'build ' + s.build, s.laptop ? 'PC portable' : '']));
    return L;
  }
  /* Deux formats dans le presse-papiers : texte Markdown (Discord, Reddit en mode Markdown) et texte mis en forme (éditeur de Reddit, e-mail, Word).
   * Deux espaces en fin de ligne = vrai retour à la ligne en Markdown : sans eux, Reddit colle tout en un seul bloc. */
  function sysText() {
    const l = sysLines(), B = '  \n', md = x => x.replace(/[*_~`]/g, '\\$&'); // « VG27_A » : le tiret bas ne passe pas en italique
    return '**Ma configuration PC**\n' + l.map(([k, v]) => Array.isArray(v) ? '> **' + k + '** :' + B + v.map(x => '> • ' + md(x)).join(B) : '> **' + k + '** : ' + md(v)).join(B) + '\n\n*Relevé avec ZeroLag Hub*';
  }
  const sysHtml = () => '<p><strong>Ma configuration PC</strong></p><blockquote><p>' + sysLines().map(([k, v]) => '<strong>' + k + '</strong> :' + (Array.isArray(v) ? v.map(x => '<br>• ' + esc(x)).join('') : ' ' + esc(v))).join('<br>') + '</p></blockquote><p><em>Relevé avec ZeroLag Hub</em></p>';
  function vSys() {
    if (!S.sys) return '<h1 class="h1">Système</h1><div class="empty">Lecture de la configuration…</div>';
    if (!S.vols && !S.volsAsk) { S.volsAsk = true; api('volumes').then(v => { S.vols = v; if (S.sub === 'infos') render(); }).catch(() => {}); }
    const p = sysParts(), s = p.s;
    const kv = r => '<div class="kv"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>';
    const card = (ic, t, big, rows, extra, cls) => '<div class="card sys-c' + (cls ? ' ' + cls : '') + '"><div class="sys-h"><span class="ico">' + icon(ic) + '</span><div><div class="sys-t">' + t + '</div><div class="big">' + esc(big) + '</div></div></div>' +
      '<div class="sys-kv">' + rows.map(kv).join('') + '</div>' + (extra || '') + '</div>';
    const up = s.uptime >= 1440 ? Math.floor(s.uptime / 1440) + ' j ' + Math.floor(s.uptime % 1440 / 60) + ' h' : Math.floor(s.uptime / 60) + ' h ' + s.uptime % 60 + ' min';
    const tot = (s.disks || []).reduce((t, d) => t + (d.size || 0), 0);
    // Écrans : nom et taille, et pour chacun sa définition et sa fréquence (lues dans la configuration d'affichage de Windows)
    const L = HW.screens(p.mons, s.displays, s.modes, p.out), mode = m => m.off ? 'Éteint ou dupliqué' : m.w ? m.w + '×' + m.h + (m.hz ? ' · ' + m.hz + ' Hz' : '') : '';
    const scr = L.length ? L.map((m, i) => [(m.name || (L.length > 1 ? 'Écran ' + (i + 1) : 'Affichage')) + (m.inch ? ' · ' + m.inch + '"' : ''), mode(m)]) : [['Affichage', 'Non détecté']];
    const scrBig = L.length > 1 ? L.length + ' écrans' : (L[0] && mode(L[0])) || 'Écran';
    // Stockage : une tuile par disque (barre d'espace utilisé + lecteurs)
    const dk = (s.disks || []).map(d => {
      const vs = (S.vols || []).filter(v => v.disk && v.disk === d.name), sz = vs.reduce((t, v) => t + v.size, 0), fr = vs.reduce((t, v) => t + v.free, 0), pc = sz ? Math.round((sz - fr) / sz * 100) : 0;
      return '<div class="sys-dk"><div class="sys-dk-h"><b>' + esc(d.name) + '</b><span>' + esc(fmtB(d.size) + ' · ' + ({ SSD: 'SSD', HDD: 'Disque dur' }[d.media] || d.media || 'Disque') + (d.bus ? ' ' + d.bus : '')) + '</span></div>' +
        (vs.length ? '<div class="vol-bar' + (vs.some(volLow) ? ' low' : '') + '"><i style="width:' + pc + '%"></i></div><div class="sys-dk-f">' + vs.map(v => '<span><b>' + esc(v.l) + ':</b> ' + fmtB(v.free) + ' libres</span>').join('') + '</div>' : '<div class="sys-dk-f"><span>' + (S.vols ? 'Aucun lecteur' : 'Lecture…') + '</span></div>') + '</div>';
    }).join('');
    return '<div class="bar-top"><h1 class="h1">Votre <em>configuration</em></h1><span class="grow"></span><button class="btn" data-act="copySys" title="Copie votre configuration, mise en forme pour Discord et Reddit (gras, citation). Aucune donnée personnelle.">' + icon('copy') + 'Copier ma configuration</button></div><div class="sys-grid">' +
      card('chip', 'Processeur', cpuName(s), [['Cœurs / threads', s.cores + ' / ' + s.threads], ['Fréquence de base', (s.mhz / 1000).toFixed(2).replace('.', ',') + ' GHz']]) +
      card('gpu', 'Carte graphique', p.gpu.name || '?', [['Mémoire vidéo', p.vram ? fmtB(p.vram.bytes) : '?'], ['Pilote', nvDrv(p.gpu.name, p.gpu.driver) || '?']].concat(S.rebar && rebarGpu() ? [['Resizable BAR', S.rebar.on ? 'Actif' : 'Inactif']] : [])) +
      card('ram', 'Mémoire', fmtB(s.ram) + (p.rt ? ' ' + p.rt : ''), [].concat(s.modules ? [['Barrettes', s.modules + (p.msz ? ' × ' + p.msz + ' Go' : '')]] : [], s.ramMhz ? [['Vitesse', s.ramMhz + ' MHz' + ((pcProf() || {}).ramRated >= s.ramMhz + 200 ? ' (vendue ' + pcProf().ramRated + ')' : '')]] : [], s.ramFree ? [['Libre maintenant', fmtB(s.ramFree)]] : [])) +
      card('board', 'Carte mère', p.board || s.model || '?', [].concat(s.bios && s.bios.ver ? [['BIOS', s.bios.ver]] : [], s.bios && s.bios.date ? [['Date du BIOS', frDate(s.bios.date)]] : [])) +
      card('screen', L.length > 1 ? 'Écrans' : 'Écran', scrBig, scr) +
      card('win', 'Windows', String(s.os || '').replace(/^Microsoft\s+/, ''), [['Version', s.ver + ' · build ' + s.build], ['Type', s.laptop ? 'Portable' : 'PC fixe'], ['Démarré depuis', up]]) +
      '<div class="card sys-c sys-wide"><div class="sys-h"><span class="ico">' + icon('disk') + '</span><div><div class="sys-t">Stockage</div><div class="big">' + (s.disks || []).length + ' disque' + ((s.disks || []).length > 1 ? 's' : '') + ' · ' + fmtB(tot) + '</div></div></div><div class="sys-dks">' + dk + '</div></div>' +
      '</div>' + (s.uptime > 10080 ? '<div class="card" style="margin-top:14px;border-left:3px solid var(--warn)"><b>Conseil :</b> votre PC n’a pas redémarré depuis plus d’une semaine. Un redémarrage libère la mémoire et applique les mises à jour en attente.</div>' : '');
  }
  /* ---------- Pilotes : lecture locale + mises à jour par Windows Update (installées par Windows, jamais la carte graphique) ---------- */
  async function drvLoad(force) {
    if (force || !S.drv || Date.now() - (S.drvAt || 0) > 60000) { S.drvAt = Date.now(); S.drv = S.drv || null; // relu à chaque visite de plus d'1 min : un pilote a pu être installé ailleurs
      api('drvScan').then(r => { S.drv = r || { err: [], drv: [] }; render(false, true); }).catch(() => { S.drv = { err: [], drv: [], fail: true }; render(false, true); }); }
    try { S.drvSt = await api('drvState'); } catch (e) {}
    if (S.drvSt && S.drvSt.busy) return drvPoll();
    if (force || !S.drvWu || (!S.drvWu.loading && Date.now() - (S.drvWuAt || 0) > 18e5)) drvSearch();
  }
  async function drvSearch() {
    if (S.drvWu && S.drvWu.loading) return;
    S.drvWu = { loading: true }; render(false, true);
    let r; try { r = await api('drvSearch'); } catch (e) { r = { ok: false, msg: e.message }; }
    S.drvWu = r || { ok: false }; S.drvWuAt = Date.now(); S.drvSel = null; render(false, true);
  }
  async function drvPoll() {
    if (S.drvPolling) return; S.drvPolling = true;
    try {
      for (;;) {
        S.drvSt = await api('drvState'); if (S.sub === 'pilotes') render(false, true);
        if (!S.drvSt.busy) break;
        await new Promise(r => setTimeout(r, 1000));
      }
    } catch (e) {}
    S.drvPolling = false;
    const L = S.drvSt && S.drvSt.last;
    if (L && !(L.done || []).length) toast('Pilotes', DRV.WHY[L.why] || 'Windows Update ne propose plus ces pilotes.', 'bad');
    else if (L) { const ok = (L.done || []).filter(x => x.ok).length; toast('Pilotes', ok + ' installé' + (ok > 1 ? 's' : '') + ' sur ' + (L.done || []).length + (L.reboot ? ' · redémarrage nécessaire' : ''), ok ? 'ok' : 'bad'); }
    drvLoad(true);
  }
  function drvOffers() { const o = DRV.offers(S.drvWu && S.drvWu.ok ? S.drvWu : null, S.drv); if (!S.drvSel) S.drvSel = new Set(o.list.filter(u => u.def).map(u => u.id)); return o; }
  async function drvInstall() {
    const o = drvOffers(), sel = o.list.filter(u => S.drvSel.has(u.id));
    if (!sel.length) return;
    if (!S.info.admin) return toast('Pilotes', 'Droits administrateur requis : cliquez sur « Relancer en admin » en bas, à côté de la version.', 'bad');
    const eu = sel.filter(u => u.eula);
    const ok = await modal('Installer ' + sel.length + ' pilote' + (sel.length > 1 ? 's' : '') + ' ?', '<p class="row-d" style="margin:0 0 8px">Windows Update télécharge et installe les pilotes choisis, l’un après l’autre. Un point de restauration est créé avant, si la protection du système est active ; chaque pilote peut aussi être annulé avec « Restaurer le pilote » dans le Gestionnaire de périphériques.</p><ul class="tips-l">' + sel.map(u => '<li><i>' + esc(DRV_CLS[u.c] || 'Pilote') + '</i>' + esc(u.t) + '</li>').join('') + '</ul>' +
      (eu.length ? '<p class="row-d" style="margin:10px 0 0">' + eu.length + ' pilote' + (eu.length > 1 ? 's demandent' : ' demande') + ' d’accepter la licence de son fabricant : en installant, vous l’acceptez.</p>' : '') +
      '<p class="row-d" style="margin:10px 0 0">Gardez ZeroLag ouvert jusqu’à la fin (quelques minutes).</p>', [{ label: 'Annuler', cls: 'ghost' }, { label: 'Installer', cls: 'pri' }]);
    if (ok !== 1) return;
    const r = await api('drvInstall', sel.map(u => u.id), eu.map(u => u.id));
    if (!r || !r.ok) return toast('Pilotes', DRV.WHY[r && r.why] || 'Installation impossible', 'bad');
    S.drvSt = { busy: true, prog: { phase: 'rp', i: 0, n: sel.length, done: [] } }; render(false, true); drvPoll();
  }
  const DRV_CLS = { DISPLAY: 'Carte graphique', NET: 'Réseau', MEDIA: 'Son', BLUETOOTH: 'Bluetooth', SYSTEM: 'Carte mère', USB: 'USB', HIDCLASS: 'Souris, clavier, manettes', PRINTER: 'Imprimante', CAMERA: 'Caméra', IMAGE: 'Caméra', BIOMETRIC: 'Biométrie', FIRMWARE: 'Micrologiciel' };
  function vDrivers() {
    let h = '<div class="bar-top"><h1 class="h1">Vos <em>pilotes</em></h1><span class="grow"></span><button class="btn out" data-act="drvRefresh"' + (S.drvSt && S.drvSt.busy ? ' disabled' : '') + '>' + icon('refresh') + 'Actualiser</button></div>' +
      '<p class="lead">Ce qui manque ou ne marche pas, et les mises à jour proposées par Windows Update.</p>'; const head = h; h = '';
    const D = S.drv, st = S.drvSt || {}, W = S.drvWu;
    // Carte graphique : informations seulement
    h += '<div class="group">Carte graphique</div>';
    if (!D) h += '<div class="row"><div class="row-d">Lecture des pilotes…</div></div>';
    else {
      const G = (DRV.groups(D).find(g => g.c === 'DISPLAY') || { list: [] }).list.filter(g => !/basic display|microsoft/i.test(g.n));
      const o = drvOffers();
      if (!G.length) h += '<div class="row"><div class="row-d">Aucune carte graphique avec pilote du fabricant trouvée.</div></div>';
      for (const g of G) {
        const t = DRV.TOOLS[g.vendor];
        h += '<div class="row' + (g.old ? ' hl' : '') + '"><div><div class="row-t">' + esc(g.n) + (g.old ? ' <span class="badge adm">' + (g.sup === 'sec' ? 'Plus d’un an' : 'Plus de 6 mois') + '</span>' : '') + '</div><div class="row-d">Version ' + esc(g.nv ? g.nv + ' (' + g.v + ')' : g.v) + ' · ' + esc(g.date) + (g.age !== null ? ' · il y a ' + (g.age > 60 ? Math.round(g.age / 30) + ' mois' : g.age + ' jours') : '') +
          (g.aux ? '. Puce intégrée au processeur : vos jeux utilisent la carte ci-dessus, rien à faire.' : g.sup === 'old' ? '. Cette carte ne reçoit plus de nouveaux pilotes : rien à faire.' : g.sup === 'sec' ? '. Cette carte ne reçoit plus que des correctifs de sécurité' + (g.old ? ' : mettez-la à jour avec l’outil du fabricant, une fois par an suffit.' : '.') : g.old ? '. Les pilotes récents apportent les optimisations des nouveaux jeux : mettez-le à jour avec l’outil du fabricant.' : '. ZeroLag ne met pas à jour la carte graphique : l’outil du fabricant a toujours la version la plus récente.') + '</div></div>' +
          (t && !g.aux ? '<button class="btn out sm" data-drvtool="' + g.vendor + '" title="Ouvre l’application du fabricant si elle est installée, sinon sa page officielle">' + icon('ext') + esc(t.name) + '</button>' : '') + '</div>';
      }
      if (o.gpu.length) h += '<div class="row-d" style="padding:0 16px 8px">Windows Update propose aussi un pilote graphique (' + esc(o.gpu[0].date) + ') : laissé de côté, souvent plus ancien que celui du fabricant.</div>';
    }
    // Périphériques en erreur
    const E = D ? DRV.errors(D) : [];
    const bad = E.filter(e => !e.info);
    h += '<div class="group" style="margin-top:24px">Périphériques</div>';
    if (!D) h += '<div class="row"><div class="row-d">Lecture…</div></div>';
    else h += (bad.length ? bad.map(e => '<div class="row hl"><div><div class="row-t">' + esc(e.n) + ' <span class="badge adm">' + esc(e.t) + '</span></div><div class="row-d">Code ' + e.e + ' de Windows. ' + (e.e === 28 ? 'Cherchez son pilote ci-dessous (Windows Update) ou sur le site du fabricant du PC ou de la carte mère.' : e.e === 14 ? 'Redémarrez le PC.' : 'Mettez à jour ou réinstallez son pilote ; redémarrez si ça persiste.') + '</div></div></div>').join('') : '<div class="row"><div><div class="row-t">' + icon('ok') + ' Aucun périphérique en erreur</div></div></div>') +
      (E.length > bad.length ? '<div class="row"><div class="row-d">Désactivé ou débranché, donc pas une panne : ' + esc(E.filter(e => e.info).map(e => e.n).slice(0, 4).join(', ')) + (E.length - bad.length > 4 ? '…' : '') + '.</div></div>' : '') +
      (bad.length ? '<div class="row"><div class="row-d">Détail et réinstallation dans le Gestionnaire de périphériques de Windows.</div><button class="btn out sm" data-run="devMgr">' + icon('ext') + 'Ouvrir</button></div>' : '');
    // Windows Update
    h += '<div class="group" style="margin-top:24px">Mises à jour par Windows Update</div>';
    if (st.busy) {
      const p = st.prog || {}, pct = p.n ? Math.round(100 * ((p.i || 0) - (p.phase === 'done' ? 0 : 0.5)) / p.n) : 0;
      h += '<div class="row hl"><div style="flex:1"><div class="row-t">' + (p.phase === 'rp' ? 'Création du point de restauration…' : 'Pilote ' + (p.i || 1) + ' sur ' + (p.n || '?') + ' : ' + (p.phase === 'dl' ? 'téléchargement' : 'installation') + '…') + '</div><div class="row-d">' + esc(p.t || 'Préparation') + ' · gardez ZeroLag ouvert</div><div class="vol-bar upd-bar"><i style="width:' + Math.max(4, pct) + '%"></i></div></div></div>';
    } else if (!W || W.loading) h += '<div class="row"><div><div class="row-t">' + icon('refresh') + ' Recherche auprès de Windows Update…</div><div class="row-d">Peut prendre une à deux minutes. Rien n’est installé sans votre accord.</div></div></div>';
    else if (W.why === 'boost') h += '<div class="row"><div class="row-d">' + DRV.WHY.boost + '</div></div>';
    else if (W.ok === false) h += '<div class="row"><div><div class="row-t">Windows Update ne répond pas</div><div class="row-d">' + esc(W.code ? 'Code ' + W.code + '. ' : '') + 'Vérifiez la connexion, puis « Actualiser ».</div></div><button class="btn out sm" data-run="winUpdate">' + icon('update') + 'Windows Update</button></div>';
    else if (W.busy) h += '<div class="row"><div class="row-d">' + DRV.WHY.busy + '</div></div>';
    else if (W.off) h += '<div class="row"><div><div class="row-t">Pilotes exclus de Windows Update</div><div class="row-d">Une stratégie de ce PC (entreprise ou réglage manuel) empêche Windows Update de proposer des pilotes. ZeroLag ne la modifie pas.</div></div></div>';
    else {
      const o = drvOffers(), n = o.list.filter(u => S.drvSel.has(u.id)).length;
      if (W.reboot) h += '<div class="row hl"><div><div class="row-t">Redémarrage en attente</div><div class="row-d">Windows attend un redémarrage pour terminer une installation. Redémarrez avant d’installer d’autres pilotes.</div></div><button class="btn sm" data-act="drvReboot">' + icon('restart') + 'Redémarrer</button></div>';
      if (!o.list.length) h += '<div class="row"><div><div class="row-t">' + icon('ok') + ' Aucun pilote proposé</div><div class="row-d">Windows Update n’a pas de pilote plus adapté pour ce PC' + (W.wsus ? ' (PC géré par un serveur d’entreprise)' : '') + '.</div></div></div>';
      else {
        h += o.list.map(u => '<label class="row drv-u' + (S.drvSel.has(u.id) ? ' on' : '') + '"><button class="sw sm' + (S.drvSel.has(u.id) ? ' on' : '') + '" data-drvsel="' + esc(u.id) + '"></button><div style="flex:1;min-width:0"><div class="row-t">' + esc(u.t) +
          (u.older ? ' <span class="badge adm">Plus ancien que le vôtre</span>' : '') + (u.fw ? ' <span class="badge">Micrologiciel</span>' : '') + (u.eula ? ' <span class="badge">Licence</span>' : '') + (u.rb ? ' <span class="badge">Redémarrage</span>' : '') + '</div><div class="row-d">' + esc(DRV_CLS[u.c] || 'Pilote') + ' · ' + esc(u.date) + (u.sz ? ' · ' + fmtB(u.sz) : '') +
          (u.cur ? ' · le vôtre : ' + esc(u.cur.v) + ' du ' + esc(u.cur.date) : '') + (u.older ? '. Windows le classe « plus adapté » mais il est plus ancien : décoché par prudence.' : u.fw ? '. Programme interne d’un composant (BIOS, batterie…) : décoché par prudence. Branchez le PC sur secteur avant de l’installer.' : '') + '</div></div></label>').join('');
        h += '<div class="row"><div class="row-d">Téléchargés et installés par Windows Update lui-même, un par un. Point de restauration créé avant.</div><button class="btn pri" data-act="drvInstall"' + (n && !W.reboot ? '' : ' disabled') + '>' + icon('dl') + 'Installer' + (n ? ' (' + n + ')' : '') + (S.info.admin ? '' : ' <span class="badge adm">Admin</span>') + '</button></div>';
      }
    }
    const L = st.last;
    if (L && !st.busy && (L.done || []).length) {
      h += '<div class="card drv-res"><h3>Dernière installation</h3>' + L.done.map(x => '<div class="kv"><span>' + esc(x.t || 'Pilote') + '</span><b class="' + (x.ok ? 'ok' : 'bad') + '">' + (x.ok ? 'Installé' + (x.rb ? ' · redémarrage' : '') : esc(DRV.WHY[x.why] || 'Échec') + (x.code && x.code !== '0x00000000' ? ' (' + esc(x.code) + ')' : '')) + '</b></div>').join('') +
        '<div class="row-d" style="margin-top:6px">' + (L.rp === 'created' ? 'Point de restauration créé avant l’installation.' : L.rp === 'recent' ? 'Point de restauration récent déjà présent (Windows en limite un par 24 h).' : 'Protection du système inactive : pas de point de restauration.') + '</div>' +
        (L.reboot ? '<div class="row" style="padding:10px 0 0"><div class="row-d">Redémarrez pour terminer l’installation.</div><button class="btn sm" data-act="drvReboot">' + icon('restart') + 'Redémarrer</button></div>' : '') + '</div>';
    }
    // Pilotes installés (hors carte graphique) : pour information, dans la colonne de droite
    const G2 = D ? DRV.groups(D).filter(g => g.c !== 'DISPLAY') : [];
    return head + '<div class="cols"><div>' + pans(h) + '</div><aside class="side">' + (G2.length ? '<div class="card drv-i"><h3>Pilotes installés</h3>' + G2.map(g => '<div class="drv-g"><b>' + esc(g.label) + '</b>' + g.list.map(d => '<p title="' + esc(d.n + ' · ' + d.p) + '"><span>' + esc(d.n) + '</span><small>' + esc(d.v) + ' · ' + esc(d.date) + '</small></p>').join('') + '</div>').join('') + '<div class="sub">Une date ancienne n’est pas un problème ici.</div></div>' : '') +
      '<div class="card"><h3>Sans conflit avec Windows</h3><div class="sub" style="margin:0"><p>ZeroLag ne télécharge ni ne lance aucun installateur : Windows Update fait tout. Rien ne démarre s’il est déjà occupé, ou en pause pendant un Boost.</p>' +
      '<p>Carte graphique : jamais par ici, l’outil du fabricant est plus récent.</p></div></div></aside></div>';
  }
  /* Fonctions retirées de ZeroLag : leur valeur d'origine est remise à la mise à jour (droits administrateur nécessaires). */
  async function retiredCheck() {
    while (!$('#modal').hidden) await new Promise(r => setTimeout(r, 1000)); // une fenêtre est déjà ouverte
    let r; try { r = await api('retired', true); } catch (e) { return; }
    S.retired = r || { done: [], wait: [] }; const li = l => '<ul class="ret-l">' + [...new Set(l)].map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    if (S.retired.done.length) { refreshStates().then(() => render()).catch(() => {}); await modal('Fonctions retirées de ZeroLag', '<p class="row-d" style="margin:0 0 10px">Elles n’apportaient rien en jeu, ou pouvaient gêner. Vous les aviez activées : Windows a retrouvé ses valeurs d’avant.</p>' + li(S.retired.done), [{ label: 'Compris', cls: 'pri' }]); }
    else if (S.retired.wait.length && !S.info.admin && S.settings.retAsk !== S.info.version) {
      S.settings = await api('settings', { retAsk: S.info.version }); // demandé une fois par version ; ensuite, rappel dans Historique et restauration
      if (await modal('Fonctions retirées de ZeroLag', '<p class="row-d" style="margin:0 0 10px">Elles n’apportaient rien en jeu, ou pouvaient gêner. Vous les aviez activées : ZeroLag remet les valeurs d’avant dès qu’il est ouvert en administrateur, une seule fois.</p>' + li(S.retired.wait), [{ label: 'Plus tard', value: 0, cls: 'ghost' }, { label: 'Relancer en admin', value: 1, cls: 'pri' }])) relaunch();
    }
    render(false, true);
  }
  const retiredRow = () => { const w = [...new Set((S.retired || {}).wait || [])]; return w.length ? '<div class="row ov-need"><div><div class="row-t">' + icon('history') + 'Fonctions retirées : valeurs d’avant à remettre</div><div class="row-d">' + esc(w.join(', ')) + '. ' + (S.info.admin ? 'Windows a refusé le changement : ZeroLag réessaie à chaque ouverture.' : 'ZeroLag le fait dès qu’il est ouvert en administrateur.') + '</div></div>' + (S.info.admin ? '' : '<button class="btn pri" data-act="relaunch">' + icon('shield') + 'Relancer en admin</button>') + '</div>' : ''; };
  const restoreHtml = () => retiredRow() + pans('<div class="group">Restauration</div>' +
      '<div class="row"><div><div class="row-t">Restaurer mon PC d’origine</div><div class="row-d">Remet exactement les réglages relevés au premier lancement de ZeroLag Hub' + (S.original ? ' (le ' + new Date(S.original.at).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' }) + ')' : '') + ' : registre, mode d’alimentation, services, DNS, programmes au démarrage.</div></div><button class="btn" data-act="restoreOriginal"' + (S.original ? '' : ' disabled') + '>' + icon('history') + 'Restaurer</button></div>' +
      '<div class="row"><div><div class="row-t">Valeurs par défaut de Windows</div><div class="row-d">Remet les réglages d’usine de Windows pour tout ce que gère ZeroLag Hub, même si le PC était déjà modifié avant.</div></div><button class="btn" data-act="windowsDefaults">' + icon('undo') + 'Rétablir</button></div>' +
      '<div class="row"><div><div class="row-t">Point de restauration Windows</div><div class="row-d">Sécurité ultime : retour complet de Windows depuis « Récupération » des paramètres Windows.</div></div><button class="btn" data-run="restorePoint">' + icon('plus') + 'Créer</button></div>' +
      '<div class="row"><div><div class="row-t">Tout est réversible</div><div class="row-d">Chaque valeur est sauvegardée avant d’être modifiée ; désactiver une optimisation remet exactement la valeur d’origine.</div></div></div>');
  function vHistory() {
    const h = S.history || [], day = t => new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const IC = [[/boost/, 'bolt'], [/clean|nettoy|^un(inst|reg|left)/i, 'trash'], [/^exe:/, 'play'], [/svc|service/i, 'gear'], [/startup|démarrage/i, 'win']], days = [...new Set(h.map(e => day(e.at)))];
    return '<div class="bar-top"><h1 class="h1">Historique et <em>restauration</em></h1><span class="grow"></span><button class="btn" data-act="openBackups">' + icon('folder') + 'Sauvegardes du registre</button></div><p class="lead">Annuler, revenir en arrière et voir tout ce que ZeroLag Hub a changé sur ce PC.</p><div class="rst">' + restoreHtml() + '</div><h3 class="sec-t">Historique des modifications</h3>' +
      (h.length ? days.map(d => { const l = h.filter(e => day(e.at) === d); return '<section class="pan hday"><header class="pan-h">' + icon('history') + '<h2>' + esc(d) + '<span class="pan-n">' + l.length + ' modification' + (l.length > 1 ? 's' : '') + '</span></h2></header>' + l.map(e => '<div class="hrow"><time>' + new Date(e.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + '</time><span class="ri">' + icon((IC.find(x => x[0].test((e.id || '') + ' ' + e.title)) || [0, 'gear'])[1]) + '</span><b>' + esc(e.title) + '</b><span class="hw">' + esc(e.what) + (/^unreg:/.test(e.id || '') ? '<button class="lk" data-unreg="' + esc(e.id.slice(6)) + '" title="Remet les clés de registre enregistrées avant ce nettoyage">Remettre le registre</button>' : '') + '</span></div>').join('') + '</section>'; }).join('') : '<div class="empty">Aucune modification pour l’instant.</div>');
  }
  function updRow() {
    const u = S.upd, st = u.status;
    let d, b = '';
    if (u.dev) d = 'Disponible dans la version installée de ZeroLag Hub.';
    else if (u.portable && st === 'available') { d = 'Version ' + esc(u.version) + ' disponible. Version portable : téléchargez le nouveau zip sur la page des versions et remplacez le dossier (vos réglages sont conservés).'; b = '<button class="btn pri" data-act="updPage">' + icon('ext') + 'Ouvrir la page</button>'; }
    else if (st === 'checking') { d = 'Recherche en cours…'; b = '<button class="btn" disabled>' + icon('search') + 'Rechercher</button>'; }
    else if (st === 'available') { d = 'Version ' + esc(u.version) + ' disponible. Téléchargement seulement sur votre demande ; vos réglages et sauvegardes sont conservés.'; b = '<button class="btn pri" data-act="updDownload">' + icon('dl') + 'Télécharger v' + esc(u.version) + '</button>'; }
    else if (st === 'downloading') d = 'Téléchargement de la version ' + esc(u.version) + '… ' + (u.percent || 0) + ' %<div class="vol-bar upd-bar"><i style="width:' + (u.percent || 0) + '%"></i></div>';
    else if (st === 'ready') { d = 'Version ' + esc(u.version) + ' prête. Le Boost est rétabli, puis ZeroLag Hub redémarre à jour.'; b = '<button class="btn pri" data-act="updInstall">' + icon('restart') + 'Redémarrer et installer</button>'; }
    else { d = st === 'latest' ? 'Vous avez la dernière version (v' + esc(S.info.version) + ').' : st === 'error' ? esc(u.msg || 'Recherche impossible.') : 'Version installée : v' + esc(S.info.version) + '.'; b = '<button class="btn" data-act="updCheck">' + icon('search') + 'Rechercher</button>'; }
    return '<div class="row"><div><div class="row-t">Mise à jour de ZeroLag Hub</div><div class="row-d">' + d + '</div></div>' + b + '</div>';
  }
  async function updInstallAsk() {
    const ok = await modal('Installer la mise à jour', '<p>ZeroLag Hub va se fermer, installer la version ' + esc(S.upd.version) + ' puis redémarrer. Un Boost en cours est d’abord rétabli. Vos réglages et sauvegardes sont conservés.</p>', [{ label: 'Annuler', value: false, cls: 'ghost' }, { label: 'Redémarrer et installer', value: true, cls: 'pri' }]);
    if (!ok) return; const r = await api('updInstall').catch(() => false);
    if (r === 'drivers') toast('Mise à jour', 'Des pilotes s’installent : réessayez quand c’est fini.', 'warn'); else if (r === false) toast('Mise à jour', 'Installation impossible pour l’instant. Réessayez.', 'bad');
  }
  function vSettings() {
    const st = S.settings;
    const opt = (k, t, d) => '<div class="row"><div><div class="row-t">' + t + '</div><div class="row-d">' + d + '</div></div><button class="sw' + (st[k] ? ' on' : '') + '" data-set="' + k + '"></button></div>';
    return '<div class="bar-top"><h1 class="h1">Réglages</h1></div><div class="pans2 set">' + pans('<div class="group">Général</div>' +
      opt('intro', 'Animation d’ouverture', 'Logo animé au lancement de ZeroLag Hub. Désactivée : simple écran de chargement, l’app s’affiche dès qu’elle est prête.') +
      opt('homeBars', 'Jauges à la place des courbes', 'Accueil et Moniteur : affiche des jauges (valeur du moment) au lieu des courbes des 60 dernières secondes.') +
      opt('restoreFirst', 'Point de restauration avant la 1re modification', 'Recommandé : photo de Windows prise automatiquement (en administrateur).') +
      '<div class="group" style="margin-top:24px">Arrière-plan</div>' +
      opt('tray', 'Rester dans la zone de notification', 'Fermer la fenêtre libère sa mémoire ; ZeroLag Hub reste disponible près de l’horloge (clic droit : Boost, jeux, nettoyage rapide).') +
      opt('autoBoost', 'Boost automatique au lancement d’un jeu', 'Un jeu de la liste « Jeux » démarre → Boost ; il se ferme → tout est rétabli. Contrôle léger toutes les 8 s.') +
      opt('boostNotify', 'Notifications du Boost', 'Un message au lancement, un autre à la fin de la partie, avec le rapport s’il est activé. Rien au lancement si le compteur FPS affiche déjà « BOOST » dans le jeu.') +
      opt('bgAlert', 'Alertes pendant le jeu', 'Pendant un Boost, une mesure toutes les 30 s environ : prévient si une application dépasse 10 % du processeur ou si un téléchargement occupe la connexion. Une seule fois par partie, sans répéter la même application pendant 7 jours. Propose aussi, après la partie, d’ajouter un jeu absent de votre liste.') +
      opt('autostart', 'Lancer avec Windows', 'Démarre discrètement dans la zone de notification, sans fenêtre.') +
      '<div class="group" style="margin-top:24px">Mises à jour</div>' + updRow() +
      opt('updCheck', 'Rechercher automatiquement', 'Au lancement, à la réouverture et toutes les heures ; toutes les 6 h en arrière-plan (une petite requête, une seule notification par version). Jamais en jeu. Rien n’est téléchargé sans votre accord.') +
      '') + '<section class="pan about"><header class="pan-h">' + icon('bolt') + '<h2>ZeroLag Hub</h2></header><div class="pan-b"><div class="kv"><span>Version</span><b>' + esc(S.info.version) + '</b></div><div class="kv"><span>Mode</span><b>' + (S.info.admin ? 'Administrateur' : 'Standard') + '</b></div><div class="sub" style="margin:10px 0 0">Aucune donnée n’est envoyée sur internet (seule la recherche de mise à jour lit la page publique des versions). Polices Exo 2 (licence OFL).</div></div></section></div>';
  }
  const SEARCH_PAGES = [
    { go: 'jeux:jeux', t: 'Mes jeux', k: 'jeux steam epic ea ubisoft gog battle.net xbox riot valorant league of legends rockstar gta hoyoverse genshin roblox minecraft masquer renommer boost auto gpu dédié plein écran ajouter lancer jouer conseils', d: 'Liste des jeux, réglages par jeu et Boost automatique.' },
    { go: 'jeux:boost', t: 'Boost', k: 'boost jeu automatique fermer applications performances ultimes nvidia amd mise à jour pause écran veille manette indexation limite images fps gsync freesync vsync resizable bar', d: 'Ce que le Boost fait pendant vos parties.' },
    { go: 'jeux:rapports', t: 'Rapports de partie', k: 'rapport suivi courbe baisse perte images test boost utile gain partager copier image jeu partie fps historique comparaison avant après saccade lag rame ralentit ping température goulot limite', d: 'Bilan de chaque partie : ce qui a limité votre PC, FPS, saccades, température, ping de la box.' },
    { go: 'jeux:surcouche', t: 'Compteur FPS', k: 'fps surcouche température images par seconde overlay superposition 1% low saccades frame time durée d’image opacité afficher discord steam game bar', d: 'FPS, 1% low et courbe des durées d’image par-dessus le jeu ; position, taille, opacité.' },
    { go: 'optim:windows', t: 'Réglages Windows', k: 'optimiser optimisation performances latence souris clavier touches rémanentes alimentation énergie visuel affichage réseau dns arrière-plan', d: 'Les ' + C.TWEAKS.filter(t => isSec(t.sub)).length + ' réglages de Windows utiles au jeu, en ' + C.SECS.length + ' sections.' },
    { go: 'optim:reseau', t: 'Connexion : Wi-Fi et Ethernet', k: 'wifi wi-fi ethernet câble connexion internet ping latence lag signal débit box réseau vitesse coupure 5 ghz bande vpn', d: 'Mesurer la liaison avec la box, corriger ce qui la ralentit, régler la carte réseau.' },
    { go: 'optim:demarrage', t: 'Applications au démarrage', k: 'démarrage lent boot allumage ouverture session programmes automatique', d: 'Choisir les programmes lancés avec Windows.' },
    { go: 'optim:detectees', t: 'Vos applications', k: 'désinstaller désinstalleur supprimer retirer restes application applications logiciel programme discord steam fermer gourmand store', d: 'Désinstaller, fermer pendant le jeu, bons réglages de chaque application.' },
    { go: 'optim:services', t: 'Services Windows', k: 'services arrière-plan imprimante bluetooth désactiver', d: 'Services facultatifs, expliqués un par un ; tri guidé.' },
    { go: 'entretien:nettoyage', t: 'Nettoyage', k: 'nettoyer libérer place espace disque plein cache temporaires corbeille shaders navigateur', d: 'Libérer de la place : fichiers temporaires, caches, corbeille.' },
    { go: 'entretien:disques', t: 'Disques', k: 'disque ssd hdd trim défragmenter chkdsk erreurs espace stockage indexation', d: 'Espace libre, TRIM, défragmentation, vérification.' },
    { go: 'entretien:reparation', t: 'Réparation', k: 'réparer panne bug erreur internet connexion dns winsock tcp ip icônes miniatures blanches sfc dism son audio casque micro muet barre des tâches explorateur bloqué point de restauration revenir', d: 'Réparer Windows, le son, le bureau ou la connexion.' },
    { go: 'entretien:pilotes', t: 'Pilotes', k: 'pilotes drivers carte graphique nvidia amd intel périphérique mise à jour', d: 'État des périphériques et mises à jour de pilotes proposées par Windows.' },
    { go: 'pc:moniteur', t: 'Moniteur', k: 'moniteur processeur cpu gpu mémoire ram réseau courbes processus fermer gourmand', d: 'Charge du PC en direct et applications gourmandes.' },
    { go: 'pc:infos', t: 'Configuration du PC', k: 'configuration infos matériel composants carte mère bios ram écran hz resizable bar copier', d: 'Matériel du PC, à copier pour Discord ou un forum.' },
    { go: 'reglages:reglages', t: 'Réglages de l’app', k: 'réglages paramètres options mise à jour version démarrage notification zone animation jauges courbes', d: 'Démarrage avec Windows, notifications, mises à jour, affichage.' },
    { go: 'reglages:historique', t: 'Historique et restauration', k: 'annuler restaurer retour arrière origine défaut réinitialiser historique sauvegarde point de restauration problème', d: 'Annuler les changements, remettre le PC comme avant, voir ce qui a été modifié.' }
  ];
  /* Demandes courantes, proposées dès l'ouverture de la recherche (rien à taper). */
  const WISHES = [['jeux:rapports', 'bolt', 'Mon jeu saccade', 'voir ce qui le limite'], ['jeux:surcouche', 'screen', 'Afficher mes FPS en jeu', 'Compteur FPS'], ['optim:reseau', 'wifi', 'Mon ping fait des pics', 'Connexion'], ['optim:demarrage', 'win', 'Windows démarre lentement', 'Démarrage'], ['entretien:nettoyage', 'trash', 'Libérer de la place', 'Nettoyage'], ['optim:detectees', 'x', 'Désinstaller une application', 'Applications'], ['entretien:reparation', 'globe', 'Internet ne marche plus', 'Réparation'], ['entretien:pilotes', 'gpu', 'Vérifier mes pilotes', 'Pilotes'], ['reglages:historique', 'refresh', 'Annuler mes changements', 'Restauration']];
  function wishes(show) {
    let w = $('#wish'); if (!show || S.search) { if (w) w.remove(); return; }
    if (!w) { w = document.createElement('div'); w.id = 'wish'; w.innerHTML = '<div class="wish-h">Que voulez-vous faire ?</div>' + WISHES.map(x => '<button data-go="' + x[0] + '">' + icon(x[1]) + '<b>' + x[2] + '</b><small>' + x[3] + '</small></button>').join(''); w.addEventListener('mousedown', e => e.preventDefault()); }
    if (w.parentNode !== $('#searchBox')) $('#searchBox').append(w);
  }
  function vSearch() {
    const q = fold(S.search.trim());
    const where = sub => { const T = C.TABS.find(t => t.id === tabOf(sub)), s2 = C.SECS.find(x => x.id === sub) || T.subs.find(x => x.id === sub); return T.label + (s2 && T.subs.length > 1 ? ' › ' + s2.label : ''); };
    const ws = q.split(/\s+/).filter(w => w && !/^(un|une|le|la|les|de|du|des|mon|ma|mes|et|a|au|en|l|d)$/.test(w)), all = S.searchAny ? 'some' : 'every', has = x => { const f = fold(x), l = f.split(/[^a-z0-9]+/); return ws[all](w => (w.length > 3 ? f.includes(w) : l.some(y => y.startsWith(w)))); }; if (!ws.length) ws.push(q);
    const tw = C.TWEAKS.filter(t => !(S.states[t.id] || {}).none && has(t.title + ' ' + t.desc + ' ' + t.group));
    const ac = C.ACTIONS.filter(a => !a.hidden && has(a.title + ' ' + a.desc));
    // Pages de l'app : trouvées par leurs mots-clés (ex. « fps » → réglages de la surcouche)
    const pg = SEARCH_PAGES.filter(p => { const l = fold(p.t + ' ' + p.k).split(/[\s,’]+/); return ws[all](w => l.some(x => x.startsWith(w) || (w.length > 4 && x.length > 4 && w.startsWith(x.slice(0, -1))))); });
    const inT = p => ws.some(w => fold(p.t).split(/[^a-z0-9]+/).some(x => x.startsWith(w))); pg.sort((a, b) => inT(b) - inT(a));
    const pgH = pg.map(p => '<div class="row" data-go="' + p.go + '" style="cursor:pointer"><div><div class="row-t">' + esc(p.t) + '<span class="badge">' + esc(where(p.go.split(':')[1])) + '</span></div><div class="row-d">' + esc(p.d) + '</div></div><span class="btn ghost">Ouvrir ' + icon('right') + '</span></div>').join('');
    if (!tw.length && !ac.length && !pg.length && !S.searchAny && ws.length > 1) { S.searchAny = true; try { return vSearch(); } finally { S.searchAny = false; } }
    if (!tw.length && !ac.length && !pg.length) return '<h1 class="h1">Aucun résultat</h1><p class="lead">Essayez un seul mot : « saccade », « pilote », « place », « souris », « annuler »…</p>';
    return '<h1 class="h1">Résultats pour « ' + esc(S.search.trim()) + ' »</h1>' + pgH + tw.map(t => '<div class="row" data-go="optim:' + t.sub + ':' + t.id + '" style="cursor:pointer"><div><div class="row-t">' + esc(t.title) + '<span class="badge">' + esc(where(t.sub)) + '</span></div><div class="row-d">' + esc(t.desc) + '</div></div>' + control(t) + '</div>').join('') +
      ac.map(a => '<div class="row" data-go="entretien:' + a.sub + '" style="cursor:pointer"><div><div class="row-t">' + esc(a.title) + '<span class="badge">' + esc(where(a.sub)) + '</span></div><div class="row-d">' + esc(a.desc) + '</div></div><span class="btn ghost">Ouvrir ' + icon('right') + '</span></div>').join('');
  }

  /* ---------- chargements ---------- */
  async function refreshStates(svcToo) {
    const [st, mine] = await Promise.all([api('states'), api('mine').catch(() => S.mine)]); S.mine = mine || [];
    if (S.svc) for (const id in S.svc) st[id] = S.svc[id].start === null ? { err: 'Absent de ce PC' } : S.svc[id].start === 'disabled';
    if (S.nst) Object.assign(st, S.nst); // carte réseau : relue par loadNet
    S.states = st; for (const id in S.pending) if (S.pending[id] === S.states[id]) delete S.pending[id];
    if (svcToo && S.svc) await loadSvc();
  }
  async function loadFor() {
    // Lectures lancées en parallèle (chacune démarre un programme Windows) et gardées en mémoire.
    try {
      const jobs = [];
      const old = k => Date.now() - (S[k] || 0) > 60000; // données relues si elles ont plus d'une minute (changements faits hors de l'app)
      if (S.tab === 'optim' && S.sub === 'demarrage' && (!S.startup || old('startupAt'))) S.startupAt = Date.now(), jobs.push(getStartup(true).then(() => render()));
      if (S.tab === 'entretien' && S.sub === 'nettoyage' && Date.now() - (S.scanAt || 0) > 60000) jobs.push(scanAll());
      if (S.tab === 'entretien' && S.sub === 'reparation' && S.info.admin) jobs.push(getRp());
      if (S.tab === 'entretien' && S.sub === 'disques' && (!S.vols || Date.now() - (S.volsAt || 0) > 60000)) { S.volsAt = Date.now(); jobs.push(api('volumes').then(r => { S.vols = r; render(); }), api('idxState').then(r => { S.idx = r; render(); }), getCare()); } // relu après 1 min : espace libre à jour
      if (S.sub === 'detectees' && !S.unBusy && (!S.un || old('unAt'))) jobs.push(unLoad());
      if ((S.tab === 'jeux' || S.sub === 'detectees') && (!S.apps || old('appsAt'))) S.appsAt = Date.now(), jobs.push(getApps(true).then(() => render()));
      if (S.tab === 'jeux' || S.tab === 'accueil') jobs.push(getGames().then(() => S.tab === 'jeux' && S.sub === 'jeux' && !S.boost && Date.now() - (S.gamesAt || 0) > 300000 ? (render(), gamesAgain()) : null).then(() => render()));
      if (seenPage()) jobs.push(getSeen());
      if (S.tab === 'jeux') jobs.push(api('gameCfgs').then(r => { S.gameCfgs = r || {}; render(false, true); }).catch(() => {}));
      if (S.sub === 'moniteur') monLoop();
      if (S.sub === 'infos' || S.sub === 'boost') jobs.push(loadRebar());
      if (S.tab === 'accueil') miniLoop();
      if (S.tab === 'jeux' || S.tab === 'accueil') jobs.push(api('sessions').then(r => { S.sessions = r || []; render(); }).catch(() => {}));
      if (S.tab === 'jeux') jobs.push(Promise.all([api('trend').then(r => { S.trend = r || []; }), btLoad()]).then(() => { if (S.sub === 'rapports') render(); }).catch(() => {}));
      if (S.sub === 'surcouche') jobs.push(api('ovApps').then(r => { S.ovRun = r || []; render(false, true); }).catch(() => {}), api('fpsDiag').then(r => { S.fpsDiag = r || null; render(); }).catch(() => {}));
      if (S.sub === 'rapports') jobs.push(api('history').then(r => { S.history = r || []; render(); }).catch(() => {}));
      if (S.tab === 'jeux' && S.sub !== 'jeux') jobs.push(getCands().then(() => render())); // liste affichée tout de suite si préchargée, puis remise à jour
      if (S.sub === 'pilotes') drvLoad();
      if (S.sub === 'historique') jobs.push(api('history').then(r => { S.history = r; render(); }));
      await Promise.all(jobs);
    } catch (e) { toast('Lecture impossible', e.message, 'bad'); }
  }
  // Une seule lecture à la fois par type de données, même si deux onglets la demandent.
  const once = {};
  const share = (k, f) => once[k] || (once[k] = f().finally(() => { delete once[k]; }));
  const getStartup = again => (S.startup && !again ? Promise.resolve(S.startup) : share('startup', async () => (S.startup = await api('startupList'))));
  const getApps = again => (S.apps && !again ? Promise.resolve(S.apps) : share('apps', async () => { await Promise.all([getStartup(again), (async () => { S.apps = await api('detectApps'); })()]); }));
  const getGames = () => (S.games && S.games.every(g => S.gst[g.exe]) ? Promise.resolve(S.games) : share('games', async () => {
    if (!S.games) { S.gamesAt = Date.now(); S.games = await api('games'); }
    if (!S.hidden) await getHidden();
    await Promise.all(S.games.filter(g => !S.gst[g.exe]).map(gstLoad));
  }));
  /* Recherche refaite en fond (nouveau jeu installé) : la liste reste affichée pendant ce temps. */
  const gamesAgain = () => share('gamesAgain', async () => { S.gamesAt = Date.now(); S.games = await api('games'); await Promise.all(S.games.map(gstLoad)); });
  const getCands = () => share('cands', async () => { S.cands = await api('closeCandidates'); });
  /* Préchargement discret : après le démarrage, les onglets les plus lents sont lus un par un en arrière-plan,
     pour s'ouvrir sans attente. Rien n'est modifié ; arrêté si la fenêtre est cachée ou si un Boost est actif. */
  async function prefetch() {
    const steps = [getGames, getApps, () => (S.vols ? null : api('volumes').then(r => { S.vols = r; })), () => (S.idx ? null : api('idxState').then(r => { S.idx = r; })),
      () => (S.svc || S.svcLoading ? null : loadSvc()), () => (S.cands ? null : getCands()), () => (Date.now() - (S.scanAt || 0) > 60000 ? scanAll() : null)];
    for (const f of steps) {
      if (document.hidden || S.boost) return;
      try { await f(); if (!S.search && $('#modal').hidden) render(); } catch (e) {}
      await new Promise(r => setTimeout(r, 250));
    }
  }
  async function scanAll() {
    const list = C.ACTIONS.filter(a => a.sub === 'nettoyage' && a.scan);
    await Promise.all(list.map(async a => { try { S.scans[a.id] = await api('action', a.id, 'scan'); } catch (e) { S.scans[a.id] = { bytes: 0 }; } }));
    S.scanAt = Date.now();
    if (S.tab === 'entretien') render();
  }
  async function loadIcons() {
    if (!S.games) return;
    for (const g of S.games) if (!(g.exe in S.icons)) { S.icons[g.exe] = null; api('icon', g.exe).then(d => { if (d) { S.icons[g.exe] = d; if (S.sub === 'jeux' || S.tab === 'accueil') render(); } }); }
  }

  /* ---------- actions ---------- */
  function setPending(t, value) {
    if (t.admin && !S.info.admin) return needAdmin();
    if (value === S.states[t.id]) delete S.pending[t.id]; else S.pending[t.id] = value;
    render();
  }
  async function applyPending(label) {
    const changes = Object.keys(S.pending).map(id => ({ id, value: S.pending[id] }));
    if (!changes.length || S.applying) return;
    const cut = changes.map(c => C.byId(c.id)).filter(t => t && t.cut);
    if (cut.length && !(await confirmDlg('Courte coupure d’Internet', 'La carte réseau redémarre pour prendre en compte : ' + cut.map(t => t.title).join(', ') + '. Internet se coupe quelques secondes : quittez votre partie en ligne ou votre appel d’abord.', 'Appliquer'))) return;
    S.applying = true; render();
    $('#cta').classList.add('busy');
    try {
      if (S.settings.restoreFirst && S.info.admin && !S.settings.rpAt) {
        toast('Création d’un point de restauration…', 'Sécurité avant la première modification.');
        const r = await api('action', 'restorePoint');
        S.settings = await api('settings', { rpAt: Date.now() });
        if (r && r.ok === false && r.code !== 'LIMIT') toast('Point de restauration non créé', r.msg || '', 'warn');
      }
      const res = await api('apply', changes, label);
      const ok = res.filter(r => r.ok), ko = res.filter(r => !r.ok);
      S.pending = {};
      await refreshStates(changes.some(c => String(c.id).startsWith('svc_')));
      if (cut.length) { S.nst = null; await loadNet(); }
      const rb = ok.map(r => C.byId(r.id)).filter(t => t && (t.reboot || t.session));
      toast(ok.length + ' modification' + (ok.length > 1 ? 's' : '') + ' appliquée' + (ok.length > 1 ? 's' : ''), rb.length ? 'Effet complet après redémarrage ou reconnexion : ' + rb.map(t => t.title).join(', ') : 'Effet immédiat.');
      if (ok.some(r => r.net === 'wait')) toast('Internet n’est pas encore revenu', 'Reconnectez le Wi-Fi depuis la barre des tâches, ou attendez quelques secondes. Le réglage est bien enregistré.', 'warn');
      if (ko.length) toast(ko.length + (ko.length > 1 ? ' échecs' : ' échec'), ko.map(r => (C.byId(r.id) || {}).title + ' : ' + r.err).join(' · '), 'bad');
    } catch (e) { toast('Échec', e.message, 'bad'); }
    S.applying = false; driftLoad();
    $('#cta').classList.remove('busy');
    render();
  }
  async function toggleBoost() {
    if (S.boosting) return; // double clic
    S.boosting = true;
    const on = !S.boost;
    // Activation : l'incandescence traverse le bouton et laisse place à « Arrêter le Boost »
    const burn = on ? (S.burning = true, renderChrome(), new Promise(r => setTimeout(r, 950))) : null;
    try {
      const r = await api('boost', on);
      if (burn) { await burn; S.burning = false; }
      S.boost = await api('boostState');
      await refreshStates();
      toast(on ? 'Boost activé' : 'Boost arrêté', (r.steps || []).join(' · ') || (on ? '' : 'Réglages rétablis.'));
    } catch (e) { toast('Boost impossible', errTxt(e), 'bad'); }
    S.burning = S.boosting = false; // même après une erreur : le bouton ne reste jamais bloqué
    render();
  }
  /* Nettoyage terminé : « X libérés » quelques secondes, puis la carte affiche la nouvelle taille mesurée. */
  function flashRes(id, res, ms) {
    S.results[id] = res;
    setTimeout(() => { if (S.results[id] === res) { delete S.results[id]; if (S.tab === 'entretien' || S.tab === 'accueil') render(); } }, ms || 4000);
  }
  /* Statuts « en cours dans une fenêtre séparée » : effacés dès que l'utilisateur ferme la fenêtre (vérifié toutes les 2 s, en mémoire) */
  let conT = null;
  function conWatch() {
    if (conT) return;
    conT = setInterval(async () => {
      const keys = Object.keys(S.results).filter(k => S.results[k] && S.results[k].con);
      if (!keys.length) { clearInterval(conT); conT = null; return; }
      let open; try { open = await api('consoles'); } catch (e) { return; }
      if (!Array.isArray(open)) return;
      let ch = false, vol = false; keys.forEach(k => { if (!open.includes(S.results[k].con)) { if (/^vol/.test(k)) vol = true; delete S.results[k]; ch = true; } });
      if (vol) { S.volsAt = Date.now(); api('volumes').then(r => { S.vols = r; render(); }).catch(() => {}); } // disque : espace libre relu après l'outil
      if (ch) { refreshStates().catch(() => {}).then(() => render()); }
    }, 2000);
  }
  async function relaunch() { toast('Relance en administrateur…', 'Acceptez la demande de Windows.'); const r = await api('relaunchAdmin'); if (!r.ok) toast('Relance refusée', r.msg || '', 'warn'); }
  /* Après un nettoyage : ce qui reste a déjà été mesuré (navigateurs, nettoyage refusé : nouvelle mesure). */
  const scanAfter = async (a, r) => r && r.ok !== false && r.left !== undefined ? Object.assign({}, S.scans[a.id], { bytes: r.left }) : api('action', a.id, 'scan');
  async function runAction(id, btn) {
    const a = C.ACTIONS.find(x => x.id === id);
    if (a.admin && !S.info.admin) return needAdmin();
    if (a.confirm && !(await confirmDlg(a.title, a.confirm))) return;
    if (a.modes && (!(await browserConfirm()) || !(await browserOpenAsk()))) return;
    S.busy[id] = true; S.results[id] = null; render();
    try {
      const r = await api('action', id) || {};
      let msg = r.msg || 'Terminé.';
      if (r.freed !== undefined) msg = fmtB(r.freed) + ' libérés' + (r.left > 1024 * 1024 ? ' · ' + fmtB(r.left) + (S.info.admin ? ' en cours d’utilisation' : ' gardés (utilisés, ou réservés à l’administrateur)') : '');
      if (id === 'restorePoint' && r.ok) S.rp = { ok: true, n: ((S.rp || {}).n || 0) + 1, days: 0 };
      if (id === 'restorePoint') msg = r.ok ? 'Point de restauration créé.' : r.code === 'LIMIT' ? 'Windows limite à un point par 24 h.' : (r.msg || 'Échec');
      if (r.list) { const o = r.list.filter(b => b.open).map(b => b.n); if (o.length) msg = fmtB(r.freed) + ' libérés · ignoré' + (o.length > 1 ? 's' : '') + ' (ouvert' + (o.length > 1 ? 's' : '') + ') : ' + o.join(', '); }
      if (r.code === 'ADMIN') msg = 'Droits administrateur requis';
      if (a.scan) { S.scans[id] = await scanAfter(a, r); if (r.ok !== false && r.code !== 'ADMIN') flashRes(id, { ok: true, msg }); else S.results[id] = { ok: r.ok !== false, msg }; }
      else if (r.tmp) flashRes(id, { ok: true, msg }, 8000);
      else if (r.ok !== false && r.code !== 'ADMIN' && !r.con && !a.reboot) flashRes(id, { ok: true, msg }, 20000); // succès : affiché 20 s, l'état de la carte prend le relais
      else { S.results[id] = { ok: r.ok !== false, msg, con: r.con }; conWatch(); }
      if (/^net(Tcp|Speed)$/.test(id)) { const good = r.ok !== false && r.code !== 'ADMIN'; toast(good ? a.title : 'Correction impossible', msg, good ? undefined : 'bad'); if (good && S.health) S.health.net = null; delete S.results[id]; loadNet(true); }
      if (id === 'trimOn') { getCare(); if (S.health && S.health.sys && r.ok !== false) S.health.sys.trimOff = S.health.sys.careOff = false; }
      if (a.reboot && r.ok !== false) toast(a.title + ' : terminé', 'Redémarrez le PC pour finir.', 'warn');
    } catch (e) { S.results[id] = { ok: false, msg: e.message }; }
    S.busy[id] = false; render();
  }
  /* Bouton « Nettoyer » de l'Accueil : mêmes cases que Entretien › Nettoyage. Si la sélection n'a jamais été modifiée, une seule vérification. */
  async function homeClean() {
    const def = C.CLEAN_DEF.join(); // la sélection d'origine a changé avec une mise à jour : on redemande une fois
    if (!S.settings.cleanSel && S.settings.cleanAsked !== def) {
      const ids = cleanSel(), names = ids.map(id => (C.ACTIONS.find(a => a.id === id) || {}).title).filter(Boolean);
      const r = await modal('Avez-vous vérifié la sélection ?', '<p>Ce bouton fait les nettoyages cochés dans Entretien › Nettoyage. Vous n’avez jamais modifié cette sélection : voici ce qui sera nettoyé.</p><ul class="cl-list">' + names.map(n => '<li>' + esc(n) + '</li>').join('') + '</ul><p class="sub">Ce message ne s’affichera plus.</p>',
        [{ label: 'Non, voir la sélection', value: 2, cls: 'out' }, { label: 'Oui, nettoyer', value: 1, cls: 'pri' }]);
      if (!r) return;
      S.settings = await api('settings', { cleanAsked: def });
      if (r === 2) return go('entretien', 'nettoyage');
    }
    return cleanAll();
  }
  async function cleanAll(only) {
    const ids = Array.isArray(only) ? only : cleanSel();
    if (!ids.length) return toast('Aucun nettoyage coché', 'Cochez la case (en haut à droite) des cartes voulues.', 'warn');
    if (ids.includes('browserClean') && (!(await browserConfirm()) || !(await browserOpenAsk()))) return;
    S.busy.cleanAll = true;
    let freed = 0;
    let left = 0, held = ''; S.cleanRes = null;
    for (const id of ids) { S.busy[id] = true; S.cleanCur = id; render(); try { const r = await api('action', id) || {}, a = cleanAct(id); freed += r.freed || 0; S.scans[id] = await scanAfter(a, r); if (r.ok === false) { held = a.title + ' ignoré. ' + (r.msg || ''); flashRes(id, { ok: false, msg: r.msg || 'Non fait' }); } else { const l = scanB(id); leftSet(id, l); left += l; flashRes(id, { ok: true, msg: fmtB(r.freed) + ' libérés' }); } } catch (e) {} S.busy[id] = false; }
    S.busy.cleanAll = false; S.cleanCur = null; S.cleanRes = { freed, left, at: Date.now() }; render();
    toast(fmtB(freed) + ' libérés', held ? held : Array.isArray(only) || ids.includes('recycleClean') ? '' : 'Seuls les nettoyages cochés ont été faits.');
  }
  async function showDiff() {
    const rows = Object.keys(S.pending).map(id => { const t = C.byId(id), fmt = v => t.kind === 'choice' ? (v < 0 ? 'Personnalisé' : t.options[v]) : v ? 'Activé' : 'Désactivé'; return '<div class="diff"><span>' + esc(t.title) + '</span><s>' + fmt(S.states[id]) + '</s>' + icon('right') + '<b>' + fmt(S.pending[id]) + '</b></div>'; }).join('');
    const r = await modal('Modifications en attente', rows, [{ label: 'Fermer', value: 0, cls: 'ghost' }, { label: 'Appliquer', value: 1, cls: 'pri' }]);
    if (r === 1) applyPending();
  }
  async function playMenu() {
    if (!S.games) { S.games = await api('games'); }
    const old = document.querySelector('.menu'); if (old) return old.remove();
    const m = document.createElement('div');
    m.className = 'menu';
    m.innerHTML = '<h5>Jouer avec Boost</h5>' + (S.games.length ? S.games.map((g, i) => '<button data-play="' + i + '">' + icon('play') + esc(g.name) + '<small>' + esc(g.store) + '</small></button>').join('') : '<div class="empty">Aucun jeu trouvé</div>');
    document.body.appendChild(m);
    // Clavier : premier jeu choisi, flèches pour changer, Échap pour fermer et revenir au bouton
    const l = [...m.querySelectorAll('button')]; if (l[0]) l[0].focus({ preventScroll: true });
    m.onkeydown = e => { const i = l.indexOf(document.activeElement), k = { ArrowDown: i + 1, ArrowUp: i - 1 + l.length }[e.key]; if (k !== undefined && l.length) { e.preventDefault(); l[k % l.length].focus(); } else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); m.remove(); $('#ctaMore').focus(); } };
    setTimeout(() => document.addEventListener('click', function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('click', off); } }), 0);
  }
  /* Jeu ajouté (fichier ou jeu ouvert) : toujours une réponse claire, même refusé ou déjà présent. */
  async function gameAdded(r) {
    if (!r || (!r.ok && !r.msg)) return; // fenêtre de choix fermée
    if (!r.ok) return toast(r.dup ? 'Jeu déjà ajouté' : 'Ajout impossible', r.msg, 'warn');
    await gamesAgain(); render();
    toast(r.name + ' ajouté', r.launcher ? 'C’est un lanceur : le Boost démarrera dès son ouverture. Si possible, ajoutez plutôt le programme du jeu.' : 'Boost auto et compteur FPS sont actifs pour ce jeu.', r.launcher ? 'warn' : '');
  }
  async function play(i) {
    const g = S.games[i]; if (!g) return;
    // Surcouche ou rapport activés sans mode administrateur : proposé avant de lancer (pas besoin de quitter le jeu ensuite)
    const bc = S.boostCfg || {};
    if (!fpsOk() && (bc.ov === true || bc.report === true) && !S.noAdminOk) {
      const go = await modal('Lancer en mode administrateur ?', '<p class="row-d" style="margin:0">' + (bc.ov === true ? 'Le compteur FPS' : 'Le rapport de partie') + ' a besoin du mode administrateur pour les images par seconde. Relancez ZeroLag maintenant : ' + esc(g.name) + ' démarrera tout seul ensuite, avec le Boost.</p>' + (S.fpsTask && S.fpsTask.on === false ? '' : '<p class="row-d" style="margin:10px 0 0">' + ONCE + '</p>'),
        [{ label: 'Jouer sans', value: 'no', cls: 'ghost' }, { label: 'Relancer en admin et jouer', value: 'yes', cls: 'pri' }]);
      if (go === 'yes') { toast('Relance en administrateur…', 'Acceptez la demande de Windows ; ' + g.name + ' se lancera ensuite.'); const r = await api('relaunchAdmin', g.exe); if (r.ok) return; toast('Relance refusée', 'Lancement sans mode administrateur.', 'warn'); }
      else if (go !== 'no') return; // fenêtre fermée : rien n'est lancé
      S.noAdminOk = true; // demandé une fois par ouverture de l'app
    }
    const r = await api('launch', g.exe, true);
    if (r.ok) { try { S.settings = await api('settings', { played: Object.assign({}, S.settings.played, { [g.exe]: Date.now() }) }); } catch (e) {} }
    S.boost = await api('boostState');
    toast(r.ok ? g.name + ' : lancement avec Boost' : 'Lancement impossible', r.msg || 'Le Boost s’arrêtera tout seul à la fermeture du jeu.', r.ok ? '' : 'bad');
    document.querySelectorAll('.menu').forEach(x => x.remove());
    render();
  }

  /* ---------- événements ---------- */
  document.addEventListener('pointermove', e => { // lecture de la courbe au survol : FPS et moment de la partie
    const b = e.target.closest && e.target.closest('.sc-p'), old = document.querySelector('.sc-p.ho'); if (old && old !== b) { old.classList.remove('ho'); old.querySelector('u').hidden = old.querySelector('em').hidden = true; }
    if (!b) return; const r = (S.sessions || []).find(x => x.at === +b.parentNode.dataset.curve), c = r && r.c; if (!c) return;
    const q = b.getBoundingClientRect(), i = Math.max(0, Math.min(c.f.length - 1, Math.round((e.clientX - q.left) / q.width * (c.f.length - 1)))), u = b.querySelector('u'), t = b.querySelector('em'), px = i * 100 / (c.f.length - 1);
    b.classList.add('ho'); u.hidden = t.hidden = false; u.style.left = t.style.left = px + '%'; t.classList.toggle('r', px > 80); t.textContent = c.f[i] + ' FPS' + (c.s[i] ? ' · ' + c.s[i] + ' saccade' + (c.s[i] > 1 ? 's' : '') : '') + ' · ' + Math.round(i * c.d / 60000) + ' min';
  });
  document.addEventListener('pointermove', e => { // suivi par jeu : partie sous le curseur
    const b = e.target.closest && e.target.closest('.ch[data-trend]'), old = document.querySelector('.ch.ho'); if (old && old !== b) { old.classList.remove('ho'); old.querySelector('u').hidden = old.querySelector('strong').hidden = true; }
    if (!b) return; const g = TR.games(S.trend).find(x => x.key === b.dataset.trend); if (!g) return; const L = g.list.slice(-TR.SHOWN), q = b.getBoundingClientRect(), i = Math.max(0, Math.min(L.length - 1, Math.round((e.clientX - q.left) / q.width * (L.length - 1)))), px = i * 100 / (L.length - 1), u = b.querySelector('u'), t = b.querySelector('strong');
    b.classList.add('ho'); u.hidden = t.hidden = false; u.style.left = t.style.left = px + '%'; t.classList.toggle('r', px > 70); t.textContent = dMois(L[i].at) + ' : ' + L[i].f + ' FPS, 1% low ' + L[i].l + ' · ' + dur(L[i].d);
  });
  document.addEventListener('click', async e => {
    const el = e.target.closest('button, [data-go], .un-r[data-unc]');
    if (!el) return;
    const d = el.dataset;
    if (d.untab) { S.unTab = d.untab; render(); return loadFor(); }
    if (d.un !== undefined) return unAsk([S.un[+d.un]]);
    if (d.unc !== undefined) { const a = S.un[+d.unc], s = unSel(); s.has(a.id) ? s.delete(a.id) : s.add(a.id); return render(false, true); }
    if (d.unx !== undefined) { const s = S.unX && S.unX.sel, n = +d.unx; if (!s) return; s.has(n) ? s.delete(n) : s.add(n); el.classList.toggle('sel', s.has(n)); el.setAttribute('aria-checked', s.has(n)); const b = $('#unXb'); b.innerHTML = nb(unXl()); b.parentNode.disabled = !s.size; return; }
    if (d.unreg) { const r = await api('unRestore', d.unreg); toast(r.ok ? 'Registre remis comme avant' : 'Registre pas remis', r.ok ? 'Les dossiers se remettent depuis la Corbeille.' : r.msg, r.ok ? '' : 'warn'); if (r.ok) { S.history = await api('history'); render(); } return; }
    if (d.trg !== undefined) { S.trGame = d.trg; return render(); }
    if (d.trok !== undefined) { S.settings = await api('settings', { trendOk: Object.assign({}, S.settings.trendOk, { [d.trok]: +d.at }) }); return render(); }
    if (d.btg) { S.btGame = d.btg; for (const x of document.querySelectorAll('[data-btg]')) x.classList.toggle('on', x === el); return; }
    if (d.img) { const r = (S.sessions || []).find(x => x.at === +d.img); return r && r.fps ? copyReport(r) : null; }
    if (d.win) return window.zlBridge && window.zlBridge.win(d.win);
    if (d.tab) return go(d.tab);
    if (d.sub && !d.act) { if (S.search) return; S.sub = d.sub; render(true); return loadFor(); }
    if (d.go) { const [tab, sub, id] = d.go.split(':'); go(tab, sub); if (id) setTimeout(() => { const r = document.getElementById('row-' + id); if (r) { intoView(r); r.classList.add('flash'); } }, 50); return; }
    if (d.preset) {
      if (d.preset === 'custom') return;
      const p = C.PRESETS.find(x => x.id === d.preset); const skipped = presetPending(p);
      render();
      const n = Object.keys(S.pending).length;
      toast('Profil ' + p.label + ' : ' + n + ' modification' + (n > 1 ? 's' : '') + ' prête' + (n > 1 ? 's' : ''), (skipped ? skipped + (skipped > 1 ? ' réglages demandent' : ' réglage demande') + ' les droits administrateur. ' : '') + 'Cliquez sur APPLIQUER pour valider.');
      return;
    }
    if (d.nettw) { if (!S.info.admin) return needAdmin(); setPending(C.byId(d.nettw), true); return toast('Réglage prêt', 'Cliquez sur APPLIQUER pour valider.'); }
    if (d.tw) { const t = C.byId(d.tw); return setPending(t, !eff(t.id)); }
    if (d.cyc) { const t = C.byId(d.cyc); const v = Math.max(0, Math.min(t.options.length - 1, (eff(t.id) < 0 ? 0 : eff(t.id)) + +d.d)); return setPending(t, v); }
    if (d.st !== undefined) {
      const s = S.startup[+d.st]; if (!s) return;
      if (s.hive === 'HKLM' && !S.info.admin) return needAdmin();
      const r = await api('startupSet', s, !s.enabled);
      if (r.ok) { s.enabled = !s.enabled; if (S.apps) S.apps.forEach(a => (a.startup || []).forEach(x => { if (x.name === s.name && x.hive === s.hive) x.enabled = s.enabled; })); toast((s.enabled ? 'Réactivé' : 'Désactivé') + ' au démarrage', s.name); }
      else toast('Impossible', r.msg, 'bad');
      return render();
    }
    if (d.hpreset) { S.pdHide = false; if (S.homePreset !== d.hpreset) S.pdSkip = null; S.homePreset = d.hpreset; return render(); }
    if (d.pdskip) { const k = S.pdSkip = S.pdSkip || new Set(); k.has(d.pdskip) ? k.delete(d.pdskip) : k.add(d.pdskip); return render(); }
    if (d.vol) return volRun(d.vol, d.vk);
    if (d.uninst) { const a = (S.apps || []).find(x => x.id === d.uninst); if (!a) return; if (!S.un) { el.classList.add('busy'); await unLoad(); el.classList.remove('busy'); }
      const u = (S.un || []).find(x => a.full && x.name === a.full && unOk(x)); if (u) return unAsk([u]); // même suite que dans « Toutes »
      const txt = a.uninstDirect
        ? 'Attention : ' + a.name + ' se désinstalle directement, sans autre fenêtre ni confirmation. La suppression commence dès que vous cliquez sur « Désinstaller maintenant ». ' + (a.running ? a.name + ' sera fermé. ' : '') + 'Ses réglages locaux peuvent être supprimés.'
        : 'Le programme de désinstallation de ' + a.name + ' va s’ouvrir : suivez ses étapes, rien n’est supprimé avant votre validation. ' + (a.running ? 'Fermez d’abord ' + a.name + '. ' : '') + 'Ses réglages et fichiers personnels peuvent être supprimés.';
      if (!(await confirmDlg('Désinstaller ' + a.name + ' ?', txt, a.uninstDirect ? 'Désinstaller maintenant' : 'Désinstaller'))) return;
      try { const r = await api('uninstallApp', a.id); toast(r.settings ? 'Paramètres › Applications ouvert' : 'Désinstallation de ' + a.name + ' lancée', r.settings ? 'Cherchez ' + a.name + ' dans la liste, puis « Désinstaller ».' : a.uninstDirect ? 'Elle se fait en arrière-plan ; cliquez sur « Actualiser » dans un instant.' : 'Une fois terminé, cliquez sur « Actualiser ».'); } catch (e) { toast('Désinstallation impossible', e.message, 'bad'); }
      return; }
    if (d.bmode) { S.settings = await api('settings', { browserMode: d.bmode }); S.scans.browserClean = null; render(); try { S.scans.browserClean = await api('action', 'browserClean', 'scan'); } catch (e) {} return render(); }
    if (d.ckclean) { const l = new Set(S.settings.cleanSel || C.CLEAN_DEF); l.has(d.ckclean) ? l.delete(d.ckclean) : l.add(d.ckclean); S.settings = await api('settings', { cleanSel: [...l] }); return render(); }
    if (d.bclose && S.cands) { const cfg = S.boostCfg || await api('boostConfig'); const a = S.cands.find(x => x.id === d.bclose) || {}; const r = await api('setClose', d.bclose, (cfg.close || []).indexOf(d.bclose) < 0, { name: a.name, exe: a.exe, path: a.path }); if (r && r.ok === false) toast(r.msg, '', 'warn'); else S.boostCfg = r; if (S.apps) S.apps.forEach(x => { x.boostClose = (S.boostCfg.close || []).indexOf(x.id) >= 0; }); return render(); }
    if (d.bclose) { const cfg = S.boostCfg || await api('boostConfig'); const l = new Set(cfg.close || []); l.has(d.bclose) ? l.delete(d.bclose) : l.add(d.bclose); S.boostCfg = await api('boostConfig', { close: [...l] }); if (S.apps) S.apps.forEach(a => { a.boostClose = l.has(a.id); }); return render(); }
    if (d.msort) { const same = (S.monSort || 'cpu') === d.msort; S.monDir = same ? ((S.monDir || 'd') === 'd' ? 'a' : 'd') : d.msort === 'name' ? 'a' : 'd'; S.monSort = d.msort; S.monHold = null; return render(); }
    if (d.kill) {
      if (!(await confirmDlg('Fermer ' + d.kill + ' ?', 'L’application est fermée immédiatement : enregistrez votre travail avant. Elle n’est pas relancée automatiquement.', 'Fermer'))) return;
      const r = await api('killProc', d.kill);
      toast(r.ok ? d.kill + ' fermé' : 'Fermeture impossible', r.msg || '', r.ok ? 'ok' : 'warn');
      try { S.mon = (await api('monitor', Date.now())) || S.mon; S.monAt = Date.now(); } catch (e) {} return render();
    }
    if (d.fpstask !== undefined) {
      const on = d.fpstask === '1', r = await api('fpsTaskSet', on); S.fpsTask = await api('fpsTask');
      if (r && r.need === 'admin' && (on ? !S.fpsTask.ok : S.fpsTask.ok)) {
        const go = await modal(on ? 'Autoriser les FPS sans mode administrateur ?' : 'Retirer l’autorisation ?', '<p class="row-d" style="margin:0">' + (on ? ONCE : 'ZeroLag doit être relancé en administrateur pour supprimer la tâche planifiée et l’outil copié.') + '</p>',
          [{ label: 'Plus tard', value: false, cls: 'ghost' }, { label: 'Relancer en admin', value: true, cls: 'pri' }]);
        if (go) { toast('Relance en administrateur…', 'Acceptez la demande de Windows.'); const x = await api('relaunchAdmin', null, on ? '' : 'fpstask-off'); if (!x.ok) toast('Relance refusée', x.msg || '', 'warn'); }
      } else if (r && r.ok === false && r.msg) toast('Mesure des FPS', r.msg, 'warn');
      return render();
    }
    if (d.ovscr) { S.boostCfg = await api('boostConfig', { ovScreen: d.ovscr }); return render(); }
    if (d.ovop !== undefined) { S.boostCfg = await api('boostConfig', { ovOpacity: Math.min(1, Math.max(0, +d.ovop)) }); return render(); }
    if (d.ovpos || d.ovkey || d.ovsize) { S.boostCfg = await api('boostConfig', d.ovpos ? { ovPos: d.ovpos } : d.ovkey ? { ovKey: d.ovkey } : { ovScale: Math.min(1.5, Math.max(0.5, +d.ovsize || 1)) }); return render(); }
    if (d.bcfg) { const cfg = S.boostCfg || await api('boostConfig'), v = !cfg[d.bcfg], ch = { [d.bcfg]: v }; // Boost, rapports et compteur FPS : trois choix séparés, aucun n'en allume un autre
      S.boostCfg = await api('boostConfig', ch);
      // Images par seconde = mode administrateur : proposé dès l'activation (surcouche ou rapport)
      if (v && (d.bcfg === 'ov' || d.bcfg === 'report') && !fpsOk()) {
        render();
        const go = await modal('Relancer en administrateur ?', '<p class="row-d" style="margin:0">Les images par seconde (FPS, saccades, courbe de stabilité) sont lues par PresentMon, que Windows réserve au mode administrateur. Sans lui, ' + (d.bcfg === 'ov' ? 'le compteur FPS' : 'le rapport') + ' n’affiche que le processeur et la carte graphique.</p><p class="row-d" style="margin:10px 0 0">' + (S.fpsTask && S.fpsTask.on === false ? '' : ONCE + ' ') + 'Vos réglages sont gardés ; un Boost en cours aussi. Windows demande votre accord.</p>',
          [{ label: 'Continuer sans', value: false, cls: 'ghost' }, { label: 'Relancer en admin', value: true, cls: 'pri' }]);
        if (go) { toast('Relance en administrateur…', 'Acceptez la demande de Windows.'); const r = await api('relaunchAdmin'); if (!r.ok) toast('Relance refusée', r.msg || '', 'warn'); }
      }
      return render(); }
    if (d.set) { S.settings = await api('settings', { [d.set]: !S.settings[d.set] }); return render(); }
    if (d.close) { const r = await api('closeApp', d.close); if (r && r.ok === false) toast('Application restée ouverte', r.msg || '', 'warn'); else toast('Application fermée'); S.apps = await api('detectApps'); return render(); }
    if (d.run) return runAction(d.run, el);
    if (d.noov !== undefined) {
      const k = d.noov, l = noOv().filter(x => x !== k); if (l.length === noOv().length) l.push(k);
      S.settings = await api('settings', { noOv: l }); return render();
    }
    if (d.noauto !== undefined) {
      const k = d.noauto, l = noAuto().filter(x => x !== k); if (l.length === noAuto().length) l.push(k);
      S.settings = await api('settings', { noAuto: l }); renderBottom(); return render();
    }
    if (d.exe !== undefined) {
      const g = S.games[+d.exe], id = 'exe:' + d.k + ':' + gReal(g), cur = (S.gst[g.exe] || {})[id];
      const L = [{ id, value: !cur }]; if (cur && g.real) L.push({ id: 'exe:' + d.k + ':' + g.exe, value: false }); // ancien réglage posé sur le lanceur : retiré aussi
      const r = await api('apply', L);
      if (r[0].ok) await gstLoad(g); else toast('Impossible', r[0].err, 'bad');
      return render();
    }
    if (d.play !== undefined) return play(+d.play);
    if (d.gcfgopen !== undefined) { const g = S.games && S.games[+d.gcfgopen]; if (g) gcfgOpen(g); return; }
    if (d.gcfg !== undefined) return gcfgSet(d.gcfg);
    if (d.gclose !== undefined) return gcfgClose(d.gclose);
    if (d.drvsel !== undefined) { e.preventDefault(); drvOffers(); if (S.drvSel.has(d.drvsel)) S.drvSel.delete(d.drvsel); else S.drvSel.add(d.drvsel); return render(false, true); }
    if (d.drvtool !== undefined) { api('drvTool', d.drvtool); return; }
    if (d.sess !== undefined) { const L = S.sessions || [], cur = S.sessOpen === undefined ? (L[0] || {}).at : S.sessOpen; S.sessOpen = cur === +d.sess ? null : +d.sess; return render(false, true); }
    if (d.tips !== undefined) { const g = S.games[+d.tips], t = g && gTips(g); if (t) await modal('Conseils pour ' + g.name, '<p class="row-d" style="margin:0 0 10px">Conseils généraux, à appliquer dans le jeu : ZeroLag ne lit pas vos réglages actuels et ne les modifie pas. Le rapport de partie indique ceux qui servent le plus sur votre PC.</p><ul class="tips-l">' + TIPS.tipsFor(t, hasNv()).map(x => '<li><i>' + ({ cpu: 'Processeur', gpu: 'Carte graphique', lat: 'Réactivité', vram: 'Mémoire vidéo', any: 'Général' })[x.k] + '</i>' + esc(x.t) + '</li>').join('') + '</ul>', [{ label: 'Fermer', cls: 'pri' }]); return; }
    if (d.atips !== undefined) { const x = (S.apps || []).find(k => k.id === d.atips); if (x) await modal('Conseils pour ' + x.name, '<p class="row-d" style="margin:0 0 10px">À régler dans l’application : ZeroLag ne modifie pas les réglages des autres logiciels.</p><ul class="tips-l">' + x.tips.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>', [{ label: 'Fermer', cls: 'pri' }]); return; }
    if (d.hgslot !== undefined) return pickSlot(+d.hgslot);
    if (d.rmgame !== undefined) { const g = S.games[+d.rmgame], r = await api('removeGame', g.exe); delete S.gst[g.exe]; await gamesNow(); return toast(r && r.hidden ? 'Jeu masqué' : 'Jeu retiré', g.name + (r && r.back ? ' : ses réglages Windows sont remis comme avant.' : r && r.hidden ? ' : à réafficher en bas de la liste.' : '')); }
    if (d.rngame !== undefined) return renameDlg(S.games[+d.rngame]);
    switch (d.act) {
      case 'svcWizard': return svcWizard();
      case 'svcAll': S.svcAll = !S.svcAll; return render(false, true);
      case 'gHelp': S.gHelp = !S.gHelp; return render();
      case 'ovCond': S.ovCond = !S.ovCond; return render(false, true);
      case 'anDetail': return anDetail();
      case 'anIgn': return anIgn(d.id);
      case 'drvRefresh': S.drvSel = null; return drvLoad(true);
      case 'drvInstall': return drvInstall();
      case 'drvReboot': { const ok = await modal('Redémarrer le PC ?', '<p class="row-d" style="margin:0">Windows redémarre dans 15 secondes pour terminer. Enregistrez votre travail en cours.</p>', [{ label: 'Plus tard', cls: 'ghost' }, { label: 'Redémarrer', cls: 'pri' }]); if (ok === 1) { const r = await api('drvReboot'); toast('Redémarrage', r ? 'Dans 15 secondes.' : 'Impossible pendant une installation.', r ? 'ok' : 'bad'); } return; }
      case 'anChips': S.anOpen = !S.anOpen; return render();
      case 'backAn': S.fromAn = false; go('accueil'); return anDetail();
      case 'relaunch': return relaunch();
      case 'boostTest': return boostTestDlg();
      case 'driftFix': return driftFix();
      case 'driftKeep': { const ids = (S.drift || []).map(x => x.id); S.drift = []; render(); await api('driftKeep', ids); return toast('C’est noté', 'Ces réglages restent comme ils sont. Vous pouvez les remettre dans Optimisation.'); }
      case 'diff': return showDiff();
      case 'cancelPending': S.pending = {}; return render();
      case 'resetSub': {
        for (const t of C.TWEAKS.filter(x => x.sub === d.sub)) { if (!valOk(S.states[t.id]) || (t.admin && !S.info.admin) || (t.lazy && !(S.mine || []).includes(t.id))) continue; const v = t.kind === 'choice' ? (t.def || 0) : (C.PRESETS[0].values[t.id] !== undefined ? C.PRESETS[0].values[t.id] : false); if (v === S.states[t.id]) delete S.pending[t.id]; else S.pending[t.id] = v; }
        render(); return toast('Réglages Windows prêts', 'Cliquez sur APPLIQUER pour valider.');
      }
      case 'netAgain': loadNet(true); return;
      case 'reloadStartup': S.startup = null; render(); return loadFor();
      case 'copySys': { try { await api('copyText', sysText(), sysHtml()); toast('Configuration copiée', 'Collez-la dans Discord ou Reddit (Ctrl+V) : elle s’affiche mise en forme.'); } catch (e) { toast('Copie impossible', e.message, 'bad'); } return; }
      case 'pickHeavy': { const cfg = await api('boostConfig'), l = heavyOpen(cfg); if (!l.length) return render(); S.boostCfg = await api('boostConfig', { close: (cfg.close || []).concat(l.map(x => x.id)) }); render(); toast(l.length > 1 ? 'Applications choisies' : 'Application choisie', l.map(x => x.name).join(', ') + ' : fermée' + (l.length > 1 ? 's' : '') + ' au prochain Boost.'); return; }
      case 'addClose': { const r = await api('addCloseApp'); if (r && r.close) { S.boostCfg = r; S.cands = await api('closeCandidates'); render(); } return; }
      case 'reloadCands': S.cands = null; render(); S.cands = await api('closeCandidates'); return render();
      case 'reloadApps': if (unTab() === 'tout') S.un = null; else { S.apps = null; S.startup = null; } render(); return loadFor();
      case 'unNone': unSel().clear(); return render(false, true);
      case 'unGo': return unAsk(S.un.filter(a => unSel().has(a.id)));
      case 'unSort': { const k = Object.keys(UN_SORT); S.unSort = k[(k.indexOf(S.unSort || 'nom') + 1) % k.length]; return render(false, true); }
      case 'cleanAll': return cleanAll();
      case 'homeClean': return homeClean();
      case 'addGameProc': {
        let L; try { L = await api('openProcs'); } catch (e) { return toast('Lecture impossible', e.message, 'bad'); }
        if (!L.length) return toast('Aucun jeu ouvert trouvé', 'Lancez le jeu, puis revenez ici. Les jeux déjà dans la liste, les navigateurs et les lanceurs ne sont pas proposés.', 'warn');
        const open = L.some(p => !p.lock);
        const pick = await modal('Ajouter un jeu ouvert', '<p class="row-d">Lancez le jeu, puis choisissez-le ici. Le plus gourmand en mémoire est en premier.</p><div class="procs">' +
          L.map((p, i) => p.lock ? '<div class="proc off"><span><b>' + esc(p.file) + '</b><small>Emplacement protégé (anti-triche ou administrateur) : ajoutez-le avec « Fichier du jeu… »</small></span></div>' :
            '<label class="proc"><input type="radio" name="gp" value="' + i + '"' + (i ? '' : ' checked') + '><span><b>' + esc(p.name) + '</b><small title="' + esc(p.exe) + '">' + esc(p.exe) + '</small></span>' + (p.mem ? '<em>' + fmtB(p.mem) + '</em>' : '') + '</label>').join('') + '</div>',
          open ? [{ label: 'Annuler', value: null, cls: 'ghost' }, { label: 'Ajouter', value: m => { const r = m.querySelector('input[name=gp]:checked'); return r ? +r.value : null; }, cls: 'pri' }] : [{ label: 'Fermer', value: null, cls: 'ghost' }, { label: 'Fichier du jeu…', value: 'file', cls: 'pri' }]);
        if (pick === 'file') return gameAdded(await api('addGame'));
        if (pick === null || pick === undefined || !L[pick]) return;
        return gameAdded(await api('addGameProc', L[pick].exe));
      }
      case 'addGame': return gameAdded(await api('addGame'));
      case 'seenAdd': { const g = (S.gSeen || [])[0]; if (!g) return; S.gSeen = S.gSeen.slice(1); render(); const r = await api('seenAdd', g.exe); await gameAdded(r); return getSeen(); }
      case 'seenNo': { const g = (S.gSeen || [])[0]; if (!g) return; S.gSeen = S.gSeen.slice(1); render(); await api('seenIgnore', g.exe); return toast('C’est noté', g.name + ' ne sera plus proposé.'); }
      case 'hiddenGames': return hiddenDlg();
      case 'boost': return toggleBoost();
      case 'analyze': return analyze();
      case 'optimizeAll': return optimizeAll();
      case 'applyHomePreset': return applyHomePreset();
      case 'recoAll': S.recoOnly = false; return render();
      case 'recoOnly': S.recoOnly = true; return render();
      case 'applyRecoSub': return applyRecoSub(d.sub);
      case 'pdToggle': S.pdOpen = !S.pdOpen; return render();
      case 'monSys': S.monSys = !S.monSys; return render();
      case 'openBackups': return api('openBackups');
      case 'updCheck': case 'updDownload': S.upd = await api(d.act); return render();
      case 'updPage': return api('updPage');
      case 'openRepo': return api('openRepo');
      case 'verClick': { const u = S.upd; if (u.dev) return; if (u.status === 'available' && u.portable) return api('updPage'); if (u.status === 'available') { S.upd = await api('updDownload'); return render(); }
        if (u.status === 'ready') return updInstallAsk(); if (u.status === 'checking' || u.status === 'downloading') return; S.upd = await api('updCheck'); return render(); }
      case 'updInstall': return updInstallAsk();
      case 'restoreOriginal': case 'windowsDefaults': {
        const orig = d.act === 'restoreOriginal';
        if (!(await confirmDlg(orig ? 'Restaurer le PC d’origine' : 'Valeurs par défaut de Windows', orig ? 'Toutes les optimisations seront annulées et le PC retrouvera ses réglages d’avant ZeroLag Hub. Continuer ?' : 'Tous les réglages gérés par ZeroLag Hub reviendront aux valeurs d’usine de Windows. Continuer ?', orig ? 'Restaurer' : 'Rétablir'))) return;
        el.classList.add('busy');
        const r = await api(d.act);
        S.pending = {}; await refreshStates(true); S.startup = null; el.classList.remove('busy'); render();
        if (r.partial) toast('Restauration partielle', r.skipped + (r.skipped > 1 ? ' réglages système demandent' : ' réglage système demande') + ' les droits administrateur : relancez en admin puis recommencez.', 'warn');
        else toast(orig ? 'PC d’origine restauré' : 'Valeurs Windows rétablies', 'Redémarrez le PC pour que tout soit pris en compte.' + (r.errs && r.errs.length ? ' Erreurs : ' + r.errs.join(' · ') : ''), r.ok ? '' : 'warn');
        return;
      }
    }
  });
  $('#cta').addEventListener('click', () => (Object.keys(S.pending).length ? applyPending() : toggleBoost()));
  $('#ctaMore').addEventListener('click', e => { e.stopPropagation(); playMenu(); });
  $('#view').addEventListener('input', e => { if (e.target.id === 'unQ') { S.unQ = e.target.value; render(false, true); } });
  $('#search').addEventListener('input', e => { S.search = e.target.value; render(); wishes(true); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#modal').hidden) { if ($('#modal').cancel) $('#modal').cancel(); } else if (S.search || inSearch()) { S.search = ''; $('#search').value = ''; leaveSearch(); closeSearch(); render(); } } if (e.ctrlKey && e.key === 'f') { e.preventDefault(); openSearch(); } });
  /* Recherche : loupe à droite des onglets, ouverte au clic ou par Ctrl+F ; en petite fenêtre, le champ prend la ligne des sous-onglets. */
  const NARROW = 1240;
  /* La sélection quitte la barre après un choix : sans cela, un nouveau clic n'y provoquait plus rien. */
  const inSearch = () => $('#searchBox').contains(document.activeElement);
  function leaveSearch() { if (inSearch()) document.activeElement.blur(); }
  function openSearch() {
    const box = $('#searchBox'); box.classList.add('open');
    if (innerWidth < NARROW && box.parentNode !== $('.subbar')) { document.body.classList.add('srch'); $('.subbar').append(box); }
    if (document.activeElement !== $('#search')) $('#search').focus();
    wishes(true);
  }
  function closeSearch() {
    wishes(false);
    if (S.search || $('#search').value) return;
    const box = $('#searchBox'); box.classList.remove('open'); document.body.classList.remove('srch');
    if (box.parentNode !== $('.top')) $('.top').insertBefore(box, $('#topRight'));
  }
  $('#search').addEventListener('focus', openSearch);
  $('#searchBox').addEventListener('click', e => { if (!e.target.closest('#wish')) openSearch(); });
  $('#searchBox').addEventListener('focusout', () => setTimeout(() => { if (!inSearch()) closeSearch(); }, 150));
  { let e = null, q = 0; document.addEventListener('pointermove', x => { e = x; if (!q) q = requestAnimationFrame(() => { q = 0; const c = e.target.closest && e.target.closest('.card, .pan, .games'); if (!c) return; const b = c.getBoundingClientRect(); c.style.setProperty('--mx', Math.round(e.clientX - b.left) + 'px'); c.style.setProperty('--my', Math.round(e.clientY - b.top) + 'px'); }); }, { passive: true }); }
  addEventListener('resize', () => { if ($('#searchBox').classList.contains('open')) { const f = document.activeElement === $('#search'); const box = $('#searchBox');
    if (innerWidth < NARROW && box.parentNode === $('.top')) { document.body.classList.add('srch'); $('.subbar').append(box); }
    else if (innerWidth >= NARROW && box.parentNode !== $('.top')) { document.body.classList.remove('srch'); $('.top').insertBefore(box, $('#topRight')); }
    if (f) $('#search').focus(); } });
  // Fenêtre réaffichée (gardée en mémoire après fermeture) : réglages relus en fond, boucles relancées.
  let backAt = 0;
  const back = async st => {
    if (st !== 'show' || !S.info || Date.now() - backAt < 1500) return; backAt = Date.now(); // « réaffichée » et « restaurée » peuvent arriver ensemble
    S.appsAt = S.startupAt = S.volsAt = 0;
    try { [S.settings, S.boost, S.boostCfg] = await Promise.all([api('settings'), api('boostState'), api('boostConfig')]); render(); } catch (e) {} // changés depuis l'icône près de l'horloge
    loadFor(); refreshStates().then(() => { render(); driftLoad(); }).catch(() => {}); // retour dans l'app : tout ce qui a pu changer dehors est relu
  };
  if (window.zlBridge) window.zlBridge.onWin(back);
  const onUpd = u => { const st = S.upd && S.upd.status; S.upd = u || {}; if (S.upd.status === 'downloading' && st === 'downloading' && S.tab !== 'reglages') return renderBottom(); render(false, true); }; // mise à jour en place : pas de page redessinée à chaque pourcentage
  if (window.zlBridge && window.zlBridge.onUpd) window.zlBridge.onUpd(onUpd); else if (window.zlMock && window.zlMock.onUpd) window.zlMock.onUpd(onUpd);
  if (window.zlBridge && window.zlBridge.onRefresh) window.zlBridge.onRefresh(async what => { if (seenPage()) getSeen(); if (what === 'games') { S.gamesAt = Date.now(); S.games = await api('gamesKnown'); await Promise.all(S.games.filter(g => !S.gst[g.exe]).map(gstLoad)); return render(); } api('fpsTask').then(f => { S.fpsTask = f || null; if (S.tab === 'jeux') render(); }).catch(() => {}); try { S.sessions = await api('sessions'); S.trend = await api('trend'); await btLoad(); } catch (e) {} S.boost = await api('boostState'); S.settings = await api('settings'); await refreshStates(); render(); });

  /* ---------- démarrage + intro ---------- */
  // Réouverture : l'intro est masquée tout de suite (avant même la lecture des réglages), sans fondu.
  if (/[?&]nointro/.test(location.search)) { const it = document.getElementById('intro'); if (it) { it.style.transition = 'none'; it.classList.add('out'); } }
  async function boot() {
    const intro = $('#intro'), bar = intro.querySelector('.intro-load i'), msg = intro.querySelector('.intro-msg span'), pct = intro.querySelector('.intro-msg b');
    const t0 = Date.now();
    S.settings = await api('settings');
    const reload = /[?&]reload/.test(location.search); // réouverture sans données gardées : chargement sans attente du logo
    const nointro = /[?&]nointro/.test(location.search);
    const skipIntro = reload || nointro;
    // Animation d'ouverture coupée : écran de chargement fixe (sans animation) jusqu'à ce que l'app soit prête, jamais une page vide
    const quiet = !S.settings.intro && !skipIntro;
    if (quiet || (reload && !S.settings.intro)) intro.classList.add('still');
    if (nointro) intro.classList.add('out');
    const step = (p, m) => { bar.style.transform = 'scaleX(' + p / 100 + ')'; pct.textContent = p + ' %'; if (m) msg.textContent = m; };
    // Pas de clic pour passer l'intro : elle disparaît une fois l'app prête (sinon page vide pendant le chargement)
    // Réouverture depuis l'icône : affichage immédiat avec les données gardées par le processus principal, mise à jour en fond.
    const cache = (nointro || quiet) ? await api('bootCache').catch(() => null) : null;
    if (cache) {
      intro.classList.add('out'); setTimeout(() => intro.remove(), 1500);
      S.info = await api('info'); api('updState').then(u => { S.upd = u || {}; }).catch(() => {}); api('fpsTask').then(f => { S.fpsTask = f || null; }).catch(() => {}); S.states = cache.states; S.sys = cache.sys || null; S.original = cache.original || null;
      S.boost = await api('boostState'); S.boostCfg = await api('boostConfig');
      render(true); document.documentElement.dataset.ready = '1';
      setTimeout(loadFor, 300); setTimeout(prefetch, 2500); setTimeout(retiredCheck, 900);
      refreshStates().then(() => { render(); driftLoad(); }).catch(() => {});
      if (!S.sys) api('sysinfo').then(r => { S.sys = r; render(); }).catch(() => {});
      return;
    }
    // Réouverture sans données gardées (fenêtre libérée) : logo + barre de chargement plutôt qu'une page vide.
    if (nointro) { intro.style.transition = ''; intro.classList.remove('out'); }
    api('quickStats', true).catch(() => {}); // carte graphique : mesure lancée pendant le chargement, prête pour l'Accueil
    step(15, 'Connexion à Windows…');
    S.info = await api('info'); api('updState').then(u => { S.upd = u || {}; }).catch(() => {}); api('fpsTask').then(f => { S.fpsTask = f || null; }).catch(() => {});
    // Lectures en parallèle (chacune lance Windows PowerShell) ; aucune analyse : elle se lance à la main.
    step(35, 'Lecture de vos réglages…'); let n = 0;
    const done = () => step(35 + (++n) * 15, n >= 4 ? 'Prêt' : null);
    await Promise.all([
      (async () => { try { await api('snapshot'); S.original = await api('original'); } catch (e) {} done(); })(),
      refreshStates().then(done),
      api('sysinfo').then(r => { S.sys = r; }).catch(() => {}).then(done),
      (async () => { S.boost = await api('boostState'); S.boostCfg = await api('boostConfig'); done(); })()
    ]);
    step(100, 'Prêt');
    render(true);
    setTimeout(loadFor, 600); setTimeout(prefetch, 3000); // l'analyse se lance à la main (bouton « Analyser mon PC »)
    // Animation (1,6 s) puis logo complet visible au moins 1,8 s ; relance en administrateur : l'animation va au bout, sans attente de plus
    const wait = nointro || quiet || (reload && !S.settings.intro) ? 0 : Math.max(0, (reload ? 1900 : 3400) - (Date.now() - t0));
    setTimeout(() => intro.classList.add('out'), wait); setTimeout(() => intro.remove(), wait + 1500); // images et animations libérées
    setTimeout(unBack, wait + 600); setTimeout(retiredCheck, wait + 900); setTimeout(driftLoad, 300);
    document.documentElement.dataset.ready = '1';
  }
  boot().catch(e => { document.body.insertAdjacentHTML('beforeend', '<div class="toast bad" style="position:fixed;left:30px;bottom:30px">Démarrage impossible : ' + esc(e.message) + '</div>'); });
})();
