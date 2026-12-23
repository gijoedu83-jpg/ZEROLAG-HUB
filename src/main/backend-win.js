/* Backend Windows réel : commandes système standard (reg, powercfg, sc, ipconfig, netsh, taskkill) et PowerShell 5.1. */
'use strict';
const { execFile, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');
const reg = require('./reg');
const PS = require('./ps-scripts');
const BRW = require('./browsers');

const SYS = process.env.SystemRoot || 'C:\\Windows';
const sys32 = f => path.join(SYS, 'System32', f);
const PSEXE = path.join(SYS, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
/* PSModulePath laissé par une autre version de PowerShell (7…) : Windows PowerShell ne trouve plus ses propres modules. Sans lui, il reprend sa liste d'origine. */
function psEnv(params) { const e = Object.assign({}, process.env, PS.envFor(params)); for (const k of Object.keys(e)) if (/^psmodulepath$/i.test(k)) delete e[k]; return e; }

function run(file, args, opt) {
  const exe = /[\\/]/.test(file) ? file : sys32(file);
  return new Promise(resolve => {
    execFile(exe, args || [], { windowsHide: true, timeout: (opt && opt.timeout) || 120000, maxBuffer: 32 * 1024 * 1024, encoding: 'latin1' },
      (err, stdout, stderr) => resolve({ code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, out: String(stdout || '') + String(stderr || '') }));
  });
}

/* Travaux faits par l'application elle-même (jamais en ligne de commande PowerShell) : voir browsers.js. */
const NATIVE = {
  async browsers(params) {
    const t = await run('tasklist.exe', ['/FO', 'CSV', '/NH'], { timeout: 20000 });
    return BRW.scan(params, { env: process.env, procs: BRW.parseTasklist(t.out) });
  }
};

function ps(name, params, opt) {
  if (NATIVE[name]) return NATIVE[name](params);
  const script = PS.build(name, params);
  return new Promise((resolve, reject) => {
    const child = execFile(PSEXE, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script],
      { windowsHide: true, timeout: 10 * 60000, maxBuffer: 64 * 1024 * 1024, encoding: 'utf8', env: psEnv(params) },
      (err, stdout) => {
        const txt = String(stdout || '').trim();
        const last = txt.split(/\r?\n/).filter(l => /^[\[{]|^(true|false)$/.test(l.trim())).pop();
        if (!last) return err ? reject(new Error('PowerShell : ' + (err.message || 'échec'))) : resolve(null);
        try { resolve(JSON.parse(last)); } catch (e) { reject(new Error('Réponse illisible de PowerShell')); }
      });
    // Lecture pendant une partie (rapport) : priorité basse, le jeu passe toujours avant
    if (opt && opt.low && child && child.pid) { try { os.setPriority(child.pid, os.constants.priority.PRIORITY_LOW); } catch (e) {} }
  });
}

/* Mesure continue (moniteur ouvert) : un PowerShell qui écrit une ligne JSON par mesure. stop() le ferme. */
function psStream(name, params, onData, onEnd, opt) {
  const script = PS.build(name, params);
  const child = spawn(PSEXE, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script],
    { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: psEnv(params) });
  let errTxt = ''; child.stderr.setEncoding('utf8'); child.stderr.on('data', d => { errTxt = (errTxt + d).slice(-2000); });
  let buf = '', ended = false;
  const end = (code, sig) => { if (!ended) { ended = true; if (onEnd) onEnd(errTxt.trim() || (code instanceof Error ? code.message : 'code ' + code + (sig ? ' ' + sig : ''))); } };
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', d => {
    buf += d; let i;
    while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (/^\{/.test(l)) { try { onData(JSON.parse(l)); } catch (e) {} } else if (l) errTxt = (errTxt + ' ' + l).slice(-2000); }
    if (buf.length > 8 * 1024 * 1024) buf = '';
  });
  child.on('exit', end); child.on('error', end);
  if (opt && opt.low && child.pid) { try { os.setPriority(child.pid, os.constants.priority.PRIORITY_LOW); } catch (e) {} } // pendant une partie : le jeu passe avant
  return { stop() { try { child.kill(); } catch (e) {} end('arrêt'); } };
}

