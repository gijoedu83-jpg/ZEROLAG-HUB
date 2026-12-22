/* Surcouche en jeu : affichage seulement (texte et courbe), données envoyées par ZeroLag chaque seconde. */
'use strict';
(function () {
  const $ = id => document.getElementById(id), ov = $('ov'), NS = 'http://www.w3.org/2000/svg';
  const el = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
  const txt = (node, parts) => { node.textContent = ''; for (const p of parts) { if (typeof p === 'string') node.appendChild(document.createTextNode(p)); else { const b = document.createElement(p[0]); if (p[1]) b.textContent = p[1]; node.appendChild(b); } } };
  // Courbe des durées d'image : ligne bleu-vert ; au-dessus du seuil de saccade, en rouge (pic)
  const g = $('g'); const defs = el('defs', {}), lin = el('linearGradient', { id: 'k', x1: '0', x2: '1' });
  lin.appendChild(el('stop', { offset: '0', 'stop-color': '#12d2ff' })); lin.appendChild(el('stop', { offset: '1', 'stop-color': '#2cff8c' })); defs.appendChild(lin);
  const clip = el('clipPath', { id: 'hi' }), clipR = el('rect', { x: '0', y: '0', width: '200', height: '0' }); clip.appendChild(clipR); defs.appendChild(clip); g.appendChild(defs);
  const area = el('path', { fill: 'url(#k)', opacity: '.12' }), line = el('path', { fill: 'none', stroke: 'url(#k)', 'stroke-width': '1.3', 'vector-effect': 'non-scaling-stroke' });
  const hiA = el('path', { fill: '#ff5d5d', opacity: '.3', 'clip-path': 'url(#hi)' }), hiL = el('path', { fill: 'none', stroke: '#ff5d5d', 'stroke-width': '1.6', 'vector-effect': 'non-scaling-stroke', 'clip-path': 'url(#hi)' });
  [area, line, hiA, hiL].forEach(x => g.appendChild(x));
  function curve(pts, thr) {
    const n = pts.length; let d = '';
    const top = Math.min(100, Math.max(46, Math.max(...pts) * 1.1)), Y = v => 29.5 - Math.min(29, Math.max(0, v) / top * 29); // échelle : 1,1 × la plus longue, entre 46 et 100 ms
    pts.forEach((v, i) => { d += (i ? 'L' : 'M') + (i * 200 / (n - 1)).toFixed(1) + ' ' + Y(v).toFixed(1); });
    line.setAttribute('d', d); area.setAttribute('d', d + 'L200 30L0 30Z');
    const yt = Y(thr || 30); clipR.setAttribute('height', yt.toFixed(1)); hiL.setAttribute('d', d); hiA.setAttribute('d', d + 'L200 ' + yt.toFixed(1) + 'L0 ' + yt.toFixed(1) + 'Z');
  }
  function fpsText(f) {
    $('fps').parentNode.classList.remove('na'); $('fps').textContent = f.fps; const sub = $('sub'); sub.textContent = ''; // deux lignes calées sur le haut et le bas du nombre d'images
    const d = document.createElement('div'); txt(d, ['1% low ', ['b', f.low1 ? String(f.low1) : '–']]); sub.appendChild(d);
    txt($('ft'), ['image ', ['b', Number(f.ft).toFixed(1).replace('.', ',') + ' ms']]); // durée d'image : ligne du bas, sous la courbe
  }
  window.zlOv.onData(d => {
    if (d.fast) { if (d.f && d.f.fps) { fpsText(d.f); if (d.f.g) curve(d.f.g, d.f.thr); } return; } // rafraîchissement rapide : FPS et courbe
    document.body.classList.toggle('b', String(d.pos || '')[0] === 'b');
    { const op = d.op >= 0 && d.op <= 1 ? +d.op : 0.75; ov.style.background = op < 0.01 ? 'transparent' : 'linear-gradient(170deg, rgba(20, 29, 40, ' + op + '), rgba(8, 12, 18, ' + op + '))';  ov.classList.toggle('clear', op < 0.3); } // opacité du fond (réglage)
    const f = d.f, big = $('fps').parentNode;
    if (f && f.fps) fpsText(f);
    else { big.classList.add('na'); $('fps').textContent = d.fpsWhy === 'admin' ? 'FPS : mode admin requis' : d.fpsWhy === 'none' ? 'FPS : aucune image reçue' : 'FPS en attente…';
      $('sub').textContent = ({ fichier: 'mesure : fichier non créé', vide: 'mesure : aucune donnée', entete: 'mesure : format illisible', absent: 'mesure : jeu non vu' })[d.fpsDiag] || ''; } // diagnostic sans nom de programme
    const sys = $('sys'); sys.textContent = '';
    const cell = (l, v) => { const s = document.createElement('span'); txt(s, l ? [l + ' ', ['b', v]] : [['b', v]]); sys.appendChild(s); };
    if (d.sys) { if (typeof d.cpu === 'number') cell('CPU', d.cpu + ' %'); if (typeof d.gpu === 'number') cell('GPU', d.gpu + ' %'); if (typeof d.gt === 'number') cell('', d.gt + ' °C'); }
    $('st').textContent = d.boost ? 'BOOST' : 'EN DIRECT'; $('st').className = d.boost ? 'on' : '';
    ov.classList.toggle('nog', !(f && f.g));
    if (f && f.g) { curve(f.g, f.thr); const lg = $('lg'); lg.textContent = f.lg ? f.lg + ' saccade' + (f.lg > 1 ? 's' : '') : 'stable'; lg.className = f.lg ? 'hot' : ''; }
  });
})();
