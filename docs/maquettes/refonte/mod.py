# Version poussée : barre latérale, page posée sur une feuille, couleur de chaque jeu, lumière sous le curseur (après prop.py)
import sys
D = sys.argv[1]
def load(p): return open(D + p, encoding='utf8').read()
def save(p, s): open(D + p, 'w', encoding='utf8').write(s)
s = load('/renderer/app.js')
def r(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:110]); s = s.replace(a, b)
r("  const icon = n =>", """  Object.assign(IC, {
    n_accueil: '<path d="M4 11.2 12 4.5l8 6.7"/><path d="M6 9.8V19h4.2v-4.6h3.6V19H18V9.8"/>',
    n_jeux: '<path d="M7.6 7.5h8.8c2.5 0 3.9 1.9 4.3 4.6l.5 3.4c.3 2-2 3-3.300 1.5L16 14.800H8L6.100 17c-1.300 1.500-3.600.500-3.300-1.500l.500-3.400c.400-2.700 1.800-4.600 4.300-4.600z"/><path d="M8.200 9.800v2.800M6.800 11.200h2.800M15.300 10.300h.01M17.300 12.100h.01"/>',
    n_optim: '<path d="M4 7h7M15.500 7H20M4 12h2.500M11 12h9M4 17h9M17.500 17H20"/><circle cx="13.200" cy="7" r="2.200"/><circle cx="8.700" cy="12" r="2.200"/><circle cx="15.200" cy="17" r="2.200"/>',
    n_entretien: '<path d="M14.700 6.300a4.300 4.300 0 0 0-5.600 5.500L4 16.900 7.100 20l5.100-5.100a4.300 4.300 0 0 0 5.500-5.600l-2.700 2.700-2.700-.700-.700-2.700z"/>',
    n_pc: '<rect x="3.500" y="4.500" width="17" height="11.500" rx="2"/><path d="M9 20h6M12 16v4M7 11.500l2.500-2.600 2.200 2 3-3.300"/>'
  });
  const icon = n =>""")
r("(S.tab === t.id && !S.search ? 'on' : '') + '\">' + esc(t.label) + '</button>').join('');\n    const tab", "(S.tab === t.id && !S.search ? 'on' : '') + '\">' + icon('n_' + t.id) + '<span>' + esc(t.label) + '</span></button>').join('');\n    const tab")
# couleur de chaque jeu : teinte dominante de son icône (lue sur place), sinon tirée de son nom
r("  function vGames() {", """  const hues = {};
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
  function vGames() {""")
r("return '<button class=\"card hg\" data-play=\"' + i + '\"", "return '<button class=\"card hg\" style=\"--h:' + hue(g) + '\" data-play=\"' + i + '\"")
r("return '<div class=\"card game\">", "return '<div class=\"card game\" style=\"--h:' + hue(g) + '\">")
r("' + (cur[k] && cur[k].g.exe === g.exe ? ' on' : '') + '\" data-mv", "' + (cur[k] && cur[k].g.exe === g.exe ? ' on' : '') + '\" style=\"--h:' + hue(g) + '\" data-mv")
r("    const v = $('#view'), y0 = v.scrollTop, t0 = performance.now(), ms = slide", "    const v = $('#view'); v.classList.remove('fade'); const y0 = v.scrollTop, t0 = performance.now(), ms = slide")
# score de santé : le cercle se remplit et le nombre monte, une seule fois, à la fin de l'analyse
r("  function vHome() {", """  const scK = () => { const k = Math.min(1, (performance.now() - (S.scAt || -9e9)) / 900); return 1 - Math.pow(1 - k, 3); };
  function scPlay() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; S.scAt = performance.now();
    const f = () => { const b = $('.sc-n b'), c = $('.home-score .ring-fg'); if (b && c && b.dataset.v) { const v = +b.dataset.v * scK(); b.textContent = Math.round(v); c.setAttribute('stroke-dasharray', (2 * Math.PI * 52 * v / 100).toFixed(1) + ' 326.7'); } if (scK() < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }
  function vHome() {""")
r("scoreRing(sc) + '<div class=\"sc-n\"><b>' + sc + '</b>", "scoreRing(sc * scK()) + '<div class=\"sc-n\"><b data-v=\"' + sc + '\">' + Math.round(sc * scK()) + '</b>")
r("S.analyzing = false; if (S.tab === 'accueil') render();\n  }\n  /* Analyse", "S.analyzing = false; if (S.tab === 'accueil') { scPlay(); render(); }\n  }\n  /* Analyse")
# lumière douce sous le curseur : une seule écoute, au plus une fois par image
r("  addEventListener('resize', () => { if ($('#searchBox')", """  { let e = null, q = 0; document.addEventListener('pointermove', x => { e = x; if (!q) q = requestAnimationFrame(() => { q = 0; const c = e.target.closest && e.target.closest('.card, .pan, .games'); if (!c) return; const b = c.getBoundingClientRect(); c.style.setProperty('--mx', Math.round(e.clientX - b.left) + 'px'); c.style.setProperty('--my', Math.round(e.clientY - b.top) + 'px'); }); }, { passive: true }); }
  addEventListener('resize', () => { if ($('#searchBox')""")
# entrée des pages : reprise au bon moment si la page est actualisée pendant l'animation, puis retirée
r("if (anim) { v.classList.remove('fade'); void v.offsetWidth; v.classList.add('fade'); v.scrollTop = 0; }", "if (anim) { S.inAt = performance.now(); v.classList.remove('fade'); void v.offsetWidth; v.classList.add('fade'); v.scrollTop = 0; clearTimeout(S.inT); S.inT = setTimeout(() => v.classList.remove('fade'), 520); }")
r("    if (anim) { S.inAt", "    v.style.setProperty('--t', anim ? '0ms' : '-' + Math.round(performance.now() - (S.inAt || 0)) + 'ms');\n    if (anim) { S.inAt")
r("' + icon('gear') + '</button>';\n    document.body.classList.toggle('nosub'", "' + icon('gear') + '<span>Réglages</span></button>';\n    document.body.classList.toggle('nosub'")
# sens du mouvement : sous-pages à gauche / à droite, menus vers le haut / le bas, selon leur place
r("    if (anim) { S.inAt", "    if (anim) { const o = C.TABS.flatMap(t => t.subs.map(x => x.id)), a = o.indexOf(S.inSub), b = o.indexOf(S.sub), g = a < 0 || a === b ? 0 : b > a ? 1 : -1, sm = S.inTab === S.tab; v.style.setProperty('--dx', (sm ? g * 28 : 0) + 'px'); v.style.setProperty('--dy', (sm && g ? 0 : g ? g * 18 : 12) + 'px'); S.inSub = S.sub; S.inTab = S.tab; }\n    if (anim) { S.inAt")
save('/renderer/app.js', s)
save('/renderer/styles.css', load('/renderer/styles.css') + '\n' + open(sys.path[0] + '/mod.css', encoding='utf8').read())
