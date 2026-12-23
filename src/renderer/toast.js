/* Données passées dans l'adresse (#…) ; affichées en texte seulement. */
'use strict';
(function () {
  const q = new URLSearchParams(location.hash.slice(1));
  const ms = Math.max(2000, Math.min(15000, +q.get('ms') || 6000));
  document.getElementById('title').textContent = q.get('title') || '';
  document.getElementById('body').textContent = (q.get('body') || '').replace(/(\d) (?=(Go|Mo|Mb\/s|%|min|FPS)(?![\wÀ-ÿ]))/g, '$1\u00a0').replace(/ (?=[:;?!%»›])/g, '\u00a0').replace(/([«›]) /g, '$1\u00a0'); // « 1,2 Go » jamais coupé en fin de ligne
  document.getElementById('kind').textContent = q.get('kind') === 'warn' ? 'Alerte' : q.get('kind') === 'boost' ? 'Boost' : '';
  const t = document.getElementById('t'), bar = document.getElementById('bar');
  if (q.get('kind') === 'warn') t.classList.add('warn');
  bar.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: ms, easing: 'linear', fill: 'forwards' });
  requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('in')));
  setTimeout(() => t.classList.remove('in'), ms - 400);
  setTimeout(() => window.close(), ms);
})();
