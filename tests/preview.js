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
  { await page.evaluate(() => { document.querySelector('#toasts').innerHTML = ''; }); await page.click('[data-act=resetSub]'); await page.waitForTimeout(300);
    if (!/Réglages Windows prêts/.test(await page.textContent('#toasts'))) errs.push('« Rétablir Windows pour cette section » sans effet');
    await page.evaluate(() => { const b = document.querySelector('[data-act=cancelPending]'); if (b) b.click(); });
    await page.click('#searchBox'); await page.fill('#search', 'télémétrie'); await page.waitForTimeout(200); await page.click('#view .row[data-go$=":telemetry"] .row-t'); await page.waitForTimeout(500);
    const y = await page.evaluate(() => Math.round(document.querySelector('.top').getBoundingClientRect().top)); if (y) errs.push('fenêtre décalée de ' + y + ' px par la recherche');
    await page.click('[data-tab=optim]'); }
  await page.click('[data-sub=alim]'); await shot('03-alimentation');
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
  await page.click('[data-tab=apps]'); await page.waitForTimeout(1200); await shot('07-applications');
  await page.click('[data-sub=jeux]'); await page.waitForTimeout(1500); await shot('08-jeux');
  await page.click('[data-tab=boost]'); await page.waitForTimeout(600); await shot('09-boost');
  await page.click('[data-tab=systeme]'); await shot('10-systeme');
  await page.click('#searchBox'); await page.waitForTimeout(300); await page.fill('#search', 'souris'); await shot('11-recherche');
  console.log(errs.length ? 'ERREURS : ' + errs.join(' | ') : 'aucune erreur de page');
  await br.close();
})();
