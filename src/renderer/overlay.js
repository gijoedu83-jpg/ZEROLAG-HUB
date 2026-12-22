/* Surcouche en jeu : affichage seulement (texte et courbe), données envoyées par ZeroLag chaque seconde. */
'use strict';
(function () {
  const $ = id => document.getElementById(id), ov = $('ov'), NS = 'http://www.w3.org/2000/svg';
  const el = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
  const txt = (node, parts) => { node.textContent = ''; for (const p of parts) { if (typeof p === 'string') node.appendChild(document.createTextNode(p)); else { const b = document.createElement(p[0]); if (p[1]) b.textContent = p[1]; node.appendChild(b); } } };
  const g = $('g'); const defs = el('defs', {}), lin = el('linearGradient', { id: 'k', x1: '0', x2: '1' });
  lin.appendChild(el('stop', { offset: '0', 'stop-color': '#12d2ff' })); lin.appendChild(el('stop', { offset: '1', 'stop-color': '#2cff8c' })); defs.appendChild(lin); g.appendChild(defs);
  const area = el('path', { fill: 'url(#k)', opacity: '.12' }), line = el('path', { fill: 'none', stroke: 'url(#k)', 'stroke-width': '1.3', 'vector-effect': 'non-scaling-stroke' }), dots = el('g', {});
  g.appendChild(area); g.appendChild(line); g.appendChild(dots);
  function curve(pts) {
    const n = pts.length; let d = ''; while (dots.firstChild) dots.removeChild(dots.firstChild);
    const base = pts.filter(x => x > 0).sort((a, b) => a - b)[Math.floor(n / 2)] || 16, top = Math.max(base * 3, 34); // échelle : 3 × l'image médiane
    pts.forEach((v, i) => { const x = i * 200 / (n - 1), y = v > 0 ? 30 - Math.min(29, v / top * 29) : 30; d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); if (v >= 50) dots.appendChild(el('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: '1.4', fill: '#ffb547' })); });
    line.setAttribute('d', d); area.setAttribute('d', d + 'L200 30L0 30Z');
  }
  window.zlOv.onData(d => {
    document.body.classList.toggle('b', String(d.pos || '')[0] === 'b');
    const f = d.f, big = $('fps').parentNode;
    if (f && f.fps) { big.classList.remove('na'); $('fps').textContent = f.fps; const sub = $('sub'); sub.textContent = ''; // deux lignes calées sur le haut et le bas du nombre d'images
      [['1 % bas ', String(f.low1)], ['image ', Number(f.ft).toFixed(1).replace('.', ',') + ' ms']].forEach(([l, v]) => { const d = document.createElement('div'); txt(d, [l, ['b', v]]); sub.appendChild(d); }); }
    else { big.classList.add('na'); $('fps').textContent = d.fpsWhy === 'admin' ? 'FPS : mode admin requis' : d.fpsWhy === 'none' ? 'FPS : aucune image reçue' : 'FPS en attente…';
      $('sub').textContent = ({ fichier: 'mesure : fichier non créé', vide: 'mesure : aucune donnée', entete: 'mesure : format illisible', absent: 'mesure : jeu non vu' })[d.fpsDiag] || ''; } // diagnostic sans nom de programme
    const sys = $('sys'); sys.textContent = '';
    const cell = (l, v) => { const s = document.createElement('span'); txt(s, l ? [l + ' ', ['b', v]] : [['b', v]]); sys.appendChild(s); };
    if (d.sys) { if (typeof d.cpu === 'number') cell('CPU', d.cpu + ' %'); if (typeof d.gpu === 'number') cell('GPU', d.gpu + ' %'); if (typeof d.gt === 'number') cell('', d.gt + ' °C'); }
    $('st').textContent = d.boost ? 'BOOST' : 'EN DIRECT';
    ov.classList.toggle('nog', !(f && f.pts));
    if (f && f.pts) { curve(f.pts); const lg = $('lg'); lg.textContent = f.lg ? f.lg + ' saccade' + (f.lg > 1 ? 's' : '') : 'stable'; lg.className = f.lg ? 'hot' : ''; }
  });
})();
