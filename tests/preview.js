/* Captures de l'interface (simulation navigateur) : node tests/preview.js [dossier] */
'use strict';
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'out'));
fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.resolve(__dirname, '..', 'src', 'renderer', 'index.html');
(async () => {
  const br = await chromium.launch();
  const page = await (await br.newContext({ viewport: { width: 1240, height: 860 }, deviceScaleFactor: +(process.env.DPR || 1) })).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(URL + '?fast');
  await page.evaluate(() => localStorage.clear());
  await page.goto(URL + '?fast');
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, '00-intro.png') });
  await page.waitForSelector('#intro.out', { state: 'attached', timeout: 8000 });
  await page.waitForTimeout(700);
  const shot = async n => { await page.waitForTimeout(450); await page.screenshot({ path: path.join(OUT, n + '.png') }); };
  await page.waitForTimeout(5200); await shot('00-accueil');
  await page.click('[data-act=analyze]'); await page.waitForSelector('[data-act=anDetail]', { timeout: 15000 }); await shot('00a-analyse');
  await page.click('[data-act=anDetail]'); await shot('00c-analyse-detail'); await page.click('#modal [data-i="0"]');
  await page.click('[data-hpreset=compet]'); await page.evaluate(() => document.querySelector('#view').scrollTo(0, 99999)); await shot('00b-accueil-profil');
  // double clic sur Appliquer : une seule application, une seule notification
  await page.evaluate(() => { const b = document.querySelector('[data-act=applyHomePreset]'); b.click(); b.click(); }); await page.waitForTimeout(1500);
  { const n = await page.evaluate(() => [...document.querySelectorAll('.toast, #toasts > *')].filter(x => /appliquée/.test(x.textContent)).length);
    if (n !== 1) errs.push('double clic Appliquer : ' + n + ' notifications « appliquées » au lieu de 1'); }
  await page.click('[data-tab=optim]'); await shot('01-optimisation');
  // « Rétablir Windows pour cette section » agit (clic autrefois pris pour un changement d'onglet) ; ouvrir un réglage depuis la recherche ne décale pas la fenêtre
  { const navTop = () => page.evaluate(() => Math.round(document.querySelector('#mainNav button').getBoundingClientRect().top)), y0 = await navTop();
    await page.evaluate(() => { document.querySelector('#toasts').innerHTML = ''; }); await page.click('[data-act=resetSub]'); await page.waitForTimeout(300);
    if (!/Réglages Windows prêts/.test(await page.textContent('#toasts'))) errs.push('« Rétablir Windows pour cette section » sans effet');
    await page.evaluate(() => { const b = document.querySelector('[data-act=cancelPending]'); if (b) b.click(); });
    await page.click('#searchBox'); await page.fill('#search', 'télémétrie'); await page.waitForTimeout(200); await page.click('#view .row[data-go$=":telemetry"] .row-t'); await page.waitForTimeout(500);
    const y1 = await navTop(); if (y1 !== y0) errs.push('fenêtre décalée de ' + (y1 - y0) + ' px par la recherche');
    if (!await page.evaluate(() => { const e = document.querySelector('#view .row[data-tid=telemetry], #view [data-tw=telemetry]'), v = document.querySelector('#view').getBoundingClientRect(), b = e && e.getBoundingClientRect(); return b && b.top >= v.top && b.bottom <= v.bottom; })) errs.push('réglage ouvert par la recherche hors de vue');
    await page.click('[data-tab=optim]'); await page.waitForTimeout(700);
    // sommaire : la section arrive en haut de la page, même pendant l'actualisation des mesures
    await page.click('.toc [data-go="optim:visuel"]'); await page.waitForTimeout(700); const d = await page.evaluate(() => Math.round(document.querySelector('#sec-visuel').getBoundingClientRect().top - document.querySelector('#view').getBoundingClientRect().top)); if (Math.abs(d - 14) > 2) errs.push('sommaire : section à ' + d + ' px du haut'); await shot('02-reglages-visuel'); }
  await page.click('[data-sub=services]'); await page.waitForSelector('[data-act=svcWizard]:not([disabled])', { timeout: 15000 }); await shot('03b-services');
  await page.click('[data-act=svcWizard]'); await page.waitForSelector('#modal .wz-q', { timeout: 8000 }); await shot('03c-services-question');
  await page.click('#modal [data-i="2"]'); await page.waitForTimeout(250); await page.click('#modal [data-i="3"]'); await page.waitForTimeout(250);
  while (await page.$('#modal .wz-q')) { await page.click('#modal [data-i="1"]'); await page.waitForTimeout(200); }
  await shot('03d-services-recap'); await page.click('#modal [data-i="1"]'); await page.waitForTimeout(2500); await shot('03e-services-applique');
  await page.click('[data-sub=demarrage]'); await page.waitForTimeout(600); await shot('04-demarrage');
  await page.click('[data-tab=entretien]'); await page.waitForTimeout(800); await shot('05-entretien');
  // nettoyage : « libérés » puis la nouvelle taille quelques secondes après
  { const f = () => page.evaluate(() => document.querySelector('[data-run=thumbClean]').closest('.card').querySelector('.act-f').innerText);
    await page.waitForTimeout(1500); await page.click('[data-run=thumbClean]'); await page.waitForTimeout(1200); const t1 = await f();
    await page.waitForTimeout(4500); const t2 = await f();
    if (!/libérés/.test(t1) || /libérés/.test(t2) || !/\d/.test(t2)) errs.push('nettoyage : taille non actualisée (' + t1.replace(/\n/g, ' ') + ' → ' + t2.replace(/\n/g, ' ') + ')'); }
  await page.click('[data-sub=reparation]'); await shot('06-reparation');
  await page.click('[data-tab=optim]'); await page.click('[data-sub=detectees]'); await page.waitForTimeout(1200); await shot('07-applications');
  await page.click('[data-tab=jeux]'); await page.waitForTimeout(1500); await shot('08-jeux');
  await page.click('[data-sub=boost]'); await page.waitForTimeout(600); await shot('09-boost');
  await page.click('[data-tab=pc]'); await page.waitForSelector('.mon-r:not(.wait)', { timeout: 15000 }); await shot('10-moniteur');
  // moniteur : deux clics sur une colonne = ordre inverse ; « — » toujours en bas ; noms de A à Z puis de Z à A
  { const col = n => page.evaluate(k => [...document.querySelectorAll('.mon-r')].map(r => r.children[k].innerText.trim()), n), num = a => a.filter(x => x !== '—').map(x => { const v = parseFloat(x.replace(',', '.')); return /Go/.test(x) ? v * 1024 : /Ko/.test(x) ? v / 1024 : v; });
    const mono = (a, s) => a.every((v, i) => !i || s * (v - a[i - 1]) >= 0), last = a => { const i = a.indexOf('—'); return i < 0 || a.slice(i).every(x => x === '—'); };
    for (const [k, i] of [['cpu', 1], ['ram', 2], ['vram', 3], ['gpu', 4]]) for (const s of k === 'cpu' ? [1, -1] : [-1, 1]) { await page.click('[data-msort=' + k + ']'); await page.waitForTimeout(120); const c = await col(i); if (c.length < 3 || !mono(num(c), s) || !last(c)) errs.push('moniteur : ' + k + (s > 0 ? ' croissant ' : ' décroissant ') + c.slice(0, 6).join(' | ')); }
    for (const s of [1, -1]) { await page.click('[data-msort=name]'); await page.waitForTimeout(120); const c = await page.$$eval('.mon-r .mon-n b', e => e.map(x => x.textContent)); if (c.some((v, i) => i && s * v.localeCompare(c[i - 1], 'fr', { sensitivity: 'base' }) < 0)) errs.push('moniteur : noms ' + c.slice(0, 5).join(' | ')); }
    await page.click('[data-msort=cpu]'); } await page.click('[data-tab=reglages]'); await page.click('[data-sub=historique]'); await shot('10b-historique');
  // Accueil : halo de « Boost auto » limité à trois vagues, et l'actualisation ne le relance pas
  await page.click('[data-tab=accueil]'); await page.waitForTimeout(300);
  { const n = await page.evaluate(() => document.getAnimations().filter(a => a.animationName === 'swWave').map(a => a.effect.getTiming().iterations)); if (n.length !== 1 || n[0] !== 3) errs.push('halo Boost auto : ' + JSON.stringify(n)); }
  await page.waitForTimeout(8000); if (await page.evaluate(() => document.getAnimations().some(a => a.animationName === 'swWave' && a.playState === 'running'))) errs.push('halo Boost auto toujours actif après 8 s');
  await page.click('#searchBox'); await page.waitForTimeout(300); await page.fill('#search', 'souris'); await shot('11-recherche');
  console.log(errs.length ? 'ERREURS : ' + errs.join(' | ') : 'aucune erreur de page');
  await br.close();
})();
