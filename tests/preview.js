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
  // Clic long : l'app se redessine entre l'appui et le relâchement, le clic doit compter quand même (boutons jamais recréés)
  const partClic = (async () => {
    const p = await (await br.newContext({ viewport: { width: 1240, height: 860 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL + '?fast&nointro&admin=1'); await p.waitForTimeout(1500);
    for (const [n, sel, chk] of [['onglet', '#mainNav [data-tab=jeux]', () => document.body.dataset.tab === 'jeux'], ['sous-menu', '#subNav [data-sub=boost]', () => document.querySelector('#subNav .on').dataset.sub === 'boost'], ['Réglages', '#topRight [data-tab=reglages]', () => document.body.dataset.tab === 'reglages']]) {
      const b = await p.locator(sel).boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(600); await p.mouse.up(); await p.waitForTimeout(250);
      if (!await p.evaluate(chk)) errs.push('clic perdu pendant un rafraîchissement : ' + n);
    }
  })();
  // Intro : à la fin de l'animation, seul le logo complet est affiché ; app prête, l'intro s'ouvre puis disparaît de la page. Animation coupée : logo complet tout de suite.
  const partIntro = Promise.all([0, 1].map(async still => {
    const p = await (await br.newContext({ viewport: { width: 1240, height: 860 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL); if (still) await p.evaluate(() => document.getElementById('intro').classList.add('still'));
    await p.waitForTimeout(still ? 150 : 1900);
    const o = await p.evaluate(() => { const f = s => getComputedStyle(document.querySelector('#intro ' + s)).opacity; return [f('.in-logo'), f('.in-half.l'), f('.in-half.r'), f('.in-name'), f('.intro-msg'), document.querySelectorAll('#intro.out').length].join(); });
    if (o !== '1,0,0,0,1,0') errs.push('intro' + (still ? ' sans animation' : '') + ' : ' + o);
    if (!still) { await p.waitForFunction(() => !document.getElementById('intro'), null, { timeout: 9000 }).catch(() => errs.push('intro toujours présente')); if (!await p.evaluate(() => document.querySelector('#mainNav .on'))) errs.push('app absente après l’intro'); }
  }));
  // Relance en administrateur (?reload) : l'intro est la première image, l'Accueil n'est jamais visible avant sa fin
  const partRelance = (async () => {
    const p = await (await br.newContext({ viewport: { width: 1240, height: 860 } })).newPage(); p.on('pageerror', e => errs.push(e.message)); await p.addInitScript(() => { window.vu = []; const f = () => { const i = document.getElementById('intro'), v = !document.body ? '' : i && !i.classList.contains('out') ? 'intro' : 'app'; if (v && vu[vu.length - 1] !== v) vu.push(v); requestAnimationFrame(f); }; requestAnimationFrame(f); });
    await p.goto(URL + '?reload'); await p.waitForFunction(() => document.documentElement.dataset.ready === '1' && vu.length > 1, null, { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(400); const v = await p.evaluate(() => vu.join()); if (v !== 'intro,app') errs.push('relance : images vues ' + v); await p.close();
  })();
  // Clavier : la fenêtre prend la main, Échap la rend au même bouton ; un interrupteur garde la sélection ; tous les interrupteurs ont un nom
  const partClavier = (async () => {
    const p = await (await br.newContext({ viewport: { width: 1240, height: 860 } })).newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL + '?fast&nointro&admin=1&wifi'); await p.waitForTimeout(1400);
    const go = async g => { await p.evaluate(g => { const b = document.createElement('button'); b.dataset.go = g; document.body.append(b); b.click(); b.remove(); }, g); await p.waitForTimeout(600); }, on = s => p.evaluate(s => !!document.activeElement && document.activeElement.matches(s), s);
    try {
      await go('jeux:jeux'); await p.focus('.games [data-act=addGameProc], [data-act=addGameProc]'); await p.keyboard.press('Enter'); await p.waitForSelector('#modal .dlg'); if (!await on('.dlg')) errs.push('clavier : fenêtre ouverte sans la sélection'); for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(() => document.querySelector('#app').contains(document.activeElement))) { errs.push('clavier : la sélection passe derrière la fenêtre'); break; } }
      await p.keyboard.press('Escape'); await p.waitForTimeout(200); if (!await on('[data-act=addGameProc]')) errs.push('clavier : bouton de départ perdu après Échap');
      await go('optim:windows'); await p.focus('[data-tw=mouseAccel]'); await p.keyboard.press('Space'); await p.waitForTimeout(400); if (!await on('[data-tw=mouseAccel].on')) errs.push('clavier : interrupteur perdu après Espace');
      for (const g of ['accueil:accueil', 'jeux:jeux', 'jeux:boost', 'jeux:surcouche', 'jeux:rapports', 'optim:windows', 'optim:reseau', 'optim:demarrage', 'optim:detectees', 'optim:services', 'entretien:pilotes', 'pc:moniteur', 'reglages:reglages']) { await go(g); const n = await p.evaluate(() => [...document.querySelectorAll('.sw')].filter(b => !(b.getAttribute('aria-label') || b.title) || b.getAttribute('aria-checked') !== String(b.classList.contains('on'))).length); if (n) errs.push('interrupteurs sans nom ou état : ' + g + ' ' + n);
        const dbl = await p.evaluate(() => [...document.querySelectorAll('.btn')].filter(b => { const o = b.className; b.classList.add('busy'); const k = b.getAnimations({ subtree: true }).filter(a => a.effect.getTiming().iterations === Infinity).length; b.className = o; return k !== 1; }).map(b => b.textContent.trim()).slice(0, 4)); if (dbl.length) errs.push('bouton en attente, un seul rond qui tourne : ' + g + ' ' + dbl); }
    } catch (e) { errs.push('clavier : ' + e.message.split('\n')[0]); } await p.close();
  })();
  // Recherche : utilisable de nouveau juste après un choix, sur toute page et toute largeur ; un clic en haut de la fenêtre ferme les propositions (zone de déplacement retirée pendant ce temps)
  const partRecherche = Promise.all([1000, 1240, 1500].map(async W => {
    const p = await (await br.newContext({ viewport: { width: W, height: 860 } })).newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL + '?fast&nointro&admin=1'); await p.waitForTimeout(1500);
    const er = m => errs.push('recherche (' + W + ') : ' + m), vu = () => p.waitForSelector('#wish', { timeout: 1500 }).then(() => true, () => false), parti = () => p.waitForFunction(() => !document.querySelector('#wish') && !document.querySelector('#searchBox.open'), null, { timeout: 1500 }).then(() => true, () => false);
    const vide = c => p.evaluate(c => { const b = document.querySelector('#searchBox').getBoundingClientRect(), n = [...document.querySelectorAll('#subNav button')].pop(), g = n ? n.getBoundingClientRect().right : 100, d = document.querySelector('[data-win]').getBoundingClientRect().left; return c ? [(b.right + d) / 2, 26] : [(g + b.left) / 2, 26]; }, c);
    try {
      for (const g of ['entretien:reparation', 'optim:reseau', 'optim:demarrage', 'optim:reseau']) { await p.click('#searchBox'); if (!await vu()) { er('ne se rouvre pas avant ' + g); break; } await p.click('#wish [data-go="' + g + '"]'); if (!await parti()) er('propositions encore ouvertes après ' + g); }
      for (const c of [0, 1]) { await p.click('#searchBox'); if (!await vu()) er('ne se rouvre pas'); const z = await p.evaluate(() => [getComputedStyle(document.querySelector('.tb-drag')).display, getComputedStyle(document.querySelector('.winbar')).webkitAppRegion].join()); if (z !== 'none,no-drag') er('zone de déplacement encore là : ' + z); await p.mouse.click(...await vide(c)); if (!await parti()) er('clic en haut à ' + (c ? 'droite' : 'gauche') + ' sans effet'); }
      if (await p.evaluate(() => getComputedStyle(document.querySelector('.tb-drag')).display) === 'none') er('fenêtre impossible à déplacer ensuite');
      await p.keyboard.press('Control+f'); if (!await vu()) er('Ctrl+F sans effet'); await p.keyboard.press('Tab'); await p.waitForTimeout(300); if (!await p.evaluate(() => !!document.activeElement.closest('#wish'))) er('propositions hors d’atteinte au clavier'); await p.keyboard.press('Escape'); if (!await parti()) er('Échap sans effet');
      await p.click('#searchBox'); await p.keyboard.type('souris'); await p.waitForTimeout(200); await p.click('#view [data-go]'); if (!await parti()) er('résultat choisi, champ encore ouvert'); await p.click('#searchBox'); if (!await vu()) er('ne se rouvre pas après un résultat');
    } catch (e) { er(e.message.split('\n')[0]); } await p.close();
  }));
  // Nettoyage : sélection d'origine, refus de Windows Update affiché partout, corbeille signalée mais jamais vidée d'office
  // Connexion : conseils, réglages de la carte appliqués après confirmation, puis rendus ; corrections ; recherche
  const partNet = Promise.all([['wifi&admin=1&tcp', async (p, go) => {
    const txt = () => p.innerText('.net-c'), has = async (re, m) => { try { await p.waitForFunction(r => new RegExp(r).test((document.querySelector('.net-c') || {}).textContent), re, { timeout: 6000 }); } catch (e) { errs.push('connexion : ' + m + ' : ' + (await txt()).slice(0, 200)); } };
    await go('optim:reseau'); await has('2,4.GHz', 'mesure absente'); if ((await p.$$('#sec-reseau .row')).length !== 5 || await p.$('#row-nicEee')) errs.push('connexion : réglages du câble affichés en Wi-Fi'); await p.waitForTimeout(500); await p.screenshot({ path: path.join(OUT, '12-connexion-wifi.png') });
    await p.click('[data-run=netTcp]'); await p.waitForTimeout(3500); if (/Débit bridé/.test(await txt())) errs.push('connexion : débit non corrigé');
    await p.click('[data-nettw=wifiBand]'); await p.click('[data-nettw=wifiPower]'); await has('En attente', 'réglage non préparé'); await p.click('#cta'); await p.waitForSelector('#modal .dlg'); if (!/quelques secondes/.test(await p.innerText('#modal'))) errs.push('connexion : coupure non annoncée'); await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, '12b-coupure.png') }); await p.click('#modal .btn.pri'); await has('5.GHz', 'bande 5 GHz non appliquée');
    if (!(await p.$('#row-wifiBand .sw.on')) || !(await p.$('#row-wifiPower .sw.on')) || await p.$('#row-wifiRoam .sw.on')) errs.push('connexion : interrupteurs faux après application'); await has('Rien à corriger', 'conseils encore là après correction');
    await p.click('[data-act=resetSub][data-sub=reseau]'); await p.click('#cta'); await p.waitForSelector('#modal .dlg'); await p.click('#modal .btn.pri'); await has('2,4.GHz', 'réglages non rendus');
    await p.fill('#search', 'ping'); await p.waitForTimeout(400); if (!/Connexion : Wi-Fi et Ethernet/.test((await p.innerText('#view')).replace(/\u00a0/g, ' ')) || /Prise Ethernet/.test(await p.innerText('#view'))) errs.push('connexion : recherche'); await p.fill('#search', '');
    await go('jeux:boost'); await p.waitForSelector('[data-bcfg=net]'); if (!(await p.$('[data-bcfg=net].on'))) errs.push('Boost : priorité réseau coupée d’origine'); }],
  ['goodnet', async (p, go) => { await go('optim:reseau'); await p.waitForSelector('.net-i.good'); if (await p.$('#row-wifiBand') || !(await p.$('#row-nicEee .sw.on'))) errs.push('connexion : réglages du Wi-Fi affichés au câble'); await p.setViewportSize({ width: 1000, height: 600 }); await p.waitForTimeout(400); if (await p.evaluate(() => document.querySelector('#view').scrollWidth > document.querySelector('#view').clientWidth)) errs.push('connexion : débordement en petite fenêtre'); await p.screenshot({ path: path.join(OUT, '12c-connexion-cable.png') }); }]].map(async ([q, f]) => {
    const p = await (await br.newContext({ viewport: { width: 1240, height: 860 } })).newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL + '?fast&nointro&' + q); await p.waitForTimeout(1500);
    try { await f(p, g => p.evaluate(g => { const b = document.createElement('button'); b.dataset.go = g; document.body.append(b); b.click(); b.remove(); }, g)); } catch (e) { errs.push('connexion (' + q + ') : ' + e.message.split('\n')[0]); }
  }));
  const part3 = (async () => {
    const page = await (await br.newContext({ viewport: { width: 1240, height: 860 }, deviceScaleFactor: +(process.env.DPR || 1) })).newPage();
    page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    const go = async g => { await page.evaluate(g => { const b = document.createElement('button'); b.dataset.go = g; document.body.append(b); b.click(); b.remove(); }, g); await page.waitForTimeout(900); };
    await page.goto(URL + '?fast&nointro&admin=1&hold=reboot&winold'); await page.waitForTimeout(1200); await go('entretien:nettoyage'); await page.waitForTimeout(900);
    const on = await page.evaluate(() => [...document.querySelectorAll('.incl.on')].map(b => b.dataset.ckclean).join()); if (on !== 'tempClean,pkgClean,wuClean,werClean') errs.push('nettoyage d’origine : ' + on);
    const card = id => page.evaluate(i => document.querySelector('[data-run=' + i + ']').closest('.card').innerText, id);
    if (!/redémarrez d’abord/.test(await card('wuClean'))) errs.push('Windows Update : attente du redémarrage non affichée'); if (!/Installations précédentes/.test(await card('cleanmgr'))) errs.push('ancien Windows non signalé');
    await page.screenshot({ path: path.join(OUT, '05b-nettoyage-attente.png') });
    await page.click('[data-act=cleanAll]'); await page.waitForFunction(() => /libérés/.test(document.querySelector('#toasts').textContent), null, { timeout: 9000 }); const t = await page.textContent('#toasts');
    if (!/Windows Update ignoré/.test(t)) errs.push('nettoyage groupé : refus non signalé (' + t + ')'); if (!/640/.test(await card('recycleClean'))) errs.push('corbeille vidée sans être cochée');
    // Accueil : la question est reposée si la sélection d'origine a changé, puis plus jamais
    await go('accueil:accueil'); await page.click('[data-act=homeClean]'); await page.waitForSelector('#modal .cl-list', { timeout: 4000 }); const l = await page.innerText('#modal .cl-list'); if (!/Installateurs de pilotes/.test(l) || /Corbeille|Navigateurs/.test(l)) errs.push('question du nettoyage : ' + l);
    await page.click('#modal [data-i="1"]'); await page.waitForTimeout(1500); await page.click('[data-act=homeClean]'); await page.waitForTimeout(500); if (await page.$('#modal .cl-list')) errs.push('question du nettoyage répétée');
    // Jeux : ajout d'un jeu ouvert (protégé grisé, lanceurs absents), doublon, refus, fichier disparu, retrait
    { await page.evaluate(() => { document.querySelector('#toasts').innerHTML = ''; }); await go('jeux:jeux'); await page.waitForTimeout(700); const names = () => page.$$eval('.games .game h4', e => e.map(x => x.textContent.trim())), toast = async re => { await page.waitForFunction(r => new RegExp(r).test(document.querySelector('#toasts').textContent), re, { timeout: 5000 }); await page.evaluate(() => { document.querySelector('#toasts').innerHTML = ''; }); };
      await page.click('[data-act=addGameProc]'); await page.waitForSelector('#modal .proc'); const pr = await page.$$eval('#modal .proc', e => e.map(x => x.className + '|' + x.querySelector('b').textContent)); if (pr[0] !== 'proc|ELDEN RING' || !pr.includes('proc off|VALORANT-Win64-Shipping.exe') || /Claude|Chrome|Fortnite/.test(pr.join())) errs.push('jeux ouverts : ' + pr);
      await page.waitForTimeout(400); await page.screenshot({ path: path.join(OUT, '08b-jeu-ouvert.png') }); await page.click('#modal .btn.pri'); await toast('ELDEN RING ajouté'); if (!(await names()).includes('ELDEN RING')) errs.push('jeu ouvert non ajouté');
      await page.click('[data-act=addGame]'); await toast('VALORANT ajouté'); await page.click('[data-act=addGame]'); await toast('Déjà dans la liste'); if ((await names()).filter(n => n === 'VALORANT').length !== 1) errs.push('jeu en double');
      await page.evaluate(() => [...document.querySelectorAll('.game')].find(g => /VALORANT/.test(g.textContent)).querySelector('[data-rmgame]').click()); await toast('Jeu retiré'); if ((await names()).includes('VALORANT')) errs.push('jeu non retiré');
      // Masquer puis réafficher, renommer puis nom d'origine
      const act = (n, sel) => page.evaluate(([n, sel]) => [...document.querySelectorAll('.game')].find(g => g.textContent.includes(n)).querySelector(sel).click(), [n, sel]); await act('Fortnite', '[data-rmgame]'); await toast('Jeu masqué'); if ((await names()).includes('Fortnite') || !/1 jeu masqué/.test(await page.innerText('.g-hid'))) errs.push('jeu non masqué'); await page.waitForTimeout(300); await page.screenshot({ path: path.join(OUT, '08d-jeu-masque.png'), fullPage: true });
      await page.click('[data-act=hiddenGames]'); await page.waitForSelector('#modal button.proc'); await page.waitForTimeout(400); await page.screenshot({ path: path.join(OUT, '08e-jeux-masques.png') }); await page.click('#modal button.proc'); await toast('Jeu réaffiché'); if (!(await names()).includes('Fortnite') || await page.$('.g-hid')) errs.push('jeu non réaffiché');
      await act('Fortnite', '[data-rngame]'); await page.waitForSelector('#gName'); await page.waitForTimeout(400); await page.screenshot({ path: path.join(OUT, '08f-renommer.png') }); await page.keyboard.type('Mon Fortnite'); await page.keyboard.press('Enter'); await toast('Jeu renommé'); if (!(await names()).includes('Mon Fortnite')) errs.push('jeu non renommé'); await act('Mon Fortnite', '[data-rngame]'); await page.click('#modal [data-i="1"]'); await toast('Jeu renommé'); if (!(await names()).includes('Fortnite')) errs.push('nom d’origine non remis');
      for (const [f, re] of [['C:\\Program Files (x86)\\Steam\\steam.exe', 'n’est pas un jeu'], ['D:\\perdu.exe', 'perdu ajouté']]) { await page.goto(URL + '?fast&nointro&admin=1&file=' + encodeURIComponent(f)); await page.waitForTimeout(1200); await go('jeux:jeux'); await page.waitForTimeout(500); await page.click('[data-act=addGame]'); await toast(re); }
      if (!/Introuvable/.test(await page.evaluate(() => (document.querySelector('.path.gone') || {}).innerText || ''))) errs.push('fichier disparu non signalé'); await page.screenshot({ path: path.join(OUT, '08c-jeu-introuvable.png'), fullPage: true });
      // interrupteur : posé sur le vrai programme de Fortnite, pas sur son lanceur
      await page.evaluate(() => [...document.querySelectorAll('.game')].find(g => /Fortnite/.test(g.textContent)).querySelector('[data-k=fso]').click()); await page.waitForTimeout(600); if (!await page.evaluate(() => [...document.querySelectorAll('.game')].find(g => /Fortnite/.test(g.textContent)).querySelector('[data-k=fso]').classList.contains('on'))) errs.push('réglage de Fortnite non appliqué'); }
    await page.context().close();
  })().catch(e => errs.push('nettoyage : ' + e.message));
  /* Deuxième moitié, en même temps que la première dans une fenêtre à part (données séparées). */
  const part2 = (async () => {
    const page = await (await br.newContext({ viewport: { width: 1240, height: 860 }, deviceScaleFactor: +(process.env.DPR || 1) })).newPage();
    page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    const shot = async n => { await page.waitForTimeout(450); await page.screenshot({ path: path.join(OUT, n + '.png') }); };
    await page.goto(URL + '?fast&nointro'); await page.waitForTimeout(1200);
  // Services déjà à l'arrêt : repliés, puis tous affichés à la demande ; pages Démarrage et Applications allégées ; guide des surcouches sur la page du compteur
  const go = async (g, ms) => { await page.evaluate(g => { const b = document.createElement('button'); b.dataset.go = g; document.body.append(b); b.click(); b.remove(); }, g); await page.waitForTimeout(ms || 900); };
  const nb = s => page.evaluate(s => document.querySelectorAll(s).length, s), txt = () => page.evaluate(() => document.querySelector('#view').innerText);
  await go('optim:services', 1500); { const a = await nb('#view .row[id^=row-svc_]'); await page.click('[data-act=svcAll]'); await page.waitForTimeout(300); const b = await nb('#view .row[id^=row-svc_]'); if (!(a > 0 && b > a + 8)) errs.push('services repliés : ' + a + ' puis ' + b); if (/Xbox/.test(await txt())) errs.push('services Xbox encore affichés'); await page.click('[data-act=svcAll]'); }
  await go('optim:demarrage'); { const c = await page.$$eval('.st-row .cmd', e => e.map(x => [x.textContent, x.title])); if (c.some(x => /[\\/]/.test(x[0]) || !x[0]) || !c.some(x => /steam\.exe" -silent/.test(x[1]))) errs.push('démarrage : ' + JSON.stringify(c.slice(0, 3))); }
  await go('optim:detectees', 1500); if (await nb('.un-r') < 15) errs.push('liste des applications vide'); await page.click('[data-untab=jeu]'); await page.waitForTimeout(200); await page.click('[data-atips]'); await page.waitForTimeout(200); if (!await nb('#modal .tips-l li')) errs.push('conseils des applications vides'); await page.click('#modal [data-i="0"]');
  await go('jeux:surcouche', 1300); if (!/Autres surcouches/.test(await txt()) || await nb('.ov-oth .badge') < 2) errs.push('guide des surcouches absent'); await go('pc:moniteur', 1500); if (/Autres surcouches|Surcouches en jeu/.test(await txt())) errs.push('guide des surcouches encore dans le Moniteur');
  { const st = () => page.evaluate(() => { const s = document.querySelector('#status'); return s.className + ' | ' + s.innerText.replace(/\n+/g, ' | '); }); // barre du bas : suit le Boost auto dès le clic
    await go('jeux:boost'); const a = await st(); await page.click('#view [data-set=autoBoost]'); await page.waitForTimeout(300); const b = await st(); await page.click('#view [data-set=autoBoost]'); await page.waitForTimeout(300); const c = await st();
    if (a === b || a !== c || ![a, b].some(x => /status on \| Boost auto activé \| \d+ jeux surveillés · compteur FPS/.test(x)) || ![a, b].some(x => /status off \| Boost auto désactivé \| Appuyez/.test(x))) errs.push('barre du bas : ' + [a, b, c].join(' / ')); }
  await go('pc:infos', 1200); await page.click('[data-act=copySys]'); await page.waitForTimeout(200);
  { const c = await page.evaluate(() => [window.__copied, window.__copiedHtml]), q = c[0].split('\n').filter(l => l.startsWith('> ')); // Reddit colle tout en un bloc sans les deux espaces de fin de ligne
    if (q.length < 10 || q.slice(0, -1).some(l => !l.endsWith('  ')) || /-#/.test(c[0]) || !/2 To/.test(c[0]) || (c[1].match(/<br>/g) || []).length !== q.length - 1) errs.push('copier ma configuration : ' + JSON.stringify(c)); }
  await go('jeux:boost', 1500); { const rows = () => page.evaluate(() => [...document.querySelectorAll('#view .pan [data-bcfg]')].map(b => b.dataset.bcfg + (b.classList.contains('on') ? '+' : '-')).join(' ')), a = await rows(); // options du Boost, valeurs par défaut
    if (a !== 'plan+ pauseUpdate+ sync+ back+ net+ awake+ memCheck+ report- relaunch+') errs.push('options du Boost : ' + a);
    await page.click('#view [data-act=pickHeavy]'); await page.waitForTimeout(500); const on = await page.evaluate(() => [[...document.querySelectorAll('#view .chipt.on')].map(b => b.dataset.bclose).join(), !!document.querySelector('[data-act=pickHeavy]')]);
    if (on[0] !== 'chrome,wallpaper' || on[1]) errs.push('gourmandes ouvertes : ' + on); for (const id of ['chrome', 'wallpaper']) { await page.click('#view [data-bclose=' + id + ']'); await page.waitForTimeout(200); } }
  await go('jeux:boost'); if (await page.evaluate(() => [...document.querySelectorAll('.side h3')].some(h => /^(Moniteur|Jouer avec Boost)$/.test(h.textContent)))) errs.push('Boost : cases en double');
  await go('jeux:jeux', 1500); if (!/GPU dédié/.test(await txt()) || /Priorité haute/.test(await txt())) errs.push('colonnes des jeux (deux cartes graphiques)');
  await page.evaluate(() => sessionStorage.clear()); await page.goto(URL + '?fast&nointro&1gpu'); await page.waitForTimeout(1500); await go('jeux:jeux', 1500); if (/GPU dédié/.test(await txt())) errs.push('« GPU dédié » affiché avec une seule carte graphique'); await shot('12-jeux-une-carte');
  // Mise à jour depuis une version qui avait les fonctions retirées : sans droits admin (demande, puis rappel), puis en admin (rétabli, dit une fois)
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await page.goto(URL + '?fast&nointro&old&admin=0'); await page.waitForSelector('#modal .ret-l', { timeout: 9000 }); await shot('13-retires-sans-admin');
  await page.click('#modal [data-i="0"]'); await go('reglages:historique'); if (!/valeurs d’avant à remettre/.test(await txt())) errs.push('rappel des fonctions retirées absent'); await shot('13b-retires-rappel');
  await page.goto(URL + '?fast&nointro&old&admin=0'); await page.waitForTimeout(2500); if (await nb('#modal .ret-l')) errs.push('demande répétée à chaque ouverture');
  await page.goto(URL + '?fast&nointro&old&admin=1'); await page.waitForSelector('#modal .ret-l', { timeout: 9000 }); await shot('13c-retires-admin'); if (await nb('#modal .ret-l li') !== 3) errs.push('fonctions rétablies : ' + await nb('#modal .ret-l li'));
  await page.click('#modal [data-i="0"]'); await go('reglages:historique'); if (/valeurs d’avant à remettre/.test(await txt()) || !/fonction retirée\s:\svaleur d’origine rétablie/.test(await txt())) errs.push('historique des fonctions retirées');
  await page.goto(URL + '?fast&nointro&old&admin=1'); await page.waitForTimeout(2500); if (await nb('#modal .ret-l')) errs.push('retour annoncé deux fois');
  })().catch(e => errs.push('2e moitié : ' + e.message.split('\n')[0]));
  await page.goto(URL + '?fast');
  await page.evaluate(() => localStorage.clear());
  await page.goto(URL + '?fast');
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, '00-intro.png') });
  await page.waitForFunction(() => { const i = document.getElementById('intro'); return !i || i.classList.contains('out'); }, null, { timeout: 8000 });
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
  // Tri guidé : une seule page, seulement les services en marche ; le bouton dit ce qui sera fait
  if (await page.$('#subNav [data-sub=services] .count')) errs.push('bulle sur Services sans réglage conseillé');
  await page.click('[data-act=svcWizard]'); await page.waitForSelector('#modal .wz-r', { timeout: 8000 }); await shot('03c-services-tri');
  { const lib = () => page.innerText('#modal .dlg-f .pri'), n = (await page.$$('#modal .wz-r')).length, l0 = await lib(); if (n < 2 || n > 12 || l0 !== 'Tout garder') errs.push('tri des services : ' + n + ' lignes, ' + l0);
    await page.click('#modal .wz-r .sw'); if (await lib() !== 'Couper 1 service' || await page.getAttribute('#modal .wz-r .sw', 'aria-checked') !== 'false') errs.push('tri des services : bouton ' + await lib());
    await shot('03d-services-choix'); await page.click('#modal .dlg-f .pri'); await page.waitForTimeout(2500); if (!/Désactivé/.test(await page.innerText('#view'))) errs.push('tri des services : rien de coupé'); await shot('03e-services-applique'); }
  await page.click('[data-sub=demarrage]'); await page.waitForTimeout(600); await shot('04-demarrage');
  await page.click('[data-tab=entretien]'); await page.waitForTimeout(800); await shot('05-entretien');
  // nettoyage : « libérés » puis la nouvelle taille quelques secondes après
  { const f = () => page.evaluate(() => document.querySelector('[data-run=tempClean]').closest('.card').querySelector('.act-f').innerText);
    await page.waitForTimeout(1500); await page.click('[data-run=tempClean]'); await page.waitForTimeout(1200); const t1 = await f();
    await page.waitForTimeout(4500); const t2 = await f();
    if (!/libérés/.test(t1) || /libérés/.test(t2) || !/\d/.test(t2)) errs.push('nettoyage : taille non actualisée (' + t1.replace(/\n/g, ' ') + ' → ' + t2.replace(/\n/g, ' ') + ')'); }
  await page.click('[data-sub=reparation]'); await shot('06-reparation');
  await page.click('[data-tab=optim]'); await page.click('[data-sub=detectees]'); await page.waitForTimeout(1200); await shot('07-applications'); await page.click('[data-untab=jeu]'); await page.waitForTimeout(300); await shot('07b-applications-jeu');
  await page.click('[data-tab=jeux]'); await page.waitForTimeout(1500); await shot('08-jeux');
  await page.click('[data-sub=boost]'); await page.waitForTimeout(600); await shot('09-boost');
  // Rapports : dernière partie ouverte, courbe et bulle au survol, une seule partie ouverte à la fois
  { await page.click('[data-sub=rapports]'); await page.waitForTimeout(500); const st = () => page.evaluate(() => [document.querySelectorAll('.sess.open').length, document.querySelectorAll('.sess.fold').length, document.querySelectorAll('.sc .l').length, (document.querySelector('.sess.open b') || {}).textContent]);
    const a = await st(); if (a[0] !== 1 || a[1] < 2 || a[2] !== 1) errs.push('rapports : ' + a);
    await page.hover('.sc-p'); await page.waitForTimeout(100); if (!/FPS/.test(await page.evaluate(() => { const e = document.querySelector('.sc-p em'); return e.hidden ? '' : e.textContent; }))) errs.push('rapports : bulle de la courbe absente');
    await page.click('.sess.fold .sess-h'); await page.waitForTimeout(200); const b = await st(); if (b[0] !== 1 || b[3] === a[3]) errs.push('rapports : ouverture ' + b); await page.click('.sess.open .sess-h'); await page.waitForTimeout(200); if ((await st())[0] !== 0) errs.push('rapports : fermeture');
    const on = () => page.evaluate(() => document.querySelector('.rp-on .sw').classList.contains('on')), o = await on(); await page.click('.rp-on .sw'); await page.waitForTimeout(400); if ((await on()) === o) errs.push('rapports : interrupteur sans effet'); await shot('09b-rapports'); }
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
  await part2; await partIntro; await partRelance; await partClic; await part3; await partNet; await partClavier; await partRecherche;
  console.log(errs.length ? 'ERREURS : ' + errs.join(' | ') : 'aucune erreur de page');
  await br.close();
})();
