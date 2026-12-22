# Applique la refonte visuelle sur une copie de src (dossier passé en argument)
import sys, re
D = sys.argv[1]
p = D + '/renderer/app.js'; s = open(p, encoding='utf8').read()
def r(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:110]); s = s.replace(a, b)

# --- panneaux, pastille admin discrète
r("  function rowHtml(t) {", """  /* Panneaux : chaque titre « .group » d'une page ouvre un cadre qui contient ses réglages, jusqu'au titre suivant. */
  const PAN_IC = { 'Windows': 'win', 'Carte graphique': 'gpu', 'Souris': 'gear', 'Impression': 'save', 'Bluetooth': 'plug', 'Connexion': 'lock', 'Accès à distance': 'screen', 'Xbox': 'play', 'Confidentialité': 'shield', 'Réseau': 'globe', 'Capteurs': 'chip', 'Déclenchement': 'bolt', 'Pendant le Boost': 'gear', 'Applications à fermer': 'x', 'Général': 'gear', 'Arrière-plan': 'win', 'Mises à jour': 'update', 'Restauration': 'refresh', 'Sécurité': 'shield', 'Périphériques': 'plug', 'Mises à jour par Windows Update': 'update', 'Pilotes installés': 'chip', 'Ouverture de session': 'win', 'Affichage': 'screen', 'Apparence': 'image', 'Raccourci': 'gear' };
  function pans(h) {
    return h.split(/(?=<div class="group")/).map(p => {
      const m = p.match(/^<div class="group"[^>]*>([\\s\\S]*?)<\\/div>/);
      if (!m) return p.trim() ? '<section class="pan bare">' + p + '</section>' : '';
      return '<section class="pan"><header class="pan-h">' + icon(PAN_IC[m[1].replace(/<[\\s\\S]*$/, '').trim()] || 'gear') + '<h2>' + m[1] + '</h2></header>' + p.slice(m[0].length) + '</section>';
    }).join('');
  }
  /* Droits administrateur : déjà accordés = simple écusson (inutile de le répéter en toutes lettres) ; absents = cadenas bien visible. */
  const admB = () => S.info.admin ? '<i class="adm-i" title="Réglage administrateur : droits déjà accordés">' + icon('shield') + '</i>' : '<span class="badge adm">🔒 Admin</span>';
  function rowHtml(t) {""")
r("    if (t.admin) b.push('<span class=\"badge adm\">' + (S.info.admin ? 'Admin' : '🔒 Admin') + '</span>');\n", "    if (t.admin) b.push(admB());\n")

# --- Optimisation
r("+ empty + groups.map(g => '<div class=\"group\">' + esc(g) + '</div>' + list.filter(t => t.group === g).map(t => S.recoOnly ? recoRow(t) : rowHtml(t)).join('')).join('') +",
  "+ empty + pans(groups.map(g => { const l = list.filter(t => t.group === g), n = l.filter(t => valOk(S.states[t.id]) && isOn(t, eff(t.id))).length; return '<div class=\"group\">' + esc(g) + '<span class=\"pan-n' + (n ? ' on' : '') + '\">' + n + ' / ' + l.length + ' actif' + (n > 1 ? 's' : '') + '</span></div>' + l.map(t => S.recoOnly ? recoRow(t) : rowHtml(t)).join(''); }).join('')) +")
# --- Services : deux colonnes
r("return h + '<div class=\"cols\"><div>' + groups.map(g => '<div class=\"group\">' + esc(g) + '</div>' + list.filter(t => t.group === g).map(rowHtml).join('')).join('') +",
  "return h + '<div class=\"cols\"><div><div class=\"pans2\">' + pans(groups.map(g => { const l = list.filter(t => t.group === g), n = l.filter(t => !eff(t.id)).length; return '<div class=\"group\">' + esc(g) + '<span class=\"pan-n\">' + n + ' / ' + l.length + ' actif' + (n > 1 ? 's' : '') + '</span></div>' + l.map(rowHtml).join(''); }).join('')) + '</div>' +")
