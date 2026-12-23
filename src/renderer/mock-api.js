/* Simulation d'un PC Windows pour l'aperçu dans un navigateur et les tests d'interface.
 * Utilise le VRAI moteur (shared/engine.js) avec un registre et des commandes simulés.
 * Chargé seulement si window.zlBridge est absent (hors Electron). */
(function () {
  'use strict';
  if (window.zlBridge) return;
  const C = window.ZL_CATALOG, E = window.ZL_ENGINE;
  const q = new URLSearchParams(location.search);
  const ADMIN = q.get('admin') !== '0';
  const wait = ms => new Promise(r => setTimeout(r, q.has('fast') ? 0 : ms));
  const LS = 'zl.mock.';
  const store = {
    get: k => { try { const v = localStorage.getItem(LS + k); return v === null ? null : JSON.parse(v); } catch (e) { return null; } },
    set: (k, v) => { if (v === null || v === undefined) localStorage.removeItem(LS + k); else localStorage.setItem(LS + k, JSON.stringify(v)); }
  };
  const REG = store.get('_reg') || {
    'HKCU\\Control Panel\\Mouse|MouseSpeed': { type: 'REG_SZ', data: '1' },
    'HKCU\\Control Panel\\Mouse|MouseThreshold1': { type: 'REG_SZ', data: '6' },
    'HKCU\\Control Panel\\Mouse|MouseThreshold2': { type: 'REG_SZ', data: '10' },
    'HKCU\\Control Panel\\Desktop|MenuShowDelay': { type: 'REG_SZ', data: '400' },
    'HKCU\\Control Panel\\Desktop|UserPreferencesMask': { type: 'REG_BINARY', data: '9E1E078012000000' },
    'HKCU\\Control Panel\\Desktop\\WindowMetrics|MinAnimate': { type: 'REG_SZ', data: '1' },
    'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Power|HibernateEnabled': { type: 'REG_DWORD', data: 1 },
    'HKCU\\System\\GameConfigStore|GameDVR_Enabled': { type: 'REG_DWORD', data: 1 }
  };
  const saveReg = () => store.set('_reg', REG);
  const SVC = Object.assign({ DiagTrack: 2, MapsBroker: 2, RetailDemo: 3, Fax: 3, Spooler: 2, stisvc: 3, bthserv: 3, BTAGService: 3, WbioSrvc: 3, SCardSvr: 3, ScDeviceEnum: 3, SCPolicySvc: 3,
    TermService: 3, UmRdpService: 3, SessionEnv: 3, XblAuthManager: 3, XblGameSave: 3, XboxNetApiSvc: 3, lfsvc: 3, PhoneSvc: 3, WpcMonSvc: 3, WerSvc: 3, wisvc: 3, icssvc: 3, SensorService: 3, SensorDataService: 3 }, store.get('_svc') || {});
  const NAMES = { 0: 'BOOT_START', 1: 'SYSTEM_START', 2: 'AUTO_START', 3: 'DEMAND_START', 4: 'DISABLED' };
  let plan = store.get('_plan') || C.POWER.balanced;
  let dns = store.get('_dns') || '';
  const PLAN_NAMES = { [C.POWER.balanced]: 'Utilisation normale', [C.POWER.high]: 'Performances élevées' };
  const ULT = 'a1b2c3d4-0000-4000-8000-000000000001';

  const PRIO = {};
  const backend = {
    gpuLink: async () => ({ name: 'NVIDIA GeForce RTX 4070 SUPER', w: /[?&]pcie4/.test(location.search) ? 4 : 16, wmax: 16 }),
    store,
    isAdmin: () => ADMIN,
    prio(pid, v) { if (v === undefined) return PRIO[pid] || 0; PRIO[pid] = v; return v; },
    async regGet(k, n) { await wait(2); const v = REG[k + '|' + n]; return v ? { type: v.type, data: v.data } : null; },
    async regSet(k, n, t, d) { if (/^HKLM/.test(k) && !ADMIN) throw Object.assign(new Error('Accès refusé par Windows'), { code: 'ADMIN' }); REG[k + '|' + n] = { type: t, data: d }; saveReg(); },
    async regDel(k, n) { delete REG[k + '|' + n]; saveReg(); },
    async run(file, args) {
      await wait(60);
      const a = args.join(' ');
      if (file === 'powercfg.exe') {
        if (a === '/getactivescheme') return { code: 0, out: 'GUID du mode de gestion de l’alimentation : ' + plan + ' (' + (PLAN_NAMES[plan] || (plan === ULT ? 'Performances optimales' : 'Autre')) + ')' };
        if (a === '/list') return { code: 0, out: Object.keys(PLAN_NAMES).concat(store.get('_ult') ? [ULT] : []).join('\n') };
        if (args[0] === '-duplicatescheme') { store.set('_ult', true); return { code: 0, out: 'GUID du mode de gestion de l’alimentation : ' + ULT + ' (Performances optimales)' }; }
        if (args[0] === '/setactive') { plan = args[1]; store.set('_plan', plan); return { code: 0, out: '' }; }
        if (args[0] === '/q') return { code: 0, out: 'Index 000\nIndex 003\nAC: 0x0000000' + (store.get('_wlpw') === null ? 1 : store.get('_wlpw')) + '\nDC: 0x00000002' };
        if (args[0] === '/setacvalueindex') { store.set('_wlpw', Number(args[4])); return { code: 0, out: '' }; }
        if (args[0] === '/overlaysetactive') { REG['HKLM\\SYSTEM\\CurrentControlSet\\Control\\Power\\User\\PowerSchemes|ActiveOverlayAcPowerScheme'] = { type: 'REG_SZ', data: args[1] === 'overlay_scheme_none' ? '' : args[1] }; return { code: 0, out: '' }; }
        if (args[0] === '/hibernate') { REG['HKLM\\SYSTEM\\CurrentControlSet\\Control\\Power|HibernateEnabled'] = { type: 'REG_DWORD', data: args[1] === 'off' ? 0 : 1 }; saveReg(); return { code: 0, out: '' }; }
      }
      if (file === 'sc.exe' && ['query', 'stop', 'start'].includes(args[0])) {
        const RUN = Object.assign({ WSearch: 1, wuauserv: 1, UsoSvc: 1, DoSvc: 1, TrustedInstaller: 0, Spooler: 1, bthserv: 1, XblAuthManager: 1, lfsvc: 1 }, store.get('_run') || {});
        if (!(args[1] in RUN) && !(args[1] in SVC)) return { code: 1060, out: '' };
        if (args[0] === 'query') return { code: 0, out: '        STATE              : ' + (RUN[args[1]] ? '4  RUNNING' : '1  STOPPED') };
        RUN[args[1]] = args[0] === 'start' ? 1 : 0; store.set('_run', RUN); return { code: 0, out: '' };
      }
      if (file === 'sc.exe') {
        const s = args[1];
        if (!(s in SVC)) return { code: 1060, out: 'Le service spécifié n’existe pas.' };
        if (args[0] === 'qc') return { code: 0, out: '        START_TYPE         : ' + SVC[s] + '   ' + NAMES[SVC[s]] };
        if (args[0] === 'config') { SVC[s] = ({ disabled: 4, auto: 2, 'delayed-auto': 2, demand: 3 })[args[3]]; store.set('_svc', SVC); }
        return { code: 0, out: '' };
      }
      if (file === 'ipconfig.exe') return { code: 0, out: 'Configuration IP de Windows\nCache de résolution DNS vidé.' };
      if (file === 'netsh.exe') return { code: 0, out: 'Réinitialisation réussie. Redémarrez l’ordinateur pour terminer.' };
      return { code: 0, out: '' };
    },
    async ps(name, p) {
      await wait(name === 'games' ? 900 : 350);
      return PSM[name] ? PSM[name](p) : { ok: true };
    },
    console() {}, consoles: () => [], async open() {}, runLine() {}
  };

  const GB = 1024 ** 3, MB = 1024 ** 2;
  /* Courbe de FPS de démonstration (tirage fixe : images identiques d’un essai à l’autre). */
  const demoCurve = (seed, base, amp, n, d, st) => { let z = seed; const R = () => (z = (z * 16807) % 2147483647) / 2147483647, f = [], s = []; let v = base; for (let i = 0; i < n; i++) { v += (base - v) * 0.25 + (R() - 0.5) * amp; f.push(Math.round(i < 2 ? v * 0.6 : v)); s.push(st.includes(i) ? 1 + Math.floor(R() * 4) : 0); } return { f, s, d }; };
  // Lecteurs d'exemple ; ?disks : tous les cas (USB, FAT32, ReFS, RAID, verrouillé, en panne)
  const CARE = { task: !/[?&]nocare/.test(location.search), trim: true, ss: false }, VOLS = [
    { l: 'C', label: 'Windows', size: 999 * GB, free: 412 * GB, media: 'SSD', bus: 'NVMe', disk: 'Samsung SSD 990 PRO 2TB', sys: true, wear: 3, temp: 41 },
    { l: 'D', label: 'Jeux', size: 1863 * GB, free: 214 * GB, media: 'HDD', bus: 'SATA', disk: 'ST2000DM008', wear: 0, temp: 34 },
    { l: 'E', label: 'Données', size: 931 * GB, free: 37 * GB, health: 'Warning', op: 'Spot Fix Needed', media: 'SSD', bus: 'SATA', disk: 'Samsung SSD 870 EVO 1TB', wear: 12, temp: 36 }].concat(!/[?&]disks/.test(location.search) ? [] : [
    { l: 'F', label: 'Sauvegarde', size: 3725 * GB, free: 1900 * GB, media: 'HDD', bus: 'USB', disk: 'WD Elements 25A3', wear: null, temp: null },
    { l: 'G', label: 'SSD PORTABLE', fs: 'exFAT', size: 931 * GB, free: 500 * GB, media: 'SSD', bus: 'USB', disk: 'Samsung PSSD T7', wear: null, temp: null },
    { l: 'H', label: '', fs: 'exFAT', size: 465 * GB, free: 100 * GB, media: 'Unspecified', bus: 'USB', disk: 'Generic USB', wear: null, temp: null },
    { l: 'I', label: 'Grappe', size: 7450 * GB, free: 4000 * GB, media: 'Unspecified', bus: 'RAID', disk: 'Intel Raid 1 Volume', wear: null, temp: null },
    { l: 'J', label: 'Dev', fs: 'ReFS', size: 200 * GB, free: 150 * GB, media: 'SSD', bus: 'NVMe', disk: 'WD_BLACK SN850X', ph: 'Warning', wear: 92, temp: 66 },
    { l: 'K', label: '', fs: '', size: 0, free: 0, health: 'Unknown', media: 'SSD', bus: 'NVMe', disk: 'WD_BLACK SN850X' }]);
  const NIC = () => store.get('_nic') || (/[?&]goodnet/.test(location.search) ? { '*EEE': '0', EnableGreenEthernet: '0' } : { '*EEE': '1', EnableGreenEthernet: '1', MIMOPowerSaveMode: '0', RoamingPreferredBandType: '0', RoamAggressiveness: '2' });
  const DEMO_T = Math.floor(Date.now() / 3600e3) * 3600e3; // rapports d'exemple : dates fixes
  const sizes = store.get('_sizes') || { tempScan: 3.4 * GB, shaderScan: 1.9 * GB, recycleScan: 640 * MB, wuScan: 2.7 * GB };
  for (const [k, v] of Object.entries({ b0: 820 * MB, b1: 460 * MB, b2: 310 * MB, pkgScan: 1.3 * GB, werScan: 540 * MB })) if (!(k in sizes)) sizes[k] = v;
  const clean = k => () => { const f = sizes[k]; sizes[k] = Math.round(f * 0.04); store.set('_sizes', sizes); return { ok: true, freed: f - sizes[k], left: sizes[k] }; };
  const startup = store.get('_startup') || [
    { name: 'Discord', cmd: 'C:\\Users\\Joueur\\AppData\\Local\\Discord\\Update.exe --processStart Discord.exe', hive: 'HKCU', src: 'run', enabled: true },
    { name: 'Steam', cmd: '"C:\\Program Files (x86)\\Steam\\steam.exe" -silent', hive: 'HKCU', src: 'run', enabled: true },
    { name: 'OneDrive', cmd: '"C:\\Program Files\\Microsoft OneDrive\\OneDrive.exe" /background', hive: 'HKCU', src: 'run', enabled: true },
    { name: 'Spotify', cmd: 'C:\\Users\\Joueur\\AppData\\Roaming\\Spotify\\Spotify.exe --autostart --minimized', hive: 'HKCU', src: 'run', enabled: true },
    { name: 'EpicGamesLauncher', cmd: '"C:\\Program Files (x86)\\Epic Games\\Launcher\\Portal\\Binaries\\Win64\\EpicGamesLauncher.exe" -silent', hive: 'HKCU', src: 'run', enabled: false },
    { name: 'MicrosoftEdgeAutoLaunch_A5DFC0AC54FB70446228C828BD41D255', cmd: '"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe" --no-startup-window --win-session-start', hive: 'HKCU', src: 'run', enabled: false },
    { name: 'SecurityHealth', cmd: '%windir%\\system32\\SecurityHealthSystray.exe', hive: 'HKLM', src: 'run', enabled: true },
    { name: 'RtkAudUService', cmd: '"C:\\Windows\\System32\\DriverStore\\FileRepository\\realtekservice.inf_amd64\\RtkAudUService64.exe" -background', hive: 'HKLM', src: 'run', enabled: true },
    { name: 'lghub', cmd: '"C:\\Program Files\\LGHUB\\lghub.exe" --background', hive: 'HKLM', src: 'run32', enabled: true },
    { name: 'Wallpaper Engine.lnk', cmd: 'C:\\Users\\Joueur\\AppData\\Roaming\\Microsoft\\Windows\\Start Menu\\Programs\\Startup\\Wallpaper Engine.lnk', hive: 'HKCU', src: 'folder', enabled: true }
  ];
  const PSM = {
    sysinfo: () => ({ modules: /[?&]chan/.test(location.search) ? 1 : 2, ramMhz: 4800, ramFree: 17.2 * GB, cpu: 'AMD Ryzen 7 7800X3D 8-Core Processor', cores: 8, threads: 16, mhz: 4201, ram: 34359738368, maker: 'Micro-Star International', model: 'MS-7D76',
      gpus: [{ name: 'NVIDIA GeForce RTX 4070 SUPER', driver: '32.0.15.6614', hz: 60, maxHz: 165, drvAge: 410, w: q.has('igpu') ? null : 2560, h: q.has('igpu') ? null : 1440 }, { name: 'AMD Radeon(TM) Graphics', driver: '31.0.21912.14', hz: q.has('igpu') ? 60 : null, maxHz: q.has('igpu') ? 165 : null, drvAge: 300, w: q.has('igpu') ? 2560 : null, h: q.has('igpu') ? 1440 : null }].slice(0, q.has('1gpu') ? 1 : 2),
      ramParts: ['F5-6000J3038F16G', 'F5-6000J3038F16G'], ramRated: 4800, pf: (({ auto, set, use }) => ({ auto, set, use }))(PSM.pfGet()), vram: [{ name: 'NVIDIA GeForce RTX 4070 SUPER', bytes: 12884901888 }],
      os: 'Microsoft Windows 11 Famille', build: '26100', ver: '24H2', uptime: 7400, fastBoot: 1, laptop: /[?&]portable/.test(location.search), saver: /[?&]saver/.test(location.search), onBattery: false, sysMedia: 'SSD', vbs: 2, ramType: 34,
      disks: [{ name: 'Samsung SSD 990 PRO 2TB', media: 'SSD', bus: 'NVMe', size: 2000398934016 }, { name: 'ST2000DM008', media: 'HDD', bus: 'SATA', size: 2000398934016 }, { name: 'Samsung SSD 870 EVO 1TB', media: 'SSD', bus: 'SATA', size: 1000204886016 }],
      cFree: 412 * GB, cUsed: 1450 * GB, ramMods: [{ maker: 'G Skill Intl', size: 17179869184 }, { maker: 'G Skill Intl', size: 17179869184 }],
      board: { maker: 'Micro-Star International Co., Ltd.', model: 'MAG B650 TOMAHAWK WIFI (MS-7D75)' }, bios: { ver: '1.A0', date: '2024-09-12' },
      displays: [{ name: 'DELL P2422H', w: 1920, h: 1080, hz: 60 }, { name: 'XV272U V3', w: 2560, h: 1440, hz: 165 }], monitors: [{ name: 'XV272U V3', brand: 'ACR', inch: 27 }, { name: 'DELL P2422H', brand: 'DEL', inch: 24 }], modes: [{ w: 2560, h: 1440, hz: 165 }, { w: 1920, h: 1080, hz: 60 }] }),
    startupList: () => startup.map(s => Object.assign({}, s, { enabled: (() => { const v = REG[s.hive + '\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\' + ({ run: 'Run', run32: 'Run32', folder: 'StartupFolder' })[s.src] + '|' + s.name]; return v ? !(parseInt(v.data.slice(0, 2), 16) & 1) : s.enabled; })() })),
    installed: () => [{ name: 'Steam', version: '2.10.91.91', u: '"C:\\Program Files (x86)\\Steam\\uninstall.exe"' }, { name: 'Discord', version: '1.0.9175', u: 'C:\\Users\\Joueur\\AppData\\Local\\Discord\\Update.exe --uninstall' }, { name: 'Epic Games Launcher', version: '1.3.128' }, { name: 'Spotify', version: '1.2.52' },
      { name: 'Microsoft OneDrive', version: '24.226' }, { name: 'NVIDIA App', version: '11.0.1' }, { name: 'Logitech G HUB', version: '2024.9' }, { name: 'OBS Studio', version: '31.0.0' },
      { name: 'Google Chrome', version: '131.0' }, { name: 'Microsoft Edge', version: '159.0.4402.72' }, { name: 'Wallpaper Engine', version: '2.5' }, { name: 'Battle.net', version: '2.39' }],
    monitor: () => {
      const j = v => Math.max(0, v * (0.85 + Math.random() * 0.3));
      const P = [['cs2', 38, 3.1 * GB, 5.2 * GB, 71, 'C:\\Steam\\steamapps\\common\\Counter-Strike Global Offensive\\game\\bin\\win64\\cs2.exe'], ['chrome', 6.5, 1.9 * GB, 420 * MB, 3, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'], ['chrome', 2.1, 600 * MB, 0, 0, ''],
        ['Discord', 3.2, 640 * MB, 310 * MB, 2, 'C:\\Users\\Joueur\\AppData\\Local\\Discord\\app-1.0.9175\\Discord.exe'], ['steamwebhelper', 1.4, 420 * MB, 120 * MB, 1, ''], ['steam', 0.6, 180 * MB, 30 * MB, 0, ''], ['wallpaper64', 4.8, 260 * MB, 380 * MB, 6, ''],
        ['OneDrive', 12.4, 210 * MB, 0, 0, ''], ['Spotify', 0.9, 330 * MB, 90 * MB, 0, ''], ['lghub', 0.7, 150 * MB, 40 * MB, 0, ''], ['gameoverlayui', 0.3, 60 * MB, 80 * MB, 0, ''],
        ['dwm', 2.2, 180 * MB, 640 * MB, 4, 'C:\\Windows\\System32\\dwm.exe'], ['MsMpEng', 1.1, 310 * MB, 0, 0, ''], ['explorer', 0.8, 140 * MB, 90 * MB, 0, 'C:\\Windows\\explorer.exe'], ['svchost', 1.6, 520 * MB, 0, 0, 'C:\\Windows\\System32\\svchost.exe']];
      const procs = P.map((x, i) => ({ i: 1000 + i, n: x[0], c: Math.round(j(x[1]) * 10) / 10, m: Math.round(j(x[2])), v: Math.round(x[3]), g: Math.round(j(x[4])), p: x[5] }));
      const disks = [{ l: 'C', r: Math.round(j(42 * MB)), w: Math.round(j(8 * MB)), a: Math.round(j(18)) }, { l: 'D', r: Math.round(j(96 * MB)), w: Math.round(j(1.2 * MB)), a: Math.round(j(64)) }, { l: 'E', r: 0, w: Math.round(j(0.2 * MB)), a: 1 }];
      const net = [{ n: 'Intel[R] Ethernet Controller I225-V', rx: Math.round(j(2.4 * MB)), tx: Math.round(j(310 * 1024)), bw: 2500000000 }, { n: 'Hyper-V Virtual Ethernet Adapter', rx: 0, tx: 0, bw: 10000000000 }];
      return { cpu: Math.round(j(31)), cores: 16, ramTotal: 34359738368, ramFree: Math.round(j(17.4 * GB)), vramUsed: Math.round(j(7.6 * GB)), procs, disks, net };
    },
    memFree: () => ({ free: 9.6 * GB, total: 31.9 * GB }),
    appProcs: () => [{ n: 'Discord', path: 'C:\\Program Files\\WindowsApps\\Discord_1.0\\Discord.exe', desc: 'Discord', win: false }, { n: 'claude', path: 'C:\\Users\\Joueur\\AppData\\Local\\AnthropicClaude\\app-1.0\\claude.exe', desc: 'Claude', win: true },
      { n: 'TikTok', path: 'C:\\Program Files\\WindowsApps\\BytedancePte.Ltd.TikTok_1.0\\TikTok.exe', desc: 'TikTok', win: true }, { n: 'msedgewebview2', path: 'C:\\Program Files (x86)\\Microsoft\\EdgeWebView\\msedgewebview2.exe', desc: 'Microsoft Edge WebView2', win: false },
      { n: 'explorer', path: 'C:\\Windows\\explorer.exe', desc: 'Explorateur Windows', win: true }, { n: 'chrome', path: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', desc: 'Google Chrome', win: true },
      { n: 'eldenring', path: 'D:\\Jeux\\ELDEN RING\\Game\\eldenring.exe', desc: 'ELDEN RING™', win: true, mem: 9.2 * GB }, { n: 'VALORANT-Win64-Shipping', path: '', up: true, desc: '', win: true, mem: 3.1 * GB }, { n: 'FortniteClient-Win64-Shipping', path: 'C:\\Program Files\\Epic Games\\Fortnite\\FortniteGame\\Binaries\\Win64\\FortniteClient-Win64-Shipping.exe', desc: '', win: true, mem: 5 * GB }],
    procTree: () => [['chrome.exe', 100, 4], ['chrome.exe', 101, 100], ['chrome.exe', 102, 100], ['OUTLOOK.EXE', 110, 4], ['PhoneExperienceHost.exe', 111, 4], ['Discord.exe', 112, 4]].map(x => ({ n: x[0], id: x[1], p: x[2] })),
    processes: () => [{ n: 'steam', path: 'C:\\Program Files (x86)\\Steam\\steam.exe' }, { n: 'Discord', path: 'C:\\Users\\Joueur\\AppData\\Local\\Discord\\app-1.0.9175\\Discord.exe' },
      { n: 'chrome', path: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' }, { n: 'OneDrive', path: 'C:\\Program Files\\Microsoft OneDrive\\OneDrive.exe' }, { n: 'lghub', path: null }, { n: 'wallpaper64', path: null }],
    exeInfo: p => ({ desc: /valorant/i.test(p.exe) ? 'VALORANT' : '', prod: '' }),
    games: p => [{ name: 'Counter-Strike 2', exe: 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Counter-Strike Global Offensive\\game\\bin\\win64\\cs2.exe', store: 'Steam' },
      { name: 'Cyberpunk 2077', exe: 'D:\\SteamLibrary\\steamapps\\common\\Cyberpunk 2077\\bin\\x64\\Cyberpunk2077.exe', store: 'Steam' },
      { name: 'Rocket League', exe: 'C:\\Program Files\\Epic Games\\rocketleague\\Binaries\\Win64\\RocketLeague.exe', store: 'Epic' },
      { name: 'Fortnite', exe: 'C:\\Program Files\\Epic Games\\Fortnite\\FortniteGame\\Binaries\\Win64\\FortniteLauncher.exe', store: 'Epic', alt: ['FortniteClient-Win64-Shipping.exe'], real: 'C:\\Program Files\\Epic Games\\Fortnite\\FortniteGame\\Binaries\\Win64\\FortniteClient-Win64-Shipping.exe' },
      { name: 'Apex Legends', exe: 'C:\\Program Files\\EA Games\\Apex\\r5apex.exe', store: 'EA' },
      { name: 'Jeu ajouté', exe: 'D:\\Jeux\\jeu.exe', store: 'Ajouté' },
      { name: 'Rainbow Six Siege', exe: 'D:\\Ubisoft\\Tom Clancy\'s Rainbow Six Siege\\RainbowSix.exe', store: 'Ubisoft' },
      { name: 'Overwatch', exe: 'C:\\Program Files (x86)\\Overwatch\\_retail_\\Overwatch.exe', store: 'Battle.net' },
      { name: 'Forza Horizon 5', exe: 'E:\\XboxGames\\Forza Horizon 5\\Content\\ForzaHorizon5.exe', store: 'Xbox', app: 'Microsoft.624F8B84B80_8wekyb3d8bbwe!ForzaHorizon5' }].concat(((p && p.custom) || []).map(e => ({ exe: e, custom: true, gone: /perdu/i.test(e) }))),
    pfGet: () => store.get('_pf') || { auto: false, set: [{ n: 'C:\\pagefile.sys', i: 1024, m: 2048 }], use: [{ n: 'C:\\pagefile.sys', a: 1024 }] },
    pfAuto: () => { const p = store.get('_pf') || {}; store.set('_pf', { auto: true, set: [], use: [{ n: 'C:\\pagefile.sys', a: 8192 }] }); return { ok: true }; },
    pfRestore: p => { store.set('_pf', { auto: !!p.auto, set: p.set || [], use: (p.set || []).map(x => ({ n: x.n, a: x.i || 4096 })) }); return { ok: true, auto: !!p.auto }; },
    dnsGet: () => [{ idx: 12, name: 'Ethernet', static: dns }],
    dnsSet: p => { dns = (p.servers || []).join(','); store.set('_dns', dns); return { ok: true }; },
    tempScan: () => ({ bytes: sizes.tempScan }), shaderScan: () => ({ bytes: sizes.shaderScan }), recycleScan: () => ({ bytes: sizes.recycleScan }),
    wuScan: () => { const h = q.get('hold') || ''; return { bytes: h ? 0 : sizes.wuScan, hold: h, old: q.has('winold') }; },
    tempClean: clean('tempScan'), shaderClean: clean('shaderScan'), recycleClean: clean('recycleScan'), wuClean: () => q.get('hold') ? { ok: false, hold: q.get('hold') } : clean('wuScan')(),
    browsers: p => { const k = { cache: 1, history: 1.08, deep: 1.25 }[p.mode] || 1; const L = [['Chrome', 'chrome'], ['Edge', 'msedge'], ['Firefox', 'firefox']].map(([n], i) => ({ n, open: (store.get('_bopen') || ['Chrome', 'Edge']).includes(n), bytes: Math.round(sizes['b' + i] * k), hist: n !== 'Firefox', freed: 0 }));
      if (p.go) L.forEach((b, i) => { if (!b.open) { b.freed = b.bytes; b.bytes = 0; sizes['b' + i] = 0; } }); store.set('_sizes', sizes);
      return { ok: true, list: L, bytes: L.reduce((t, b) => t + b.bytes, 0), freed: L.reduce((t, b) => t + b.freed, 0) }; },
    pkgScan: () => ({ bytes: sizes.pkgScan }), werScan: () => ({ bytes: sizes.werScan }), pkgClean: clean('pkgScan'), werClean: clean('werScan'),
    volumes: () => VOLS.map(v => Object.assign({ fs: 'NTFS', health: 'Healthy', op: 'OK', ph: 'Healthy', sys: false }, v)),
    volTrim: () => ({ ok: true }),
    trimOn: () => { CARE.task = CARE.trim = true; return { ok: true, msg: 'Entretien automatique des disques réactivé' }; }, volCare: () => Object.assign({ ok: true }, CARE),
    hlDisks: () => ({ ok: true, list: [{ n: 'Samsung SSD 980 PRO 1TB', m: 'SSD', h: 'Healthy', wear: 12, temp: 44, tmax: 70, rerr: 0 }, { n: 'ST2000DM008', m: 'HDD', h: 'Healthy', wear: 0, temp: 38, tmax: 0, rerr: 0 }, { n: 'Crucial MX500', m: 'SSD', h: 'Warning', wear: 91, temp: 62, tmax: 70, rerr: 3 }] }),
    hlEvents: () => ({ ok: true, bsod: 2, power: 1 }),
    hlSys: () => ({ ok: true, pnp: [{ n: 'Intel(R) Wi-Fi 6 AX201', c: 10 }], reboot: true, av: { mode: 'Normal', rt: true, age: 9 }, rp: { n: 0, days: null }, bat: null, trimOff: false, admin: true }),
    // ?wifi : portable en Wi-Fi 2,4 GHz ; ?goodnet : rien à corriger ; ?vpn, ?dl : VPN, téléchargement en cours
    hlNet: () => { const q = x => new RegExp('[?&]' + x).test(location.search), nic = NIC(), wifi = q('wifi'), b5 = nic.RoamingPreferredBandType === '2', t = wifi && !b5 ? [4, 6, 3, 38, 5, 4, 71, 6, 5, 4, 9, 5, 4, 22, 6, 5, 4, 5, 6, 4] : [1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 1];
      return { ok: true, list: [wifi ? { n: 'Intel(R) Wi-Fi 6 AX201 160MHz', id: '{W}', ix: 9, sp: b5 ? 1201000000 : 144000000, wifi: true } : { n: 'Realtek PCIe GbE Family Controller', id: '{E}', ix: 7, sp: q('goodnet') ? 1e9 : 1e8, wifi: false, sd: '0', sm: ['Auto Negotiation', '10 Mbps Half Duplex', '100 Mbps Full Duplex', '1.0 Gbps Full Duplex'] }], signal: wifi ? (b5 ? 78 : 64) : null, band: wifi ? (b5 ? '5' : '2.4') : null, radio: wifi ? 'ax' : null, pg: { n: 20, ok: 20, t }, ix: wifi ? 9 : 7, vpn: q('vpn'), rx: q('dl') ? 87e6 : 210000, tx: 40000, tcp: store.get('_tcp') || (q('tcp') ? 'Disabled' : 'Normal') }; },
    nicGet: () => { const w = /[?&]wifi/.test(location.search), v = NIC(), pr = (k, d, vv, vd, df) => ({ k, d, v: v[k], vv, vd, df });
      return { ok: true, list: [w ? { id: '{W}', n: 'Intel(R) Wi-Fi 6 AX201 160MHz', wifi: true, up: true, props: [pr('MIMOPowerSaveMode', 'MIMO Power Save Mode', ['0', '1', '2', '3'], ['Auto SMPS', 'Dynamic SMPS', 'Static SMPS', 'No SMPS'], '0'), pr('RoamingPreferredBandType', 'Preferred Band', ['0', '1', '2'], ['1. No Preference', '2. Prefer 2.4GHz band', '3. Prefer 5GHz band'], '0'), pr('RoamAggressiveness', 'Roaming Aggressiveness', ['0', '1', '2', '3', '4'], ['1. Lowest', '2. Medium-low', '3. Medium', '4. Medium-High', '5. Highest'], '2')] }
        : { id: '{E}', n: 'Realtek PCIe GbE Family Controller', wifi: false, up: true, props: [pr('*EEE', 'Energy-Efficient Ethernet', ['0', '1'], ['Disabled', 'Enabled'], '1'), pr('EnableGreenEthernet', 'Green Ethernet', ['0', '1'], ['Disabled', 'Enabled'], '1')] }] }; },
    nicSet: p => { const v = NIC(); for (const x of p.set) v[x.k] = x.v; store.set('_nic', v); return { ok: true }; }, nicRestart: () => ({ ok: true, up: true }), tcpNormal: () => { store.set('_tcp', 'Normal'); return { ok: true }; },
    qosOn: p => ({ ok: true, n: p.names.length }), qosOff: () => ({ ok: true, left: 0 }),
    idxState: () => ({ ok: true, svc: 'Running', start: 'Automatic', inc: ['C:\\Users\\', 'C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\', 'D:\\'], exc: ['D:\\SteamLibrary\\steamapps\\temp\\'] }),
    svcHw: () => ({ bluetooth: 2, biometric: 0, smartcard: 0, scanner: 0, sensor: 0, printer: 1 }),
    restorePoint: () => ({ ok: true, code: 'CREATED' }), restartExplorer: () => ({ ok: true }), rpLast: () => ({ ok: true, n: 3, days: 12 }), audioReset: () => ({ ok: true, msg: 'Service audio relancé.' }), iconsReset: () => ({ ok: true, was: 14, left: 0, msg: 'Icônes et miniatures recréées par Windows.' }), ipRenew: () => ({ ok: true, msg: 'Adresse reçue de la box : 192.168.1.23' })
  };

  const eng = E.createEngine(backend);
  if (/[?&]old/.test(location.search) && !store.get('_old')) {
    const B = {}, PT = 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Power\\PowerThrottling', EX = 'D:\\SteamLibrary\\steamapps\\common\\Counter-Strike Global Offensive\\game\\bin\\win64\\cs2.exe';
    REG[PT + '|PowerThrottlingOff'] = { type: 'REG_DWORD', data: 1 }; B.powerThrottling = { at: 1, ops: [{ k: PT, n: 'PowerThrottlingOff', prev: null }] };
    SVC.XblGameSave = 4; store.set('_svc', SVC); B.svc_XblGameSave = { at: 2, svc: { XblGameSave: 'demand' }, run: { XblGameSave: false } };
    const o = C.exeRetired('exe:prio:' + EX).ops[0]; REG[o.k + '|' + o.n] = { type: o.t, data: 3 }; B['exe:prio:' + EX] = { at: 3, ops: [{ k: o.k, n: o.n, prev: null }] };
    saveReg(); store.set('backups', B); store.set('_old', true);
  }
  const retireP = eng.retireOld().catch(() => {});
  const drvList = [{ id: '1d3c5e70-0000-4000-8000-000000000001', t: 'Advanced Micro Devices, Inc. - System - 2.2.0.135', c: 'System', m: 'Advanced Micro Devices, Inc.', mo: 'AMD GPIO Controller', d: '2024-06-10', sz: 1900000, eula: false, rb: 0 },
    { id: '1d3c5e70-0000-4000-8000-000000000002', t: 'Realtek Semiconductor Corp. - Net - 10.61.1025.2022', c: 'Net', m: 'Realtek', mo: 'Realtek Gaming 2.5GbE Family Controller', d: '2022-10-25', sz: 1200000, eula: false, rb: 0 },
    { id: '1d3c5e70-0000-4000-8000-000000000003', t: 'Intel - Bluetooth - 23.40.0.2', c: 'Bluetooth', m: 'Intel', mo: 'Intel(R) Wireless Bluetooth(R)', d: '2024-07-03', sz: 8400000, eula: false, rb: 1 },
    { id: '1d3c5e70-0000-4000-8000-000000000004', t: 'NVIDIA - Display - 32.0.15.5612', c: 'Display', m: 'NVIDIA', mo: 'NVIDIA GeForce RTX 4070 SUPER', d: '2024-05-20', sz: 650000000, eula: false, rb: 1 }];
  const drvDone = new Set(); let drvSt = { busy: false, prog: null, last: null };
  // Applications installées (aperçu)
  const day = (y, m, d) => Date.UTC(y, m - 1, d, 12), unApp = (id, name, pub, ver, mo, date, x) => Object.assign({ id, name, pub, ver, size: mo * MB, date, st: 'ok', store: false, direct: false, launcher: false, care: '', run: false }, x);
  const UN = window.__un = { off: new Set(), gone: [], log: [], hist: [], items: [], list: [unApp('a1', 'Adobe Acrobat Reader', 'Adobe', '24.005', 612, day(2026, 3, 14)), unApp('a2', 'Assistant d’impression', '', '2.1', 38, day(2023, 11, 2), { st: 'lost' }), unApp('a3', 'CrystalDiskMark 8', 'Crystal Dew World', '8.0.5', 9, day(2025, 6, 21)), unApp('a4', 'Discord', 'Discord Inc.', '1.0.9175', 384, day(2026, 9, 2), { direct: true, run: true }), unApp('a5', 'Microsoft Visual C++ 2015-2022 (x64)', 'Microsoft Corporation', '14.44', 21, day(2026, 1, 8), { care: 'runtime' }), unApp('a6', 'Google Chrome', 'Google LLC', '131.0', 0, day(2025, 12, 1), { run: true }), unApp('a7', 'LibreOffice', 'The Document Foundation', '25.2', 1434, day(2026, 1, 8)),
    unApp('s1', 'Météo', 'Microsoft', '4.54', 0, null, { store: true, direct: true }), unApp('a8', 'Microsoft Edge', 'Microsoft Corporation', '159.0', 0, day(2026, 10, 2), { st: 'lock' }), unApp('a9', 'NVIDIA Pilote graphique 621.47', 'NVIDIA Corporation', '621.47', 940, day(2026, 11, 20), { care: 'driver' }), unApp('b1', 'OCCT', 'OCBASE', '13.1', 274, day(2025, 9, 19)), unApp('s2', 'Spotify', 'SpotifyAB', '1.252', 0, null, { store: true, direct: true }), unApp('b2', 'Steam', 'Valve Corporation', '2.10', 402, day(2024, 2, 11), { run: true }), unApp('b3', 'VLC media player', 'VideoLAN', '3.0.21', 183, day(2024, 5, 30), { run: true }), unApp('b4', 'WinRAR', 'win.rar GmbH', '7.10', 12, day(2026, 2, 11)), unApp('b5', 'Zoom', 'Zoom Communications', '6.3', 468, day(2025, 10, 5)), unApp('b6', 'Hades II', 'Supergiant Games', '', 11200, day(2026, 6, 3), { launcher: true }), unApp('b7', 'Jeu sur disque externe', '', '1.0', 5200, day(2024, 8, 9), { st: 'off' })] };
  const api = {
    bootCache: async () => { try { return JSON.parse(sessionStorage.getItem('zl.cache')); } catch (e) { return null; } }, // imite la mémoire du processus principal
    info: async () => ({ version: '0.3.0', admin: ADMIN, platform: 'win32', mock: true }),
    snapshot: f => eng.snapshot(f), restoreOriginal: () => eng.restoreOriginal(), windowsDefaults: () => eng.windowsDefaults(), original: async () => eng.original(), mine: async () => eng.mine(),
    states: async ids => { const r = await eng.states(ids); if (!ids) { const c = JSON.parse(sessionStorage.getItem('zl.cache') || '{}'); c.states = r; sessionStorage.setItem('zl.cache', JSON.stringify(c)); } return r; }, apply: (c, l) => eng.apply(c, l), drift: async () => (/[?&]lost/.test(location.search) && !store.get('_kept') ? [{ id: 'hags', v: true, win: true, d: '2026-12-21' }, { id: 'widgets', v: true, win: true, d: '2026-12-21' }, { id: 'powerPlan', v: 1, win: true, d: '2026-12-21' }] : eng.drift()), driftKeep: async ids => { store.set('_kept', true); return eng.driftKeep(ids); }, action: (i, p, x) => eng.action(i, p, x),
    // ?old : PC mis à jour depuis une version qui avait encore les fonctions retirées
    retired: async seen => { await retireP; return eng.retired(seen); }, rebar: async () => (/[?&]rebar/.test(location.search) ? { fb: 12282, bar: 256, on: false } : { fb: 12282, bar: 16384, on: true }), ovApps: async () => ['Discord', 'gameoverlayui64'],
    openProcs: () => eng.openProcs(), addGameProc: exe => eng.addGameProc(exe),
    health: () => eng.health(), netInfo: () => eng.netInfo(),
    uninstallApp: id => eng.uninstallApp(id),
    unList: async () => { await new Promise(r => setTimeout(r, 120)); return UN.list.filter(a => !UN.off.has(a.id)).map(a => Object.assign({}, a)); }, unSizes: async () => ({ s1: 61 * MB, s2: 212 * MB }),
    unStart: async id => { const a = UN.list.find(x => x.id === id); UN.cur = a; UN.t = Date.now(); UN.keep = !!UN.no && UN.no-- > 0; UN.log.push(a.name); return { ok: true }; }, unStop: async () => { UN.cur = null; return true; },
    unState: async f => { const a = UN.cur; if (!a) return { st: 'none' }; if (!f && a.st !== 'lost' && Date.now() - UN.t < (UN.ms || 1200)) return { st: 'run', wait: false, idle: a.launcher && Date.now() - UN.t > 700 }; if (UN.keep) return { st: 'kept' }; if (a.st !== 'lost') UN.off.add(a.id); if (!UN.gone.includes(a)) UN.gone.push(a); return { st: 'gone' }; },
    unLeft: async () => { await new Promise(r => setTimeout(r, UN.ms ? 2500 : 300)); const items = []; UN.gone.forEach((a, i) => { if (a.clean) return; const N = a.name.replace(/ .*/, ''), add = (k, t, p, x) => items.push(Object.assign({ n: items.length, i, k, t, p, d: '', bytes: 0, safe: true, sure: true, need: false }, x));
      const ad = ADMIN ? {} : { need: true, safe: false }; add('dir', 'Dossier du programme', 'C:\\Program Files\\' + N, Object.assign({ bytes: 214 * MB }, ad)); if (a.st === 'lost') return add('reg', 'Entrée dans la liste de Windows', 'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\' + N, Object.assign({ vals: 11 }, ad));
      add('dir', 'Fichiers temporaires et mises à jour', 'AppData\\Local\\' + N, { bytes: 96 * MB }); add('lnk', 'Raccourci qui ne mène plus à rien', 'Menu Démarrer › ' + a.name); add('reg', 'Réglages dans le registre', 'HKCU\\Software\\' + N, { vals: 18 }); add('dir', 'Vos données', 'AppData\\Roaming\\' + N, { d: 'réglages, enregistrements ou sauvegardes possibles', bytes: 41 * MB, safe: false, sure: false }); });
      UN.items = items; return { apps: UN.gone.map(a => a.name), admin: ADMIN, items }; },
    unClean: async l => { UN.cleaned = l; for (const a of UN.gone) if (a.st === 'lost') UN.off.add(a.id); const x = UN.items.filter(i => l.includes(i.n)); UN.gone = []; UN.hist.unshift({ at: Date.now(), id: 'unreg:restes-zoom-20261223-181500.reg', title: 'Restes de Zoom', what: '2 dossiers à la Corbeille · registre enregistré puis nettoyé' }); return { bytes: x.reduce((t, i) => t + i.bytes, 0), dirs: x.filter(i => i.k === 'dir').length, keys: x.filter(i => i.k === 'reg').length, links: 1, left: UN.left || [] }; },
    unKeep: async () => { UN.gone = []; UN.kept = true; return true; }, unPend: async () => { UN.pended = true; return true; }, unPending: async () => (/[?&]unpend/.test(location.search) ? UN.gone.push(UN.list.find(a => a.name === 'Zoom')) : 0), unRestore: async f => { UN.restored = f; return { ok: true }; },
    idxState: () => eng.idxState(), volCare: () => eng.volCare(), rpLast: async () => ({ ok: true, n: 3, days: 12 }), consoles: () => [], fpsDiag: async () => ({ at: Date.now() - 60000, app: 'jeu-win64-shipping.exe', disp: true, shown: 141, gen: 0, top: [{ app: 'jeu-win64-shipping.exe', ips: 141 }, { app: 'discord.exe', ips: 12 }] }), copyText: (t, h) => { window.__copied = t; window.__copiedHtml = h; try { navigator.clipboard.writeText(t).catch(() => {}); } catch (e) {} return true; }, volumes: () => eng.volumes(), volAction: (l, k, m) => eng.volAction(l, k, m),
    svcList: () => eng.svcList(), svcHw: () => eng.svcHw(), startupList: () => eng.startupList(), startupSet: (i, o) => eng.startupSet(i, o),
    detectApps: () => eng.detectApps(), closeApp: id => eng.closeApp(id), games: () => eng.games(),
    removeGame: e => eng.removeGame(e), hiddenGames: async () => eng.hiddenGames(), unhideGame: async e => eng.unhideGame(e), renameGame: async (e, n) => eng.renameGame(e, n), exeStates: e => eng.exeStates(e),
    boost: on => eng.boost(on), quickStats: async g => Object.assign({ cpu: Math.round(8 + Math.random() * 10), ramTotal: 34359738368, ramUsed: Math.round((14 + Math.random()) * 1073741824) }, g ? { gpu: Math.round(Math.random() * 6), vram: Math.round(1.9 * 1073741824) } : {}), closeCandidates: () => eng.closeCandidates(), setClose: (i, o, m) => eng.setClose(i, o, m), addCloseApp: async () => eng.addCloseExe('C:\\Users\\Joueur\\AppData\\Local\\Programs\\Stremio\\stremio.exe'), monitor: () => eng.monitor(), killProc: n => eng.killProc(n), boostConfig: c => eng.boostConfig(c), gameCfg: async (e, c) => eng.gameCfg(e, c), gameCfgs: async () => eng.gameCfgs(), boostState: async () => eng.boostState(), sessions: async () => (eng.sessions().length ? eng.sessions() : [ // aperçu : deux rapports d'exemple
      { v: 2, c: demoCurve(7, 69, 26, 72, 61667, [1, 2, 19, 44]), at: DEMO_T - 3 * 3600e3, dur: 74 * 60e3, game: 'Cyberpunk 2077', exe: 'cyberpunk2077.exe', fps: { fps: 68, low1: 49, med: 14.6, frames: 301000, long: 12, pause: 0 }, gtemp: { avg: 74, max: 79, clk: 2640, drop: false }, thr: { pct: 0, min: 100 }, net: { avg: 2, p95: 3, jit: 1, loss: 0, wifi: false }, cpu: 34, core: 71, ram: 62, gpu: 97, vram: 81, verdicts: [{ id: 'gpu', t: 'La carte graphique limite', d: 'Elle a tourné à 97 % en moyenne : c’est l’idéal, le reste du PC suit. Pour plus d’images par seconde, baissez la résolution ou la qualité graphique, ou activez DLSS / FSR / XeSS.' }] },
      { v: 2, c: demoCurve(11, 222, 70, 72, 34167, [1, 2, 9, 23, 24, 41, 58, 66]), at: DEMO_T - 27 * 3600e3, dur: 41 * 60e3, game: 'Counter-Strike 2', exe: 'cs2.exe', fps: { fps: 214, low1: 96, med: 4.5, frames: 525000, long: 31, pause: 1 }, thr: { pct: 0, min: 100 }, net: { avg: 3, p95: 5, jit: 1, loss: 0, wifi: false }, cpu: 46, core: 94, ram: 91, gpu: 58, vram: 40, verdicts: [{ id: 'cpu', t: 'Le processeur limite', d: 'La carte graphique n’a tourné qu’à 58 % : elle attendait le processeur. Baissez les réglages qui le chargent (distance d’affichage, foule, ombres, physique) et fermez les applications ouvertes en fond.' }, { id: 'ram', t: 'Mémoire vive saturée', d: 'Moins de 1 Go libre pendant 34 % de la partie : Windows se rabat alors sur le disque, d’où des saccades. Fermez des applications avant de jouer, ou ajoutez de la mémoire.' }] },
      { v: 2, c: demoCurve(5, 190, 80, 72, 43333, [1, 2, 3, 12, 20, 21, 22, 37, 38, 52, 60, 61]), at: DEMO_T - 75 * 3600e3, dur: 52 * 60e3, game: 'Counter-Strike 2', exe: 'cs2.exe', fps: { fps: 187, low1: 71, med: 5.1, frames: 583000, long: 58, pause: 2 }, thr: { pct: 31, min: 62 }, net: { avg: 9, p95: 41, jit: 11, loss: 3, wifi: true }, gtemp: { avg: 81, max: 86, clk: 2210, drop: true }, cpu: 52, core: 97, ram: 93, gpu: 51, vram: 38, verdicts: [{ id: 'cpu', t: 'Le processeur limite', d: 'La carte graphique n’a tourné qu’à 51 % : elle attendait le processeur.' }, { id: 'thr', t: 'Processeur bridé', d: 'Fréquence limitée par Windows 31 % du temps (jusqu’à 62 % de sa vitesse).' }, { id: 'cul', t: 'Actif pendant les saccades', d: 'Antivirus Microsoft Defender (21 % du processeur, 34 Mo/s lus ou écrits), nettement plus que le reste de la partie. L’antivirus analysait des fichiers pendant la partie (analyse programmée ou fichiers du jeu) : lancez les analyses complètes en dehors de vos parties.' }, { id: 'gtemp', t: 'Carte graphique très chaude', d: 'Jusqu’à 86 °C (81 °C en moyenne) : elle a baissé sa fréquence pour refroidir. Dépoussiérez la carte et les filtres, vérifiez que le boîtier aspire de l’air frais, ou limitez les images par seconde à la fréquence de l’écran.' }] }]),
    trend: async () => (eng.trend().length ? eng.trend() : demoTrend()), copyImage: async d => { window.__image = d; return true; },
    boostTest: async () => { const T = eng.boostTest(); return T ? Object.assign(T, { run: /[?&]btrun/.test(location.search) }) : null; }, boostTestStart: async e => eng.boostTestStart(e), boostTestStop: async () => eng.boostTestStop(), boostTestPlay: async () => { if (eng.boostTest().step === 'on') await eng.boost(true, eng.boostTest().exe); return { ok: true }; },
    history: async () => UN.hist.concat(eng.history()).concat([{ at: DEMO_T - 19.5 * 864e5, id: 'preset', title: 'Profil d’optimisation', what: 'Compétitif' }, { at: DEMO_T - 40 * 3600e3, id: 'gameDvr', title: 'Enregistrement en arrière-plan', what: 'désactivé' }, { at: DEMO_T - 41 * 3600e3, id: 'powerPlan', title: 'Mode d’alimentation', what: 'Performances élevées' }]), settings: async p => eng.settings(p), sysinfo: async () => { const r = await eng.sysinfo(); const c = JSON.parse(sessionStorage.getItem('zl.cache') || '{}'); c.sys = r; sessionStorage.setItem('zl.cache', JSON.stringify(c)); return r; },
    addGame: async () => eng.addGame(q.get('file') || 'C:\\Jeux\\Valorant\\VALORANT.exe'), gamesKnown: async () => eng.cachedGames(), gamesSeen: async () => { if (q.get('seen') && !store.get('_seen')) { store.set('_seen', true); q.get('seen').split('|').forEach(x => eng.gameSeen(x)); } return eng.gamesSeen(); }, seenIgnore: async e => eng.seenIgnore(e), seenAdd: e => eng.seenAdd(e),
    launch: async (exe, b) => { if (b) await eng.boost(true, exe); return { ok: true }; },
    fpsTask: async () => ({ ok: !!store.get('_fpsTask'), on: store.get('_fpsOn') !== false, admin: ADMIN }), fpsTaskSet: async on => { store.set('_fpsOn', !!on); if (!ADMIN) return { ok: false, need: 'admin' }; store.set('_fpsTask', !!on); return { ok: true }; },
    icon: async () => null, relaunchAdmin: async () => ({ ok: false, msg: 'Aperçu : non disponible' }), openBackups: async () => {},
    // Mises à jour (aperçu) : ?upd simule une nouvelle version disponible
    openRepo: async () => null,
    browserClose: async names => { await new Promise(r => setTimeout(r, 600)); const o = (store.get('_bopen') || ['Chrome', 'Edge']).filter(n => !names.includes(n)); store.set('_bopen', o); return { ok: true, closed: names, left: [] }; },
    updState: async () => Object.assign({ portable: /[?&]port/.test(location.search), dev: false, page: 'https://github.com/gijoedu83-jpg/ZEROLAG-HUB/releases' }, upd),
    updCheck: async () => { updSet({ status: 'checking' }); await new Promise(r => setTimeout(r, 600)); updSet(/[?&]upd/.test(location.search) ? { status: 'available', version: '0.4.0' } : { status: 'latest' }); return api.updState(); },
    updDownload: async () => { if (upd.status !== 'available') return api.updState(); let p = 0; const t = setInterval(() => { p += 20; if (p >= 100) { clearInterval(t); updSet({ status: 'ready', version: upd.version }); } else updSet({ status: 'downloading', version: upd.version, percent: p }); }, 250); return api.updState(); },
    updPage: async () => {}, updInstall: async () => false,
    // Pilotes (aperçu)
    drvScan: async () => { await new Promise(r => setTimeout(r, 300)); return { err: [{ n: 'Contrôleur de communication PCI simple', c: 'System', e: 28 }, { n: 'Manette sans fil', c: 'HIDClass', e: 45 }], drv: [
      { n: 'NVIDIA GeForce RTX 4070 SUPER', c: 'DISPLAY', v: '32.0.15.6614', d: '2024-11-08', p: 'NVIDIA' }, { n: 'AMD Radeon(TM) Graphics', c: 'DISPLAY', v: '31.0.21912.14', d: '2024-03-01', p: 'Advanced Micro Devices, Inc.' },
      { n: 'Realtek Gaming 2.5GbE Family Controller', c: 'NET', v: '10.68.815.2023', d: '2023-08-15', p: 'Realtek' }, { n: 'Intel(R) Wi-Fi 6E AX210 160MHz', c: 'NET', v: '23.30.0.6', d: '2024-01-12', p: 'Intel' }, { n: 'WAN Miniport (IP)', c: 'NET', v: '10.0.22621.1', d: '2006-06-21', p: 'Microsoft' },
      { n: 'Realtek USB Audio', c: 'MEDIA', v: '6.3.9600.2355', d: '2023-02-20', p: 'Realtek' }, { n: 'NVIDIA High Definition Audio', c: 'MEDIA', v: '1.4.2.6', d: '2024-05-02', p: 'NVIDIA' },
      { n: 'AMD GPIO Controller', c: 'SYSTEM', v: '2.2.0.130', d: '2023-04-17', p: 'Advanced Micro Devices, Inc' }, { n: 'AMD PSP 11.0 Device', c: 'SYSTEM', v: '5.30.0.0', d: '2024-02-05', p: 'Advanced Micro Devices, Inc' }, { n: 'PCI Express Root Port', c: 'SYSTEM', v: '10.0.22621.1', d: '2006-06-21', p: 'Microsoft' }] }; },
    drvSearch: async () => { await new Promise(r => setTimeout(r, 1200)); return { ok: true, busy: false, reboot: false, off: false, wsus: false, list: drvList.filter(u => !drvDone.has(u.id)) }; },
    drvState: async () => drvSt,
    drvInstall: async (ids) => { drvSt = { busy: true, prog: { phase: 'rp', i: 0, n: ids.length, done: [] }, last: null }; let k = 0;
      const step = () => { const p = drvSt.prog, u = drvList.find(x => x.id === ids[k]);
        if (!u) { drvSt = { busy: false, prog: null, last: { end: true, ok: true, rp: 'created', done: p.done, reboot: true } }; return; }
        if (p.phase === 'rp' || p.phase === 'done') Object.assign(p, { phase: 'dl', i: k + 1, t: u.t }); else if (p.phase === 'dl') p.phase = 'inst'; else { p.phase = 'done'; p.done.push({ id: u.id, t: u.t, ok: true, rb: true }); drvDone.add(u.id); k++; }
        setTimeout(step, 700); };
      setTimeout(step, 700); return { ok: true, started: true }; },
    drvReboot: async () => true, drvTool: async () => true
  };
  /* Aperçu du suivi par jeu : parties inventées, avec un nouveau pilote et une baisse sur le premier jeu. */
  function demoTrend() {
    const P = (g, x, F, L, D) => F.map((f, i) => ({ at: DEMO_T - D[i] * 864e5, g, x, f, l: L[i], s: 20 + i, d: (25 + i * 3) * 6e4, vd: 'cpu', gn: 'NVIDIA GeForce RTX 4070 SUPER', gv: g === 'Counter-Strike 2' && D[i] > 5 ? '32.0.15.6614' : '32.0.15.7216', win: '26100.7462' }));
    return P('Counter-Strike 2', 'cs2.exe', [184, 187, 185, 201, 198, 203, 200, 202, 173, 171, 174, 172], [71, 74, 70, 97, 94, 99, 96, 98, 73, 70, 74, 71], [25, 22, 20, 19, 15, 12, 9, 7, 4, 3, 2, 1]).concat(P('Cyberpunk 2077', 'cyberpunk2077.exe', [66, 67, 65, 68], [47, 49, 46, 49], [14, 9, 5, 0.1].map(x => x + 1)), P('Fortnite', 'fortniteclient-win64-shipping.exe', [231, 228], [122, 118], [11, 10])).sort((a, b) => b.at - a.at);
  }
  const updQ = (location.search.match(/[?&]upd=(\w+)/) || [])[1]; // &upd=latest|downloading|ready|error|checking|portable
  let upd = updQ ? { status: updQ === 'portable' ? 'available' : updQ, portable: updQ === 'portable', version: '1.2.0', percent: 42 } : /[?&]upd/.test(location.search) ? { status: 'available', version: '0.4.0' } : { status: 'idle' }, updFn = null;
  function updSet(s) { upd = s; if (updFn) api.updState().then(updFn); }
  window.zlMock = { api, onUpd: fn => { updFn = fn; }, reset: () => { Object.keys(localStorage).filter(k => k.startsWith(LS)).forEach(k => localStorage.removeItem(k)); } };
})();
