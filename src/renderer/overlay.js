/* Surcouche en jeu : affichage seulement (texte et courbe), données envoyées par ZeroLag chaque seconde. */
'use strict';
(function () {
  const $ = id => document.getElementById(id), ov = $('ov'), NS = 'http://www.w3.org/2000/svg';
  const el = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
  const txt = (node, parts) => { node.textContent = ''; for (const p of parts) { if (typeof p === 'string') node.appendChild(document.createTextNode(p)); else { const b = document.createElement(p[0]); if (p[1]) b.textContent = p[1]; node.appendChild(b); } } };
  // Couleur selon la hauteur : vert = stable, orange puis rouge = saccade (écart en ms)
  const g = $('g'); const defs = el('defs', {}), lin = el('linearGradient', { id: 'k', x1: '0', x2: '0', y1: '30', y2: '1', gradientUnits: 'userSpaceOnUse' });
  [['0', '#2cff8c'], ['.2', '#2cff8c'], ['.3', '#ffc04d'], ['.55', '#ff8a4d'], ['.75', '#ff5d5d'], ['1', '#ff5d5d']].forEach(([o, c]) => lin.appendChild(el('stop', { offset: o, 'stop-color': c }))); defs.appendChild(lin); g.appendChild(defs);
  const area = el('path', { fill: 'url(#k)', opacity: '.12' }), line = el('path', { fill: 'none', stroke: 'url(#k)', 'stroke-width': '1.3', 'vector-effect': 'non-scaling-stroke' }), dots = el('g', {});
  g.appendChild(area); g.appendChild(line); g.appendChild(dots);
  function curve(pts) {
    const n = pts.length; let d = ''; while (dots.firstChild) dots.removeChild(dots.firstChild);
    const top = 25; // stabilité : écart en ms entre l'image la plus longue et la moyenne ; échelle fixe, plat = stable
    pts.forEach((v, i) => { const x = i * 200 / (n - 1), y = 29.3 - Math.min(28.3, v / top * 28.3); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); if (v >= 30) dots.appendChild(el('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: '1.4', fill: '#ffb547' })); });
    line.setAttribute('d', d); area.setAttribute('d', d + 'L200 30L0 30Z');
  }
  function fpsText(f) {
    $('fps').parentNode.classList.remove('na'); $('fps').textContent = f.fps; const sub = $('sub'); sub.textContent = ''; // deux lignes calées sur le haut et le bas du nombre d'images
    [['1 % bas ', String(f.low1)], ['image ', Number(f.ft).toFixed(1).replace('.', ',') + ' ms']].forEach(([l, v]) => { const d = document.createElement('div'); txt(d, [l, ['b', v]]); sub.appendChild(d); });
  }
  window.zlOv.onData(d => {
    if (d.fast) { if (d.f && d.f.fps) { fpsText(d.f); if (d.f.jit) curve(d.f.jit); } return; } // rafraîchissement rapide : FPS et courbe
    document.body.classList.toggle('b', String(d.pos || '')[0] === 'b');
    const f = d.f, big = $('fps').parentNode;
    if (f && f.fps) fpsText(f);
    else { big.classList.add('na'); $('fps').textContent = d.fpsWhy === 'admin' ? 'FPS : mode admin requis' : d.fpsWhy === 'none' ? 'FPS : aucune image reçue' : 'FPS en attente…';
      $('sub').textContent = ({ fichier: 'mesure : fichier non créé', vide: 'mesure : aucune donnée', entete: 'mesure : format illisible', absent: 'mesure : jeu non vu' })[d.fpsDiag] || ''; } // diagnostic sans nom de programme
    const sys = $('sys'); sys.textContent = '';
    const cell = (l, v) => { const s = document.createElement('span'); txt(s, l ? [l + ' ', ['b', v]] : [['b', v]]); sys.appendChild(s); };
    if (d.sys) { if (typeof d.cpu === 'number') cell('CPU', d.cpu + ' %'); if (typeof d.gpu === 'number') cell('GPU', d.gpu + ' %'); if (typeof d.gt === 'number') cell('', d.gt + ' °C'); }
    $('st').textContent = d.boost ? 'BOOST' : 'EN DIRECT';
    ov.classList.toggle('nog', !(f && f.jit));
    if (f && f.jit) { curve(f.jit); const lg = $('lg'); lg.textContent = f.lg ? f.lg + ' saccade' + (f.lg > 1 ? 's' : '') : 'stable'; lg.className = f.lg ? 'hot' : ''; }
  });
})();
