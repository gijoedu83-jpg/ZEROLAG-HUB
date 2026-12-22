# Nouveau rangement (après patch.py) : 5 onglets + réglages de l'app, 17 pages au lieu de 21
import sys
D = sys.argv[1]
def load(p): return open(D + p, encoding='utf8').read()
def save(p, s): open(D + p, 'w', encoding='utf8').write(s)
s = load('/shared/catalog.js')
i = s.index("  const TABS = ["); j = s.index("  ];\n", i) + 5
s = s[:i] + """  /* Rangement par intention : jouer, optimiser, entretenir, voir son PC. Réglages de l'app et retour en arrière : roue dentée (gear). */
  const TABS = [
    { id: 'accueil', label: 'Accueil', subs: [{ id: 'accueil', label: 'Accueil' }] },
    { id: 'jeux', label: 'Jeux', subs: [{ id: 'jeux', label: 'Mes jeux' }, { id: 'boost', label: 'Boost' }, { id: 'surcouche', label: 'Compteur FPS' }, { id: 'rapports', label: 'Rapports de partie' }] },
    { id: 'optim', label: 'Optimisation', subs: [{ id: 'windows', label: 'Réglages Windows' }, { id: 'demarrage', label: 'Démarrage' }, { id: 'detectees', label: 'Applications' }, { id: 'services', label: 'Services' }] },
    { id: 'entretien', label: 'Entretien', subs: [{ id: 'nettoyage', label: 'Nettoyage' }, { id: 'disques', label: 'Disques' }, { id: 'reparation', label: 'Réparation' }, { id: 'pilotes', label: 'Pilotes' }] },
    { id: 'pc', label: 'Mon PC', subs: [{ id: 'moniteur', label: 'Moniteur' }, { id: 'infos', label: 'Configuration' }] },
    { id: 'reglages', label: 'Réglages', gear: true, subs: [{ id: 'reglages', label: 'Réglages de l’app' }, { id: 'historique', label: 'Historique et restauration' }] }
  ];
  /* Sections de la page « Réglages Windows » (sub des optimisations). */
  const SECS = [{ id: 'jeu', label: 'Jeu et souris', icon: 'play' }, { id: 'alim', label: 'Alimentation', icon: 'bolt' }, { id: 'visuel', label: 'Affichage de Windows', icon: 'screen' }, { id: 'reseau', label: 'Réseau', icon: 'globe' }, { id: 'fond', label: 'Arrière-plan', icon: 'win' }];
""" + s[j:]
assert s.count("const C = { x3dDual, TABS,") == 1; s = s.replace("const C = { x3dDual, TABS,", "const C = { x3dDual, TABS, SECS,")
save('/shared/catalog.js', s)

s = load('/renderer/app.js')
def r(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:120]); s = s.replace(a, b)
def fn(name, new): # remplace une fonction entière (accolade fermante à deux espaces)
    global s
    i = s.index("  function " + name + "("); j = s.index("\n  }\n", i) + 5; old = s[i:j]; s = s[:i] + new + s[j:]; return old
# --- barre du haut
r("$('#mainNav').innerHTML = C.TABS.map(t =>", "$('#mainNav').innerHTML = C.TABS.filter(t => !t.gear).map(t =>")
r("if (S.tab === 'optim') { const c = recoList().filter(x => x.t.sub === s.id).length +", "if (S.tab === 'optim') { const c = recoList().filter(x => pageOf(x.t.sub) === s.id).length +")
r("if (S.tab === 'boost' && s.id === 'rapports' && sessNew())", "if (s.id === 'rapports' && sessNew())")
r("    document.body.classList.toggle('nosub'", "    const g = C.TABS.find(t => t.gear); $('#topRight').innerHTML = '<button class=\"gear' + (S.tab === g.id && !S.search ? ' on' : '') + '\" data-tab=\"' + g.id + '\" title=\"Réglages de l’app, historique et restauration\" aria-label=\"Réglages de l’app, historique et restauration\">' + icon('gear') + '</button>';\n    document.body.classList.toggle('nosub'")
# --- navigation : la page suffit, l'onglet s'en déduit
r("  function go(tab, sub) {\n    S.tab = tab; S.sub = sub || C.TABS.find(t => t.id === tab).subs[0].id;", """  const isSec = id => C.SECS.some(x => x.id === id), pageOf = id => (isSec(id) ? 'windows' : id), tabOf = id => (C.TABS.find(t => t.subs.some(x => x.id === pageOf(id))) || C.TABS[0]).id;
  const toSec = (id, slide) => { // position recalculée à chaque image : une actualisation des mesures n'arrête pas le défilement
    const v = $('#view'), y0 = v.scrollTop, t0 = performance.now(), ms = slide && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 260 : 0;
    const step = () => { const e = document.getElementById('sec-' + id); if (!e || S.sub !== 'windows') return; const k = ms ? Math.min(1, (performance.now() - t0) / ms) : 1, y = v.scrollTop + e.getBoundingClientRect().top - v.getBoundingClientRect().top - 14; v.scrollTop = y0 + (y - y0) * (1 - Math.pow(1 - k, 3)); if (k < 1) return requestAnimationFrame(step); e.classList.add('flash'); setTimeout(() => e.classList.remove('flash'), 1200); };
    step(); };
  function go(tab, sub) {
    if (sub && isSec(sub)) { if (S.sub === 'windows' && !S.search) return toSec(sub, true); setTimeout(() => toSec(sub), 60); }
    const T = C.TABS.find(t => t.id === tab); S.sub = pageOf(sub || (T ? T.subs[0].id : tab)); S.tab = tabOf(S.sub);""")
