/* ZeroLag Hub — moteur : lit l'état, applique et annule les optimisations, avec sauvegarde.
 * Indépendant du système : tout passe par un « backend » (Windows réel dans main/, simulé dans renderer/mock-api.js).
 * backend = {
 *   regGet(key,name) -> null | {type,data}    regSet(key,name,type,data)    regDel(key,name)
 *   run(file,args) -> {code,out}               ps(name,params) -> JSON       store: {get(k), set(k,v)}
 *   isAdmin() -> bool    console(cmdline)    open(target)
 * }
 */
(function (root) {
  'use strict';
  const C = typeof module !== 'undefined' && module.exports ? require('./catalog.js') : root.ZL_CATALOG;
  const NET = typeof module !== 'undefined' && module.exports ? require('./netcard.js') : root.ZL_NET;
  const HW = typeof module !== 'undefined' && module.exports ? require('./hardware.js') : root.ZL_HW;
  const TR = typeof module !== 'undefined' && module.exports ? require('./trend.js') : root.ZL_TREND;
  const GUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

  function norm(t, v) {
    if (v === null || v === undefined) return null;
    if (t === 'REG_DWORD' || t === 'REG_QWORD') return Number(v);
    if (t === 'REG_BINARY') return String(v).replace(/[^0-9a-f]/gi, '').toUpperCase();
    return String(v);
  }
  const dnsList = x => String(x || '').split(/[ ,]+/).filter(Boolean);
  const same = (t, a, b) => norm(t, a) === norm(t, b);

  function createEngine(b) {
    const S = b.store;
    const backups = () => S.get('backups') || {};
    const log = (id, title, what) => {
      const h = S.get('history') || [];
      h.unshift({ at: Date.now(), id, title, what });
      S.set('history', h.slice(0, 300));
    };
    /* Une seule modification à la fois : deux clics rapprochés ne s'écrasent plus leurs sauvegardes (lecture, attente de Windows, écriture). */
    let queue = Promise.resolve();
    const serial = f => (...a) => { const r = queue.then(() => f(...a)); queue = r.catch(() => {}); return r; };
    const sc = async (...a) => { const r = await b.run('sc.exe', a); if (r.code !== 0) throw new Error('service ' + a[1] + ' : refusé par Windows (code ' + r.code + ')'); };
    const okPs = async (n, p, m) => { const r = await b.ps(n, p); if (!r || r.ok === false) throw new Error((r && r.msg) || m); return r; };
    const arr = x => (Array.isArray(x) ? x : x ? [x] : []), WLAN_PW = ['19cbb8fa-5279-450e-9fac-8a3d5fedd0c1', '12bbebe6-58d6-4636-95bb-3217ef867c1a']; // Paramètres de la carte sans fil › Mode d'économie d'énergie (0 = performances maximales)
    const need = t => { if (t.admin && !b.isAdmin()) { const e = new Error('Droits administrateur requis'); e.code = 'ADMIN'; throw e; } };

    /* ---- opérations registre ---- */
    /* Entrées qui regroupent plusieurs réglages (« A=1;B=0; » ou « ~ DRAPEAU1 DRAPEAU2 ») : seule notre partie est écrite ou retirée,
       les autres (HDR automatique, taux de rafraîchissement variable, « exécuter en administrateur »…) sont gardées. */
    const cut = (o, d) => String(d || '').split(o.part === 'kv' ? ';' : /\s+/).map(x => x.trim()).filter(x => x && x !== '~');
    const partKey = (o, x) => (o.part === 'kv' ? x.split('=')[0] : x).toLowerCase();
    const join = (o, l) => (o.part === 'kv' ? l.map(x => x + ';').join('') : '~ ' + l.join(' '));
    const partHas = (o, d) => cut(o, d).some(x => x.toLowerCase() === o.v.toLowerCase());
    const partWith = (o, d) => { const l = cut(o, d), i = l.findIndex(x => partKey(o, x) === partKey(o, o.v)); if (i < 0) l.push(o.v); else l[i] = o.v; return join(o, l); };
    async function partUndo(o, prev) { // remet notre partie comme avant (ou la retire), sans toucher au reste
      const cur = await b.regGet(o.k, o.n); if (!cur && !prev) return;
      const was = cut(o, prev && prev.data).find(x => partKey(o, x) === partKey(o, o.v));
      const l = cut(o, cur && cur.data).filter(x => partKey(o, x) !== partKey(o, o.v)); if (was) l.push(was);
      if (l.length) await b.regSet(o.k, o.n, o.t, join(o, l)); else await b.regDel(o.k, o.n);
    }
    const bits = (o, cur) => { const v = parseInt(cur ? cur.data : o.a, 10); return isNaN(v) ? parseInt(o.a, 10) : v; }; // nombre écrit en texte (options d'accessibilité) : un seul bit est changé
    async function opsMatch(ops) {
      for (const o of ops) {
        const cur = await b.regGet(o.k, o.n);
        if (o.part) { if (!partHas(o, cur && cur.data)) return false; continue; }
        if (o.off) { if (bits(o, cur) & o.off) return false; continue; }
        const val = cur ? cur.data : (o.a === undefined ? null : o.a);
        if (!same(o.t, val, o.v)) return false;
      }
      return true;
    }
    async function backupOps(id, ops) {
      if (backups()[id]) return;
      const list = [];
      for (const o of ops) list.push({ k: o.k, n: o.n, prev: await b.regGet(o.k, o.n) });
      const all = backups(); all[id] = { at: Date.now(), ops: list };
      S.set('backups', all);
    }
    async function writeOps(ops) { for (const o of ops) await b.regSet(o.k, o.n, o.t, o.off ? String(bits(o, await b.regGet(o.k, o.n)) & ~o.off) : o.part ? partWith(o, ((await b.regGet(o.k, o.n)) || {}).data) : o.v); }
    const undoDef = async o => { if (o.part) await partUndo(o, null); else if (o.off) await b.regSet(o.k, o.n, o.t, String(bits(o, await b.regGet(o.k, o.n)) | o.off)); else if (o.d !== undefined) await b.regSet(o.k, o.n, o.t, o.d); else await b.regDel(o.k, o.n); };
    async function restoreOps(id, ops) {
      const bk = backups()[id];
      if (bk) {
        for (const p of bk.ops) { const o = (ops || []).find(x => x.part && x.k === p.k && x.n === p.n); if (o) await partUndo(o, p.prev); else if (p.prev) await b.regSet(p.k, p.n, p.prev.type, p.prev.data); else await b.regDel(p.k, p.n); }
        const all = backups(); delete all[id]; S.set('backups', all);
      } else {
        for (const o of ops) await undoDef(o);
      }
    }

    /* ---- gestionnaires spéciaux ---- */
    const H = {
      powerPlan: {
        /* Mode actif : identifiant réel (les modes du fabricant ou créés par l'utilisateur ont le leur). */
        async active() { const r = await b.run('powercfg.exe', ['/getactivescheme']); return { guid: ((r.out || '').match(GUID) || [''])[0].toLowerCase(), out: r.out || '' }; },
        /* Pendant un Boost, le mode n'est que prêté : lecture et changement portent sur le mode choisi, rendu à l'arrêt
         * (sinon le profil paraît « Personnalisé » en pleine partie, et un choix fait pendant le Boost serait perdu). */
        lent() { const st = S.get('boostState'); return st && st.plan !== null && st.plan !== undefined && st.plan !== 2 && (st.planGuid || st.plan >= 0) ? st : null; },
        async get() {
          const l = H.powerPlan.lent(); if (l) return l.plan;
          const { guid: g, out } = await H.powerPlan.active();
          if (g === C.POWER.balanced) return 0;
          if (g === C.POWER.high || (g && g === S.get('highGuid'))) return 1;
          if (g === C.POWER.ultimate || (g && g === S.get('ultimateGuid'))) return 2;
          return /ultim/i.test(out) ? 2 : -1;
        },
        async use(g) { return (await b.run('powercfg.exe', ['/setactive', g])).code === 0; },
        /* Copie d'un mode de Windows absent de la liste, créée une seule fois puis réutilisée. */
        async copy(key, model) {
          let g = S.get(key); const list = ((await b.run('powercfg.exe', ['/list'])).out || '').toLowerCase();
          if (g && list.indexOf(g) >= 0) return g;
          const d = await b.run('powercfg.exe', ['-duplicatescheme', model]);
          g = ((d.out || '').match(GUID) || [''])[0].toLowerCase(); if (g) S.set(key, g);
          return g;
        },
        async pick(idx) {
          let ok;
          if (idx === 2) {
            // Déjà proposé par certains Windows (Entreprise, stations de travail) : pas de copie en double
            const has = ((await b.run('powercfg.exe', ['/list'])).out || '').toLowerCase().indexOf(C.POWER.ultimate) >= 0, g = has ? C.POWER.ultimate : await H.powerPlan.copy('ultimateGuid', C.POWER.ultimate);
            if (!g) throw new Error('Mode Performances ultimes indisponible sur ce PC');
            ok = await H.powerPlan.use(g);
          } else {
            ok = await H.powerPlan.use(idx === 0 ? C.POWER.balanced : C.POWER.high);
            if (!ok && idx === 1) { const g = await H.powerPlan.copy('highGuid', C.POWER.high); ok = !!g && await H.powerPlan.use(g); } // plan absent (portables « Modern Standby »)
          }
          if (!ok) throw new Error('Windows a refusé le changement de mode d’alimentation');
        },
        async set(t, idx) {
          if (!backups()[t.id]) { const l = H.powerPlan.lent(), plan = (l && l.planGuid) || (await H.powerPlan.active()).guid, bk = backups(); bk[t.id] = { at: Date.now(), plan }; S.set('backups', bk); }
          const st = H.powerPlan.lent(); if (st) { st.plan = idx; delete st.planGuid; S.set('boostState', st); return; } // appliqué à l'arrêt du Boost
          await H.powerPlan.pick(idx);
        },
        /* « Meilleures performances » (Paramètres › Alimentation) : le réglage prévu par Microsoft et les fabricants pour les portables,
         * qui n'acceptent souvent que le mode Équilibré. Il laisse aussi la carte graphique prendre la part d'énergie dont elle a besoin. */
        async best(v) {
          const read = async () => { const x = await b.regGet('HKLM\\SYSTEM\\CurrentControlSet\\Control\\Power\\User\\PowerSchemes', 'ActiveOverlayAcPowerScheme').catch(() => null), g = String((x && x.data) || '').toLowerCase(); return GUID.test(g) && !/^0{8}-/.test(g) ? g : ''; };
          if (v === undefined) return read();
          return (await b.run('powercfg.exe', ['/overlaysetactive', v || 'overlay_scheme_none'])).code === 0 && (!v || await read() === v);
        },
        /* Modes créés par ZeroLag : retirés à la restauration du PC d'origine (jamais le mode actif). */
        async forget() {
          const act = (await H.powerPlan.active()).guid;
          for (const k of ['ultimateGuid', 'highGuid']) { const g = S.get(k); if (g && g !== act && (await b.run('powercfg.exe', ['/delete', g])).code === 0) S.set(k, null); }
        }
      },
      pagefile: {
        async get() { const r = await b.ps('pfGet'); return !!(r && r.auto); },
        async set(t, on) {
          const bk = backups();
          if (on) {
            if (!bk[t.id]) { const r = await b.ps('pfGet'); bk[t.id] = { at: Date.now(), pf: { auto: !!(r && r.auto), set: (r && r.set) || [] } }; S.set('backups', bk); }
            const r = await b.ps('pfAuto'); if (!r || !r.ok) throw new Error('Windows a refusé le changement');
          } else {
            const p = bk[t.id] ? bk[t.id].pf : { auto: false, set: [{ n: 'C:\\pagefile.sys', i: 0, m: 0 }] }; // sans sauvegarde : taille gérée par le système sur C:
            await okPs('pfRestore', p, 'Windows a refusé le changement'); delete bk[t.id]; S.set('backups', bk);
          }
        }
      },
      hibernate: {
        async get() { const v = await b.regGet('HKLM\\SYSTEM\\CurrentControlSet\\Control\\Power', 'HibernateEnabled'); return !!v && Number(v.data) === 0; },
        async set(t, on) {
          const r = await b.run('powercfg.exe', ['/hibernate', on ? 'off' : 'on']);
          if (r.code !== 0) throw new Error('powercfg a refusé : ' + (r.out || '').trim());
        }
      },
      svc: {
        async startType(name) {
          const r = await b.run('sc.exe', ['qc', name]);
          if (r.code !== 0) return null; // service absent
          // Libellés traduits selon la langue de Windows (START_TYPE / TYPE_DEMARRAGE…) : on lit la valeur, toujours en anglais.
          const m = (r.out || '').match(/:\s*(\d)\s+(BOOT_START|SYSTEM_START|AUTO_START|DEMAND_START|DISABLED)(\s+\([^)]*\))?/i);
          if (!m) return null;
          return m[1] === '2' && m[3] ? 'delayed-auto' : ({ 0: 'boot', 1: 'system', 2: 'auto', 3: 'demand', 4: 'disabled' })[m[1]];
        },
        async get(t) {
          let found = 0;
          for (const s of t.services) { const st = await H.svc.startType(s); if (st === null) continue; found++; if (st !== 'disabled') return false; }
          return found > 0;
        },
        async set(t, on) {
          if (on) {
            if (!backups()[t.id]) {
              const prev = {}, run = {};
              for (const s of t.services) { prev[s] = await H.svc.startType(s); run[s] = prev[s] !== null && (await svcState(s)) === 'RUNNING'; }
              const bk = backups(); bk[t.id] = { at: Date.now(), svc: prev, run }; S.set('backups', bk);
            }
            for (const s of t.services) {
              if ((await H.svc.startType(s)) === null) continue;
              await b.run('sc.exe', ['stop', s]);
              await sc('config', s, 'start=', 'disabled');
            }
          } else {
            const old = backups()[t.id] || {}, prev = old.svc || {}, run = old.run || {};
            for (const s of t.services) {
              const st = prev[s] || (t.svcDefault || {})[s] || 'demand';
              if ((await H.svc.startType(s)) === null) continue;
              await sc('config', s, 'start=', st === 'disabled' ? 'demand' : st);
              // Service qui tournait avant (ou automatique) : relancé tout de suite, sans attendre un redémarrage du PC
              if (s in run ? run[s] : /auto/.test(st)) await b.run('sc.exe', ['start', s]);
            }
            const bk = backups(); delete bk[t.id]; S.set('backups', bk);
          }
        }
      },
      /* Carte réseau (voir netcard.js) : propriétés du pilote ; pour le Wi-Fi, aussi le mode d'alimentation sur secteur du profil d'énergie en cours. */
      nic: {
        last: null, at: 0, dirty: new Set(),
        read(force) { // une seule lecture pour les 4 réglages
          if (!force && this.last && Date.now() - this.at < 3000) return this.last;
          this.at = Date.now();
          return (this.last = (async () => { const r = (await b.ps('nicGet')) || {}, list = arr(r.list).map(a => Object.assign({}, a, { props: arr(a.props) })); return { list, pw: list.some(a => a.wifi) ? await this.power() : null }; })());
        },
        async power(g) {
          g = g || (await H.powerPlan.active()).guid; if (!g) return null;
          const r = await b.run('powercfg.exe', ['/q', g].concat(WLAN_PW)), m = String(r.out || '').match(/0x[0-9a-f]{8}/gi); // deux derniers : secteur, puis batterie
          return r.code === 0 && m && m.length >= 2 ? { g, ac: parseInt(m[m.length - 2], 16) } : null;
        },
        async setPower(l) {
          const act = (await H.powerPlan.active()).guid;
          for (const x of l) { const r = await b.run('powercfg.exe', ['/setacvalueindex', x.g].concat(WLAN_PW, String(x.ac))); if (r.code === 0 && x.g === act) await H.powerPlan.use(x.g); }
        },
        async get(t) { const v = NET.state(t.id, await this.read()); return v === null ? { err: 'Non proposé par la carte réseau de ce PC', none: true } : v; },
        async set(t, on) {
          const nic = await this.read(true), l = NET.plan(t.id, nic), bk = backups(), old = bk[t.id], todo = []; let pw = [];
          if (NET.state(t.id, nic) === null) throw new Error('Non proposé par la carte réseau de ce PC');
          if (on) {
            const o = old || { at: Date.now(), nic: [], pw: [] };
            for (const x of l) if (!x.ok) { if (!o.nic.some(y => y.id === x.id && y.k === x.k)) o.nic.push({ id: x.id, k: x.k, v: x.v }); todo.push({ id: x.id, k: x.k, v: x.w }); }
            if (t.id === 'wifiPower' && nic.pw && nic.pw.ac !== 0) { if (!o.pw.some(y => y.g === nic.pw.g)) o.pw.push(nic.pw); pw = [{ g: nic.pw.g, ac: 0 }]; }
            bk[t.id] = o; S.set('backups', bk);
          } else if (old) { for (const y of old.nic || []) if (l.some(x => x.id === y.id && x.k === y.k && x.v !== y.v)) todo.push(y); pw = old.pw || []; }
          else { for (const x of l) if (x.df !== null && x.df !== x.w) todo.push({ id: x.id, k: x.k, v: x.df }); if (!todo.length) throw new Error('C’est déjà la valeur d’origine de cette carte'); }
          this.at = 0;
          if (todo.length) { for (const x of todo) this.dirty.add(x.id); await okPs('nicSet', { set: todo }, 'La carte réseau a refusé le réglage'); }
          if (pw.length) await this.setPower(pw);
          this.at = 0;
          if (!on && old) { const c = backups(); delete c[t.id]; S.set('backups', c); }
        },
        /* Redémarre une seule fois les cartes modifiées : « up » = connexion revenue, « wait » = pas encore. */
        async flush() {
          if (!this.dirty.size) return null; const ids = [...this.dirty]; this.dirty.clear(); this.at = 0;
          try { const r = await b.ps('nicRestart', { ids }); return r && r.up ? 'up' : 'wait'; } catch (e) { return 'wait'; }
        }
      },
      dns: {
        async get(t) {
          const ad = await b.ps('dnsGet');
          if (!ad || !ad.length) return 0;
          const cur = ad.map(a => dnsList(a.static).join(','));
          if (cur.every(c => !c)) return 0;
          for (let i = 1; i < t.servers.length; i++) if (cur.every(c => c === t.servers[i].join(','))) return i;
          return -1;
        },
        async set(t, idx) {
          if (!backups()[t.id]) { const dns = await b.ps('dnsGet'), bk = backups(); bk[t.id] = { at: Date.now(), dns }; S.set('backups', bk); }
          await okPs('dnsSet', { servers: t.servers[idx] || [], v6: (t.servers6 || [])[idx] || [] }, 'Windows a refusé le changement de DNS');
        }
      }
    };

    /* ---- API moteur ---- */
    async function state(t) {
      if (t.handler) return H[t.handler].get(t);
      if (t.kind === 'choice') { for (let i = 0; i < t.options.length; i++) if (await opsMatch(t.optOps[i])) return i; return -1; }
      return opsMatch(t.ops);
    }
    async function set(t, value) {
      need(t);
      if (t.handler) await H[t.handler].set(t, value);
      else if (value) { await backupOps(t.id, t.ops); await writeOps(t.ops); }
      else await restoreOps(t.id, t.ops);
      want(t, value);
      log(t.id, t.title, t.kind === 'choice' ? t.options[value] : (value ? 'activé' : 'désactivé'));
    }
    const retiredOf = id => (C.RETIRED || []).find(t => t.id === id) || C.exeRetired(id);
    const find = id => C.byId(id) || (String(id).startsWith('exe:') ? C.exeTweaks(id.split(':').slice(2).join(':')).find(x => x.id === id) : null);

    let lastAll = null; // dernière lecture complète : réutilisée quelques secondes pour voir les réglages changés dehors
    async function states(ids) {
      const out = {};
      // Les services (onglet Services, ~25 appels sc.exe) ne sont lus qu’à l’ouverture de l’onglet : svcList().
      // Lectures en parallèle (6 à la fois) : chaque réglage lance reg.exe / powercfg, l'ouverture est bien plus rapide.
      const list = ids ? ids.map(find).filter(Boolean) : C.TWEAKS.filter(x => x.sub !== 'services' && !x.lazy);
      let i = 0;
      const work = async () => { while (i < list.length) { const t = list[i++]; try { out[t.id] = await state(t); } catch (e) { out[t.id] = { err: e.message }; } } };
      await Promise.all(Array.from({ length: Math.min(6, list.length) }, work));
      if (!ids) lastAll = { at: Date.now(), out };
      return out;
    }

    /* ---- réglages posés par ZeroLag et changés ensuite en dehors de l'app (mise à jour de Windows, pilote, autre logiciel, utilisateur) ----
     * wanted[id] = { v: valeur choisie dans ZeroLag, ok: vue en place au moins une fois, w: version de Windows à ce moment }. Lecture seule : rien n'est remis sans clic.
     * DNS (dépend du réseau utilisé) et réglages propres à un jeu : pas suivis. */
    const watched = t => !!t && t.handler !== 'dns' && !String(t.id).startsWith('exe:');
    function want(t, v) {
      lastAll = null; if (!watched(t)) return;
      const W = S.get('wanted') || {}; if (v === false || (t.kind === 'choice' && !(v > (t.def || 0)))) { if (!W[t.id]) return; delete W[t.id]; } else W[t.id] = { v };
      S.set('wanted', W);
    }
    async function winVer() { const K = 'HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion', [a, c] = await Promise.all(['CurrentBuildNumber', 'UBR'].map(n => b.regGet(K, n).catch(() => null))); return a ? a.data + (c ? '.' + c.data : '') : ''; }
    /* Carte réseau : seulement les cartes réglées par ZeroLag. Une autre carte branchée depuis n'a rien d'« annulé » ; le mode d'économie du Wi-Fi suit le mode d'alimentation. */
    async function nicLost(t) { const o = backups()[t.id], l = NET.plan(t.id, await H.nic.read()); return !!o && (o.nic || []).some(y => l.some(x => x.id === y.id && x.k === y.k && !x.ok)); }
    async function drift() {
      if (S.get('boostState')) return null; // pendant un Boost, des réglages sont prêtés : on ne juge pas
      let W = S.get('wanted'); const first = !W, ids = first ? Object.keys(backups()).filter(id => watched(C.byId(id))) : Object.keys(W); W = W || {};
      if (first && !ids.length) { S.set('wanted', {}); return []; }
      if (!ids.length) return [];
      const st = lastAll && Date.now() - lastAll.at < 15000 ? Object.assign({}, lastAll.out) : {}, miss = ids.filter(id => C.byId(id) && !(id in st)); if (miss.length) Object.assign(st, await states(miss));
      const ver = await winVer(), out = []; let dirty = first;
      for (const id of ids) {
        const t = C.byId(id), v = st[id]; if (!t) { delete W[id]; dirty = true; continue; } // réglage retiré de ZeroLag
        if (v === undefined || v === null || (v && v.err)) continue; // illisible, ou matériel absent : rien à dire
        if (first) { if (v === true || (t.kind === 'choice' && v > (t.def || 0))) W[id] = { v, ok: 1, w: ver }; continue; } // première fois : suivi à partir de ce qui est en place aujourd'hui
        if (v === W[id].v) { if (!W[id].ok || (ver && W[id].w !== ver)) { W[id] = { v, ok: 1, w: ver || W[id].w }; dirty = true; } continue; }
        if (!W[id].ok) continue; // jamais vu en place : refusé par Windows, pas annulé
        if (t.handler === 'nic' && !(await nicLost(t))) continue;
        out.push({ id, v: W[id].v, now: v, win: !!(ver && W[id].w && W[id].w !== ver) });
      }
      if (dirty) S.set('wanted', W);
      if (out.some(x => x.win)) { // Windows mis à jour depuis : date lue une seule fois par version
        let u = S.get('winUpd'); if (!u || u.v !== ver) { const q = await b.ps('winUpdAt').catch(() => null); u = { v: ver, d: (q && q.d) || '' }; S.set('winUpd', u); }
        for (const x of out) if (x.win) x.d = u.d;
      }
      return out;
    }
    /* « Garder ainsi » : ces réglages ne sont plus suivis, jusqu'à ce qu'ils soient remis dans ZeroLag. */
    function driftKeep(ids) { const W = S.get('wanted') || {}; for (const id of [].concat(ids || [])) delete W[id]; S.set('wanted', W); return true; }

    async function apply(changes, label) {
      await snapshot();
      const res = [];
      for (const ch of changes) {
        const t = find(ch.id);
        if (!t) { res.push({ id: ch.id, ok: false, err: 'inconnu' }); continue; }
        try { await set(t, ch.value); res.push({ id: t.id, ok: true }); }
        catch (e) { res.push({ id: t.id, ok: false, err: e.message, code: e.code }); }
      }
      const net = await H.nic.flush(); if (net) for (const r of res) if (r.ok && (find(r.id) || {}).handler === 'nic') r.net = net;
      if (label && res.some(r => r.ok)) log('preset', 'Profil d’optimisation', String(label).slice(0, 30));
      return res;
    }

    /* ---- entretien ---- */
    async function action(id, phase, params) {
      const a = C.ACTIONS.find(x => x.id === id);
      if (!a) throw new Error('Action inconnue');
      if (a.admin && phase !== 'scan' && !b.isAdmin()) return { ok: false, code: 'ADMIN', msg: 'Droits administrateur requis' };
      let r;
      if (id === 'wuClean' && phase !== 'scan' && b.wuBusy && b.wuBusy()) return { ok: false, hold: 'busy', msg: C.CLEAN_HOLD.busy }; // pilotes en cours d'installation par Windows Update
      if (a.params) params = Object.assign({}, a.params, params);
      if (a.modes) params = Object.assign({ mode: (S.get('settings') || {}).browserMode || 'cache', go: phase !== 'scan' }, params);
      if (phase === 'scan') r = a.scan ? await b.ps(a.scan, params) : null;
      else if (a.run) { const o = await b.run(a.run[0], a.run[1]); r = { ok: o.code === 0, msg: (o.out || '').trim().split(/\r?\n/).filter(Boolean).slice(-2).join(' ') }; }
      else if (a.runs) { const L = []; for (const x of a.runs) L.push((await b.run(x[0], x[1])).code); r = L[0] === 0 ? { ok: true, msg: a.done } : b.isAdmin() ? { ok: false, msg: 'Refusé par Windows (code ' + L[0] + ')' } : { ok: false, code: 'ADMIN' }; } // le 1er compte ; « netsh int ip reset » renvoie une erreur sans gravité (une clé protégée)
      else if (a.ps) r = await b.ps(a.ps, params);
      else if (a.console) { await b.console(a.console, id); r = { ok: true, msg: 'En cours dans une fenêtre séparée.', con: id }; }
      else if (a.open) { await b.open(a.open); r = { ok: true, msg: 'Outil Windows ouvert.', tmp: true }; }
      if (phase !== 'scan' && a.done && a.ps && r && r.ok !== false && !r.msg) r.msg = a.done;
      if (phase !== 'scan' && r && r.hold) r.msg = C.CLEAN_HOLD[r.hold] || 'Réessayez plus tard.';
      if (phase !== 'scan' && r && r.ok !== false) log(id, a.title, 'exécuté');
      return r;
    }


    /* ---- profil d'origine du PC (photo prise au 1er lancement, avant toute optimisation) ---- */
    async function snapshot(force) {
      const cur = S.get('original');
      if (cur && !force) return { at: cur.at, existing: true };
      const snap = { at: Date.now(), reg: [], plan: null, svc: {}, dns: null, startup: [] };
      const seen = new Set();
      for (const t of C.TWEAKS) for (const o of (t.ops || [])) {
        const key = o.k + '|' + o.n; if (seen.has(key)) continue; seen.add(key);
        snap.reg.push({ k: o.k, n: o.n, prev: await b.regGet(o.k, o.n) });
      }
      try { const r = await b.run('powercfg.exe', ['/getactivescheme']); snap.plan = ((r.out || '').match(GUID) || [null])[0]; } catch (e) {}
      for (const t of C.TWEAKS.concat(C.RETIRED || []).filter(x => x.handler === 'svc')) for (const s of t.services) { try { snap.svc[s] = await H.svc.startType(s); } catch (e) {} }
      try { snap.dns = await b.ps('dnsGet'); } catch (e) {}
      try { snap.startup = ((await b.ps('startupList')) || []).map(x => ({ hive: x.hive, src: x.src, name: x.name, enabled: x.enabled })); } catch (e) {}
      try { const p = await b.ps('pfGet'); if (p) snap.pf = { auto: !!p.auto, set: p.set || [] }; } catch (e) {}
      try { const h = await b.regGet('HKLM\\SYSTEM\\CurrentControlSet\\Control\\Power', 'HibernateEnabled'); snap.hib = h ? Number(h.data) : null; } catch (e) {}
      S.set('original', snap);
      log('snapshot', 'Profil d’origine du PC', 'enregistré');
      return { at: snap.at, existing: false };
    }
    /* Carte réseau : valeurs d'avant ZeroLag remises, un seul redémarrage de la carte (absente : rien à rendre). */
    async function nicBack(tryDo) {
      for (const t of C.TWEAKS) if (t.handler === 'nic' && backups()[t.id]) await tryDo(async () => { if (NET.state(t.id, await H.nic.read()) !== null) await H.nic.set(t, false); }, true);
      await H.nic.flush();
    }
    function clearTweakBackups() { const bk = backups(); for (const id in bk) if (C.byId(id) || retiredOf(id)) delete bk[id]; S.set('backups', bk); }
    async function restoreOriginal() {
      S.set('wanted', {}); // retour voulu : plus rien à surveiller
      const snap = S.get('original');
      if (!snap) return { ok: false, msg: 'Aucun profil d’origine enregistré' };
      if (S.get('boostState')) await boost(false); // sinon l'arrêt du Boost déferait ensuite une partie de la restauration
      const adm = b.isAdmin(); let done = 0, skipped = 0; const errs = [];
      const tryDo = async (fn, needAdm) => { if (needAdm && !adm) { skipped++; return; } try { await fn(); done++; } catch (e) { errs.push(e.message); } };
      for (const r of snap.reg) await tryDo(() => r.prev ? b.regSet(r.k, r.n, r.prev.type, r.prev.data) : b.regDel(r.k, r.n), /^HKLM/.test(r.k));
      if (snap.plan) await tryDo(async () => { if (!(await H.powerPlan.use(snap.plan))) throw new Error('mode d’alimentation'); await H.powerPlan.forget(); });
      // Réglages propres à chaque jeu (carte graphique, plein écran, priorité) : annulés aussi
      for (const id of Object.keys(backups()).filter(x => x.startsWith('exe:')).reverse()) { const t = find(id) || retiredOf(id); if (t) await tryDo(() => restoreOps(id, t.ops), t.admin); }
      for (const s in snap.svc) if (snap.svc[s]) await tryDo(async () => { // seulement ce qui a changé
        const cur = await H.svc.startType(s); if (cur === null || cur === snap.svc[s]) return;
        await sc('config', s, 'start=', snap.svc[s]); if (cur === 'disabled' && /auto/.test(snap.svc[s])) await b.run('sc.exe', ['start', s]);
      }, true);
      if (snap.hib !== null && snap.hib !== undefined) await tryDo(async () => { if ((await H.hibernate.get()) === !!snap.hib) await H.hibernate.set(null, !snap.hib); }, true); // seulement si l'état a changé
      if (snap.pf) await tryDo(async () => { const c = await b.ps('pfGet'), k = x => (x && x.auto ? 'auto' : JSON.stringify(((x && x.set) || []).map(v => [v.n, v.i, v.m]))); if (k(c) !== k(snap.pf)) await okPs('pfRestore', snap.pf, 'fichier d’échange'); }, true);
      // DNS : chaque carte réseau retrouve ses propres serveurs
      if (snap.dns && snap.dns.length) await tryDo(() => okPs('dnsSet', { per: snap.dns.map(x => ({ idx: x.idx, name: x.name || '', servers: dnsList(x.static), v6: dnsList(x.static6) })) }, 'DNS'), true);
      for (const x of snap.startup || []) await tryDo(() => b.regSet(x.hive + APPROVED[x.src], x.name, 'REG_BINARY', (x.enabled ? '02' : '03') + '0000000000000000000000'), x.hive === 'HKLM');
      await nicBack(tryDo);
      if (!skipped) clearTweakBackups();
      log('restore', 'Restauration du PC d’origine', skipped ? 'partielle' : 'effectuée');
      return { ok: !errs.length, done, skipped, errs: errs.slice(0, 5), partial: skipped > 0 };
    }
    async function windowsDefaults() {
      S.set('wanted', {});
      if (S.get('boostState')) await boost(false);
      const adm = b.isAdmin(); let done = 0, skipped = 0; const errs = [];
      const tryDo = async (fn, needAdm) => { if (needAdm && !adm) { skipped++; return; } try { await fn(); done++; } catch (e) { errs.push(e.message); } };
      for (const t of C.TWEAKS) {
        const hk = t.admin;
        if (t.ops) await tryDo(async () => { for (const o of t.ops) await undoDef(o); }, hk);
        else if (t.handler === 'powerPlan') await tryDo(() => H.powerPlan.set(t, 0));
        else if (t.handler === 'hibernate') await tryDo(() => H.hibernate.set(t, false), true);
        else if (t.handler === 'pagefile') await tryDo(() => okPs('pfAuto', undefined, 'fichier d’échange'), true);
        else if (t.handler === 'dns') await tryDo(() => okPs('dnsSet', { servers: [] }, 'DNS'), true);
        else if (t.handler === 'svc') await tryDo(async () => { for (const s of t.services) { const c = await H.svc.startType(s); if (c !== null && c !== t.svcDefault[s]) await sc('config', s, 'start=', t.svcDefault[s]); } }, true);
      }
      for (const id of Object.keys(backups()).filter(x => x.startsWith('exe:')).reverse()) { const t = find(id) || retiredOf(id); if (t) await tryDo(() => restoreOps(id, t.ops), t.admin); }
      for (const t of C.RETIRED || []) {
        if (t.handler === 'svc') await tryDo(async () => { for (const s of t.services) { const c = await H.svc.startType(s); if (c !== null && c !== t.svcDefault[s]) await sc('config', s, 'start=', t.svcDefault[s]); } }, true);
        else await tryDo(async () => { for (const o of t.ops) await undoDef(o); }, true);
      }
      await nicBack(tryDo);
      if (!skipped) clearTweakBackups();
      log('defaults', 'Valeurs par défaut de Windows', skipped ? 'partielles' : 'appliquées');
      return { ok: !errs.length, done, skipped, errs: errs.slice(0, 5), partial: skipped > 0 };
    }

    /* Réglages retirés de ZeroLag : sur un PC où une ancienne version les avait appliqués (sauvegarde présente), la valeur d'origine est remise.
       Sans droits admin, la sauvegarde est gardée et le retour se fait à la prochaine ouverture en administrateur. */
    async function retireOld() {
      const adm = b.isAdmin(), done = [], wait = [];
      for (const id of Object.keys(backups()).reverse()) { // du plus récent au plus ancien : deux jeux du même nom partagent la même valeur
        const t = retiredOf(id); if (!t) continue;
        if (t.admin && !adm) { wait.push(t.title); continue; }
        try { if (t.handler === 'svc') await H.svc.set(t, false); else await restoreOps(id, t.ops); log(id, t.title, 'fonction retirée : valeur d’origine rétablie'); done.push(t.title); } catch (e) { wait.push(t.title); }
      }
      if (done.length) S.set('retiredDone', (S.get('retiredDone') || []).concat(done));
      return { done, wait };
    }
    /* Pour l'interface : ce qui vient d'être remis (dit une seule fois) et ce qui attend les droits administrateur. */
    function retired(seen) {
      const done = S.get('retiredDone') || []; if (seen && done.length) S.set('retiredDone', []);
      return { done, wait: Object.keys(backups()).map(retiredOf).filter(Boolean).map(t => t.title) };
    }

    /* ---- démarrage ---- */
    const APPROVED = { run: '\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run', run32: '\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run32', folder: '\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\StartupFolder' };
    async function startupList() { return (await b.ps('startupList')) || []; }
    async function startupSet(item, enabled) {
      if (item.hive === 'HKLM' && !b.isAdmin()) return { ok: false, code: 'ADMIN', msg: 'Entrée de tous les utilisateurs : droits administrateur requis' };
      const key = item.hive + APPROVED[item.src];
      await b.regSet(key, item.name, 'REG_BINARY', (enabled ? '02' : '03') + '0000000000000000000000');
      log('startup:' + item.name, 'Démarrage : ' + item.name, enabled ? 'activé' : 'désactivé');
      return { ok: true };
    }

    /* ---- applications ---- */
    async function detectApps() {
      const arr = v => Array.isArray(v) ? v : [];
      let [inst, procs, st] = await Promise.all([b.ps('installed'), b.ps('processes'), startupList()]);
      inst = arr(inst); procs = arr(procs); st = arr(st);
      const running = new Set((procs || []).map(p => String(p.n).toLowerCase() + '.exe'));
      const boostList = (S.get('boost') || {}).close || [];
      const out = [];
      for (const a of C.APPS) {
        const i = (inst || []).find(x => a.m.test(x.name || ''));
        const isRun = a.procs.some(p => running.has(p.toLowerCase()));
        const starts = (st || []).filter(s => a.run.test(s.name || '') || a.procs.some(p => (s.cmd || '').toLowerCase().indexOf(p.toLowerCase()) >= 0));
        if (!i && !isRun && !starts.length) continue;
        out.push({ id: a.id, name: a.name, cat: a.cat, heavy: !!a.heavy, tips: a.tips, version: i && i.version, running: isRun,
          startup: starts, boostClose: boostList.indexOf(a.id) >= 0, installed: !!i, full: i && i.name, uninst: !!(i && i.u),
          // Désinstalleur sans fenêtre (type Squirrel : Discord, Slack…) : supprime dès qu'il est lancé
          uninstDirect: !!(i && i.u && /update\.exe["']?\s+--uninstall/i.test(i.u)) });
      }
      return out;
    }
    /* Désinstaller : lance le programme de désinstallation de l'application (l'utilisateur suit ses étapes). Sans programme connu : Paramètres › Applications. */
    async function uninstallApp(id) {
      const a = C.APPS.find(x => x.id === id); if (!a) return { ok: false };
      const inst = await b.ps('installed'), i = (Array.isArray(inst) ? inst : []).find(x => a.m.test(x.name || ''));
      if (!i || !i.u) { await b.open('ms-settings:appsfeatures'); return { ok: true, settings: true }; }
      await b.runLine(i.u);
      log('uninst:' + id, 'Désinstallation : ' + a.name, 'lancée');
      return { ok: true };
    }
    async function closeApp(id) {
      const a = C.APPS.find(x => x.id === id); if (!a) return { ok: false };
      const r = await closeProcs([{ id, name: a.name, procs: a.procs, soft: SOFT.has(a.cat) }]), left = r.left.length > 0;
      log('close:' + id, 'Fermeture : ' + a.name, left ? 'laissée ouverte' : 'exécuté');
      return left ? { ok: false, msg: a.name + ' attend une réponse de votre part (travail non enregistré, enregistrement en cours…).' } : { ok: true };
    }
    /* Fermeture d'applications. Jamais l'arborescence (/T) : un jeu lancé par Steam ou Epic est un « enfant » du lanceur et serait fermé avec lui.
     * soft (navigateurs, création, capture, applications ajoutées par l'utilisateur) : fermeture normale d'abord, comme la croix de la fenêtre.
     *   Une fenêtre encore ouverte ensuite = l'application pose une question (travail à enregistrer) : elle est laissée ouverte.
     *   Sans fenêtre (restée en arrière-plan) : arrêtée, sauf les navigateurs (jamais d'arrêt forcé).
     * Autres (lanceurs, messageries, synchronisation) : la croix les cache seulement près de l'horloge, d'où l'arrêt direct. */
    const SOFT = new Set(['Navigateur', 'Création', 'Capture']);
    const isBrowser = id => (C.APPS.find(x => x.id === id) || {}).cat === 'Navigateur';
    const wait = ms => new Promise(r => setTimeout(r, b.fast ? 0 : ms));
    async function closeProcs(list) {
      const left = [], soft = list.filter(x => x.soft), low = x => x.procs.map(n => n.toLowerCase());
      for (const x of list.filter(y => !y.soft)) for (const n of x.procs) await b.run('taskkill.exe', ['/IM', n, '/F']);
      if (!soft.length) return { left };
      const names = async () => new Set(String((await b.run('tasklist.exe', ['/fo', 'csv', '/nh'])).out || '').split(/\r?\n/).map(l => (l.match(/^"([^"]+)"/) || [])[1]).filter(Boolean).map(n => n.toLowerCase()));
      for (const x of soft) for (const n of x.procs) await b.run('taskkill.exe', ['/IM', n]);
      let rest = soft;
      for (let i = 0; i < 8 && rest.length; i++) { await wait(500); const run = await names(); rest = rest.filter(x => low(x).some(n => run.has(n))); }
      if (!rest.length) return { left };
      const win = new Set([].concat((await b.ps('appProcs')) || []).filter(p => p && p.win).map(p => String(p.n).toLowerCase() + '.exe'));
      for (const x of rest) {
        if (low(x).some(n => win.has(n))) left.push(x.id);
        else if (!isBrowser(x.id)) for (const n of x.procs) await b.run('taskkill.exe', ['/IM', n, '/F']);
      }
      return { left };
    }
    /* Noms des programmes d'un jeu : celui du magasin, le vrai (alt, real) et ses variantes (also : DirectX 11, Vulkan…). */
    const low = x => String(x || '').toLowerCase(), bname = x => low(x).split(/[\\/]/).pop(), bdir = x => low(x).replace(/[\\/][^\\/]*$/, '\\');
    const gameNames = g => [g.exe, g.real].concat(g.alt || [], g.also || []).filter(Boolean).map(bname);
    /* Même jeu : même fichier, ou un de ses programmes dans le même dossier. */
    const mcJava = x => /\\javaw?\.exe$/i.test(x) && /minecraft|4297127d64ec6/i.test(x); // Minecraft a un javaw.exe par version de Java
    const sameGame = (g, exe) => (mcJava(g.exe) && mcJava(exe)) || low(g.exe) === low(exe) || low(g.real) === low(exe) || (gameNames(g).includes(bname(exe)) && (bdir(exe).startsWith(bdir(g.exe)) || bdir(g.exe).startsWith(bdir(exe)) || (!!g.real && bdir(g.real) === bdir(exe))));
    const APP_EXE = new Set([].concat(...C.APPS.map(a => a.procs.map(x => x.toLowerCase())), ['wallpaper32.exe', 'wallpaper64.exe']));
    const NOT_GAME = /^(firefox|brave|vivaldi|opera|claude|chatgpt|cursor|code|slack|whatsapp(\.root)?|telegram|notepad(\+\+)?|vlc|mpc-hc64|winrar|7zfm|winword|excel|powerpnt|outlook|olk|onenote|taskmgr|mmc|regedit|cmd|windowsterminal|obs32|msiafterburner|rtss|hwinfo64|cpuz(_x64)?|gpu-z|nvidia.*|radeonsoftware|eabackgroundservice|playnite.*|rockstar-games-launcher|hyp|discordptb|discordcanary)\.exe$/i;
    const notGame = exe => APP_EXE.has(bname(exe)) || NOT_GAME.test(bname(exe));
    /* Logiciels qui dessinent beaucoup à l'écran sans être des jeux : 3D, montage, photo, dessin technique, impression 3D, lecteurs vidéo, tests de performances. Jamais pris pour le jeu en cours. */
    const TOOL = /^(blender\w*|maya|3dsmax|cinema 4d|c4d|zbrush\w*|houdini\w*|substance.*|adobe .*|photoshop|illustrator|indesign|lightroom\w*|afterfx|premiere.*|audition|resolve|fusion360|vegas\d*|capcut|jianyingpro|filmora.*|wondershare.*|handbrake|topaz.*|shotcut|kdenlive|olive-editor|movavi.*|unity|unity hub|unrealeditor|ue4editor|godot.*|lumion|twinmotion|enscape.*|sketchup|revit|acad|sldworks|inventor|rhino|freecad|qgis.*|googleearth|ultimaker.*|cura|bambu-studio|prusa-slicer|orca-slicer|mpv(net)?|mpc-(be|hc)(64)?|potplayer\w*|kodi|plex.*|stremio.*|jellyfin.*|figma|krita|gimp.*|inkscape|affinity.*|photo|designer|publisher|losslessscaling|furmark.*|3dmark.*|cinebench|occt|superposition|heaven|valley|unigine.*|passmark.*|performancetest\w*|aida64|geekbench.*|v-ray.*|octane.*|keyshot|marmoset.*|touchdesigner|vtube ?studio|virtualbox\w*|vmware.*|vmplayer|vmconnect|mstsc|electron)$/i;
    /* Autour du jeu : lanceurs, voix, musique, capture, pilotes, manettes, réseau. Noms entiers, pour ne pas écarter un jeu qui contient ces lettres (« Rogue… », « …Fantasy »). */
    const SIDE = /launcher|vpn|anti-?cheat|^(steam(webhelper|service|tours|vr\w*)?|gameoverlayui\w*|battle\.net\w*|eadesktop|ealaunchhelper|origin(webhelperservice)?|ubisoftconnect|uplay\w*|upc|galaxyclient.*|riotclient.*|socialclub\w*|hoyoplay|hyp|playnite.*|heroic|curseforge|overwolf\w*|vortex|modorganizer|multimc|xbox\w*|gamingservices\w*|gamebar\w*|discord\w*|(ms-)?teams|zoom|skype|webex\w*|teamspeak\w*|ts3client\w*|mumble|slack|whatsapp.*|telegram.*|signal|messenger|viber|spotify|deezer|tidal|itunes|applemusic|foobar2000|aimp|winamp|vlc|voicemod\w*|voicemeeter\w*|obs(32|64)?|streamlabs.*|xsplit.*|medal\w*|bandicam|action|fraps|sharex|snippingtool|nvidia.*|nvcontainer|nvsphelper\w*|amdrs\w*|amdsoftware|radeon.*|igcc.*|arccontrol|vr(server|compositor|monitor|dashboard)|oculus\w*|ovr\w*|virtualdesktop.*|parsecd?|sunshine|moonlight|anydesk|teamviewer\w*|rustdesk|exitlag|noping|lghub\w*|logi(options\w*|tune)?|razer.*|synapse\w*|icue|corsair.*|nzxt.*|cam|steelseries.*|armoury.*|asus.*|msi ?center.*|msiafterburner|rtss\w*|hwinfo\w*|throttlestop|ds4windows|rewasd\w*|joytokey|xpadder|autohotkey\w*|wootility|wacom.*|presentmon.*|beservice\w*|zerolag.*)$/i;
    const INSTALLER = /^unins|setup|^install|installer|redist|^vc_|dxsetup|crash_?(report|handl)|crashpad/i;
    /* Nom lisible : celui écrit dans le programme, sinon le fichier ou son dossier (« eldenring », « Game-Win64-Shipping » → « Game »). */
    function gameName(exe, desc, prod) {
      if (/javaw?\.exe$/i.test(exe) && /minecraft|java-runtime|prism|curseforge|modrinth/i.test(exe)) return 'Minecraft';
      const bad = /^(bootstrappackagedgame|unreal ?engine|ue[45].*|unity.*|openjdk.*|java\b.*|electron|launcher|application|app|game|client|nw\.?js|godot.*|.*\.exe|.*-shipping)$/i;
      const good = [prod, desc].map(x => String(x || '').replace(/[™®©]/g, '').replace(/\s+/g, ' ').trim()).find(x => x.length > 1 && x.length <= 40 && !bad.test(x)); if (good) return good;
      const n = String(exe).split(/[\\/]/).pop().replace(/\.exe$/i, '').replace(/[-_](Win(64|32|GDK)[-_]Shipping|Shipping)$/i, '').replace(/[-_ ]?(x64|x86|win64|dx1[12]|vulkan|64)$/i, '');
      if (!/^(game|client|start|play|main|launch|launcher|app|project.?\w?|engine)?$/i.test(n)) return n;
      return String(exe).split(/[\\/]/).slice(0, -1).reverse().find(d => d && !/^(bin(aries)?|win(64|32|gdk)|x64|x86|64bit|32bit|content|game|client|release|[a-z]:)$/i.test(d)) || n || 'Jeu';
    }
    const gameOut = g => Object.assign({ name: g.name, exe: g.exe }, g.app ? { app: g.app } : {}, g.run ? { run: g.run } : {}, g.arg ? { arg: g.arg } : {}, g.hold ? { hold: g.hold } : {}, g.store ? { store: g.store } : {}, g.uri ? { uri: g.uri } : {}, g.real ? { real: g.real } : {}, g.gone ? { gone: true } : {},
      ...['alt', 'also'].map(k => { const l = [].concat(g[k] || []).filter(x => x && typeof x === 'string').slice(0, 5); return l.length ? { [k]: l } : {}; }));
    /* Jeu trouvé : son nom d'origine (orig) sert de repère, même si l'utilisateur l'a renommé ou si une mise à jour a changé son dossier. */
    const gid = g => low((g.store || '') + '|' + (g.orig || g.name));
    const isHidden = g => (S.get('gamesHidden') || []).some(h => low(h.exe) === low(g.exe) || gid(h) === gid(g));
    const renamed = g => { const n = (S.get('gameNames') || {})[gid(g)]; return n ? Object.assign(g, { orig: g.orig || g.name, name: n }) : g; };
    async function games() {
      const old = S.get('gamesCache') || [], ids = new Set((S.get('customGames') || []).map(g => low(g.exe)));
      const raw = await b.ps('games', { custom: (S.get('customGames') || []).map(g => g.exe) }).catch(() => null); // lecture ratée (Windows occupé) : la liste connue est gardée, un jeu ne disparaît pas
      const info = {}; for (const x of Array.isArray(raw) ? raw : old) if (x && (x.custom || !Array.isArray(raw)) && ids.has(low(x.exe))) info[low(x.exe)] = x;
      const found = (Array.isArray(raw) ? raw.filter(g => g && !g.custom && g.exe && !APP_EXE.has(bname(g.exe))) : old.filter(g => !ids.has(low(g.exe))).map(g => Object.assign({}, g, { name: g.orig || g.name }))).map(gameOut).filter(g => !isHidden(g)).map(renamed); // logiciels vendus par Steam (Wallpaper Engine, OBS…) : jamais des jeux
      const custom = (S.get('customGames') || []).map(g => { const x = info[low(g.exe)] || {}; return Object.assign(gameOut({ name: g.name, exe: g.exe, store: 'Ajouté', alt: x.alt, real: x.real, gone: x.gone }), g.orig ? { orig: g.orig } : {}); }).filter(g => !found.some(f => sameGame(f, g.exe)));
      const seen = new Set();
      const all = found.concat(custom).filter(g => !seen.has(low(g.exe)) && seen.add(low(g.exe)));
      for (const g of all) await moved(old, g).catch(() => {});
      S.set('gamesCache', all); // alt : vrai programme du jeu quand le magasin déclare un lanceur (ex. jeux Unreal : …-Shipping.exe)
      return all;
    }
    /* Dossier changé par une mise à jour (Roblox à chaque fois, jeux Xbox) : réglages Windows, emplacement de l'Accueil et date de partie suivent le jeu. */
    async function moved(old, g) {
      const l = old.filter(x => gid(x) === gid(g)), o = l.length === 1 && l[0]; if (!o || g.store === 'Ajouté') return;
      const from = o.real || o.exe, to = g.real || g.exe;
      if (low(o.exe) !== low(g.exe)) {
        const st = Object.assign({}, S.get('settings')), home = st.homeGames, pl = st.played; let ch = false;
        if (Array.isArray(home) && home.some(e => low(e) === low(o.exe))) { st.homeGames = home.map(e => (low(e) === low(o.exe) ? g.exe : e)); ch = true; }
        if (pl && pl[o.exe] && !pl[g.exe]) { st.played = Object.assign({}, pl, { [g.exe]: pl[o.exe] }); delete st.played[o.exe]; ch = true; }
        if (ch) S.set('settings', st);
      }
      if (low(from) === low(to)) return;
      const on = await ownTweaks(from); if (!on.length) return;
      await apply(on.map(id => ({ id, value: false }))); await apply(on.map(id => ({ id: id.slice(0, id.length - from.length) + to, value: true })));
    }
    async function addGame(exe, name) {
      exe = String(exe || '').trim(); { const h = (S.get('gamesHidden') || []).find(x => sameGame(x, exe)); if (h) { unhideGame(h.exe); return { ok: true, name: h.name }; } } // jeu masqué ajouté à la main : réaffiché
      const n = exe.split('\\').pop(), nm = n.replace(/\.exe$/i, '');
      if (!/\.exe$/i.test(exe)) return { ok: false, msg: 'Choisissez un programme (.exe).' };
      if (isSysProc(nm, exe) || notGame(exe)) return { ok: false, msg: n + ' n’est pas un jeu : choisissez le programme du jeu lui-même.' };
      if (INSTALLER.test(n)) return { ok: false, msg: n + ' est un programme d’installation, pas le jeu.' };
      const dup = (S.get('gamesCache') || []).concat(S.get('customGames') || []).find(g => sameGame(g, exe)); if (dup) return { ok: false, dup: true, msg: 'Déjà dans la liste : ' + dup.name + '.' };
      if (!name) { const i = (await b.ps('exeInfo', { exe }).catch(() => null)) || {}; name = gameName(exe, i.desc, i.prod); }
      const custom = S.get('customGames') || []; custom.push({ exe, name }); S.set('customGames', custom);
      return { ok: true, name, launcher: /launch/i.test(nm) };
    }
    /* Jeu reconnu à l'écran pendant un Boost mais absent de la liste : proposé dans la page Jeux, gardé sur ce PC seulement. « Ignorer » : plus jamais proposé. */
    const seenOk = exe => { const f = bname(exe), nm = f.replace(/\.exe$/, '');
      return /^[a-z]:\\.+\.exe$/i.test(exe) && !isSysProc(nm, exe) && !knownApp(nm) && !SIDE.test(nm) && !INSTALLER.test(f) && !HELPER.test(nm) && (!/^javaw?$/.test(nm) || mcJava(exe)) &&
        ![].concat(S.get('gamesCache') || [], S.get('customGames') || [], S.get('gamesHidden') || [], S.get('seenNo') || []).some(g => sameGame(g, exe)); };
    function gameSeen(exe) {
      exe = String(exe || ''); const l = S.get('gamesSeen') || []; if (!seenOk(exe) || l.some(g => sameGame(g, exe))) return false;
      S.set('gamesSeen', l.concat({ exe }).slice(-5)); return true;
    }
    async function gamesSeen() {
      const l = S.get('gamesSeen') || [], out = [];
      for (const g of l) { if (!seenOk(g.exe)) continue; // ajouté, masqué ou trouvé depuis
        const i = await b.ps('exeInfo', { exe: g.exe }).catch(() => null); if (i && !i.none) out.push({ exe: g.exe, name: gameName(g.exe, i.desc, i.prod) }); } // absent : fichier supprimé ou disque débranché
      if (l.length) S.set('gamesSeen', (S.get('gamesSeen') || []).filter(g => seenOk(g.exe)));
      return out.reverse(); // le dernier joué d'abord
    }
    function seenIgnore(exe) { S.set('gamesSeen', (S.get('gamesSeen') || []).filter(g => low(g.exe) !== low(exe))); S.set('seenNo', (S.get('seenNo') || []).concat({ exe: String(exe) }).slice(-50)); return true; }
    /* Réglages Windows posés par ZeroLag sur ce programme (plein écran classique, GPU dédié). */
    async function ownTweaks(exe) { const st = await exeStates(exe); return Object.keys(st).filter(id => st[id] === true && backups()[id]); }
    /* Retiré (jeu ajouté) ou masqué (jeu trouvé tout seul, il reviendrait à la recherche suivante) : ses réglages Windows sont remis comme avant. */
    async function removeGame(exe) {
      const cache = S.get('gamesCache') || [], g = cache.find(x => low(x.exe) === low(exe)) || { exe }; let back = 0;
      for (const x of [...new Set([g.exe, g.real].filter(Boolean))]) { const on = await ownTweaks(x); if (on.length) { await apply(on.map(id => ({ id, value: false }))); back += on.length; } }
      const custom = S.get('customGames') || [], mine = custom.some(x => low(x.exe) === low(exe)), hide = !mine && !!g.store;
      if (mine) S.set('customGames', custom.filter(x => low(x.exe) !== low(exe)));
      if (hide) S.set('gamesHidden', (S.get('gamesHidden') || []).filter(h => gid(h) !== gid(g)).concat(g));
      S.set('gamesCache', cache.filter(x => low(x.exe) !== low(exe)));
      return { ok: true, back, hidden: hide };
    }
    const hiddenGames = () => (S.get('gamesHidden') || []).map(g => ({ name: g.name, exe: g.exe, store: g.store }));
    function unhideGame(exe) {
      const l = S.get('gamesHidden') || [], g = l.find(x => low(x.exe) === low(exe)); if (!g) return { ok: false };
      S.set('gamesHidden', l.filter(x => x !== g)); const c = S.get('gamesCache') || []; if (!c.some(x => sameGame(x, g.exe))) S.set('gamesCache', c.concat(g));
      return { ok: true, name: g.name };
    }
    /* Renommé : nom gardé après les recherches et les mises à jour. Vide = nom d'origine. Les rapports de ce jeu prennent aussi le nouveau nom. */
    function renameGame(exe, name) {
      const cache = S.get('gamesCache') || [], g = cache.find(x => low(x.exe) === low(exe)); if (!g) return { ok: false, msg: 'Ce jeu n’est plus dans la liste.' };
      const was = g.name, orig = g.orig || g.name, nm = String(name || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || orig;
      const same = nm === orig, names = Object.assign({}, S.get('gameNames') || {}), k = gid(g), custom = S.get('customGames') || [], c = custom.find(x => low(x.exe) === low(exe));
      if (c) { c.name = nm; if (same) delete c.orig; else c.orig = orig; S.set('customGames', custom); } else { if (same) delete names[k]; else names[k] = nm; S.set('gameNames', names); }
      g.name = nm; if (same) delete g.orig; else g.orig = orig; S.set('gamesCache', cache);
      const own = new Set(gameNames(g)), ses = S.get('sessions') || []; if (ses.some(r => r.game === was)) S.set('sessions', ses.map(r => (r.game === was && (!r.exe || own.has(bname(r.exe))) ? Object.assign({}, r, { game: nm }) : r)));
      const tr = S.get('trend') || []; if (tr.some(r => r.g === was)) S.set('trend', tr.map(r => (r.g === was && (!r.x || own.has(r.x)) ? Object.assign({}, r, { g: nm }) : r)));
      const T = S.get('boostTest'); if (T && low(T.exe) === low(exe)) { T.name = nm; S.set('boostTest', T); }
      return { ok: true, name: nm, was };
    }
    async function procWin(exe) { return [].concat((await b.ps('procWin', { n: String(exe).replace(/\.exe$/i, '') })) || []); }
    async function exeStates(exe) { const out = {}; await Promise.all(C.exeTweaks(exe).map(async t => { out[t.id] = await opsMatch(t.ops); })); return out; }

    /* ---- moniteur : processeur, mémoire, mémoire vidéo par application ---- */
    const SYS_PROCS = /^(system|registry|memory compression|secure system|smss|csrss|wininit|winlogon|services|lsass|lsaiso|svchost|dwm|fontdrvhost|spoolsv|msmpeng|nissrv|securityhealthservice|sgrmbroker|wmiprvse|audiodg|ctfmon|sihost|taskhostw|runtimebroker|searchhost|startmenuexperiencehost|shellexperiencehost|textinputhost|explorer|conhost|dllhost|wudfhost|lsm|idle|smartscreen|applicationframehost|systemsettings|searchindexer|trustedinstaller|tiworker|mousocoreworker|powershell)$/i;
    const SELF = /^(zerolag|zerolag hub|electron)$/i;
    function isSysProc(n, path) { return SYS_PROCS.test(n) || SELF.test(n) || /^[a-z]:\\windows\\/i.test(path || ''); }
    /* Moniteur : une mesure continue tant qu'on la consulte (arrêtée 1 min après la dernière lecture), sinon une lecture ponctuelle.
     * since : date de la dernière mesure déjà reçue ; la réponse part dès qu'une plus récente arrive (jamais deux fois la même). */
    let monS = null, monLast = null, monWait = [], monIdle = null;
    function monStop() { clearTimeout(monIdle); if (monS) { const x = monS; monS = null; x.stop(); } monLast = null; }
    async function monRead(since) {
      if (!b.psStream) return b.ps('monitor');
      if (!monS) {
        const me = monS = b.psStream('monitorLoop', { pp: typeof process !== 'undefined' ? process.pid : 0, rt: b.ramTotal ? b.ramTotal() : 0 },
          r => { monLast = { r, at: Date.now() }; monWait.splice(0).forEach(f => f()); },
          () => { if (monS === me) { monS = null; monLast = null; } monWait.splice(0).forEach(f => f()); });
      }
      clearTimeout(monIdle); monIdle = setTimeout(monStop, 60000); // gardé 1 min : retour au moniteur sans nouvelle attente
      if (!monLast || Date.now() - monLast.at > 8000 || monLast.at <= (since || 0)) await new Promise(res => { monWait.push(res); setTimeout(res, 20000); });
      return monLast ? monLast.r : null;
    }
    /* Applications gourmandes pendant un Boost : lecture légère, en priorité basse (le jeu passe avant). */
    async function procCpu() {
      const r = await b.ps('procCpu', undefined, { low: true });
      const by = {};
      for (const p of [].concat((r && r.l) || []).filter(Boolean)) { const k = String(p.n).toLowerCase(); const g = by[k] || (by[k] = { name: p.n, cpu: 0, path: '' }); g.cpu += +p.c || 0; if (!g.path && p.p) g.path = p.p; }
      const out = Object.values(by).map(g => Object.assign(g, { cpu: Math.round(g.cpu * 10) / 10, sys: isSysProc(g.name, g.path), self: SELF.test(g.name) })).sort((a, c) => c.cpu - a.cpu);
      out.rx = (r && +r.rx) || 0; return out; // réception de la connexion pendant la mesure (Mb/s)
    }
    /* Jeu en cours même absent de la liste : le programme qui dessine le plus à l'écran, hors Windows et applications connues.
     * first : celui qui dessine le plus, même un jeu très léger ; top : pareil, à partir de 5 % (sûr qu'un jeu tourne). Renvoie null si Windows ne donne pas ces chiffres. Lu seulement quand un avertissement allait partir. */
    const knownApp = n => { const k = String(n || '').toLowerCase().replace(/\.exe$/, ''); return C.BACK.tree.test(k) || C.BACK.all.test(k) || TOOL.test(k) || notGame(k + '.exe'); };
    async function drawing() {
      const r = await b.ps('gpuWho', undefined, { low: true }).catch(() => null), l = [].concat((r && r.l) || []).filter(x => x && x.n); if (!l.length) return null;
      const by = {}; for (const x of l) { const k = String(x.n).toLowerCase(); (by[k] = by[k] || { k, g: 0, p: x.p }).g += +x.g || 0; }
      const t = Object.values(by).filter(x => x.g >= 1 && !isSysProc(x.k, x.p) && !SELF.test(x.k) && !knownApp(x.k) && !HELPER.test(x.k) && !SIDE.test(x.k)).sort((a, c) => c.g - a.g)[0];
      return { first: t ? t.k : null, top: t && t.g >= 5 ? t.k : null };
    }
    async function monitor(since) {
      const r = await monRead(since);
      if (!r || !r.procs) return null;
      const by = {};
      for (const p of [].concat(r.procs)) {
        const k = String(p.n).toLowerCase();
        const g = by[k] || (by[k] = { name: p.n, n: 0, cpu: 0, ram: 0, vram: 0, gpu: 0, path: '' });
        g.n++; g.cpu += +p.c || 0; g.ram += +p.m || 0; g.vram += +p.v || 0; g.gpu += +p.g || 0; if (!g.path && p.p) g.path = p.p;
      }
      const gm = new Set([].concat(...(S.get('gamesCache') || []).map(gameNames)).map(n => n.replace(/\.exe$/, '')));
      const apps = Object.values(by).map(g => Object.assign(g, { cpu: Math.round(g.cpu * 10) / 10, gpu: Math.min(100, g.gpu), sys: isSysProc(g.name, g.path), self: SELF.test(g.name), game: gm.has(g.name.toLowerCase()) }))
        .sort((a, b2) => (b2.cpu - a.cpu) || (b2.ram - a.ram));
      const gpu = typeof r.gpu === 'number' ? r.gpu : Math.min(100, apps.reduce((t, a) => t + a.gpu, 0)); // carte la plus chargée, comme dans le rapport et l'Accueil
      const disks = [].concat(r.disks || []).filter(Boolean), net = [].concat(r.net || []).filter(Boolean);
      return { at: Date.now(), sample: monLast && monLast.r === r ? monLast.at : Date.now(), cpu: r.cpu, cores: r.cores, ramTotal: r.ramTotal, ramUsed: r.ramTotal - r.ramFree, vramUsed: r.vramUsed, gpu, apps, disks, net };
    }
    const sumUp = m => m ? { cpu: m.cpu, ramUsed: m.ramUsed, vramUsed: m.vramUsed } : null;
    /* Fermer une application depuis le moniteur : jamais un processus Windows ni ZeroLag Hub. */
    const LAUNCHER = { Steam: 'steam', Epic: 'epic', 'Battle.net': 'battlenet', EA: 'ea', Ubisoft: 'ubisoft', GOG: 'gog', Riot: 'riot' };
    /* Lanceurs à garder ouverts pendant le Boost : ceux des jeux en cours et celui du jeu qu'on s'apprête à lancer (sinon le jeu se ferme ou ne démarre pas). */
    function keepLaunchers(running, exe) {
      const keep = new Set(), bn = p => String(p).split('\\').pop().toLowerCase();
      for (const g of S.get('gamesCache') || []) {
        if (!(exe && bn(g.exe) === bn(exe)) && !gameNames(g).some(p => running.has(p))) continue;
        const id = LAUNCHER[g.store] || (/\\steamapps\\/i.test(g.exe) ? 'steam' : /\\epic games\\/i.test(g.exe) ? 'epic' : /\\riot games\\/i.test(g.exe) ? 'riot' : null);
        if (id) keep.add(id);
      }
      return keep;
    }
    async function killProc(name) {
      const n = String(name || '');
      if (!/^[\w .()+-]{1,80}$/.test(n) || isSysProc(n)) return { ok: false, msg: 'Processus Windows : fermeture refusée' };
      const r = await b.run('taskkill.exe', ['/IM', n + '.exe', '/F']);
      log('kill:' + n.toLowerCase(), 'Fermeture : ' + n, r.code === 0 ? 'exécuté' : 'échec');
      return { ok: r.code === 0, msg: r.code === 0 ? '' : 'Fermeture impossible (droits administrateur ?)' };
    }
    /* Services mis en pause pendant le Boost (redémarrés à l'arrêt). */
    const fmtSz = v => v >= 1073741824 ? (v / 1073741824).toFixed(1).replace('.', ',') + ' Go' : Math.round(v / 1048576) + ' Mo';
    /* Résumé court pour la notification de Boost : seulement ce qui a vraiment été fait / mesuré. */
    function boostSummary(ns, cfg, steps) {
      const out = steps.filter(x => /^(Mémoire faible|Mémoire vidéo|Économiseur)/.test(x)); // ce qui demande votre attention d'abord : la fin d'un long message est coupée
      if (cfg.plan && ns.pw && ns.pw !== 'Équilibré') out.push(ns.pw);
      if (ns.closed.length) out.push(ns.closed.length + ' appli' + (ns.closed.length > 1 ? 's' : '') + ' fermée' + (ns.closed.length > 1 ? 's' : ''));
      if (ns.freed && (ns.freed.ram > 50 * 1048576 || ns.freed.vram > 50 * 1048576)) out.push(fmtSz(ns.freed.ram) + ' RAM' + (ns.freed.vram > 50 * 1048576 ? ' et ' + fmtSz(ns.freed.vram) + ' VRAM' : '') + ' libérés');
      if (ns.paused.length) out.push('mises à jour en pause');
      if (ns.back && ns.back.c) out.push(ns.back.c + ' programme' + (ns.back.c > 1 ? 's' : '') + ' en retrait');
      if (ns.net && ns.net.on) out.push('réseau prioritaire');
      let t = ''; for (const x of out) { if (t && (t + x).length > 80) break; t += (t ? ', ' : '') + (t ? x.charAt(0).toLowerCase() + x.slice(1) : x); } // deux lignes au plus dans la notification
      return t || 'PC en configuration jeu';
    }
    async function svcState(n) {
      const r = await b.run('sc.exe', ['query', n]);
      const m = String(r.out || '').match(/\b[1-7]\s+(RUNNING|STOPPED|START_PENDING|STOP_PENDING|PAUSED|CONTINUE_PENDING|PAUSE_PENDING)\b/);
      return m ? m[1] : null;
    }
    /* Onglet Services : type de démarrage + en cours, pour chaque service listé (start null = absent de ce PC). */
    async function svcList() {
      // ~46 appels sc.exe : 6 à la fois au lieu d'un par un (ouverture de l'onglet nettement plus rapide)
      const list = C.TWEAKS.filter(x => x.sub === 'services'), out = new Array(list.length);
      let i = 0;
      const worker = async () => { while (i < list.length) { const k = i++, t = list[k], n = t.services[0];
        let start = null, run = false;
        try { start = await H.svc.startType(n); if (start !== null) run = (await svcState(n)) === 'RUNNING'; } catch (e) {}
        out[k] = { id: t.id, name: n, start, run, saved: !!(backups()[t.id]) }; } };
      await Promise.all(Array.from({ length: 6 }, worker));
      return out;
    }
    /* ---- lecteurs (tous les disques internes) ---- */
    async function volumes() { try { const r = await b.ps('volumes'); return Array.isArray(r) ? r : r ? [r] : []; } catch (e) { return []; } }
    async function volCare() { try { return await b.ps('volCare'); } catch (e) { return null; } }
    /* v : ce que « volumes » a lu pour ce lecteur (type, format) ; les actions permises viennent de ZL_HW.diskOps, jamais de l'interface. */
    async function volAction(l, kind, v) {
      if (!/^[A-Z]$/.test(String(l))) throw new Error('Lecteur invalide');
      if (kind === 'open') { await b.open(l + ':\\'); return { ok: true }; }
      if (!b.isAdmin()) return { ok: false, code: 'ADMIN', msg: 'Droits administrateur requis' };
      const o = HW.diskOps(v || {}), con = async (cmd, what, how) => { await b.console(cmd, 'vol' + l); log('vol' + l, what + ' du lecteur ' + l + ':', 'lancée'); return { ok: true, msg: how + ' en cours dans une fenêtre séparée.', con: 'vol' + l }; };
      if (kind === 'optimize' && o.opt === 'trim') { // rapide, résultat dans l'app
        const r = await b.ps('volTrim', { l });
        if (r && r.ok) { log('vol' + l, 'TRIM du lecteur ' + l + ':', 'exécuté'); return { ok: true, msg: 'TRIM effectué.' }; }
        return r && r.no ? { ok: true, msg: o.ext ? 'Ce boîtier USB ne transmet pas le TRIM : rien à faire.' : 'Ce disque ne gère pas le TRIM : rien à faire.' } : r;
      }
      if (kind === 'optimize' && o.opt) return con('defrag ' + l + ': /O /U /V', o.hdd ? 'Défragmentation' : 'Optimisation', o.hdd ? 'Défragmentation' : 'Optimisation');
      if (kind === 'check' && o.check) return con('chkdsk ' + l + ':' + (o.check === 'scan' ? ' /scan' : ''), 'Recherche d’erreurs', 'Recherche');
      if (kind === 'fix' && o.fix) return con('chkdsk ' + l + ':' + (o.check === 'scan' ? ' /spotfix' : ' /f'), 'Réparation', 'Réparation');
      throw new Error('Action impossible sur ce lecteur');
    }
    /* Test de débit : historique des 2 derniers résultats (comparaison avant / après un réglage). */
    /* Bilan de santé : 4 lectures en parallèle, chacune facultative (null si indisponible). */
    async function health() {
      const one = n => b.ps(n).catch(() => null);
      const [disks, ev, sys, net, gpu] = await Promise.all([one('hlDisks'), one('hlEvents'), one('hlSys'), one('hlNet'), b.gpuLink ? b.gpuLink().catch(() => null) : null]);
      return { disks: disks ? arr(disks.list) : null, events: ev, sys: sys ? Object.assign({}, sys, { pnp: arr(sys.pnp) }) : null, net: netOut(net), gpu };
    }
    const netOut = n => (n ? { list: arr(n.list).map(a => Object.assign({}, a, { sm: arr(a.sm) })), signal: n.signal, bars: n.bars, band: n.band, radio: n.radio, pg: n.pg ? Object.assign({}, n.pg, { t: arr(n.pg.t) }) : null, ix: n.ix, vpn: !!n.vpn, rx: n.rx, tx: n.tx, tcp: n.tcp } : null);
    /* Page Réglages Windows › Réseau : mesure de la connexion et état des réglages de la carte. */
    async function netInfo() {
      const lazy = C.TWEAKS.filter(t => t.lazy); H.nic.at = 0;
      const [net, st] = await Promise.all([b.ps('hlNet').catch(() => null), states(lazy.map(t => t.id))]);
      return { net: netOut(net), st };
    }
    async function idxState() { try { return await b.ps('idxState'); } catch (e) { return null; } }
    async function svcHw() { try { return await b.ps('svcHw'); } catch (e) { return {}; } }
    /* Relance un service mis en pause. Boost coupé aussitôt lancé : le service finit de s'arrêter et refuse de repartir, on attend qu'il soit prêt. */
    async function svcStart(n) {
      let miss = 0;
      for (let i = 0; i < 40; i++) {
        const r = await b.run('sc.exe', ['start', n]); if (r.code === 0 || r.code === 1056) return true; // 1056 : déjà lancé
        if ([5, 1058, 1060].includes(r.code)) return false; // refusé, désactivé ou absent : inutile d'insister
        const s = await svcState(n); if (s === 'RUNNING' || s === 'START_PENDING') return true;
        if (s === 'STOPPED' ? ++miss > 6 : s !== 'STOP_PENDING') return false; // PC très occupé (mise à jour de Windows) : le refus peut durer quelques secondes
        await new Promise(k => setTimeout(k, 500));
      }
      return false;
    }
    async function svcPause(names) {
      const out = [];
      for (const n of names) if (await svcState(n) === 'RUNNING') { const r = await b.run('sc.exe', ['stop', n]); if (r.code === 0) out.push(n); }
      return out;
    }

    /* ---- applications à fermer pendant le Boost : catalogue + toute application ouverte + ajouts manuels ---- */
    const HELPER = /webview2|crashpad|helper|updater?$|update$|service$|svc$|broker|elevat|setup|install|uninst|notifier|agent$|tray$|^steamwebhelper$|^epicwebhelper$/i;
    function closeEntry(id) {
      const a = C.APPS.find(x => x.id === id); if (a) return { name: a.name, procs: a.procs, soft: SOFT.has(a.cat) };
      const c = (S.get('closeCustom') || {})[id]; return c ? { name: c.name, procs: [c.exe + '.exe'], soft: true } : null;
    }
    /* Ajouter un jeu par son processus : applications ouvertes avec une fenêtre, hors Windows et jeux déjà connus. */
    /* Surcouches ouvertes (page Compteur FPS) : seuls ces noms sont cherchés dans la liste des programmes. */
    const OVS = /^(gamebar\w*|gameoverlayui\w*|discord\w*|nvidia overlay|nvcontainer|radeonsoftware|amdrsserv)$/i;
    async function ovApps() {
      const r = await b.run('tasklist.exe', ['/FO', 'CSV', '/NH']);
      return [...new Set((r.out || '').split(/\r?\n/).map(l => (l.match(/^"([^"]+?)(?:\.exe)?"/i) || [])[1]).filter(n => n && OVS.test(n)))];
    }
    async function openProcs() {
      const procs = await b.ps('appProcs'), known = (S.get('gamesCache') || []).concat(S.get('customGames') || []);
      const out = [], seen = {};
      for (const p of (Array.isArray(procs) ? procs : [])) {
        const n = String(p.n || ''), k = n.toLowerCase(), path = String(p.path || '');
        if (!n || !p.win || seen[k] || isSysProc(n, path) || HELPER.test(n) || notGame(n + '.exe')) continue;
        if (path ? !/\.exe$/i.test(path) || known.some(g => sameGame(g, path)) : known.some(g => gameNames(g).includes(k + '.exe'))) continue;
        seen[k] = 1;
        out.push({ name: gameName(path || n + '.exe', p.desc), exe: path, mem: +p.mem || 0, lock: !path, file: n + '.exe' }); // lock : emplacement caché par l'anti-triche ou les droits administrateur
      }
      return out.sort((a, c) => a.lock - c.lock || c.mem - a.mem); // le plus gros en mémoire d'abord : c'est presque toujours le jeu
    }
    async function addGameProc(exe) {
      const p = exe && (await openProcs()).find(x => low(x.exe) === low(exe));
      if (!p) return { ok: false, msg: 'Cette application n’est plus ouverte.' };
      return addGame(p.exe, p.name);
    }
    async function closeCandidates() {
      const [apps, procs] = await Promise.all([detectApps(), b.ps('appProcs')]);
      const custom = S.get('closeCustom') || {};
      const games = new Set([].concat(...(S.get('gamesCache') || []).map(gameNames)).map(n => n.replace(/\.exe$/, ''))); // tous les programmes des jeux : jamais proposés à la fermeture
      const known = new Set([].concat(...C.APPS.map(a => a.procs.map(p => p.toLowerCase().replace(/\.exe$/, '')))));
      const out = apps.map(a => ({ id: a.id, name: a.name, running: a.running }));
      const seen = {};
      for (const p of (Array.isArray(procs) ? procs : [])) {
        const n = String(p.n || ''), k = n.toLowerCase();
        if (!n || !p.path || p.up || seen[k] || known.has(k) || games.has(k) || isSysProc(n, p.path) || HELPER.test(n)) continue;
        seen[k] = 1;
        const name = (p.desc && p.desc.length < 40 ? p.desc : n).trim();
        out.push({ id: 'proc:' + k, name, running: true, other: true, exe: n, path: p.path });
      }
      for (const id in custom) if (!out.some(o => o.id === id)) out.push({ id, name: custom[id].name, running: false, other: true, exe: custom[id].exe, path: custom[id].path });
      out.sort((a, b2) => (b2.running - a.running) || a.name.localeCompare(b2.name, 'fr'));
      return out;
    }
    /* Coche / décoche une application ; une application hors catalogue est retenue (nom, exe) pour les prochains Boosts. */
    function setClose(id, on, meta) {
      const cfg = boostConfig(); const l = new Set(cfg.close || []);
      const custom = S.get('closeCustom') || {};
      if (on) {
        if (/^proc:/.test(id)) {
          const exe = String((meta && meta.exe) || id.slice(5));
          if (!/^[\w .()+-]{1,80}$/.test(exe) || isSysProc(exe)) return { ok: false, msg: 'Processus Windows : non fermable' };
          custom[id] = { name: String((meta && meta.name) || exe).slice(0, 60), exe, path: (meta && meta.path) || '' };
        }
        l.add(id);
      } else { l.delete(id); delete custom[id]; }
      S.set('closeCustom', custom);
      return boostConfig({ close: [...l] });
    }
    function addCloseExe(path) {
      const exe = String(path).split('\\').pop().replace(/\.exe$/i, '');
      return setClose('proc:' + exe.toLowerCase(), true, { exe, name: exe.charAt(0).toUpperCase() + exe.slice(1), path });
    }

    /* ---- Boost (réglages temporaires pendant la partie) ---- */
    const BOOST_DEF = { plan: true, close: [], memCheck: true, pauseUpdate: true, sync: true, back: true, net: true, awake: true, report: false, relaunch: true, ov: false, ovPos: 'tl', ovKey: 'Alt+Shift+Z', ovLag: false, ovSys: true, ovScale: 1 };
    const DVR = ['HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR', 'HistoricalCaptureEnabled'];
    /* Options retirées du Boost : les valeurs enregistrées par les anciennes versions sont ignorées. « pauseUpdate » couvre Windows Update et l'indexation. */
    const BOOST_OLD = ['flushDns', 'gameMode', 'wifi', 'dnd', 'priority', 'dvr', 'pauseSearch', 'repFps', 'repPing', 'repProc', 'repTemp'];
    const LOW_MEM = 0.15; // alerte si moins de 15 % de mémoire libre
    function boostConfig(cfg) {
      const out = Object.assign({}, BOOST_DEF, S.get('boost'), cfg || {}); for (const k of BOOST_OLD) delete out[k];
      if (cfg) S.set('boost', out);
      return out;
    }
    /* Réglages du Boost propres à un jeu (clé : nom du .exe) : remplacent les réglages généraux pour ces options. */
    const GAME_KEYS = ['close', 'plan', 'pauseUpdate', 'sync', 'back', 'net'];
    const gameKey = exe => String(exe || '').split('\\').pop().toLowerCase();
    function gameCfgs() { const l = S.get('boostGames') || {}; for (const k in l) l[k] = pick(l[k]); return l; } // complétés : option ajoutée depuis = valeur d'origine
    function gameCfg(exe, cfg) {
      const k = gameKey(exe); if (!/^[\w .()+-]{1,80}\.exe$/i.test(k)) return null;
      const all = gameCfgs();
      if (cfg === null) { delete all[k]; S.set('boostGames', all); return null; }
      if (cfg) { const base = all[k] || pick(boostConfig()); const o = Object.assign({}, base); for (const x of GAME_KEYS) if (x in cfg) o[x] = x === 'close' ? [].concat(cfg.close || []).map(String).slice(0, 80) : !!cfg[x]; all[k] = o; S.set('boostGames', all); }
      return all[k] || null;
    }
    const pick = c => { const o = {}; for (const x of GAME_KEYS) o[x] = x === 'close' ? [].concat(c.close || []) : c[x] === undefined ? !!BOOST_DEF[x] : !!c[x]; return o; };
    /* Réglages appliqués : généraux, remplacés par ceux du jeu s'il en a. */
    function effConfig(exe) { const g = exe ? gameCfgs()[gameKey(exe)] : null; return g ? Object.assign({}, boostConfig(), pick(g)) : boostConfig(); }
    /* Boost lancé par « Jouer » : lié à ce jeu → arrêté automatiquement à sa fermeture. */
    function markGame(exe) { const st = S.get('boostState'); if (!st || !exe) return; st.game = String(exe).split('\\').pop().toLowerCase(); st.gameAt = Date.now(); S.set('boostState', st); }
    function clearGame() { const st = S.get('boostState'); if (st && st.game) { delete st.game; S.set('boostState', st); } }
    /* Priorité réseau : règle temporaire de Windows pour les programmes du jeu (le jeu lui-même n'est jamais touché). Java sert à d'autres logiciels : chemin complet. */
    const prioNames = exe => { const k = gameKey(exe), g = (S.get('gamesCache') || []).find(x => gameNames(x).includes(k)); return [...new Set((g ? gameNames(g) : []).concat(k))].map(n => (/^javaw?\.exe$/.test(n) ? (g && g.exe) || '' : n)).filter(n => /\.exe$/i.test(n) && !/["*?<>|]/.test(n)).slice(0, 8); };
    async function prioSet(exe, was) {
      const k = gameKey(exe); if (!b.isAdmin()) return { k };
      if (!effConfig(exe).net) { if (was && was.on) await b.ps('qosOff').catch(() => null); return { k }; }
      const r = await b.ps('qosOn', { names: prioNames(exe) }).catch(() => null); return { k, on: !!(r && r.ok) };
    }
    /* Jeu repéré pendant un Boost déjà lancé (bouton Boost) ou changement de jeu : la règle suit le jeu en cours. */
    async function netPrio(exe) {
      const same = () => { const st = S.get('boostState'); return !st || !exe || (st.net && st.net.k === gameKey(exe)); }; if (same()) return;
      const r = boosting.then(async () => { if (same()) return; const n = await prioSet(exe, S.get('boostState').net), st = S.get('boostState'); if (st) { st.net = n; S.set('boostState', st); } });
      boosting = r.catch(() => {}); return r;
    }
    /* Programmes de fond en retrait : le processeur sert le jeu d'abord. Mesuré sur vrai Windows : un programme qui calcule derrière un jeu
     * lui prenait jusqu'à la moitié de ses images ; en priorité basse, plus rien. Le jeu lui-même n'est jamais touché.
     * extra : programme gourmand repéré pendant la partie, ajouté s'il n'est pas dans C.BACK.never. */
    const backCan = n => { const k = String(n || '').replace(/\.exe$/i, ''); return !!k && !isSysProc(k) && !C.BACK.never.test(k); };
    async function backOn(exe, st, extra) {
      if (!b.prio) return null;
      const l = [].concat((await b.ps('procTree').catch(() => null)) || []).filter(p => p && p.n && p.id > 4).map(p => ({ n: String(p.n).toLowerCase(), k: String(p.n).toLowerCase().replace(/\.exe$/, ''), id: +p.id, p: +p.p }));
      const at = new Map(l.map(p => [p.id, p.k])), names = new Set(l.map(p => p.n)), own = new Set([].concat(...(S.get('gamesCache') || []).map(gameNames), exe ? [gameKey(exe)] : []));
      const calls = ['ms-teams.exe', 'teams.exe'].some(n => names.has(n)), old = st || { set: [], n: [], was: [] }, out = { set: old.set.slice(), n: old.n.slice(), was: old.was.slice() }, seen = new Set(out.set.map(x => x[0]));
      for (const p of l) {
        if (extra ? p.k !== extra : !(C.BACK.tree.test(p.k) || C.BACK.all.test(p.k))) continue;
        if (own.has(p.n) || !backCan(p.k) || (p.k === 'msedgewebview2' && calls)) continue; // Teams : la voix passe par ce programme
        const tree = C.BACK.tree.test(p.k); if (tree && at.get(p.p) !== p.k) continue; // programme principal d'un navigateur : laissé tel quel
        if (!tree && !out.n.includes(p.k)) out.n.push(p.k);
        const v = b.prio(p.id); if (v !== 0 && v !== 10) { if (v === 19 && !seen.has(p.id)) out.was.push(p.id); continue; } // normale ou « inférieure à la normale » (celle-ci prend encore du temps au jeu)
        if (b.prio(p.id, 19) === 19) { out.set.push(v ? [p.id, p.k, v] : [p.id, p.k]); seen.add(p.id); }
      }
      out.c = new Set(out.set.map(x => x[1])).size; return out;
    }
    /* Rendu à l'arrêt : ceux que le Boost a baissés, et ceux qu'ils ont ouverts depuis (Windows leur donne la même priorité). */
    async function backOff(st) {
      if (!st || !b.prio) return 0;
      const l = String((await b.run('tasklist.exe', ['/fo', 'csv', '/nh'])).out || '').split(/\r?\n/).map(x => x.match(/^"([^"]+)","(\d+)"/)).filter(Boolean).map(m => [+m[2], m[1].toLowerCase().replace(/\.exe$/, '')]);
      const mine = new Map((st.set || []).map(x => [x[0] + ',' + x[1], x[2] || 0])), was = new Set(st.was || []); let c = 0;
      for (const p of l) if ((mine.has(p.join()) || ((st.n || []).includes(p[1]) && !was.has(p[0]))) && b.prio(p[0]) === 19) { const v = mine.get(p.join()) || 0; if (b.prio(p[0], v) === v) c++; }
      return c;
    }
    /* Pendant la partie : programme gourmand mis en retrait à son tour. */
    /* Alerte en jeu déjà donnée récemment ? Sinon elle est notée (sur ce PC seulement). */
    function alertOnce(k, days) {
      const m = Object.assign({}, S.get('alerted')), t = Date.now(); for (const x in m) if (!(t - m[x] < 30 * 864e5) || m[x] > t) delete m[x];
      if (m[k] && t - m[k] < days * 864e5) return false; m[k] = t; S.set('alerted', m); return true;
    }
    async function backAdd(name) {
      const k = String(name || '').toLowerCase().replace(/\.exe$/, ''), st0 = S.get('boostState'); if (!st0 || !backCan(k) || !effConfig(st0.cfgGame).back) return false;
      let done = false; const r = boosting.then(async () => { const st = S.get('boostState'); if (!st) return; const o = ((st.back || {}).set || []).length, n = await backOn(null, st.back, k), s2 = S.get('boostState'); if (!n || !s2) return; done = n.set.length > o; s2.back = n; S.set('boostState', s2); });
      boosting = r.catch(() => {}); await r; return done;
    }
    const BEST = 'ded574b5-45a0-4f42-8737-46345c09c238';
    async function laptop() { let l = S.get('laptop'); if (l === null || l === undefined) l = !!((await sysinfo()) || {}).laptop; return !!l; }
    async function sysinfo() { const r = await b.ps('sysinfo'); if (r && typeof r.laptop === 'boolean') S.set('laptop', r.laptop); if (r && r.vram) S.set('vram', Math.max(0, ...[].concat(r.vram).map(x => (x && x.bytes) || 0))); return r; }
    /* La pause de Windows Update tient toute la partie : Windows relance parfois ces services de lui-même. Jamais pendant une installation. */
    async function holdPause() {
      const st = S.get('boostState'); if (!st || !st.hold) return 0;
      if ((b.wuBusy && b.wuBusy()) || await svcState('TrustedInstaller') === 'RUNNING') return 0;
      const q = await svcPause(['wuauserv', 'DoSvc'].concat((st.paused || []).includes('WSearch') ? ['WSearch'] : [])), now = S.get('boostState');
      if (q.length && now) { now.paused = [...new Set((now.paused || []).concat(q))]; S.set('boostState', now); } else if (q.length) for (const n of q) await svcStart(n);
      return q.length;
    }
    async function boostRun(on, exe) {
      const st = S.get('boostState'), gk = exe && gameCfgs()[gameKey(exe)] ? gameKey(exe) : null, cfg = effConfig(gk);
      const steps = [];
      if (on) {
        if (st) return { ok: true, already: true, state: st };
        const ns = { at: Date.now(), plan: null, closed: [], paused: [] };
        if (gk) ns.cfgGame = gk; // réglages propres à ce jeu
        const keep = () => { const c = S.get('boostState'); if (c && c.at === ns.at) for (const k of ['game', 'gameAt']) if (c[k] !== undefined) ns[k] = c[k]; S.set('boostState', ns); }; // enregistré à chaque étape : un arrêt brutal pendant l'activation reste réparable au démarrage
        const prio = exe ? prioSet(exe) : null; // en même temps que le reste : le Boost n'attend pas
        const monOn = !!monS;
        let pre = null;
        try { pre = await monitor(); ns.before = sumUp(pre); } catch (e) {} // mesure avant Boost (comparaison dans le moniteur)
        if (!monOn) monStop(); // moniteur fermé : la mesure ne continue pas pendant le chargement du jeu
        // Ryzen X3D à deux blocs de cœurs : le pilote AMD place le jeu sur les cœurs à cache 3D seulement en mode Équilibré
        let x3d = false; try { const c = await b.regGet('HKLM\\HARDWARE\\DESCRIPTION\\System\\CentralProcessor\\0', 'ProcessorNameString'); x3d = C.x3dDual(c && c.data); } catch (e) {}
        // Portable sur batterie : Performances ultimes viderait la batterie et chaufferait sans gain (Windows bride sur batterie)
        let bat = false; try { bat = !!(b.onBattery && await b.onBattery()); } catch (e) {}
        if (cfg.plan && bat) steps.push('Sur batterie : mode d’alimentation inchangé (branchez le chargeur pour la pleine puissance)');
        else if (cfg.plan) {
          const t = C.byId('powerPlan'), P = H.powerPlan;
          const lend = async idx => { if (ns.plan === idx) return; ns.planGuid = (await P.active()).guid; keep(); await P.pick(idx); };
          try {
            ns.plan = await P.get(t); const lap = !x3d && ns.plan !== 2 && await laptop();
            if (x3d) { if (ns.plan === 0) { ns.plan = null; ns.pw = 'Équilibré'; } else { await lend(0); ns.pw = 'Équilibré'; } steps.push('Mode Équilibré (Ryzen X3D : nécessaire pour placer le jeu sur les bons cœurs)'); }
            else {
              if (lap) { await lend(0); const was = await P.best(); if (was !== BEST) { ns.ov = was; keep(); if (!(await P.best(BEST))) delete ns.ov; } if (was === BEST || ns.ov !== undefined) ns.pw = 'Meilleures performances'; }
              if (!ns.pw) { try { await lend(2); ns.pw = 'Performances ultimes'; } catch (e) { await lend(1); ns.pw = 'Performances élevées'; } } // absent de ce Windows : le mode le plus proche
              steps.push(ns.pw);
            }
          } catch (e) { ns.plan = null; delete ns.planGuid; steps.push('Alimentation : ' + e.message); }
        }
        // Synchronisation cloud (OneDrive, Dropbox, Google Drive) : fermée pendant la partie si elle tourne, relancée à l'arrêt
        const toClose = [...new Set((cfg.close || []).concat(cfg.sync ? C.APPS.filter(a => a.cat === 'Cloud').map(a => a.id) : []))];
        if (toClose.length) {
          const procs = (await b.ps('processes')) || [];
          const run = new Set(procs.map(x => String(x.n).toLowerCase() + '.exe')), used = keepLaunchers(run, exe), todo = [], kept = [];
          const own = new Set([].concat(...(S.get('gamesCache') || []).map(gameNames))); // un jeu choisi par erreur dans la liste n'est jamais fermé
          for (const id of toClose) {
            const a = closeEntry(id); if (!a || a.procs.some(n => own.has(n.toLowerCase()))) continue;
            let p = null; for (const n of a.procs) { const l = procs.filter(x => String(x.n).toLowerCase() + '.exe' === n.toLowerCase()); p = p || l.find(x => x.path) || l[0]; } // programme principal d'abord : c'est lui qui sera relancé
            if (!p) continue;
            if (used.has(id)) { kept.push(a.name); continue; }
            todo.push(Object.assign({ id }, a)); ns.closed.push({ id, name: a.name, path: p.path || null });
          }
          if (todo.length) {
            keep();
            const r = await closeProcs(todo);
            if (r.left.length) { steps.push('Laissé ouvert (attend une réponse de votre part) : ' + ns.closed.filter(c => r.left.includes(c.id)).map(c => c.name).join(', ')); ns.closed = ns.closed.filter(c => !r.left.includes(c.id)); }
          }
          if (kept.length) steps.push('Laissé ouvert (nécessaire au jeu) : ' + kept.join(', '));
          if (ns.closed.length) steps.push(ns.closed.length > 1 ? ns.closed.length + ' applications fermées' : '1 application fermée');
          // Libéré = consommation mesurée juste avant la fermeture (chiffre réel, pas une estimation)
          if (pre && ns.closed.length) {
            const names = new Set(); for (const c of ns.closed) for (const n of (closeEntry(c.id) || { procs: [] }).procs) names.add(n.toLowerCase().replace(/\.exe$/, ''));
            ns.freed = pre.apps.filter(a => names.has(a.name.toLowerCase())).reduce((t, a) => ({ ram: t.ram + a.ram, vram: t.vram + a.vram, cpu: t.cpu + a.cpu }), { ram: 0, vram: 0, cpu: 0 });
          }
        }
        const back = cfg.back ? backOn(exe).catch(() => null).then(r => { ns.back = r; keep(); }) : null;
        if (cfg.pauseUpdate) { // Windows Update et indexation
          if (!b.isAdmin()) steps.push('Windows Update et indexation : droits administrateur requis pour la pause');
          else {
            const p = await svcPause(['WSearch']); ns.paused.push(...p); keep(); if (p.length) steps.push('Indexation en pause');
            if (b.wuBusy && b.wuBusy()) steps.push('Pilotes en cours d’installation par Windows Update : pas de pause');
            else if (await svcState('TrustedInstaller') === 'RUNNING') steps.push('Mise à jour Windows en cours d’installation : pas de pause');
            else { const q = await svcPause(['wuauserv', 'UsoSvc', 'DoSvc']); ns.paused.push(...q); ns.hold = true; keep(); if (q.length) steps.push('Windows Update en pause'); }
          }
        }
        if (back) { await back; if (ns.back && ns.back.c) steps.push(ns.back.c + (ns.back.c > 1 ? ' programmes de fond en retrait' : ' programme de fond en retrait')); }
        if (prio) { ns.net = await prio; keep(); if (ns.net.on) steps.push('Priorité réseau au jeu'); }
        if (cfg.memCheck || cfg.plan) {
          try {
            const m = await b.ps('memFree'), GO = 1073741824, go = x => (x / GO).toFixed(1).replace('.', ',') + ' Go';
            // Applications encore ouvertes qui prennent le plus (ni Windows, ni le jeu, ni celles que le Boost vient de fermer) : nommées, pour savoir quoi fermer
            const shut = new Set([].concat(...ns.closed.map(c => (closeEntry(c.id) || { procs: [] }).procs)).map(bname)), open = ((pre && pre.apps) || []).filter(a => !a.sys && !a.self && !a.game && !shut.has(a.name.toLowerCase() + '.exe'));
            const top = (k, min) => open.filter(a => a[k] >= min).sort((a, c) => c[k] - a[k]).slice(0, 2).map(a => a.name + ' (' + go(a[k]) + ')').join(' et ');
            if (cfg.memCheck && m && m.total && m.free / m.total < LOW_MEM) { ns.lowMem = m; steps.push('Mémoire faible : ' + go(m.free) + ' libres, fermez ' + (top('ram', 0.4 * GO) || 'des applications lourdes')); }
            const vt = S.get('vram') || 0, vo = open.reduce((t, a) => t + a.vram, 0); // carte de 8 Go ou moins : 1 Go pris ailleurs manque au jeu
            if (cfg.memCheck && vt && vt <= 8.5 * GO && vo >= GO && top('vram', 0.4 * GO)) steps.push('Mémoire vidéo : ' + go(vo) + ' pris hors du jeu, fermez ' + top('vram', 0.4 * GO));
            if (m && m.saver === true && !bat) { ns.saver = true; steps.push('Économiseur d’énergie de Windows actif : il bride votre PC, coupez-le dans Paramètres › Système › Alimentation'); }
          } catch (e) {}
        }
        keep();
        log('boost', 'Boost', 'activé');
        return { ok: true, steps, state: ns, summary: boostSummary(ns, cfg, steps) };
      }
      if (!st) return { ok: true, already: true };
      if (st.ov !== undefined) { try { await H.powerPlan.best(st.ov); if (!st.planGuid) steps.push('Alimentation restaurée'); } catch (e) {} }
      if (st.plan !== null && st.plan !== undefined && st.plan !== 2 && (st.planGuid || (st.plan >= 0 && !(st.ov !== undefined && st.plan === 0)))) { // mode du fabricant ou personnel compris (planGuid)
        try { if (!(st.planGuid && await H.powerPlan.use(st.planGuid)) && st.plan >= 0) await H.powerPlan.pick(st.plan); steps.push('Alimentation restaurée'); } catch (e) {}
      }
      await Promise.all((st.paused || []).map(n => svcStart(n).catch(() => false)));
      if ((st.paused || []).length) steps.push('Indexation / Windows Update relancés');
      if (st.back) { try { if (await backOff(st.back)) steps.push('Programmes de fond remis comme avant'); } catch (e) {} }
      if (st.net && st.net.on) { try { await b.ps('qosOff'); steps.push('Priorité réseau retirée'); } catch (e) {} }
      // Boost lancé par une version d'avant la 1.1.15 (enregistrement en pause, priorité du jeu) : rendu aussi
      if (st.dvr) { try { await b.regSet(DVR[0], DVR[1], st.dvr.type, st.dvr.data); steps.push('Enregistrement en arrière-plan rétabli'); } catch (e) {} }
      for (const p of st.prio || []) { try { await b.ps('setPriority', { n: p.n, c: p.prev || 'Normal' }); } catch (e) {} }
      S.set('boostState', null);
      if (cfg.relaunch) for (const c of st.closed || []) if (c.path) { try { await b.open(c.path); } catch (e) {} }
      log('boost', 'Boost', 'désactivé');
      return { ok: true, steps };
    }

    /* Un seul démarrage ou arrêt à la fois : double clic, Boost auto et zone de notification ne se croisent plus. */
    let boosting = Promise.resolve();
    const boost = (on, exe) => { const r = boosting.then(() => boostRun(on, exe)); boosting = r.catch(() => {}); return r; };

    /* Rapports de partie (gardés sur le PC, 20 derniers) et suivi des FPS par jeu (quelques nombres par partie, gardés plus longtemps).
     * Renvoie la baisse durable qui vient d'apparaître pour ce jeu (dite une seule fois), sinon null. */
    function addSession(r) {
      const had = trend(), l = S.get('sessions') || []; l.unshift(r); S.set('sessions', l.slice(0, 20)); log('session', 'Rapport de partie', (r.verdicts[0] || {}).t || '');
      const o = TR.rec(r); if (!o) return null;
      const T = TR.add(had, o); S.set('trend', T);
      const g = TR.games(T).find(x => x.key === o.g.toLowerCase()), d = g && TR.drop(g.list), told = S.get('trendTold') || {}; if (!d || told[g.key] === d.since) return null;
      told[g.key] = d.since; S.set('trendTold', told); return d;
    }
    /* Première fois : les rapports déjà gardés donnent les premiers points. */
    function trend() { const t = S.get('trend'); return t || (S.get('sessions') || []).filter(r => r.v === 2).map(TR.rec).filter(Boolean); }

    /* Test du Boost : une partie sans, une partie avec, sur le même jeu. { exe, key, name, at, step: 'off' | 'on' | 'done', off, on } ; abandonné seul après 7 jours. */
    function boostTest() { const T = S.get('boostTest'); if (T && T.step !== 'done' && Date.now() - (T.seen || T.at) > 7 * 864e5) { S.set('boostTest', null); return null; } return T || null; }
    function boostTestStart(exe) {
      const g = (S.get('gamesCache') || []).find(x => low(x.exe) === low(exe)); if (!g) return null;
      S.set('boostTest', { exe: g.exe, key: gameKey(g.exe), name: g.name, at: Date.now(), step: 'off' }); return boostTest();
    }
    function boostTestStop() { S.set('boostTest', null); return true; }
    /* Partie du jeu testé terminée. Renvoie ce qu'il faut dire : trop courte, FPS non lus, première partie faite, test fini (null : ne concerne pas le test). */
    function boostTestAdd(r, boosted, key) {
      const T = boostTest(); if (!T || T.step === 'done' || key !== T.key || (T.step === 'on') !== !!boosted) return null;
      if (r.dur < TR.TEST_MIN) return { s: 'short', T };
      const o = TR.rec(r); if (!o) return { s: 'nofps', T };
      T[T.step] = o; T.seen = Date.now(); T.step = T.step === 'off' ? 'on' : 'done'; S.set('boostTest', T);
      return { s: T.step === 'on' ? 'next' : 'done', T };
    }
    const sessions = () => (S.get('sessions') || []).filter(r => ((r.verdicts || [])[0] || {}).id !== 'short'); // anciens rapports de moins de 2 minutes : plus affichés

    return { retireOld: serial(retireOld), retired, addSession, sessions, trend, boostTest, boostTestStart, boostTestStop, boostTestAdd, drift: serial(drift), driftKeep, winVer, health, netInfo, netPrio, alertOnce, backAdd, backCan, openProcs, ovApps, addGameProc, hiddenGames, unhideGame, renameGame, procWin, svcList, svcHw, volumes, volAction, volCare, idxState, uninstallApp, snapshot, restoreOriginal: serial(restoreOriginal), windowsDefaults: serial(windowsDefaults), original: () => { const o = S.get('original'); return o ? { at: o.at } : null; }, mine: () => Object.keys(backups()).filter(id => !id.startsWith('exe:')), states, apply: serial(apply), action, startupList, startupSet, detectApps, closeApp, games, addGame, removeGame: serial(removeGame), exeStates,
      cachedGames: () => S.get('gamesCache') || [], boost, gameCfg, gameCfgs, effConfig, markGame, clearGame, boostConfig, closeCandidates, setClose, addCloseExe, monitor, monStop, procCpu, drawing, knownApp, gameSeen, gamesSeen, seenIgnore, seenAdd: async exe => { const g = (S.get('gamesSeen') || []).find(x => low(x.exe) === low(exe)); return g ? addGame(g.exe) : { ok: false, msg: 'Ce jeu n’est plus proposé.' }; }, killProc, isSysProc, boostState: () => S.get('boostState') || null,
      history: () => S.get('history') || [], note: log, backups,
      settings(p) { if (p) S.set('settings', Object.assign({}, S.get('settings'), p)); return Object.assign({ intro: true, restoreFirst: true, tray: true, autoBoost: false, autostart: false, bgAlert: true, boostNotify: true, updCheck: true, homeBars: false }, S.get('settings')); },
      sysinfo, holdPause, isAdmin: () => b.isAdmin(), _H: H };
  }

  const E = { createEngine, norm, same };
  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.ZL_ENGINE = E;
})(typeof window !== 'undefined' ? window : globalThis);
