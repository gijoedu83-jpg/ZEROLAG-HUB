/* ZeroLag Hub — catalogue des optimisations et des actions d'entretien.
 * Fichier partagé : chargé par le processus principal (require) et par l'interface (script).
 * Règles :
 *  - une optimisation « toggle » est ACTIVE quand toutes ses opérations correspondent ;
 *    la désactiver restaure la sauvegarde prise avant la 1re application (sinon retour à `d`, ou suppression).
 *  - op = { k: clé, n: valeur, t: type REG_*, v: valeur appliquée, a: valeur quand absente (comportement Windows), d: défaut Windows explicite }
 *  - gains : f = fluidité/FPS, l = latence, r = réactivité de Windows (0..3, estimation relative, jamais des chiffres de FPS promis)
 */
(function (root) {
  'use strict';
  const HKCU = 'HKCU', HKLM = 'HKLM';
  const MM = HKLM + '\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile';
  const ADV = HKCU + '\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced';
  const CDM = HKCU + '\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager';

  const TABS = [
    { id: 'accueil', label: 'Accueil', subs: [{ id: 'accueil', label: 'Accueil' }] },
    { id: 'optim', label: 'Optimisation', subs: [
      { id: 'jeu', label: 'Jeu' }, { id: 'alim', label: 'Alimentation' }, { id: 'visuel', label: 'Visuel' },
      { id: 'reseau', label: 'Réseau' }, { id: 'fond', label: 'Arrière-plan' }, { id: 'demarrage', label: 'Démarrage' }] },
    { id: 'entretien', label: 'Entretien', subs: [
      { id: 'nettoyage', label: 'Nettoyage' }, { id: 'reparation', label: 'Réparation' },
      { id: 'net', label: 'Réseau' }, { id: 'disques', label: 'Disques' }] },
    { id: 'apps', label: 'Applications', subs: [
      { id: 'detectees', label: 'Détectées' }, { id: 'jeux', label: 'Jeux' }] },
    { id: 'boost', label: 'Mode jeu', subs: [{ id: 'boost', label: 'Boost' }] },
    { id: 'systeme', label: 'Système', subs: [
      { id: 'infos', label: 'Infos' }, { id: 'moniteur', label: 'Moniteur' }, { id: 'historique', label: 'Historique' }, { id: 'reglages', label: 'Réglages' }] }
  ];

  const TWEAKS = [
    /* ---------- Jeu ---------- */
    { id: 'gameMode', sub: 'jeu', group: 'Windows', kind: 'toggle', title: 'Mode jeu de Windows',
      desc: 'Donne la priorité au jeu au premier plan et suspend les mises à jour pendant la partie.',
      gain: { f: 1, l: 0, r: 0 }, ops: [
        { k: HKCU + '\\Software\\Microsoft\\GameBar', n: 'AutoGameModeEnabled', t: 'REG_DWORD', v: 1, a: 1 },
        { k: HKCU + '\\Software\\Microsoft\\GameBar', n: 'AllowAutoGameMode', t: 'REG_DWORD', v: 1, a: 1 }] },
    { id: 'gameDvr', sub: 'jeu', group: 'Windows', kind: 'toggle', title: 'Couper la capture en arrière-plan',
      desc: 'Désactive l’enregistrement permanent de la Xbox Game Bar (Game DVR), qui coûte des images par seconde.',
      gain: { f: 2, l: 1, r: 0 }, ops: [
        { k: HKCU + '\\System\\GameConfigStore', n: 'GameDVR_Enabled', t: 'REG_DWORD', v: 0, a: 1 },
        { k: HKCU + '\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR', n: 'AppCaptureEnabled', t: 'REG_DWORD', v: 0, a: 1 }] },
    { id: 'hags', sub: 'jeu', group: 'Carte graphique', kind: 'toggle', title: 'Planification GPU à accélération matérielle',
      desc: 'La carte graphique gère sa propre mémoire : moins de latence, requis pour la génération d’images.',
      admin: true, reboot: true, gain: { f: 1, l: 2, r: 0 }, ops: [
        { k: HKLM + '\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers', n: 'HwSchMode', t: 'REG_DWORD', v: 2, a: 1 }] },
    { id: 'windowedOpt', sub: 'jeu', group: 'Carte graphique', kind: 'toggle', title: 'Optimisations des jeux fenêtrés',
      desc: 'Les jeux en fenêtre sans bordure obtiennent la latence du plein écran (réglage Windows 11).',
      gain: { f: 1, l: 2, r: 0 }, ops: [
        { k: HKCU + '\\Software\\Microsoft\\DirectX\\UserGpuPreferences', n: 'DirectXUserGlobalSettings', t: 'REG_SZ', v: 'SwapEffectUpgradeEnable=1;' }] },
    { id: 'gamesPriority', sub: 'jeu', group: 'Processeur', kind: 'toggle', title: 'Priorité processeur des jeux',
      desc: 'Classe les jeux en priorité haute dans le planificateur multimédia de Windows.',
      admin: true, gain: { f: 2, l: 1, r: 0 }, ops: [
        { k: MM + '\\Tasks\\Games', n: 'Priority', t: 'REG_DWORD', v: 6, a: 2 },
        { k: MM + '\\Tasks\\Games', n: 'Scheduling Category', t: 'REG_SZ', v: 'High', a: 'Medium' },
        { k: MM + '\\Tasks\\Games', n: 'SFIO Priority', t: 'REG_SZ', v: 'High', a: 'Normal' },
        { k: MM + '\\Tasks\\Games', n: 'GPU Priority', t: 'REG_DWORD', v: 8, a: 8 }] },
    { id: 'sysResp', sub: 'jeu', group: 'Processeur', kind: 'toggle', title: 'Réactivité système orientée jeu',
      desc: 'Réserve moins de temps processeur aux tâches de fond (20 % → 10 %).',
      admin: true, gain: { f: 1, l: 1, r: 0 }, ops: [
        { k: MM, n: 'SystemResponsiveness', t: 'REG_DWORD', v: 10, a: 20 }] },
    { id: 'mouseAccel', sub: 'jeu', group: 'Souris', kind: 'toggle', title: 'Désactiver l’accélération de la souris',
      desc: 'Visée constante : le curseur parcourt la même distance quelle que soit la vitesse du geste.',
      session: true, gain: { f: 0, l: 1, r: 0 }, ops: [
        { k: HKCU + '\\Control Panel\\Mouse', n: 'MouseSpeed', t: 'REG_SZ', v: '0', d: '1' },
        { k: HKCU + '\\Control Panel\\Mouse', n: 'MouseThreshold1', t: 'REG_SZ', v: '0', d: '6' },
        { k: HKCU + '\\Control Panel\\Mouse', n: 'MouseThreshold2', t: 'REG_SZ', v: '0', d: '10' }] },

    /* ---------- Alimentation ---------- */
    { id: 'powerPlan', sub: 'alim', group: 'Mode d’alimentation', kind: 'choice', handler: 'powerPlan', title: 'Mode d’alimentation',
      desc: 'Performances ultimes : le processeur ne descend plus en fréquence entre deux images.',
      options: ['Équilibré', 'Performances élevées', 'Performances ultimes'], def: 0,
      gain: [{ f: 0, l: 0, r: 0 }, { f: 1, l: 1, r: 1 }, { f: 2, l: 2, r: 1 }] },
    { id: 'powerThrottling', sub: 'alim', group: 'Processeur', kind: 'toggle', title: 'Désactiver le bridage d’énergie',
      desc: 'Windows ne ralentit plus les programmes en arrière-plan (Discord, OBS, lanceurs) pour économiser.',
      admin: true, reboot: true, gain: { f: 1, l: 1, r: 1 }, ops: [
        { k: HKLM + '\\SYSTEM\\CurrentControlSet\\Control\\Power\\PowerThrottling', n: 'PowerThrottlingOff', t: 'REG_DWORD', v: 1, a: 0 }] },
    { id: 'hibernate', sub: 'alim', group: 'Disque', kind: 'toggle', handler: 'hibernate', title: 'Désactiver la mise en veille prolongée',
      desc: 'Libère plusieurs Go sur le disque système (hiberfil.sys). Désactive aussi le démarrage rapide.',
      admin: true, gain: { f: 0, l: 0, r: 1 } },

    /* ---------- Visuel ---------- */
    { id: 'visualFx', sub: 'visuel', group: 'Effets', kind: 'toggle', title: 'Effets visuels : priorité aux performances',
      desc: 'Coupe animations, ombres et aperçus de Windows (lissage des polices conservé).',
      session: true, gain: { f: 1, l: 0, r: 2 }, ops: [
        { k: HKCU + '\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\VisualEffects', n: 'VisualFXSetting', t: 'REG_DWORD', v: 3, a: 0 },
        { k: HKCU + '\\Control Panel\\Desktop', n: 'UserPreferencesMask', t: 'REG_BINARY', v: '9012038010000000', d: '9E1E078012000000' },
        { k: HKCU + '\\Control Panel\\Desktop\\WindowMetrics', n: 'MinAnimate', t: 'REG_SZ', v: '0', d: '1' },
        { k: ADV, n: 'TaskbarAnimations', t: 'REG_DWORD', v: 0, a: 1 },
        { k: ADV, n: 'ListviewShadow', t: 'REG_DWORD', v: 0, a: 1 },
        { k: HKCU + '\\Software\\Microsoft\\Windows\\DWM', n: 'EnableAeroPeek', t: 'REG_DWORD', v: 0, a: 1 }] },
    { id: 'transparency', sub: 'visuel', group: 'Effets', kind: 'toggle', title: 'Désactiver la transparence',
      desc: 'Barre des tâches et menus opaques : moins de travail pour la carte graphique.',
      gain: { f: 1, l: 0, r: 1 }, ops: [
        { k: HKCU + '\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize', n: 'EnableTransparency', t: 'REG_DWORD', v: 0, a: 1 }] },
    { id: 'menuDelay', sub: 'visuel', group: 'Réactivité', kind: 'toggle', title: 'Menus instantanés',
      desc: 'Supprime le délai de 400 ms avant l’ouverture des sous-menus.',
      session: true, gain: { f: 0, l: 0, r: 2 }, ops: [
        { k: HKCU + '\\Control Panel\\Desktop', n: 'MenuShowDelay', t: 'REG_SZ', v: '0', d: '400' }] },

    /* ---------- Réseau ---------- */
    { id: 'netThrottle', sub: 'reseau', group: 'Latence', kind: 'toggle', title: 'Supprimer la limitation réseau multimédia',
      desc: 'Windows ne bride plus le réseau quand un son ou une vidéo est joué.',
      admin: true, reboot: true, gain: { f: 0, l: 2, r: 0 }, ops: [
        { k: MM, n: 'NetworkThrottlingIndex', t: 'REG_DWORD', v: 4294967295, a: 10 }] },
    { id: 'dns', sub: 'reseau', group: 'DNS', kind: 'choice', handler: 'dns', title: 'Serveur DNS',
      desc: 'Un DNS rapide accélère la connexion aux serveurs de jeu et aux lanceurs.',
      admin: true, options: ['Automatique', 'Cloudflare', 'Google', 'Quad9'], def: 0,
      servers: [[], ['1.1.1.1', '1.0.0.1'], ['8.8.8.8', '8.8.4.4'], ['9.9.9.9', '149.112.112.112']],
      gain: [{ f: 0, l: 0, r: 0 }, { f: 0, l: 1, r: 1 }, { f: 0, l: 1, r: 1 }, { f: 0, l: 1, r: 1 }] },
    { id: 'deliveryOpt', sub: 'reseau', group: 'Bande passante', kind: 'toggle', title: 'Couper le partage des mises à jour (P2P)',
      desc: 'Votre connexion ne sert plus à envoyer des mises à jour Windows à d’autres PC.',
      admin: true, gain: { f: 0, l: 2, r: 0 }, ops: [
        { k: HKLM + '\\SOFTWARE\\Policies\\Microsoft\\Windows\\DeliveryOptimization', n: 'DODownloadMode', t: 'REG_DWORD', v: 0 }] },

    /* ---------- Arrière-plan ---------- */
    { id: 'bgApps', sub: 'fond', group: 'Applications', kind: 'toggle', title: 'Bloquer les applications en arrière-plan',
      desc: 'Les applications du Store ne tournent plus quand elles sont fermées.',
      gain: { f: 1, l: 0, r: 1 }, ops: [
        { k: HKCU + '\\Software\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications', n: 'GlobalUserDisabled', t: 'REG_DWORD', v: 1, a: 0 }] },
    { id: 'tipsAds', sub: 'fond', group: 'Applications', kind: 'toggle', title: 'Couper suggestions et installations automatiques',
      desc: 'Plus de conseils, publicités ni applications installées sans demande.',
      gain: { f: 0, l: 0, r: 1 }, ops: [
        { k: CDM, n: 'SubscribedContent-338389Enabled', t: 'REG_DWORD', v: 0, a: 1 },
        { k: CDM, n: 'SystemPaneSuggestionsEnabled', t: 'REG_DWORD', v: 0, a: 1 },
        { k: CDM, n: 'SilentInstalledAppsEnabled', t: 'REG_DWORD', v: 0, a: 1 },
        { k: CDM, n: 'SoftLandingEnabled', t: 'REG_DWORD', v: 0, a: 1 }] },
    { id: 'widgets', sub: 'fond', group: 'Applications', kind: 'toggle', title: 'Désactiver les widgets',
      desc: 'Le panneau Widgets (actualités, météo) ne se charge plus en arrière-plan.',
      admin: true, gain: { f: 0, l: 0, r: 1 }, ops: [
        { k: HKLM + '\\SOFTWARE\\Policies\\Microsoft\\Dsh', n: 'AllowNewsAndInterests', t: 'REG_DWORD', v: 0 }] },
    { id: 'telemetry', sub: 'fond', group: 'Services', kind: 'toggle', handler: 'svc', title: 'Couper la télémétrie',
      desc: 'Arrête le service d’envoi de données de diagnostic (DiagTrack).',
      admin: true, services: ['DiagTrack'], svcDefault: { DiagTrack: 'auto' }, gain: { f: 0, l: 0, r: 1 } },
    { id: 'svcExtra', sub: 'fond', group: 'Services', kind: 'toggle', handler: 'svc', title: 'Services inutiles en jeu',
      desc: 'Cartes hors connexion, mode démo magasin, fax : désactivés.',
      admin: true, services: ['MapsBroker', 'RetailDemo', 'Fax'], svcDefault: { MapsBroker: 'delayed-auto', RetailDemo: 'demand', Fax: 'demand' }, gain: { f: 0, l: 0, r: 1 } },

    /* ---------- Démarrage ---------- */
    { id: 'startupDelay', sub: 'demarrage', group: 'Ouverture de session', kind: 'toggle', title: 'Supprimer le délai des programmes au démarrage',
      desc: 'Windows lance les programmes de démarrage sans attendre 10 secondes.',
      gain: { f: 0, l: 0, r: 1 }, ops: [
        { k: HKCU + '\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Serialize', n: 'StartupDelayInMSec', t: 'REG_DWORD', v: 0 }] }
  ];

  /* Profils : valeur voulue pour chaque optimisation (absente = non touchée). */
  const PRESETS = [
    { id: 'eco', label: 'Windows', hint: 'Réglages d’origine', values: {
      gameMode: true, gameDvr: false, hags: false, windowedOpt: false, gamesPriority: false, sysResp: false, mouseAccel: false,
      powerPlan: 0, powerThrottling: false, visualFx: false, transparency: false, menuDelay: false, netThrottle: false,
      deliveryOpt: false, bgApps: false, tipsAds: false, widgets: false, startupDelay: false } },
    { id: 'equilibre', label: 'Équilibré', hint: 'Sans risque, au quotidien', values: {
      gameMode: true, gameDvr: true, windowedOpt: true, tipsAds: true, menuDelay: true, startupDelay: true, powerPlan: 0 } },
    { id: 'perf', label: 'Performances', hint: 'PC de jeu', values: {
      gameMode: true, gameDvr: true, windowedOpt: true, tipsAds: true, menuDelay: true, startupDelay: true,
      powerPlan: 1, hags: true, gamesPriority: true, sysResp: true, bgApps: true, transparency: true, deliveryOpt: true, widgets: true } },
    { id: 'compet', label: 'Compétitif', hint: 'Latence minimale', values: {
      gameMode: true, gameDvr: true, windowedOpt: true, tipsAds: true, menuDelay: true, startupDelay: true,
      powerPlan: 2, hags: true, gamesPriority: true, sysResp: true, bgApps: true, transparency: true, deliveryOpt: true, widgets: true,
      mouseAccel: true, powerThrottling: true, visualFx: true, netThrottle: true, telemetry: true } }
  ];

  /* Actions d'entretien. run = commande directe ; ps = script PowerShell (processus principal) ; console = fenêtre visible ; open = lien/outil Windows. */
  const CLEAN_DEF = ['tempClean', 'shaderClean', 'thumbClean', 'wuClean'];
  const ACTIONS = [
    { id: 'tempClean', sub: 'nettoyage', title: 'Fichiers temporaires', desc: 'Vide les dossiers Temp de l’utilisateur et de Windows (fichiers en cours d’utilisation ignorés).', ps: 'tempClean', scan: 'tempScan', icon: 'trash' },
    { id: 'shaderClean', sub: 'nettoyage', title: 'Cache des shaders', desc: 'Effets graphiques déjà compilés par DirectX et le pilote NVIDIA / AMD, gardés pour charger les jeux plus vite.', note: 'Le vider libère de la place et corrige saccades ou plantages après une mise à jour du pilote. Ensuite, chaque jeu recompile ses shaders au 1er lancement (chargement plus long, quelques saccades), puis tout redevient normal. Les caches rangés dans le dossier d’un jeu ne sont pas touchés.', ps: 'shaderClean', scan: 'shaderScan', icon: 'chip' },
    { id: 'recycleClean', sub: 'nettoyage', title: 'Corbeille', desc: 'Vide la corbeille de tous les disques.', ps: 'recycleClean', scan: 'recycleScan', icon: 'bin', confirm: 'Vider définitivement la corbeille ?' },
    { id: 'wuClean', sub: 'nettoyage', title: 'Cache de Windows Update', desc: 'Supprime les mises à jour déjà installées et téléchargées.', ps: 'wuClean', scan: 'wuScan', admin: true, icon: 'update' },
    { id: 'thumbClean', sub: 'nettoyage', title: 'Cache des miniatures', desc: 'Les miniatures de l’Explorateur seront recréées.', ps: 'thumbClean', scan: 'thumbScan', icon: 'image' },
    { id: 'cleanmgr', sub: 'nettoyage', title: 'Nettoyage de disque Windows', desc: 'Ouvre l’outil Windows pour les nettoyages avancés.', open: 'cleanmgr', icon: 'disk', ext: true },

    { id: 'regScan', sub: 'reparation', title: 'Réparation du registre', desc: 'Repère les entrées orphelines (démarrage, chemins, préférences d’applications supprimées) et les retire après sauvegarde .reg.', ps: 'regScan', fix: 'regFix', icon: 'reg' },
    { id: 'sfc', sub: 'reparation', title: 'Vérifier les fichiers système', desc: 'SFC : répare les fichiers de Windows endommagés (10 à 20 min).', console: 'sfc /scannow', admin: true, icon: 'shield' },
    { id: 'dism', sub: 'reparation', title: 'Réparer l’image Windows', desc: 'DISM : restaure les composants de Windows depuis Windows Update.', console: 'DISM /Online /Cleanup-Image /RestoreHealth', admin: true, icon: 'wrench' },
    { id: 'iconCache', sub: 'reparation', title: 'Reconstruire le cache des icônes', desc: 'Corrige les icônes blanches ou incorrectes.', run: ['ie4uinit.exe', ['-show']], icon: 'image' },
    { id: 'explorer', sub: 'reparation', title: 'Redémarrer l’Explorateur', desc: 'Relance la barre des tâches et le bureau sans redémarrer le PC.', ps: 'restartExplorer', icon: 'refresh' },
    { id: 'restorePoint', sub: 'reparation', title: 'Créer un point de restauration', desc: 'Photo de Windows avant de modifier quoi que ce soit (1 par 24 h imposé par Windows).', ps: 'restorePoint', admin: true, icon: 'save' },

    { id: 'flushDns', sub: 'net', title: 'Vider le cache DNS', desc: 'Résout les sites ou serveurs injoignables après un changement réseau.', run: ['ipconfig.exe', ['/flushdns']], icon: 'globe' },
    { id: 'winsock', sub: 'net', title: 'Réinitialiser Winsock', desc: 'Répare la pile réseau (connexion qui ne marche plus). Redémarrage requis.', run: ['netsh.exe', ['winsock', 'reset']], admin: true, reboot: true, icon: 'plug' },
    { id: 'ipReset', sub: 'net', title: 'Réinitialiser TCP/IP', desc: 'Remet les réglages IP par défaut. Redémarrage requis.', run: ['netsh.exe', ['int', 'ip', 'reset']], admin: true, reboot: true, icon: 'plug' },
    { id: 'ipRenew', sub: 'net', title: 'Renouveler l’adresse IP', desc: 'Coupe la connexion quelques secondes et redemande une adresse au routeur.', ps: 'ipRenew', icon: 'refresh', confirm: 'La connexion sera coupée quelques secondes. Continuer ?' },
    { id: 'arpClear', sub: 'net', title: 'Vider le cache ARP', desc: 'Efface la table des appareils du réseau local.', run: ['netsh.exe', ['interface', 'ip', 'delete', 'arpcache']], admin: true, icon: 'globe' },

    { id: 'optimizeC', sub: 'disques', title: 'Optimiser le disque système', desc: 'TRIM pour un SSD, défragmentation pour un disque dur (choisi automatiquement).', ps: 'optimizeC', admin: true, icon: 'disk' },
    { id: 'chkdsk', sub: 'disques', title: 'Analyser le disque système', desc: 'CHKDSK en ligne : recherche les erreurs sans redémarrer.', console: 'chkdsk C: /scan', admin: true, icon: 'search' },
    { id: 'gpuSettings', sub: 'boost', hidden: true, title: 'Réglages graphiques Windows', desc: 'Préférence de carte graphique par application.', open: 'ms-settings:display-advancedgraphics', icon: 'gear', ext: true },
    { id: 'indexOptions', sub: 'disques', title: 'Indexation des disques de jeux', desc: 'Windows indexe par défaut vos dossiers personnels seulement. Si la recherche « Améliorée » est active ou si un disque de jeux est indexé, retirez-le ici : moins d’activité disque et processeur pendant le jeu.', open: 'srchadmin', icon: 'search', ext: true },
    { id: 'gamebarSettings', sub: 'boost', hidden: true, title: 'Xbox Game Bar', desc: 'Réglages de la Game Bar.', open: 'ms-settings:gaming-gamebar', icon: 'gear', ext: true },
    { id: 'storageSense', sub: 'disques', title: 'Assistant de stockage', desc: 'Ouvre le réglage Windows de nettoyage automatique.', open: 'ms-settings:storagesense', icon: 'gear', ext: true }
  ];

  /* Applications tierces connues : détection (nom installé, processus) et conseils. */
  const APPS = [
    { id: 'steam', name: 'Steam', cat: 'Lanceur', m: /^steam$/i, procs: ['steam.exe', 'steamwebhelper.exe'], run: /^steam$/i, tips: ['Steam > Paramètres > Interface : décocher « Lancer Steam au démarrage ».', 'Désactivez l’accélération GPU des vues web si votre carte graphique est modeste.'] },
    { id: 'epic', name: 'Epic Games Launcher', cat: 'Lanceur', m: /^epic games launcher$/i, procs: ['EpicGamesLauncher.exe', 'EpicWebHelper.exe'], run: /epic/i, tips: ['Paramètres : décocher « Lancer au démarrage » et « Réduire dans la zone de notification ».'] },
    { id: 'battlenet', name: 'Battle.net', cat: 'Lanceur', m: /^battle\.net$/i, procs: ['Battle.net.exe'], run: /battle\.?net/i, tips: ['Paramètres > Général : « Quand je lance un jeu » → « Quitter Battle.net complètement ».'] },
    { id: 'ea', name: 'EA app', cat: 'Lanceur', m: /^ea app$/i, procs: ['EADesktop.exe', 'EABackgroundService.exe'], run: /^ea/i, tips: ['Paramètres > Application : désactiver le lancement au démarrage de Windows.'] },
    { id: 'ubisoft', name: 'Ubisoft Connect', cat: 'Lanceur', m: /^ubisoft connect$/i, procs: ['UbisoftConnect.exe', 'upc.exe'], run: /ubisoft/i, tips: ['Paramètres : désactiver l’overlay en jeu si vous n’en avez pas besoin.'] },
    { id: 'gog', name: 'GOG GALAXY', cat: 'Lanceur', m: /^gog galaxy$/i, procs: ['GalaxyClient.exe'], run: /galaxy/i, tips: ['Désactivez l’overlay et le lancement au démarrage.'] },
    { id: 'riot', name: 'Riot Client', cat: 'Lanceur', m: /^riot (client|vanguard)$/i, procs: ['RiotClientServices.exe'], run: /riot/i, tips: ['Vanguard (anti-triche) doit rester actif pour Valorant.'] },
    { id: 'discord', name: 'Discord', cat: 'Communication', m: /^discord$/i, procs: ['Discord.exe'], run: /^discord$/i, heavy: true, tips: ['Paramètres > Overlay : désactivez l’overlay en jeu (économie d’images par seconde).', 'Paramètres > Avancé : désactivez l’accélération matérielle si le jeu saccade quand Discord est ouvert.'] },
    { id: 'teams', name: 'Microsoft Teams', cat: 'Communication', m: /^microsoft teams/i, procs: ['ms-teams.exe', 'Teams.exe'], run: /teams/i, heavy: true, tips: ['Fermez Teams pendant le jeu : il garde le processeur et la mémoire actifs.'] },
    { id: 'spotify', name: 'Spotify', cat: 'Musique', m: /^spotify$/i, procs: ['Spotify.exe'], run: /spotify/i, tips: ['Paramètres > Affichage : désactiver l’accélération matérielle.', 'Paramètres > Démarrage : « Ouvrir Spotify automatiquement » sur Non.'] },
    { id: 'onedrive', name: 'OneDrive', cat: 'Cloud', m: /^microsoft onedrive$/i, procs: ['OneDrive.exe'], run: /onedrive/i, heavy: true, tips: ['Suspendez la synchronisation pendant le jeu (clic sur l’icône > Suspendre).'] },
    { id: 'nvidia', name: 'NVIDIA App', cat: 'Matériel', m: /^nvidia (app|geforce experience)/i, procs: ['NVIDIA app.exe', 'NVIDIA Share.exe', 'NVIDIA Overlay.exe'], run: /nvidia/i, tips: ['Désactivez l’overlay et la capture instantanée si vous ne les utilisez pas.', 'Panneau NVIDIA : « Mode de gestion de l’alimentation » → « Performances maximales » pour vos jeux.'] },
    { id: 'amd', name: 'AMD Software', cat: 'Matériel', m: /^amd software/i, procs: ['RadeonSoftware.exe', 'AMDRSServ.exe'], run: /radeon|amd/i, tips: ['Activez Radeon Anti-Lag dans les jeux compatibles.'] },
    { id: 'ghub', name: 'Logitech G HUB', cat: 'Périphériques', m: /^lghub$|logitech g hub/i, procs: ['lghub.exe', 'lghub_agent.exe'], run: /lghub/i, tips: ['Une fois les profils enregistrés dans la souris (mémoire intégrée), G HUB peut rester fermé.'] },
    { id: 'icue', name: 'Corsair iCUE', cat: 'Périphériques', m: /^icue|corsair icue/i, procs: ['iCUE.exe'], run: /icue/i, heavy: true, tips: ['Réduisez les effets d’éclairage animés : iCUE consomme du processeur pour les calculer.'] },
    { id: 'razer', name: 'Razer Synapse', cat: 'Périphériques', m: /^razer synapse/i, procs: ['RazerAppEngine.exe', 'Razer Synapse 3.exe'], run: /razer/i, heavy: true, tips: ['Enregistrez vos profils dans l’appareil puis fermez Synapse en jeu.'] },
    { id: 'obs', name: 'OBS Studio', cat: 'Capture', m: /^obs studio$/i, procs: ['obs64.exe'], run: /obs/i, tips: ['Encodeur matériel (NVENC/AMF) plutôt que x264 pour ne pas charger le processeur.'] },
    { id: 'wallpaper', name: 'Wallpaper Engine', cat: 'Personnalisation', m: /^wallpaper engine$/i, procs: ['wallpaper32.exe', 'wallpaper64.exe'], run: /wallpaper/i, heavy: true, tips: ['Paramètres > Performances : « Autre application au premier plan » → « Pause ».'] },
    { id: 'chrome', name: 'Google Chrome', cat: 'Navigateur', m: /^google chrome$/i, procs: ['chrome.exe'], run: /chrome/i, heavy: true, tips: ['Paramètres > Système : désactiver « Poursuivre l’exécution des applications en arrière-plan ».'] },
    { id: 'edge', name: 'Microsoft Edge', cat: 'Navigateur', m: /^microsoft edge$/i, procs: ['msedge.exe'], run: /edge/i, heavy: true, tips: ['Paramètres > Système : désactiver « Boost au démarrage » et les extensions en arrière-plan.'] },
    { id: 'operagx', name: 'Opera GX', cat: 'Navigateur', m: /^opera gx/i, procs: ['opera.exe'], run: /opera/i, tips: ['Limiteurs GX : plafonnez processeur et mémoire pendant le jeu.'] },
    { id: 'adobecc', name: 'Adobe Creative Cloud', cat: 'Création', m: /^adobe creative cloud$/i, procs: ['Creative Cloud.exe', 'CCXProcess.exe', 'AdobeIPCBroker.exe'], run: /adobe|creative cloud|ccxprocess/i, heavy: true, tips: ['Préférences : désactiver « Lancer Creative Cloud à la connexion ».'] }
  ];

  /* Optimisations par exécutable de jeu (générées pour chaque jeu). */
  function exeTweaks(exe) {
    const base = String(exe).split('\\').pop();
    return [
      { id: 'exe:gpu:' + exe, kind: 'toggle', title: 'Carte graphique haute performance', desc: 'Force la carte graphique dédiée (portables à deux GPU).',
        ops: [{ k: HKCU + '\\Software\\Microsoft\\DirectX\\UserGpuPreferences', n: exe, t: 'REG_SZ', v: 'GpuPreference=2;' }] },
      { id: 'exe:fso:' + exe, kind: 'toggle', title: 'Désactiver les optimisations plein écran', desc: 'Utile pour les anciens jeux DirectX 9/11 qui saccadent en plein écran.',
        ops: [{ k: HKCU + '\\Software\\Microsoft\\Windows NT\\CurrentVersion\\AppCompatFlags\\Layers', n: exe, t: 'REG_SZ', v: '~ DISABLEDXMAXIMIZEDWINDOWEDMODE' }] },
      { id: 'exe:prio:' + exe, kind: 'toggle', admin: true, title: 'Priorité processeur haute', desc: 'Le jeu démarre toujours en priorité haute.',
        ops: [{ k: HKLM + '\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Image File Execution Options\\' + base + '\\PerfOptions', n: 'CpuPriorityClass', t: 'REG_DWORD', v: 3 }] }
    ];
  }

  const C = { TABS, TWEAKS, PRESETS, ACTIONS, APPS, exeTweaks, CLEAN_DEF,
    POWER: { balanced: '381b4222-f694-41f0-9685-ff5bb260df2e', high: '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c', ultimate: 'e9a42b02-d5df-448d-aa00-03f14749eb61' },
    byId: id => TWEAKS.find(t => t.id === id) };
  if (typeof module !== 'undefined' && module.exports) module.exports = C; else root.ZL_CATALOG = C;
})(typeof window !== 'undefined' ? window : globalThis);