i = s.index("    if (S.search) h = vSearch();"); j = s.index("    if (S.tab === 'accueil') S.fromAn = false;", i)
s = s[:i] + """    if (S.search) h = vSearch();
    else h = ({ accueil: vHome, windows: vOptim, demarrage: vStartup, services: vServices, detectees: vApps, jeux: vGames, boost: vBoost, surcouche: vBoost, rapports: vBoost,
      nettoyage: vMaint, disques: vMaint, reparation: vMaint, pilotes: vDrivers, moniteur: vMonitor, infos: vSys, historique: vHistory, reglages: vSettings })[S.sub]();
""" + s[j:]
r("(S.tab === 'apps' && S.sub === 'jeux') || S.tab === 'accueil') loadIcons();", "S.sub === 'jeux' || S.tab === 'accueil') loadIcons();")
for a in ('moniteur', 'infos', 'pilotes', 'historique'): s = s.replace("S.tab === 'systeme' && S.sub === '" + a + "'", "S.sub === '" + a + "'")
r("if ((S.tab === 'apps' || S.tab === 'boost') &&", "if ((S.tab === 'jeux' || S.sub === 'detectees') &&")
r("if ((S.tab === 'apps' && S.sub === 'jeux') || S.tab === 'accueil' || S.tab === 'boost')", "if (S.tab === 'jeux' || S.tab === 'accueil')")
r("if ((S.tab === 'apps' && S.sub === 'jeux') || S.tab === 'boost')", "if (S.tab === 'jeux')")
r("if (S.tab === 'boost' || S.tab === 'accueil') jobs", "if (S.tab === 'jeux' || S.tab === 'accueil') jobs")
r("if (S.tab === 'boost' && S.sub === 'surcouche')", "if (S.sub === 'surcouche')"); r("if (S.tab === 'boost' && S.sub === 'rapports')", "if (S.sub === 'rapports')")
r("if (S.tab === 'boost') jobs.push(getCands()", "if (S.tab === 'jeux' && S.sub !== 'jeux') jobs.push(getCands()")
r("if (S.tab === 'boost') render();", "if (S.tab === 'jeux') render();")
assert "'systeme'" not in s and "S.tab === 'boost'" not in s and "S.tab === 'apps'" not in s, [l for l in s.split('\n') if "'systeme'" in l or "S.tab === 'boost'" in l or "S.tab === 'apps'" in l][:5]
# --- page « Réglages Windows » : les 18 réglages en 5 sections
fn('vOptim', """  function vOptim() {
    const ri = recoIds(), all = C.TWEAKS.filter(t => isSec(t.sub)), act = presetActive(), pl = act === 'custom' ? 'Personnalisé' : (C.PRESETS.find(p => p.id === act) || {}).label;
    const nr = all.filter(t => ri.has(t.id)).length, hp = homePreset().label, ok = recoList().filter(x => isSec(x.t.sub) && !x.lock);
    const bar = '<div class="hint-bar">' + icon('gear') + '<span>Profil actuel : <b>' + esc(pl) + '</b>. ' + (nr ? '<b class="c-reco">' + nr + ' réglage' + (nr > 1 ? 's' : '') + ' conseillé' + (nr > 1 ? 's' : '') + '</b> ici pour le profil ' + esc(hp) + '.' : 'Rien de conseillé ici pour le profil ' + esc(hp) + '.') +
      ' <span class="legend-i"><span class="badge bact">Actif</span> optimisé sur ce PC · <span class="badge reco">Conseillé</span> le profil le modifierait</span></span>' + '<button class="btn out sm" data-go="accueil">Changer de profil</button></div>';
    const secs = C.SECS.map(x => { const l = all.filter(t => t.sub === x.id), v = S.recoOnly ? l.filter(t => ri.has(t.id)) : l, n = l.filter(t => valOk(S.states[t.id]) && isOn(t, S.states[t.id])).length, k = ok.filter(y => y.t.sub === x.id).length; if (!v.length) return '';
      return '<section class="pan" id="sec-' + x.id + '"><header class="pan-h">' + icon(x.icon) + '<h2>' + esc(x.label) + '<span class="pan-n' + (n ? ' on' : '') + '">' + n + ' / ' + l.length + ' actif' + (n > 1 ? 's' : '') + '</span></h2>' +
        (S.recoOnly ? (k ? '<button class="btn sm pan-b1" data-act="applyRecoSub" data-sub="' + x.id + '">' + icon('ok') + 'Appliquer (' + k + ')</button>' : '') : '') + '<button class="pan-r" data-act="resetSub" data-sub="' + x.id + '" title="Rétablir Windows pour cette section : ' + esc(x.label) + '" aria-label="Rétablir Windows pour cette section">' + icon('refresh') + '</button></header>' + v.map(t => S.recoOnly ? recoRow(t) : rowHtml(t)).join('') + '</section>'; }).join('');
    return '<div class="bar-top"><h1 class="h1">' + recoTitle() + '</h1><span class="grow"></span>' + recoFilter(nr) + '</div>' + bar + '<div class="cols"><div>' + (S.recoOnly && ok.length ? '<div class="reco-apply"><button class="btn pri" data-act="applyRecoSub">' + icon('ok') + 'Appliquer ' + (ok.length > 1 ? 'ces ' + ok.length + ' réglages' : 'ce réglage') + '</button></div>' : '') +
      (secs || '<div class="empty">Rien de conseillé pour le profil ' + esc(hp) + '.</div>') + '</div><aside class="side long">' + sidePanelBody() + '</aside></div>';
  }
""")
r("function sidePanelBody(sub) {", "function sidePanelBody() {")
i = s.index("  function sidePanel(sub) {"); j = s.index("\n  }\n", i) + 5; s = s[:i] + s[j:]
i = s.index("    const inSub = C.TWEAKS.filter(t => t.sub === sub);"); j = s.index("    const pr = pcProf();", i); s = s[:i] + s[j:]
i = s.index("    h += '<div class=\"card\"><h3>Cette section</h3>"); j = s.index("    h += '<div class=\"side-btns\">';", i)
s = s[:i] + """    const ri = recoIds(); // sommaire : saut direct à une section, avec ce qui reste conseillé
    h += '<div class="card toc"><h3>Sommaire</h3>' + C.SECS.map(x => { const c = C.TWEAKS.filter(t => t.sub === x.id && ri.has(t.id)).length; return '<button data-go="optim:' + x.id + '">' + icon(x.icon) + '<span>' + esc(x.label) + '</span>' + (c ? '<i class="count reco" title="' + c + ' conseillé' + (c > 1 ? 's' : '') + ' à faire">' + c + '</i>' : '') + '</button>'; }).join('') + '<div class="sub">Chaque valeur est sauvegardée avant d’être modifiée.' + (S.sys ? ' ' + esc(S.sys.cores + ' cœurs / ' + S.sys.threads + ' threads · écran ' + (((S.sys.gpus || [])[0] || {}).hz || '?') + ' Hz') + '.' : '') + '</div></div>';
""" + s[j:]
i = s.index("    h += '<button class=\"btn out\" data-act=\"resetSub\""); j = s.index("\n", i) + 1; s = s[:i] + s[j:]
r("  function applyRecoSub() {", "  function applyRecoSub(sec) {"); r("if (x.t.sub === S.sub && !x.lock) S.pending", "if ((sec ? x.t.sub === sec : isSec(x.t.sub)) && !x.lock) S.pending")
i = s.index("case 'applyRecoSub':"); print(s[i:i+70]); s = s[:i] + s[i:].replace("applyRecoSub()", "applyRecoSub(d.sub)", 1)
r("sub: (C.TABS.find(x => x.id === 'optim').subs.find(x => x.id === t.sub) || {}).label", "sub: (C.SECS.find(x => x.id === t.sub) || {}).label")
i = s.index("    const ri = recoIds(); // sommaire"); j = s.index("    h += '<div class=\"side-btns\">';", i); toc = s[i:j]; s = s[:i] + s[j:] # sommaire en premier : c'est lui qui guide
toc = toc.replace("    h += '<div class=\"card toc\">", "    let h = '<div class=\"card toc\">", 1); r("    let h = '<div class=\"card\"><h3>Impact estimé</h3>", toc + "    h += '<div class=\"card\"><h3>Impact estimé</h3>")
# --- historique + restauration
i = s.index("      '<div class=\"group\" style=\"margin-top:24px\">Restauration</div>' +"); j = s.index("      '') + '<section class=\"pan about\">", i); rest = s[i:j]
s = s[:i] + s[j:]
rest = rest.replace('<div class="group" style="margin-top:24px">Sécurité</div>', '')
rest = rest.rstrip().rstrip('+').rstrip().replace(' style="margin-top:24px"', '')
r("  function vHistory() {", "  const restoreHtml = () => pans(" + rest.strip() + ");\n  function vHistory() {")
r("<h1 class=\"h1\">Historique</h1>", "<h1 class=\"h1\">Historique et <em>restauration</em></h1>")
r("<p class=\"lead\">Tout ce que ZeroLag Hub a changé sur ce PC, du plus récent au plus ancien.</p>' +", "<p class=\"lead\">Annuler, revenir en arrière et voir tout ce que ZeroLag Hub a changé sur ce PC.</p><div class=\"rst\">' + restoreHtml() + '</div><h3 class=\"sec-t\">Historique des modifications</h3>' +")
# --- anciens liens
for a, b in (('apps:jeux', 'jeux:jeux'), ('boost:rapports', 'jeux:rapports'), ('boost:surcouche', 'jeux:surcouche'), ('boost:boost', 'jeux:boost'), ('systeme:moniteur', 'pc:moniteur'), ('systeme:infos', 'pc:infos'), ('systeme:pilotes', 'entretien:pilotes'), ('apps:detectees', 'optim:detectees'), ('data-go="boost"', 'data-go="jeux:boost"'), ("go: 'boost'", "go: 'jeux:boost'")): s = s.replace(a, b)
k = [m for m in range(len(s)) if s.startswith('data-go="systeme:reglages"', m)]; print('liens réglages', [s[m-60:m+110] for m in k]); s = s.replace('data-go="systeme:reglages"', 'data-go="reglages:historique"')
s = s.replace("systeme:reglages", "reglages:reglages")
assert 'apps:' not in s.replace('apps: ', ''), s[s.index('apps:')-80:][:200]
assert 'systeme:' not in s, s[s.index('systeme:')-80:][:200]
# --- textes qui citent un ancien chemin
P = (('Système › Pilotes', 'Entretien › Pilotes'), ('Système › Moniteur', 'Mon PC › Moniteur'), ('Applications › Jeux', 'Jeux › Mes jeux'), ('Boost › Compteur FPS', 'Jeux › Compteur FPS'), ('Boost › Pendant le Boost', 'Jeux › Boost › Pendant le Boost'), ('Boost › Applications', 'Jeux › Boost › Applications'), ('Optimisation › Jeu.', 'Optimisation › Réglages Windows.'), ('l’onglet Boost', 'la page Boost'))
for a, b in P: s = s.replace(a, b)
# --- recherche : toutes les pages, plusieurs mots dans n'importe quel ordre
i = s.index("  const SEARCH_PAGES = ["); j = s.index("  ];\n", i) + 5
s = s[:i] + """  const SEARCH_PAGES = [
    { go: 'jeux:jeux', t: 'Mes jeux', k: 'jeux steam epic ea ubisoft gog battle.net xbox boost auto gpu dédié plein écran priorité ajouter lancer jouer conseils', d: 'Liste des jeux, réglages par jeu et Boost automatique.' },
    { go: 'jeux:boost', t: 'Boost', k: 'boost jeu automatique priorité fermer applications performances ultimes nvidia indexation', d: 'Ce que le Boost fait pendant vos parties.' },
    { go: 'jeux:rapports', t: 'Rapports de partie', k: 'rapport jeu partie fps historique comparaison avant après saccade lag rame ralentit ping température goulot limite', d: 'Bilan de chaque partie : ce qui a limité votre PC, FPS, saccades, température, ping de la box.' },
    { go: 'jeux:surcouche', t: 'Compteur FPS', k: 'fps surcouche température images par seconde overlay superposition 1% low saccades frame time durée d’image opacité afficher', d: 'FPS, 1% low et courbe des durées d’image par-dessus le jeu ; position, taille, opacité.' },
    { go: 'optim:windows', t: 'Réglages Windows', k: 'optimiser optimisation performances latence souris alimentation énergie visuel affichage réseau dns arrière-plan', d: 'Les 18 réglages de Windows utiles au jeu, en 5 sections.' },
    { go: 'optim:demarrage', t: 'Applications au démarrage', k: 'démarrage lent boot allumage ouverture session programmes automatique', d: 'Choisir les programmes lancés avec Windows.' },
    { go: 'optim:detectees', t: 'Applications détectées', k: 'désinstaller supprimer application logiciel discord steam fermer gourmand', d: 'Désinstaller, fermer pendant le jeu, bons réglages de chaque application.' },
    { go: 'optim:services', t: 'Services Windows', k: 'services arrière-plan imprimante bluetooth xbox désactiver', d: 'Services facultatifs, expliqués un par un ; optimisation guidée.' },
    { go: 'entretien:nettoyage', t: 'Nettoyage', k: 'nettoyer libérer place espace disque plein cache temporaires corbeille shaders navigateur', d: 'Libérer de la place : fichiers temporaires, caches, corbeille.' },
    { go: 'entretien:disques', t: 'Disques', k: 'disque ssd hdd trim défragmenter chkdsk erreurs espace stockage indexation', d: 'Espace libre, TRIM, défragmentation, vérification.' },
    { go: 'entretien:reparation', t: 'Réparation', k: 'réparer panne bug erreur internet connexion dns winsock icônes registre sfc dism', d: 'Réparer Windows ou la connexion.' },
    { go: 'entretien:pilotes', t: 'Pilotes', k: 'pilotes drivers carte graphique nvidia amd intel périphérique mise à jour', d: 'État des périphériques et mises à jour de pilotes proposées par Windows.' },
    { go: 'pc:moniteur', t: 'Moniteur', k: 'moniteur processeur cpu gpu mémoire ram réseau courbes processus fermer gourmand', d: 'Charge du PC en direct et applications gourmandes.' },
    { go: 'pc:infos', t: 'Configuration du PC', k: 'configuration infos matériel composants carte mère bios ram écran hz copier', d: 'Matériel du PC, à copier pour Discord ou un forum.' },
    { go: 'reglages:reglages', t: 'Réglages de l’app', k: 'réglages paramètres options mise à jour version démarrage notification zone animation jauges courbes', d: 'Démarrage avec Windows, notifications, mises à jour, affichage.' },
    { go: 'reglages:historique', t: 'Historique et restauration', k: 'annuler restaurer retour arrière origine défaut réinitialiser historique sauvegarde point de restauration problème', d: 'Annuler les changements, remettre le PC comme avant, voir ce qui a été modifié.' }
  ];
  /* Demandes courantes, proposées dès l'ouverture de la recherche (rien à taper). */
  const WISHES = [['jeux:rapports', 'bolt', 'Mon jeu saccade', 'voir ce qui le limite'], ['jeux:surcouche', 'screen', 'Afficher mes FPS en jeu', 'Compteur FPS'], ['optim:demarrage', 'win', 'Windows démarre lentement', 'Démarrage'], ['entretien:nettoyage', 'trash', 'Libérer de la place', 'Nettoyage'], ['optim:detectees', 'x', 'Désinstaller une application', 'Applications'], ['entretien:reparation', 'globe', 'Internet ne marche plus', 'Réparation'], ['entretien:pilotes', 'gpu', 'Vérifier mes pilotes', 'Pilotes'], ['reglages:historique', 'refresh', 'Annuler mes changements', 'Restauration']];
  function wishes(show) {
    let w = $('#wish'); if (!show || S.search) { if (w) w.remove(); return; }
    if (!w) { w = document.createElement('div'); w.id = 'wish'; w.innerHTML = '<div class="wish-h">Que voulez-vous faire ?</div>' + WISHES.map(x => '<button data-go="' + x[0] + '">' + icon(x[1]) + '<b>' + x[2] + '</b><small>' + x[3] + '</small></button>').join(''); w.addEventListener('mousedown', e => e.preventDefault()); }
    if (w.parentNode !== $('#searchBox')) $('#searchBox').append(w);
  }
""" + s[j:]
r("    const tw = C.TWEAKS.filter(t => fold(t.title + ' ' + t.desc + ' ' + t.group).includes(q));", "    const ws = q.split(/\\s+/).filter(w => w && !/^(un|une|le|la|les|de|du|des|mon|ma|mes|et|a|au|en|l|d)$/.test(w)), all = S.searchAny ? 'some' : 'every', has = x => { const f = fold(x), l = f.split(/[^a-z0-9]+/); return ws[all](w => (w.length > 3 ? f.includes(w) : l.some(y => y.startsWith(w)))); }; if (!ws.length) ws.push(q);\n    const tw = C.TWEAKS.filter(t => has(t.title + ' ' + t.desc + ' ' + t.group));")
r("fold(a.title + ' ' + a.desc).includes(q)", "has(a.title + ' ' + a.desc)")
i = s.index("    const pg = q ? SEARCH_PAGES.filter("); j = s.index("\n", i)
s = s[:i] + "    const pg = SEARCH_PAGES.filter(p => { const l = fold(p.t + ' ' + p.k).split(/[\\s,’]+/); return ws[all](w => l.some(x => x.startsWith(w) || (w.length > 4 && x.length > 4 && w.startsWith(x.slice(0, -1))))); });\n    const inT = p => ws.some(w => fold(p.t).split(/[^a-z0-9]+/).some(x => x.startsWith(w))); pg.sort((a, b) => inT(b) - inT(a));" + s[j:]
r("esc(where(p.go.split(':')[0], p.go.split(':')[1]))", "esc(where(p.go.split(':')[1]))"); r("esc(where('optim', t.sub))", "esc(where(t.sub))"); r("esc(where('entretien', a.sub))", "esc(where(a.sub))")
i = s.index("    const where = (tab, sub) =>"); j = s.index("\n", i); s = s[:i] + "    const where = sub => { const T = C.TABS.find(t => t.id === tabOf(sub)), s2 = C.SECS.find(x => x.id === sub) || T.subs.find(x => x.id === sub); return T.label + (s2 && T.subs.length > 1 ? ' › ' + s2.label : ''); };" + s[j:]
r("Essayez « alimentation », « souris », « DNS », « cache »…", "Essayez un seul mot : « saccade », « pilote », « place », « souris », « annuler »…")
r("$('#search').addEventListener('input', e => { S.search = e.target.value; render(); });", "$('#search').addEventListener('input', e => { S.search = e.target.value; render(); wishes(true); });")
r("    if (document.activeElement !== $('#search')) $('#search').focus();\n  }\n  function closeSearch() {\n", "    if (document.activeElement !== $('#search')) $('#search').focus();\n    wishes(true);\n  }\n  function closeSearch() {\n    wishes(false);\n")
r("    if (!tw.length && !ac.length && !pg.length) return '<h1", "    if (!tw.length && !ac.length && !pg.length && !S.searchAny && ws.length > 1) { S.searchAny = true; try { return vSearch(); } finally { S.searchAny = false; } }\n    if (!tw.length && !ac.length && !pg.length) return '<h1")
save('/renderer/app.js', s)
s = load('/renderer/index.html'); s = s.replace('title="Trouver un réglage (Ctrl+F)"', 'title="Que cherchez-vous ? (Ctrl+F)"').replace('placeholder="Trouver un réglage"', 'placeholder="Que cherchez-vous ?"'); save('/renderer/index.html', s)
for p in ('/shared/session-report.js', '/main/overlay.js', '/main/watcher.js', '/main/ps-scripts.js', '/main/main.js'):
    s = load(p)
    for a, b in P: s = s.replace(a, b)
    save(p, s)
t = load('/renderer/styles.css'); save('/renderer/styles.css', t + '\n' + open(sys.path[0] + '/nav.css', encoding='utf8').read())