r("'<div class=\"sub\" style=\"margin-top:12px\">' + absent", "'<div class=\"foot-n\">' + absent")
# --- Démarrage
r("""    h += '<div class="cols"><div>';
    if (!S.startup) h += '<div class="empty">Lecture des programmes""", """    let b = '';
    if (!S.startup) b += '<div class="empty">Lecture des programmes""")
r("else if (!S.startup.length) h += '<div class=\"empty\">Aucun programme au démarrage", "else if (!S.startup.length) b += '<div class=\"empty\">Aucun programme au démarrage")
r("      h += '<div class=\"group\">' + on + ' programme'", "      b += '<div class=\"group\">' + on + ' programme'")
r("      h += S.startup.map((s, i) => {", "      b += S.startup.map((s, i) => {")
r("return '<div class=\"row st-row\"><div><div class=\"row-t\">' + esc(app ? app.name : stName(s))", "const nm = app ? app.name : stName(s); return '<div class=\"row st-row' + (s.enabled ? '' : ' is-off') + '\"><span class=\"app-logo\">' + esc((nm || '?')[0].toUpperCase()) + '</span><div><div class=\"row-t\">' + esc(nm)")
r("    h += '<div class=\"group\" style=\"margin-top:26px\">Ouverture de session</div>' + rowHtml(t);\n    return h + '</div><aside", "    b += '<div class=\"group\">Ouverture de session</div>' + rowHtml(t);\n    return h + '<div class=\"cols\"><div>' + pans(b) + '</div><aside")
# --- Nettoyage : part de chaque catégorie
r("      if (a.scan) left = sc ? '<div class=\"size'", "      const big = Math.max(1, ...list.map(x => (S.scans[x.id] && S.scans[x.id].bytes) || 0)), share = a.scan && sc ? '<i class=\"sz-b' + (cleanSel().includes(a.id) ? ' on' : '') + '\"><i style=\"width:' + Math.round(100 * (sc.bytes || 0) / big) + '%\"></i></i>' : '';\n      if (a.scan) left = sc ? '<div class=\"size'")
r("(busy ? 'En cours' : lbl) + '</button></div></div>';\n    }).join('') + '</div>';\n    return h;", "(busy ? 'En cours' : lbl) + '</button></div>' + share + '</div>';\n    }).join('') + '</div>';\n    return h;")
# --- Jeux : pastille admin
r("'<i class=\"badge adm\">' + (S.info.admin ? 'Admin' : '🔒 Admin') + '</i></span><span>Boost auto", "(S.info.admin ? '' : '<i class=\"badge adm\">🔒 Admin</i>') + '</span><span>Boost auto")
r("' <span class=\"badge adm\">' + (S.info.admin ? 'Admin' : '🔒 Admin') + '</span>' + '</b><span>Le jeu démarre", "(S.info.admin ? '' : ' <span class=\"badge adm\">🔒 Admin</span>') + '</b><span>Le jeu démarre")
# --- Réglages
r("return '<h1 class=\"h1\">Réglages</h1><div class=\"cols\"><div>' +\n      opt('intro'", "return '<div class=\"bar-top\"><h1 class=\"h1\">Réglages</h1></div><div class=\"pans2 set\">' + pans('<div class=\"group\">Général</div>' +\n      opt('intro'")
i = s.index("  function vSettings() {"); j = s.index("  const SEARCH_PAGES = ["); f = s[i:j]
a = "'</div><aside class=\"side\"><div class=\"card\"><h3>ZeroLag Hub</h3><div class=\"kv\">"; assert f.count(a) == 1
f = f.replace(a, "'') + '<section class=\"pan about\"><header class=\"pan-h\">' + icon('bolt') + '<h2>ZeroLag Hub</h2></header><div class=\"pan-b\"><div class=\"kv\">")
a = "Polices Exo 2 (licence OFL).</div></div></aside></div>'"; assert f.count(a) == 1
f = f.replace(a, "Polices Exo 2 (licence OFL).</div></div></section></div>'")
s = s[:i] + f + s[j:]
# --- Boost
i = s.index("  function vBoost() {"); j = s.index("  const RAMT = {"); f = s[i:j]
def g(a, b, n=1):
    global f
    assert f.count(a) == n, (f.count(a), a[:110]); f = f.replace(a, b)
