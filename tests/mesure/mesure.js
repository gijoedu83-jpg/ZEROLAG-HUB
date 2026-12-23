/* Mesure sur vrai Windows (branche de travail seulement) : que gagne un jeu quand les programmes de fond passent après lui ? */
'use strict';
const { spawn, execFileSync } = require('child_process'), os = require('os'), X = process.argv[2], run = (...a) => execFileSync(X, a.map(String)).toString().trim(), wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const cal = run('cal', 1, 1, 1), N = os.cpus().length; console.log('cœurs : ' + N + ' · ' + os.cpus()[0].model + ' · ' + os.release() + ' · calcul/ms ' + cal);
  const jeu = () => new Promise(r => { let o = ''; const c = spawn(X, ['jeu', '4', '5', cal]); c.stdout.on('data', d => { o += d; }); c.on('close', () => r(JSON.parse(o))); });
  const L = { 'sans fond': null, 'fond léger (1 fil à 30 %)': [1, 30], 'fond moyen (moitié des cœurs)': [N / 2, 100], 'fond lourd (tous les cœurs)': [N, 100] }, P = { normale: 0, 'inférieure à la normale': 10, basse: 19 };
  for (const l in L) for (const p in L[l] ? P : { '-': 0 }) { const res = []; for (let i = 0; i < 2; i++) { let b = null; if (L[l]) { b = spawn(X, ['fond', ...L[l], 60].map(String)); os.setPriority(b.pid, P[p]); await wait(300); } res.push(await jeu()); if (b) b.kill(); await wait(200); } console.log(l.padEnd(32) + p.padEnd(26) + res.map(r => JSON.stringify(r)).join('  ')); }
})();
