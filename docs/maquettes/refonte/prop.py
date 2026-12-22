# Proportions pour une fenêtre de travail (référence 1240 × 860), petits écrans, taille et place mémorisées (après nav.py)
import sys
D = sys.argv[1]
def load(p): return open(D + p, encoding='utf8').read()
def save(p, s): open(D + p, 'w', encoding='utf8').write(s)
s = load('/renderer/app.js')
def r(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:100]); s = s.replace(a, b)
r("Réglages appliqués au programme du jeu, annulables à tout moment.</p>';\n    h += '<div class=\"legend\">' +", "Réglages appliqués au programme du jeu, annulables à tout moment. <button class=\"lk\" data-act=\"gHelp\" aria-expanded=\"' + !!S.gHelp + '\">' + (S.gHelp ? 'Masquer l’aide' : 'À quoi servent ces réglages ?') + '</button></p>';\n    if (S.gHelp) h += '<div class=\"legend\">' +")
r("      case 'ovCond':", "      case 'gHelp': S.gHelp = !S.gHelp; return render();\n      case 'ovCond':")
save('/renderer/app.js', s)
s = load('/main/main.js')
r("    width: 1240, height: 860, minWidth: 1040, minHeight: 700,\n", "    ...winBox(), minWidth: 1000, minHeight: 600,\n")
r("function createWindow() {\n", """/* Fenêtre : 1240 × 860 au premier lancement (réduite si l'écran est plus petit), puis taille et place laissées par l'utilisateur.
 * Écran débranché ou résolution changée : ramenée dans la zone visible. */
function winBox() {
  const { screen } = require('electron'), m = backend && backend.store.get('winBox'), d = m && [m.x, m.y, m.width, m.height].every(Number.isFinite) ? screen.getDisplayMatching(m) : screen.getPrimaryDisplay(), a = d.workArea;
  const width = Math.min(m && m.width >= 1000 ? m.width : 1240, a.width), height = Math.min(m && m.height >= 600 ? m.height : 860, a.height);
  if (!m || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return { width, height };
  return { width, height, x: Math.max(a.x, Math.min(m.x, a.x + a.width - width)), y: Math.max(a.y, Math.min(m.y, a.y + a.height - height)) };
}
function keepBox(w) { // enregistré une fois le déplacement fini ; plein écran : la taille d'avant est gardée
  let t = null; const put = () => { if (w.isDestroyed() || !backend) return; backend.store.set('winBox', Object.assign({}, w.getNormalBounds(), { max: w.isMaximized() })); }, later = () => { clearTimeout(t); t = setTimeout(put, 600); };
  for (const e of ['resize', 'move', 'maximize', 'unmaximize']) w.on(e, later);
  w.on('close', () => { clearTimeout(t); put(); });
}
function createWindow() {
""")
r("  win.once('ready-to-show', () => win.show());", "  keepBox(win);\n  win.once('ready-to-show', () => { const m = backend && backend.store.get('winBox'); if (m && m.max) win.maximize(); win.show(); });")
open(D + '/main/main.js', 'w', encoding='utf8').write(s)
t = load('/renderer/styles.css'); save('/renderer/styles.css', t + '\n' + open(sys.path[0] + '/prop.css', encoding='utf8').read())
