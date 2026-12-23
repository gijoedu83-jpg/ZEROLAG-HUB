/* Données passées dans l'adresse (#…) ; affichées en texte seulement. */
'use strict';
(function () {
  const q = new URLSearchParams(location.hash.slice(1));
  const ms = Math.max(2000, Math.min(30000, +q.get('ms') || 6000));
  document.getElementById('title').textContent = q.get('title') || '';
  document.getElementById('body').textContent = (q.get('body') || '').replace(/(\d) (?=(Go|Mo|Mb\/s|%|min|FPS)(?![\wÀ-ÿ]))/g, '$1\u00a0').replace(/ (?=[:;?!%»›])/g, '\u00a0').replace(/([«›]) /g, '$1\u00a0'); // « 1,2 Go » jamais coupé en fin de ligne
  document.getElementById('kind').textContent = q.get('kind') === 'warn' ? 'Alerte' : q.get('kind') === 'boost' ? 'Boost' : '';
  const t = document.getElementById('t'), bar = document.getElementById('bar');
  if (q.get('kind') === 'warn') t.classList.add('warn');
  // Notification avec réponse : le choix est écrit à la fin de l'adresse, l'app le lit et ferme la fenêtre
  if (q.get('ok')) {
    document.body.classList.add('ask'); for (const k of ['ok', 'no', 'x']) { const e = document.getElementById(k); if (k !== 'x') e.textContent = q.get(k); e.hidden = false; e.onclick = () => { location.hash = 'choix=' + k; }; } document.getElementById('acts').hidden = false;
  }
  const run = bar.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: ms, easing: 'linear', fill: 'forwards' });
  requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('in')));
  if (!q.get('ok')) { setTimeout(() => t.classList.remove('in'), ms - 400); setTimeout(() => window.close(), ms); return; }
  // Souris dessus : la barre s'arrête, puis il reste au moins 5 s (mêmes durées dans notes.js). Seulement si la souris bouge : posée là depuis longtemps, elle ne bloque rien.
  let held = false; const say = x => { location.hash = x; };
  t.addEventListener('mousemove', () => { if (held) return; held = true; run.pause(); say('pause'); });
  document.documentElement.addEventListener('mouseleave', () => { if (!held) return; held = false; run.currentTime = Math.min(run.currentTime, ms - 5000); run.play(); say('suite'); });
  run.onfinish = () => { t.classList.remove('in'); setTimeout(() => window.close(), 400); };
})();