function create({ store, shell }) {
  const cons = new Map(); // fenêtres de commande ouvertes, par clé de statut
  let admin = null;
  const R = reg.create(run);
  /* Ouvre un programme, un dossier ou une adresse de lancement (steam://…) avec les droits normaux de l'utilisateur : quand ZeroLag tourne en
   * administrateur, c'est l'Explorateur qui l'ouvre (sinon jeux et applications hériteraient de ces droits : OneDrive refuse, glisser-déposer coupé…).
   * Renvoie '' ou le message d'erreur. */
  async function openApp(target) {
    const uri = /^[a-z][\w.+-]+:\/\//i.test(target);
    if (!uri && !fs.existsSync(target)) return 'Fichier introuvable : ' + target;
    if (admin) return new Promise(res => execFile(path.join(SYS, 'explorer.exe'), [/[ ,;=]/.test(target) ? '"' + target + '"' : target], { windowsVerbatimArguments: true }, () => res(''))); // code de retour toujours 1 : non significatif
    if (uri) { try { await shell.openExternal(target); return ''; } catch (e) { return e.message || 'ouverture refusée'; } }
    return shell.openPath(target);
  }
  return {
    ramTotal: () => os.totalmem(),
    regGet: R.regGet, regSet: R.regSet, regDel: R.regDel,
    run, ps, psStream, store,
    isAdmin: () => !!admin,
    /* Priorité d'un programme : lue (0 = normale, 19 = basse) ou changée ; null si Windows refuse. */
    prio(pid, v) { try { if (v === undefined) return os.getPriority(pid); os.setPriority(pid, v); return v; } catch (e) { return null; } },
    browserClose: names => BRW.close(names, { run: (f, a) => run(f, a, { timeout: 20000 }), sleep: ms => new Promise(r => setTimeout(r, ms)) }),
    async init() { try { admin = await ps('isAdmin'); } catch (e) { admin = false; } return admin; }, // PowerShell (fltmc.exe faisait bloquer le téléchargement par Chrome)
    /* Fenêtre de commande séparée ; « start /wait » : le processus lanceur se termine quand l'utilisateur ferme la fenêtre,
     * ce qui permet d'effacer le statut « ouvert dans une fenêtre séparée » (consoles() = fenêtres encore ouvertes). */
    console(cmdline, key) {
      const p = spawn(sys32('cmd.exe'), ['/d', '/c', 'start "ZeroLag Hub" /wait ' + sys32('cmd.exe') + ' /k ' + cmdline], { windowsVerbatimArguments: true, detached: true, stdio: 'ignore' });
      p.unref();
      if (key) { const k = String(key); cons.set(k, (cons.get(k) || 0) + 1); let done = false; const end = () => { if (done) return; done = true; const n = (cons.get(k) || 1) - 1; if (n > 0) cons.set(k, n); else cons.delete(k); }; p.on('exit', end); p.on('error', end); }
    },
    consoles: () => [...cons.keys()],
    /* Ligne de désinstallation lue dans le registre : lancée par « start » (Windows demande l'élévation si besoin). */
    runLine(line) {
      let l = String(line || '').trim();
      if (l[0] !== '"') { const m = l.match(/^(.+?\.exe)(.*)$/i); if (m) l = '"' + m[1] + '"' + m[2]; }
      const m = l.match(/^"([^"]*)"([^]*)$/) || [0, '', l]; // « & » et « ^ » : permis dans le chemin, entre guillemets
      if (!l || /[\r\n|<>%]/.test(l) || /[&^]/.test(m[2])) throw new Error('Commande de désinstallation refusée');
      const p = spawn(sys32('cmd.exe'), ['/d', '/c', 'start "" ' + l], { windowsVerbatimArguments: true, detached: true, stdio: 'ignore', windowsHide: true });
      p.on('error', () => {}); p.unref(); return p.pid;
    },
    async open(target) {
      if (/^ms-settings:|^https:/.test(target)) return shell.openExternal(target);
      if (target === 'srchadmin') { spawn(sys32('control.exe'), ['srchadmin.dll'], { detached: true, stdio: 'ignore' }).unref(); return; }
      if (target === 'devmgmt') { spawn(sys32('mmc.exe'), ['devmgmt.msc'], { detached: true, stdio: 'ignore' }).unref(); return; }
      if (target === 'sysprotect') { spawn(sys32('SystemPropertiesProtection.exe'), [], { detached: true, stdio: 'ignore' }).unref(); return; }
      if (target === 'rstrui') { spawn(sys32('cmd.exe'), ['/d', '/c', 'start "" ' + sys32('rstrui.exe')], { windowsVerbatimArguments: true, detached: true, stdio: 'ignore', windowsHide: true }).unref(); return; } // « start » : Windows demande l'élévation si besoin
      if (target === 'dfrgui') { spawn(sys32('dfrgui.exe'), [], { detached: true, stdio: 'ignore' }).unref(); return; }
      if (target === 'cleanmgr') { spawn(sys32('cleanmgr.exe'), [], { detached: true, stdio: 'ignore' }).unref(); return; }
      const err = await openApp(target);
      if (err) throw new Error(err);
    },
    openApp
  };
}

module.exports = { create, run, ps, psStream, NATIVE: Object.keys(NATIVE) };