g("'</p></div></div>';", "'</p></div><div class=\"bh-k\">' + [['bolt', 'Alimentation', cfg.plan ? 'Performances ultimes' : 'Inchangée'], ['x', 'Applications fermées', (cfg.close || []).length], ['play', 'Priorité du jeu', cfg.priority ? 'Élevée' : 'Inchangée'], ['refresh', 'Rétablissement', 'À l’arrêt du Boost']].map(x => '<div>' + icon(x[0]) + '<span>' + x[1] + '</span><b>' + x[2] + '</b></div>').join('') + '</div></div>';")
g("const opt = (k, t, d) => '<div class=\"row\"><div><div class=\"row-t\">'", "const OI = { plan: 'bolt', priority: 'play', memCheck: 'ram', pauseSearch: 'search', pauseUpdate: 'update', report: 'chart', sync: 'globe', dvr: 'image', relaunch: 'refresh' };\n    const opt = (k, t, d) => '<div class=\"row ric' + (OI[k] ? '' : ' subo') + (cfg[k] ? ' is-on' : '') + '\"><span class=\"ri\">' + (OI[k] ? icon(OI[k]) : '') + '</span><div><div class=\"row-t\">'")
g("h += '<div class=\"cols\"><div><div class=\"group\">Déclenchement</div>' +", "let b = '<div class=\"group\">Déclenchement</div>' +")
g("    h += '<div class=\"group\" style=\"margin-top:24px\">Applications à fermer</div><div class=\"row-d\" style=\"padding:0 16px 12px\">", "    b += '<div class=\"group\">Applications à fermer<span class=\"pan-n' + ((cfg.close || []).length ? ' on' : '') + '\">' + (cfg.close || []).length + ' choisie' + ((cfg.close || []).length > 1 ? 's' : '') + '</span></div><div class=\"row-d pan-p\">")
g("<div class=\"chips\" style=\"padding:0 16px\">'", "<div class=\"chips pan-c\">'")
g("    h += S.cands ? apps", "    b += S.cands ? apps")
k = f.index("    h += '</div></div><aside class=\"side\"><div class=\"card\"><h3>Résumé</h3>'"); l = f.index("      '<div class=\"card\"><h3>Moniteur</h3>")
f = f[:k] + "    b += '</div>';\n    h += '<div class=\"cols\"><div>' + pans(b) + '</div><aside class=\"side\">' +\n" + f[l:]
s = s[:i] + f + s[j:]
# --- Pilotes
i = s.index("  function vDrivers() {"); j = s.index("  function vHistory() {"); f = s[i:j]
g("installées par Windows lui-même.</p><div class=\"cols\"><div>';", "installées par Windows lui-même.</p>'; const head = h; h = '';")
g("    h += '</div><aside class=\"side\">", "    h = head + '<div class=\"cols\"><div>' + pans(h) + '</div><aside class=\"side\">")
s = s[:i] + f + s[j:]
# --- Historique : par jour
i = s.index("  function vHistory() {"); j = s.index("  function updRow() {")
s = s[:i] + """  function vHistory() {
    const h = S.history || [], day = t => new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const IC = [[/boost/, 'bolt'], [/clean|nettoy/i, 'trash'], [/^exe:/, 'play'], [/svc|service/i, 'gear'], [/startup|démarrage/i, 'win']], days = [...new Set(h.map(e => day(e.at)))];
    return '<div class="bar-top"><h1 class="h1">Historique</h1><span class="grow"></span><button class="btn" data-act="openBackups">' + icon('folder') + 'Sauvegardes du registre</button></div><p class="lead">Tout ce que ZeroLag Hub a changé sur ce PC, du plus récent au plus ancien.</p>' +
      (h.length ? days.map(d => { const l = h.filter(e => day(e.at) === d); return '<section class="pan hday"><header class="pan-h">' + icon('save') + '<h2>' + esc(d) + '<span class="pan-n">' + l.length + ' modification' + (l.length > 1 ? 's' : '') + '</span></h2></header>' + l.map(e => '<div class="hrow"><time>' + new Date(e.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + '</time><span class="ri">' + icon((IC.find(x => x[0].test((e.id || '') + ' ' + e.title)) || [0, 'gear'])[1]) + '</span><b>' + esc(e.title) + '</b><span class="hw">' + esc(e.what) + '</span></div>').join('') + '</section>'; }).join('') : '<div class="empty">Aucune modification pour l’instant.</div>');
  }
""" + s[j:]
# --- Compteur FPS
i = s.index("  function vOverlay() {"); j = s.index("  function vReports() {"); f = s[i:j]
g("    h += '<div class=\"ov-grid\"><div>';\n", "    const head = h; h = '';\n")
g("    h += sw('ov', 'Afficher", "    h += '<div class=\"group\">Affichage</div>' + sw('ov', 'Afficher")
g("    h += '<div class=\"row' + (on ? '' : ' off') + '\"><div><div class=\"row-t\">Écran</div>", "    h += '<div class=\"group\">Apparence</div>';\n    h += '<div class=\"row' + (on ? '' : ' off') + '\"><div><div class=\"row-t\">Écran</div>")
g("    h += '</div><div class=\"ov-side\"><div class=\"card ov-prev\"><div class=\"group\">Aperçu</div>'", "    h = head + '<div class=\"ov-grid\"><div>' + pans(h) + '</div><div class=\"ov-side\"><div class=\"card ov-prev\"><h3>Aperçu</h3>'")
g("    h += '<div class=\"card ov-cond\"><h3>' + icon('shield') + 'Conditions d’utilisation</h3><ul class=\"ov-cl\">' +", "    h += '<div class=\"card ov-cond' + (S.ovCond ? ' open' : '') + '\"><button class=\"ov-ch\" data-act=\"ovCond\" aria-expanded=\"' + !!S.ovCond + '\">' + icon('shield') + '<b>Conditions d’utilisation</b><span>Jeux, images générées, plein écran, anti-triche, coût, captures</span>' + icon(S.ovCond ? 'up' : 'down') + '</button><ul class=\"ov-cl\"' + (S.ovCond ? '' : ' hidden') + '>' +")
s = s[:i] + f + s[j:]
# --- Rapports de partie
i = s.index("  function sessionsHtml(L) {"); j = s.index("  function vBoost() {")
s = s[:i] + r"""  function sessionsHtml(L) {
    if (!L.length) return '';
    const dur = ms => { const m = Math.round(ms / 60000); return m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') : m + ' min'; };
    const when = t => { const d = new Date(t); return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
    const why = { admin: 'images par seconde : relancez ZeroLag en administrateur', missing: 'images par seconde : composant PresentMon absent', start: 'images par seconde : lecture impossible pour ce jeu', off: '' };
    const VI = { gpu: 'gpu', cpu: 'chip', ram: 'ram', vram: 'gpu', thr: 'plug', net: 'globe', stutter: 'chart', cul: 'x', bg: 'x', cap: 'screen', gtemp: 'gpu', ok: 'ok' };
    const num = v => v !== null && v !== undefined;
    return '<div class="sess-list">' + L.map((r, i) => {
      const v = r.verdicts || [], main = v[0] || {}, short = main.id === 'short', F = r.fps, T = r.thr, N = r.net, p = short ? null : sessPrev(L, i), tips = short ? [] : TIPS.forReport(r, 2);
      const g = (S.games || []).find(x => gkey(x.exe) === gkey(r.exe) || x.name === r.game), ic = g && S.icons[g.exe], P = p && p.fps;
      const kpi = (l, a, b, inv) => { const d = num(b) ? a - b : null; return '<div class="kpi"><span>' + l + '</span><b>' + a + '</b>' + (d === null ? '' : '<small class="' + (!d ? '' : (d > 0) !== !!inv ? 'up' : 'down') + '">' + (d > 0 ? '+' : d < 0 ? '−' : '±') + Math.abs(d) + ' <i>avant : ' + b + '</i></small>') + '</div>'; };
      const bar = (l, x, hot, prev) => { const d = num(prev) && num(x) ? x - prev : null; return '<div class="ub' + (hot ? ' hot' : '') + '"><span>' + l + '</span><i><i style="width:' + Math.min(100, x || 0) + '%"></i></i><b>' + (num(x) ? x + ' %' : '–') + '</b><small>' + (d ? (d > 0 ? '+' : '−') + Math.abs(d) + ' pt' : '') + '</small></div>'; };
      const fact = (l, t, hot) => '<span class="fact' + (hot ? ' hot' : '') + '">' + l + ' <b>' + t + '</b></span>';
      const ch = p ? histBetween(p.at, r.at) : [];
      return '<article class="card sess' + (short ? ' short' : '') + '"><header class="sess-h"><span class="game-ic"' + (ic ? ' style="background-image:url(' + ic + ')"' : '') + '>' + (ic ? '' : esc((r.game || 'P')[0])) + '</span><div><b>' + esc(r.game || 'Partie') + '</b><span>' + when(r.at) + ' · ' + dur(r.dur) + '</span></div>' + (short || !main.t ? '' : '<em class="sess-m v-' + main.id + '">' + icon(VI[main.id] || 'chart') + esc(main.t) + '</em>') + '</header>' +
        (short ? '' : '<div class="sess-g"><div class="kpis">' + (F ? kpi('FPS moyen', F.fps, P && P.fps) + kpi('1% low', F.low1, P && P.low1) + kpi('Saccades', F.long || 0, P ? P.long || 0 : null, true) : '<div class="sess-why">' + esc(why[r.fpsWhy] || 'images par seconde non mesurées') + '</div>') + '</div>' +
          '<div class="ubs">' + bar('Processeur', r.cpu, main.id === 'cpu', p && p.cpu) + bar('Carte graphique', r.gpu, false, p && p.gpu) + bar('Mémoire max', r.ram, r.ram >= 90, p && p.ram) + (num(r.vram) ? bar('Mémoire vidéo max', r.vram, r.vram >= 95, p && p.vram) : '') + '</div></div>' +
          '<div class="facts">' + (T ? fact('Bridage', T.pct ? T.pct + ' % du temps' : 'aucun', T.pct >= 10) : '') + (N && N.avg !== null ? fact('Ping box', N.avg + ' ms' + (N.loss ? ' · ' + N.loss + ' % perdus' : ''), N.loss > 0) : '') + (r.gtemp ? fact('Carte graphique', r.gtemp.avg + ' °C · max ' + r.gtemp.max + ' °C', r.gtemp.max >= 84) : '') +
          (p ? '<span class="fact cmp">Comparé au ' + new Date(p.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + (ch.length ? ' · changé depuis : ' + ch.slice(0, 3).map(h => esc(h.title) + (h.what ? ' (' + esc(h.what) + ')' : '')).join(', ') + (ch.length > 3 ? ' et ' + (ch.length - 3) + ' autre' + (ch.length > 4 ? 's' : '') : '') : ' · aucun réglage ZeroLag changé depuis') + '</span>' : '') + '</div>') +
        '<div class="vds">' + v.map(x => '<div class="vd v-' + x.id + '"><span class="ri">' + icon(VI[x.id] || 'chart') + '</span><div><b>' + esc(x.t) + '</b><span>' + esc(x.d) + '</span></div></div>').join('') +
        (tips.length ? '<div class="vd tip"><span class="ri">' + icon('bolt') + '</span><div><b>Conseils pour ce jeu</b>' + tips.map(t => '<span>' + esc(t) + '</span>').join('') + '</div></div>' : '') + '</div></article>';
    }).join('') + '</div><div class="foot-n">Indicatif : moyennes sur toute la partie ; la comparaison se fait avec la partie précédente du même jeu.</div>';
  }
""" + s[j:]
i = s.index("  function sessCompare(r, p) {"); j = s.index("  function sessionsHtml(L) {"); s = s[:i] + s[j:]
r("'<div class=\"row-d\" style=\"padding:8px 2px 0\">Mesures légères", "'<div class=\"foot-n\">Mesures légères")
# --- compléments
r("|| 'gear') + '<h2>'", "|| (/programme/.test(m[1]) ? 'win' : 'gear')) + '<h2>'")
r("if (t.admin) b.push(admB());", "if (t.admin && t.sub !== 'services') b.push(admB());")
r("const bar = (l, x, hot, prev)", "const bar = (l, x, hot, prev)"); r("bar('Processeur', r.cpu, main.id === 'cpu', p && p.cpu)", "bar('Processeur', r.cpu, r.cpu >= 90, p && p.cpu)")
r("<div style=\"min-width:0\"><h4>' + esc(g.name) + ' <span class=\"badge\">' + esc(g.store) + '</span></h4>", "<div style=\"min-width:0\"><h4 title=\"' + esc(g.name) + '\"><span>' + esc(g.name) + '</span></h4>")
r("<div class=\"path\" title=\"' + esc(g.exe) + '\">' + esc(g.exe) + '</div></div>' +", "<div class=\"path\" title=\"' + esc(g.exe) + '\"><b>' + esc(g.store) + '</b> ' + esc(g.exe) + '</div></div>' +")
r("Gardez seulement celles que vous utilisez.</div>' +\n      L.map(", "Gardez seulement celles que vous utilisez.</div><div class=\"ovg\">' +\n      L.map(")
r("'</div></div>' + x[3] + '</div>').join('') + '</div>';", "'</div></div>' + x[3] + '</div>').join('') + '</div></div>';")
# Réparation : Windows / Réseau
r("    h += '<div class=\"grid even' + (S.sub === 'nettoyage' ? '' : ' noinc') + '\">' + list.map(a => {", "    const NETR = /dns|winsock|tcp|ip|arp/i, isNet = a => NETR.test(a.id) && !/clip/i.test(a.id), sets = S.sub === 'reparation' ? [['Windows', list.filter(a => !isNet(a))], ['Réseau', list.filter(isNet)]] : [['', list]];\n    h += sets.map(([ti, L]) => (ti ? '<h3 class=\"sec-t\">' + ti + '</h3>' : '') + '<div class=\"grid even' + (S.sub === 'nettoyage' ? '' : ' noinc') + '\">' + L.map(a => {")
r("'</button></div>' + share + '</div>';\n    }).join('') + '</div>';\n    return h;", "'</button></div>' + share + '</div>';\n    }).join('') + '</div>').join('');\n    return h;")
# Services : une seule mention des droits administrateur, au lieu d'une par ligne
i = s.index("  function vServices() {"); f = s[i:]; a = "    if (!S.svc) { ensureSvc(); return h +"; assert f.count(a) == 1
f = f.replace(a, "    if (!S.info.admin) h += '<div class=\"row ov-need\"><div><div class=\"row-t\">' + icon('lock') + 'Services en lecture seule</div><div class=\"row-d\">Windows demande les droits administrateur pour activer ou désactiver un service.</div></div><button class=\"btn pri\" data-act=\"relaunch\">' + icon('shield') + 'Relancer en admin</button></div>';\n" + a, 1); s = s[:i] + f
r("const l = list.filter(t => t.group === g), n = l.filter(t => valOk(S.states[t.id]) && isOn(t, eff(t.id))).length;", "const l = list.filter(t => t.group === g), n = l.filter(t => valOk(S.states[t.id]) && isOn(t, S.states[t.id])).length;")
# --- actions
r("      case 'anDetail':", "      case 'ovCond': S.ovCond = !S.ovCond; return render(false, true);\n      case 'anDetail':") if "      case 'anDetail':" in s else None
open(p, 'w', encoding='utf8').write(s)
c = D + '/renderer/styles.css'; t = open(c, encoding='utf8').read(); open(c, 'w', encoding='utf8').write(t + '\n' + open(sys.path[0] + '/v2.css', encoding='utf8').read())
