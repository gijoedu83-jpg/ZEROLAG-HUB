// Taille et place de la fenêtre : la fonction du prototype, avec des écrans simulés
const s = require('fs').readFileSync(__dirname + '/src/main/main.js', 'utf8'), f = s.slice(s.indexOf('function winBox()'), s.indexOf('function keepBox'));
const D = { p: { workArea: { x: 0, y: 0, width: 2560, height: 1392 } }, s: { workArea: { x: 0, y: 0, width: 1280, height: 672 } }, m: { workArea: { x: 0, y: 0, width: 1366, height: 728 } } };
const run = (m, d) => new Function('backend', 'require', f + 'return winBox();')({ store: { get: () => m } }, () => ({ screen: { getPrimaryDisplay: () => d, getDisplayMatching: () => d } }));
const T = [['1er lancement, grand écran', null, D.p, '1240x860'], ['1er lancement, 1080p à 150 %', null, D.s, '1240x672'], ['1er lancement, 1366 × 768', null, D.m, '1240x728'],
 ['taille gardée', { x: 100, y: 50, width: 1500, height: 900 }, D.p, '1500x900@100,50'], ['écran débranché', { x: 3000, y: 200, width: 1240, height: 860 }, D.p, '1240x860@1320,200'], ['écran devenu petit', { x: 900, y: 500, width: 1500, height: 900 }, D.s, '1280x672@0,0'], ['valeurs abîmées', { x: null, width: 'a' }, D.p, '1240x860']];
let ko = 0; for (const [n, m, d, w] of T) { const r = run(m, d), g = r.width + 'x' + r.height + (r.x === undefined ? '' : '@' + r.x + ',' + r.y); if (g !== w) ko++; console.log(g === w ? 'ok ' : 'KO ', n, g); } console.log(ko, 'échec(s)');
