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

  /* Rangement par intention : jouer, optimiser, entretenir, voir son PC. Réglages de l'app et retour en arrière : roue dentée (gear). */
  const TABS = [
    { id: 'accueil', label: 'Accueil', subs: [{ id: 'accueil', label: 'Accueil' }] },
    { id: 'jeux', label: 'Jeux', subs: [{ id: 'jeux', label: 'Mes jeux' }, { id: 'boost', label: 'Boost' }, { id: 'surcouche', label: 'Compteur FPS' }, { id: 'rapports', label: 'Rapports de partie' }] },
    { id: 'optim', label: 'Optimisation', subs: [{ id: 'windows', label: 'Réglages Windows' }, { id: 'demarrage', label: 'Démarrage' }, { id: 'detectees', label: 'Applications' }, { id: 'services', label: 'Services' }] },
    { id: 'entretien', label: 'Entretien', subs: [{ id: 'nettoyage', label: 'Nettoyage' }, { id: 'disques', label: 'Disques' }, { id: 'reparation', label: 'Réparation' }, { id: 'pilotes', label: 'Pilotes' }] },
    { id: 'pc', label: 'Mon PC', subs: [{ id: 'moniteur', label: 'Moniteur' }, { id: 'infos', label: 'Configuration' }] },
    { id: 'reglages', label: 'Réglages', gear: true, subs: [{ id: 'reglages', label: 'Réglages de l’app' }, { id: 'historique', label: 'Historique et restauration' }] }
  ];
  /* Sections de la page « Réglages Windows » (sub des optimisations). */
  const SECS = [{ id: 'jeu', label: 'Jeu, souris, clavier', icon: 'pad' }, { id: 'alim', label: 'Alimentation', icon: 'bolt' }, { id: 'visuel', label: 'Affichage de Windows', icon: 'screen' }, { id: 'reseau', label: 'Réseau', icon: 'globe' }, { id: 'fond', label: 'Arrière-plan', icon: 'layers' }];

  const TWEAKS = [
    /* ---------- Jeu ---------- */
    { id: 'gameMode', sub: 'jeu', group: 'Windows', kind: 'toggle', title: 'Mode jeu de Windows',
      desc: 'Donne la priorité au jeu au premier plan et suspend les mises à jour pendant la partie.',
      gain: { f: 1, l: 0, r: 0 }, ops: [
        { k: HKCU + '\\Software\\Microsoft\\GameBar', n: 'AutoGameModeEnabled', t: 'REG_DWORD', v: 1, a: 1 },
        { k: HKCU + '\\Software\\Microsoft\\GameBar', n: 'AllowAutoGameMode', t: 'REG_DWORD', v: 1, a: 1 }] },
    { id: 'gameDvr', sub: 'jeu', group: 'Windows', kind: 'toggle', title: 'Couper l’enregistrement Xbox Game Bar',
      desc: 'Windows ne se tient plus prêt à filmer vos parties. À laisser actif si vous enregistrez avec la Game Bar (Win+Alt+R).',
      gain: { f: 1, l: 0, r: 0 }, ops: [
        { k: HKCU + '\\System\\GameConfigStore', n: 'GameDVR_Enabled', t: 'REG_DWORD', v: 0, a: 1 },
        { k: HKCU + '\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR', n: 'AppCaptureEnabled', t: 'REG_DWORD', v: 0, a: 1 }] },
    { id: 'hags', sub: 'jeu', group: 'Carte graphique', kind: 'toggle', title: 'Planification GPU à accélération matérielle',
      desc: 'La carte graphique gère sa propre mémoire : moins de latence, requis pour la génération d’images.',
      admin: true, reboot: true, gain: { f: 1, l: 1, r: 0 }, ops: [
        { k: HKLM + '\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers', n: 'HwSchMode', t: 'REG_DWORD', v: 2, a: 1 }] },
    { id: 'windowedOpt', sub: 'jeu', group: 'Carte graphique', kind: 'toggle', title: 'Optimisations des jeux fenêtrés',
      desc: 'Les jeux en fenêtre sans bordure obtiennent la latence du plein écran (réglage Windows 11).',
      gain: { f: 1, l: 2, r: 0 }, ops: [
        { k: HKCU + '\\Software\\Microsoft\\DirectX\\UserGpuPreferences', n: 'DirectXUserGlobalSettings', t: 'REG_SZ', part: 'kv', v: 'SwapEffectUpgradeEnable=1' }] },
    { id: 'vrrWindow', sub: 'jeu', group: 'Carte graphique', kind: 'toggle', title: 'Fréquence variable pour tous les jeux',
      desc: 'Écran G-Sync / FreeSync : étend la synchronisation aux jeux DirectX 11 en plein écran qui ne la gèrent pas.',
      gain: { f: 0, l: 0, r: 0 }, ops: [
        { k: HKCU + '\\Software\\Microsoft\\DirectX\\UserGpuPreferences', n: 'DirectXUserGlobalSettings', t: 'REG_SZ', part: 'kv', v: 'VRROptimizeEnable=1' }] },
    { id: 'mouseAccel', sub: 'jeu', group: 'Souris', kind: 'toggle', title: 'Désactiver l’accélération de la souris',
      desc: 'Visée constante : le curseur parcourt la même distance quelle que soit la vitesse du geste.',
      session: true, gain: { f: 0, l: 1, r: 0 }, ops: [
        { k: HKCU + '\\Control Panel\\Mouse', n: 'MouseSpeed', t: 'REG_SZ', v: '0', d: '1' },
        { k: HKCU + '\\Control Panel\\Mouse', n: 'MouseThreshold1', t: 'REG_SZ', v: '0', d: '6' },
        { k: HKCU + '\\Control Panel\\Mouse', n: 'MouseThreshold2', t: 'REG_SZ', v: '0', d: '10' }] },

    // off = bit retiré : seul le raccourci est coupé, un réglage d'accessibilité déjà activé reste en place
    { id: 'stickyKeys', sub: 'jeu', group: 'Clavier', kind: 'toggle', title: 'Couper le raccourci des touches rémanentes',
      desc: 'Appuyer 5 fois sur Maj n’ouvre plus de fenêtre en pleine partie (touches filtres et bascules aussi).',
      comfort: true, session: true, gain: { f: 0, l: 0, r: 0 }, ops: [
        { k: HKCU + '\\Control Panel\\Accessibility\\StickyKeys', n: 'Flags', t: 'REG_SZ', off: 4, a: '510' },
        { k: HKCU + '\\Control Panel\\Accessibility\\ToggleKeys', n: 'Flags', t: 'REG_SZ', off: 4, a: '62' },
        { k: HKCU + '\\Control Panel\\Accessibility\\Keyboard Response', n: 'Flags', t: 'REG_SZ', off: 4, a: '126' }] },

    /* ---------- Alimentation ---------- */
    { id: 'powerPlan', sub: 'alim', group: 'Mode d’alimentation', kind: 'choice', handler: 'powerPlan', title: 'Mode d’alimentation',
      desc: 'Performances ultimes : le processeur ne descend plus en fréquence entre deux images.',
      options: ['Équilibré', 'Performances élevées', 'Performances ultimes'], def: 0,
      gain: [{ f: 0, l: 0, r: 0 }, { f: 1, l: 1, r: 1 }, { f: 2, l: 2, r: 1 }] },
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
      comfort: true, session: true, gain: { f: 0, l: 0, r: 0 }, ops: [
        { k: HKCU + '\\Control Panel\\Desktop', n: 'MenuShowDelay', t: 'REG_SZ', v: '0', d: '400' }] },

    /* ---------- Réseau ---------- */
    // Réglages de la carte réseau (voir netcard.js) : lazy = lus à l'ouverture de la page, affichés seulement si la carte les propose ; cut = coupe la connexion quelques secondes. Jamais dans un profil.
    { id: 'nicEee', sub: 'reseau', group: 'Câble Ethernet', kind: 'toggle', handler: 'nic', lazy: true, cut: true, admin: true, title: 'Prise Ethernet sans mise en veille',
      desc: 'Coupe les économies d’énergie de la carte (EEE, Green Ethernet) : elles peuvent créer des micro-coupures et des pointes de ping.', gain: { f: 0, l: 1, r: 0 } },
    { id: 'wifiPower', sub: 'reseau', group: 'Wi-Fi', kind: 'toggle', handler: 'nic', lazy: true, cut: true, admin: true, title: 'Wi-Fi à pleine puissance',
      desc: 'La carte garde sa puissance maximale et toutes ses antennes actives : signal et ping plus réguliers. Sur batterie, Windows garde ses économies.', gain: { f: 0, l: 1, r: 0 } },
    { id: 'wifiBand', sub: 'reseau', group: 'Wi-Fi', kind: 'toggle', handler: 'nic', lazy: true, cut: true, admin: true, title: 'Préférer le Wi-Fi 5 GHz',
      desc: 'Plus rapide et moins encombré que le 2,4 GHz (voisins, Bluetooth). Portée plus courte : à éviter loin de la box.', gain: { f: 0, l: 1, r: 0 } },
    { id: 'wifiRoam', sub: 'reseau', group: 'Wi-Fi', kind: 'toggle', handler: 'nic', lazy: true, cut: true, admin: true, title: 'Rester sur la même borne Wi-Fi',
      desc: 'La carte ne cherche une autre borne que si le signal devient très faible : moins de pointes de ping. À éviter si vous vous déplacez dans la maison (répéteurs, mesh).', gain: { f: 0, l: 1, r: 0 } },
    { id: 'dns', sub: 'reseau', group: 'DNS', kind: 'choice', handler: 'dns', title: 'Serveur DNS',
      desc: 'Serveur qui traduit les noms de sites en adresses. Choix de fiabilité ou de confidentialité. Utile aussi quand un site est bloqué ou en panne chez votre fournisseur. Sans effet sur le ping en jeu.',
      admin: true, options: ['Automatique', 'Cloudflare', 'Google', 'Quad9'], def: 0,
      servers: [[], ['1.1.1.1', '1.0.0.1'], ['8.8.8.8', '8.8.4.4'], ['9.9.9.9', '149.112.112.112']],
      servers6: [[], ['2606:4700:4700::1111', '2606:4700:4700::1001'], ['2001:4860:4860::8888', '2001:4860:4860::8844'], ['2620:fe::fe', '2620:fe::9']],
      gain: [{ f: 0, l: 0, r: 0 }, { f: 0, l: 1, r: 1 }, { f: 0, l: 1, r: 1 }, { f: 0, l: 1, r: 1 }] },
    { id: 'deliveryOpt', sub: 'reseau', group: 'Bande passante', kind: 'toggle', title: 'Couper le partage des mises à jour (P2P)',
      desc: 'Votre connexion ne sert plus à envoyer des mises à jour Windows à d’autres PC.',
      admin: true, gain: { f: 0, l: 1, r: 0 }, ops: [
        { k: HKLM + '\\SOFTWARE\\Policies\\Microsoft\\Windows\\DeliveryOptimization', n: 'DODownloadMode', t: 'REG_DWORD', v: 0 }] },

    /* ---------- Arrière-plan ---------- */
    { id: 'bgApps', sub: 'fond', group: 'Applications', kind: 'toggle', title: 'Bloquer les applications en arrière-plan',
      desc: 'Les applications du Store (WhatsApp, Courrier…) ne tournent plus une fois fermées, et n’affichent donc plus de notification. Utile surtout avec peu de mémoire.',
      admin: true, gain: { f: 1, l: 0, r: 1 }, ops: [
        { k: HKCU + '\\Software\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications', n: 'GlobalUserDisabled', t: 'REG_DWORD', v: 1, a: 0 },
        // Windows 11 n'a plus d'interrupteur général : la stratégie officielle (2 = refuser) est respectée par les applis du Store
        { k: HKLM + '\\SOFTWARE\\Policies\\Microsoft\\Windows\\AppPrivacy', n: 'LetAppsRunInBackground', t: 'REG_DWORD', v: 2 }] },
    { id: 'tipsAds', sub: 'fond', group: 'Applications', kind: 'toggle', title: 'Couper suggestions et installations automatiques',
      desc: 'Plus de conseils, publicités ni applications installées sans demande.',
      comfort: true, gain: { f: 0, l: 0, r: 0 }, ops: [
        { k: CDM, n: 'SubscribedContent-338389Enabled', t: 'REG_DWORD', v: 0, a: 1 },
        { k: CDM, n: 'SystemPaneSuggestionsEnabled', t: 'REG_DWORD', v: 0, a: 1 },
        { k: CDM, n: 'SilentInstalledAppsEnabled', t: 'REG_DWORD', v: 0, a: 1 },
        { k: CDM, n: 'SoftLandingEnabled', t: 'REG_DWORD', v: 0, a: 1 }] },
    { id: 'widgets', sub: 'fond', group: 'Applications', kind: 'toggle', title: 'Désactiver les widgets',
      desc: 'Le panneau Widgets (actualités, météo) ne se charge plus en arrière-plan.',
      admin: true, gain: { f: 0, l: 0, r: 1 }, ops: [
        { k: HKLM + '\\SOFTWARE\\Policies\\Microsoft\\Dsh', n: 'AllowNewsAndInterests', t: 'REG_DWORD', v: 0 }] },
    { id: 'pagefile', sub: 'fond', group: 'Mémoire', kind: 'toggle', handler: 'pagefile', title: 'Fichier d’échange géré par Windows',
      desc: 'Réglage d’origine de Windows : il agrandit le fichier d’échange quand la mémoire est pleine. Désactivé ou trop petit, les jeux gourmands plantent ou saccadent.',
      admin: true, reboot: true, gain: { f: 0, l: 0, r: 0 } },
    { id: 'telemetry', sub: 'fond', group: 'Services', kind: 'toggle', handler: 'svc', title: 'Couper la télémétrie',
      desc: 'Arrête l’envoi de données de diagnostic à Microsoft (DiagTrack). Confidentialité seulement ; les succès des jeux Xbox peuvent ne plus se débloquer.',
      comfort: true, admin: true, services: ['DiagTrack'], svcDefault: { DiagTrack: 'auto' }, gain: { f: 0, l: 0, r: 0 } },


    /* ---------- Services : désactivés seulement si inutiles à l’utilisateur (assistant), rétablis à l’identique. Services critiques jamais listés. */
    { id: 'svc_Spooler', sub: 'services', group: 'Impression', kind: 'toggle', handler: 'svc', title: 'Spouleur d’impression', desc: 'Envoie les documents aux imprimantes, y compris « Imprimer en PDF ». Inutile si vous n’imprimez jamais.', admin: true, services: ['Spooler'], svcDefault: { Spooler: 'auto' }, q: 'print', gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_stisvc', sub: 'services', group: 'Impression', kind: 'toggle', handler: 'svc', title: 'Acquisition d’images (WIA)', desc: 'Pilote les scanners et certains appareils photo branchés en USB.', admin: true, services: ['stisvc'], svcDefault: { stisvc: 'demand' }, q: 'scan', gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_bthserv', sub: 'services', group: 'Bluetooth', kind: 'toggle', handler: 'svc', title: 'Prise en charge Bluetooth', desc: 'Connexion des casques, manettes, souris et téléphones Bluetooth.', admin: true, services: ['bthserv'], svcDefault: { bthserv: 'demand' }, q: 'bt', gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_BTAGService', sub: 'services', group: 'Bluetooth', kind: 'toggle', handler: 'svc', title: 'Passerelle audio Bluetooth', desc: 'Micro et appels avec un casque Bluetooth.', admin: true, services: ['BTAGService'], svcDefault: { BTAGService: 'demand' }, q: 'bt', gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_WbioSrvc', sub: 'services', group: 'Connexion', kind: 'toggle', handler: 'svc', title: 'Biométrie Windows', desc: 'Windows Hello par visage ou empreinte digitale.', admin: true, services: ['WbioSrvc'], svcDefault: { WbioSrvc: 'demand' }, q: 'bio', gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_SCardSvr', sub: 'services', group: 'Connexion', kind: 'toggle', handler: 'svc', title: 'Carte à puce', desc: 'Lecteurs de cartes à puce (carte d’entreprise, carte d’identité).', admin: true, services: ['SCardSvr'], svcDefault: { SCardSvr: 'demand' }, q: 'smartcard', gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_ScDeviceEnum', sub: 'services', group: 'Connexion', kind: 'toggle', handler: 'svc', title: 'Énumération des cartes à puce', desc: 'Détection des lecteurs de cartes à puce.', admin: true, services: ['ScDeviceEnum'], svcDefault: { ScDeviceEnum: 'demand' }, q: 'smartcard', gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_SCPolicySvc', sub: 'services', group: 'Connexion', kind: 'toggle', handler: 'svc', title: 'Retrait de carte à puce', desc: 'Verrouille le PC quand on retire la carte à puce.', admin: true, services: ['SCPolicySvc'], svcDefault: { SCPolicySvc: 'demand' }, q: 'smartcard', gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_TermService', sub: 'services', group: 'Accès à distance', kind: 'toggle', handler: 'svc', title: 'Bureau à distance', desc: 'Permet de prendre le contrôle de ce PC depuis un autre (Bureau à distance Microsoft).', admin: true, services: ['TermService'], svcDefault: { TermService: 'demand' }, q: 'rdp', gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_UmRdpService', sub: 'services', group: 'Accès à distance', kind: 'toggle', handler: 'svc', title: 'Redirection Bureau à distance', desc: 'Imprimantes, lecteurs et presse-papiers pendant une session Bureau à distance.', admin: true, services: ['UmRdpService'], svcDefault: { UmRdpService: 'demand' }, q: 'rdp', gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_SessionEnv', sub: 'services', group: 'Accès à distance', kind: 'toggle', handler: 'svc', title: 'Configuration Bureau à distance', desc: 'Prépare les sessions Bureau à distance.', admin: true, services: ['SessionEnv'], svcDefault: { SessionEnv: 'demand' }, q: 'rdp', gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_lfsvc', sub: 'services', group: 'Confidentialité', kind: 'toggle', handler: 'svc', title: 'Géolocalisation', desc: 'Donne votre position aux applications (Météo, Cartes, Localiser mon appareil).', admin: true, services: ['lfsvc'], svcDefault: { lfsvc: 'demand' }, q: 'geo', gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_PhoneSvc', sub: 'services', group: 'Confidentialité', kind: 'toggle', handler: 'svc', title: 'Téléphonie', desc: 'Appels et état du téléphone pour les applications qui le demandent.', admin: true, services: ['PhoneSvc'], svcDefault: { PhoneSvc: 'demand' }, q: 'phone', gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_WpcMonSvc', sub: 'services', group: 'Confidentialité', kind: 'toggle', handler: 'svc', title: 'Contrôle parental', desc: 'Limites de temps et filtres de Microsoft Family.', admin: true, services: ['WpcMonSvc'], svcDefault: { WpcMonSvc: 'demand' }, q: 'family', gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_WerSvc', sub: 'services', group: 'Confidentialité', kind: 'toggle', handler: 'svc', title: 'Rapport d’erreurs Windows', desc: 'Envoie les rapports de plantage à Microsoft.', admin: true, services: ['WerSvc'], svcDefault: { WerSvc: 'demand' }, gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_wisvc', sub: 'services', group: 'Confidentialité', kind: 'toggle', handler: 'svc', title: 'Programme Windows Insider', desc: 'Versions d’essai de Windows (programme Insider).', admin: true, services: ['wisvc'], svcDefault: { wisvc: 'demand' }, q: 'insider', gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_icssvc', sub: 'services', group: 'Réseau', kind: 'toggle', handler: 'svc', title: 'Point d’accès mobile', desc: 'Partage la connexion Internet du PC en Wi-Fi.', admin: true, services: ['icssvc'], svcDefault: { icssvc: 'demand' }, q: 'hotspot', gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_SensorService', sub: 'services', group: 'Capteurs', kind: 'toggle', handler: 'svc', title: 'Capteurs', desc: 'Rotation automatique de l’écran, luminosité automatique (tablettes, 2-en-1).', admin: true, services: ['SensorService'], svcDefault: { SensorService: 'demand' }, q: 'sensors', gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_SensrSvc', sub: 'services', group: 'Capteurs', kind: 'toggle', handler: 'svc', title: 'Surveillance des capteurs', desc: 'Ajuste l’écran selon la lumière ambiante.', admin: true, services: ['SensrSvc'], svcDefault: { SensrSvc: 'demand' }, q: 'sensors', gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_SensorDataService', sub: 'services', group: 'Capteurs', kind: 'toggle', handler: 'svc', title: 'Données des capteurs', desc: 'Transmet les données des capteurs aux applications.', admin: true, services: ['SensorDataService'], svcDefault: { SensorDataService: 'demand' }, q: 'sensors', gain: { f: 0, l: 0, r: 0 } },

    /* ---------- Démarrage ---------- */
    { id: 'startupDelay', sub: 'demarrage', group: 'Ouverture de session', kind: 'toggle', title: 'Supprimer le délai des programmes au démarrage',
      desc: 'Windows lance les programmes de démarrage sans attendre 10 secondes.',
      gain: { f: 0, l: 0, r: 1 }, ops: [
        { k: HKCU + '\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Serialize', n: 'StartupDelayInMSec', t: 'REG_DWORD', v: 0 }] }
  ];

  /* Réglages retirés (sans effet mesurable en jeu, cf. docs/decisions.md) : gardés seulement pour rétablir
     la valeur d’origine sur les PC où une ancienne version les avait appliqués. Jamais affichés ni proposés. */
  const RETIRED = [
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
    { id: 'netThrottle', sub: 'reseau', group: 'Latence', kind: 'toggle', title: 'Supprimer la limitation réseau multimédia',
      desc: 'Windows ne bride plus le réseau quand un son ou une vidéo est joué.',
      admin: true, reboot: true, gain: { f: 0, l: 2, r: 0 }, ops: [
        { k: MM, n: 'NetworkThrottlingIndex', t: 'REG_DWORD', v: 4294967295, a: 10 }] },
    { id: 'svcExtra', sub: 'fond', group: 'Services', kind: 'toggle', handler: 'svc', title: 'Services inutiles en jeu',
      desc: 'Cartes hors connexion, mode démo magasin, fax : désactivés.',
      admin: true, services: ['MapsBroker', 'RetailDemo', 'Fax'], svcDefault: { MapsBroker: 'delayed-auto', RetailDemo: 'demand', Fax: 'demand' }, gain: { f: 0, l: 0, r: 1 } },
    // 1.1.15 : n’aide que les programmes de fond, jamais le jeu
    { id: 'powerThrottling', sub: 'alim', group: 'Processeur', kind: 'toggle', title: 'Désactiver le bridage d’énergie',
      desc: 'Windows ne ralentit plus les programmes en arrière-plan (Discord, OBS, lanceurs) pour économiser.',
      admin: true, reboot: true, gain: { f: 1, l: 1, r: 1 }, ops: [
        { k: HKLM + '\\SYSTEM\\CurrentControlSet\\Control\\Power\\PowerThrottling', n: 'PowerThrottlingOff', t: 'REG_DWORD', v: 1, a: 0 }] },
    // 1.1.15 : les couper peut empêcher des jeux de se lancer
    { id: 'svc_XblAuthManager', sub: 'services', group: 'Xbox', kind: 'toggle', handler: 'svc', title: 'Authentification Xbox Live', desc: 'Connexion au compte Xbox.', admin: true, services: ['XblAuthManager'], svcDefault: { XblAuthManager: 'demand' }, gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_XblGameSave', sub: 'services', group: 'Xbox', kind: 'toggle', handler: 'svc', title: 'Sauvegardes Xbox Live', desc: 'Synchronise les sauvegardes des jeux Xbox / Game Pass dans le cloud.', admin: true, services: ['XblGameSave'], svcDefault: { XblGameSave: 'demand' }, gain: { f: 0, l: 0, r: 0 } },
    { id: 'svc_XboxNetApiSvc', sub: 'services', group: 'Xbox', kind: 'toggle', handler: 'svc', title: 'Réseau Xbox Live', desc: 'Fonctions en ligne des jeux Xbox / Game Pass.', admin: true, services: ['XboxNetApiSvc'], svcDefault: { XboxNetApiSvc: 'demand' }, gain: { f: 0, l: 0, r: 0 } }
  ];

  /* Profils : valeur voulue pour chaque optimisation (absente = non touchée). Chaque niveau reprend le précédent et ajoute des réglages plus stricts.
   * Équilibré : rien à perdre. Performances : ce qui sert sur un PC de jeu, contreparties légères. Compétitif : tout pour la latence, confort sacrifié.
   * adapt() (interface) ajuste ensuite au matériel. Hors profils : DNS, veille prolongée, fréquence variable, fichier d'échange, télémétrie (succès Xbox), services. */
  const EQUI = { gameMode: true, windowedOpt: true, hags: true, stickyKeys: true, menuDelay: true, tipsAds: true, deliveryOpt: true, startupDelay: true, powerPlan: 0 };
  const PERF = Object.assign({}, EQUI, { powerPlan: 1, gameDvr: true, widgets: true });
  const COMP = Object.assign({}, PERF, { powerPlan: 2, mouseAccel: true, visualFx: true, transparency: true, bgApps: true });
  /* Contreparties, affichées avant d'appliquer (seulement celles des réglages qui changent). */
  const COSTS = { powerPlan: 'consommation en hausse', gameDvr: 'enregistrement Game Bar coupé', widgets: 'widgets retirés', mouseAccel: 'souris sans accélération', visualFx: 'animations coupées',
    transparency: 'barre des tâches opaque', bgApps: 'applis du Store sans notification' };
  const PRESETS = [
    { id: 'eco', label: 'Windows', hint: 'Réglages d’origine', values: {
      gameMode: true, gameDvr: false, hags: false, windowedOpt: false, mouseAccel: false,
      powerPlan: 0, visualFx: false, transparency: false, menuDelay: false,
      deliveryOpt: false, bgApps: false, tipsAds: false, widgets: false, startupDelay: false, telemetry: false, stickyKeys: false } },
    { id: 'equilibre', label: 'Équilibré', hint: 'Sans inconvénient', values: EQUI },
    { id: 'perf', label: 'Performances', hint: 'PC de jeu', values: PERF },
    { id: 'compet', label: 'Compétitif', hint: 'Latence minimale', values: COMP }
  ];

  /* Actions d'entretien. run = commande directe ; ps = script PowerShell (processus principal) ; console = fenêtre visible ; open = lien/outil Windows. */
  /* Tri guidé : use = usage proposé, d = ce qui s'arrête si on le coupe, hw / one = matériel détecté, keep = gardé d'origine même sans matériel. */
  const SVC_Q = {
    print: { use: 'Imprimer', d: 'Imprimantes, et aussi « Imprimer en PDF ».', hw: 'printer', one: 'imprimante', f: true, keep: true },
    scan: { use: 'Numériser avec un scanner', d: 'Scanners et imprimantes qui numérisent.', hw: 'scanner', one: 'scanner' },
    bt: { use: 'Utiliser un appareil Bluetooth', d: 'Casque, manette, souris, clavier ou téléphone sans fil.', hw: 'bluetooth', one: 'appareil', keep: true },
    bio: { use: 'Ouvrir Windows par visage ou empreinte', d: 'Windows Hello. Le code PIN et le mot de passe restent.', hw: 'biometric', one: 'lecteur' },
    smartcard: { use: 'Utiliser une carte à puce', d: 'Carte d’entreprise ou carte d’identité.', hw: 'smartcard', one: 'lecteur' },
    rdp: { use: 'Contrôler ce PC à distance', d: 'Bureau à distance de Microsoft seulement.' },
    geo: { use: 'Donner ma position aux applications', d: 'Météo, Cartes, Localiser mon appareil, et l’heure de l’éclairage nocturne.' },
    phone: { use: 'Téléphoner depuis ce PC', d: 'Appels de l’application Mobile connecté et des logiciels de téléphonie.' },
    family: { use: 'Contrôle parental', d: 'Limites de temps et filtres de Microsoft Family.' },
    insider: { use: 'Tester les versions d’essai de Windows', d: 'Programme Windows Insider.' },
    hotspot: { use: 'Partager ma connexion en Wi-Fi', d: 'Point d’accès mobile de Windows.' },
    sensors: { use: 'Écran qui tourne ou s’adapte à la lumière', d: 'Tablettes et PC 2-en-1.', hw: 'sensor', one: 'capteur' }
  };
  /* Modes du nettoyage des navigateurs (défaut : cache seul). Mots de passe, favoris, extensions : jamais. */
  const BROWSER_MODES = [
    { id: 'cache', label: 'Cache', d: 'Cache seulement, vous restez connecté aux sites. Il se recrée à l’usage : utile surtout si la place manque.' }]; // cache seul : l'app ne vise aucune donnée personnelle (antivirus)
  // Cochés d'origine : ce qui ne sert plus à rien et ne revient pas. Navigateurs (leur cache se recrée) et corbeille (définitif) : au choix ; shaders : dépannage
  const CLEAN_DEF = ['tempClean', 'pkgClean', 'wuClean', 'werClean'];
  const CLEAN_HOLD = { reboot: 'Une mise à jour attend un redémarrage : redémarrez d’abord le PC.', busy: 'Windows installe une mise à jour : réessayez un peu plus tard.' };
  const ACTIONS = [
    { id: 'tempClean', sub: 'nettoyage', title: 'Fichiers temporaires', desc: 'Restes d’installations et de programmes. Ceux des dernières 24 h ou encore utilisés sont gardés.', ps: 'tempClean', scan: 'tempScan', icon: 'doc' },
    { id: 'pkgClean', sub: 'nettoyage', title: 'Installateurs de pilotes', desc: 'Dossiers laissés sur le disque par les pilotes graphiques NVIDIA et AMD. Ceux de la semaine sont gardés.', ps: 'pkgClean', scan: 'pkgScan', icon: 'gpu' },
    { id: 'wuClean', sub: 'nettoyage', title: 'Windows Update', desc: 'Téléchargements de plus d’une semaine et copies gardées pour les partager avec d’autres PC.', ps: 'wuClean', scan: 'wuScan', admin: true, icon: 'dl' },
    { id: 'werClean', sub: 'nettoyage', title: 'Rapports d’erreurs', desc: 'Rapports de plantage de plus de 30 jours. Les récents sont gardés : ils servent à trouver une panne.', ps: 'werClean', scan: 'werScan', icon: 'docbug' },
    { id: 'recycleClean', sub: 'nettoyage', title: 'Corbeille', desc: 'Vide votre corbeille sur tous les disques. Définitif.', ps: 'recycleClean', scan: 'recycleScan', icon: 'trash', confirm: 'Vider définitivement la corbeille ?' },
    { id: 'browserClean', sub: 'nettoyage', title: 'Navigateurs internet', desc: '', ps: 'browsers', scan: 'browsers', icon: 'globe', modes: true },
    { id: 'shaderClean', sub: 'nettoyage', title: 'Cache des shaders', desc: 'Effets graphiques précompilés par DirectX et le pilote.', hint: 'Dépannage seulement : à vider en cas de problème graphique, jamais pour gagner en performance.', repairOnly: true, ps: 'shaderClean', scan: 'shaderScan', icon: 'cube' },
    { id: 'cleanmgr', sub: 'nettoyage', title: 'Nettoyage de disque Windows', desc: 'Ouvre l’outil Windows pour les nettoyages avancés.', open: 'cleanmgr', icon: 'disk', ext: true },

    { id: 'winRepair', sub: 'reparation', group: 'Windows', title: 'Réparer Windows', desc: 'Plantages, mises à jour bloquées, menus qui ne s’ouvrent plus : remet en état les fichiers de Windows.', note: 'DISM puis SFC, à la suite : 20 à 40 min, avec Internet. N’éteignez pas le PC.', console: '"DISM /Online /Cleanup-Image /RestoreHealth & sfc /scannow"', admin: true, icon: 'wrench' },
    { id: 'sfc', sub: 'reparation', group: 'Windows', title: 'Vérification rapide', desc: 'SFC seul : contrôle les fichiers de Windows et répare ceux qu’il peut, sans Internet.', note: 'Environ 10 min. S’il en reste d’endommagés : « Réparer Windows ».', console: 'sfc /scannow', admin: true, icon: 'shield' },
    { id: 'restorePoint', sub: 'reparation', group: 'Windows', title: 'Point de restauration', desc: 'Photo des réglages de Windows avant un changement important. Vos fichiers ne sont pas concernés.', ps: 'restorePoint', params: { force: 1 }, admin: true, icon: 'history', label: 'Créer', more: { id: 'sysRestore', label: 'Revenir en arrière' } },
    { id: 'explorer', sub: 'reparation', group: 'Bureau et son', title: 'Redémarrer l’Explorateur', desc: 'Barre des tâches ou bureau bloqués : relancés sans redémarrer le PC.', ps: 'restartExplorer', icon: 'taskbar', confirm: 'La barre des tâches disparaît quelques secondes et les dossiers ouverts se ferment. Vos jeux et applications restent ouverts. Continuer ?' },
    { id: 'iconCache', sub: 'reparation', group: 'Bureau et son', title: 'Réparer icônes et miniatures', desc: 'Icônes blanches ou fausses, miniatures manquantes : Windows les recrée.', ps: 'iconsReset', icon: 'image', confirm: 'L’Explorateur redémarre : la barre des tâches disparaît quelques secondes et les dossiers ouverts se ferment. Continuer ?' },
    { id: 'audioReset', sub: 'reparation', group: 'Bureau et son', title: 'Redémarrer le son', desc: 'Plus de son, micro ou casque non reconnu : relance le service audio de Windows.', ps: 'audioReset', admin: true, icon: 'sound', confirm: 'Le son se coupe une seconde. Un jeu ou une application déjà ouverts peuvent rester muets : relancez-les ensuite. Continuer ?' },

    { id: 'flushDns', sub: 'reparation', group: 'Réseau', title: 'Vider le cache DNS', desc: 'À essayer en premier : un site ou un serveur de jeu injoignable alors que le reste marche.', runs: [['ipconfig.exe', ['/flushdns']]], done: 'Cache DNS vidé.', icon: 'globe' },
    { id: 'ipRenew', sub: 'reparation', group: 'Réseau', title: 'Renouveler l’adresse IP', desc: 'Ensuite : redemande une adresse à la box. Coupe la connexion quelques secondes.', ps: 'ipRenew', icon: 'swap', confirm: 'La connexion sera coupée quelques secondes : quittez votre partie en ligne d’abord. Continuer ?' },
    { id: 'netReset', sub: 'reparation', group: 'Réseau', title: 'Réinitialiser la connexion', desc: 'En dernier, si Internet ne marche plus du tout : Winsock et TCP/IP remis à zéro.', runs: [['netsh.exe', ['winsock', 'reset']], ['netsh.exe', ['int', 'ip', 'reset']]], done: 'Connexion réinitialisée. Redémarrez le PC pour finir.', confirm: 'La connexion revient à ses réglages d’origine (une adresse IP fixe est effacée). Le PC devra redémarrer. Continuer ?', admin: true, reboot: true, icon: 'plug' },

    { id: 'sysRestore', sub: 'reparation', hidden: true, title: 'Restauration du système', desc: 'Outil de Windows : revenir à un point de restauration.', open: 'rstrui', icon: 'undo', ext: true },
    { id: 'diskAuto', sub: 'disques', title: 'Optimisation automatique', desc: 'Windows entretient seul vos disques, en général une fois par semaine : TRIM pour les SSD, défragmentation pour les disques durs.', open: 'dfrgui', icon: 'disk', ext: true },
    { id: 'gpuSettings', sub: 'boost', hidden: true, title: 'Réglages graphiques Windows', desc: 'Préférence de carte graphique par application.', open: 'ms-settings:display-advancedgraphics', icon: 'gear', ext: true },
    { id: 'indexOptions', sub: 'disques', title: 'Indexation de la recherche', desc: 'Windows tient un sommaire de vos fichiers pour la recherche. S’il inclut un disque de jeux, il peut le relire pendant que vous jouez.', open: 'ms-settings:cortana-windowssearch', icon: 'search', ext: true },
    { id: 'powerSettings', sub: 'boost', hidden: true, title: 'Alimentation', desc: 'Mode d’alimentation et économiseur d’énergie de Windows.', open: 'ms-settings:powersleep', icon: 'gear', ext: true },
    { id: 'displaySettings', sub: 'boost', hidden: true, title: 'Fréquence de l’écran', desc: 'Paramètres d’affichage avancés de Windows.', open: 'ms-settings:display-advanced', icon: 'gear', ext: true },
    { id: 'devMgr', sub: 'reparation', hidden: true, title: 'Gestionnaire de périphériques', desc: 'Pilotes et périphériques de Windows.', open: 'devmgmt', icon: 'gear', ext: true },
    { id: 'sysProtect', sub: 'reparation', hidden: true, title: 'Protection du système', desc: 'Points de restauration de Windows.', open: 'sysprotect', icon: 'gear', ext: true },
    { id: 'winUpdate', sub: 'reparation', hidden: true, title: 'Windows Update', desc: 'Mises à jour et redémarrage.', open: 'ms-settings:windowsupdate', icon: 'gear', ext: true },
    { id: 'winSecurity', sub: 'reparation', hidden: true, title: 'Sécurité Windows', desc: 'Antivirus et menaces.', open: 'ms-settings:windowsdefender', icon: 'gear', ext: true },
    { id: 'netTcp', sub: 'reparation', hidden: true, admin: true, title: 'Débit rétabli', desc: 'Remet l’adaptation automatique de la réception (réglage d’origine de Windows).', ps: 'tcpNormal', done: 'Réglage d’origine de Windows remis. Effet immédiat pour les nouveaux téléchargements.', icon: 'net' },
    { id: 'netSpeed', sub: 'reparation', hidden: true, admin: true, title: 'Vitesse automatique', desc: 'La carte et la box choisissent la vitesse la plus rapide.', ps: 'spdAuto', confirm: 'La connexion sera coupée quelques secondes : quittez votre partie en ligne d’abord. Continuer ?', done: 'La carte et la box choisissent maintenant la vitesse.', icon: 'net' },
    { id: 'netStatus', sub: 'reparation', hidden: true, title: 'État du réseau', desc: 'Cartes réseau de Windows.', open: 'ms-settings:network-status', icon: 'gear', ext: true },
    { id: 'trimOn', sub: 'disques', hidden: true, admin: true, title: 'Réactiver l’entretien automatique des disques', desc: 'TRIM et optimisation hebdomadaire de Windows de nouveau actifs.', ps: 'trimOn', icon: 'disk' },
    { id: 'gamebarSettings', sub: 'boost', hidden: true, title: 'Xbox Game Bar', desc: 'Réglages de la Game Bar.', open: 'ms-settings:gaming-gamebar', icon: 'gear', ext: true },
    { id: 'storageSense', sub: 'disques', title: 'Assistant de stockage', desc: 'Windows vide seul les fichiers temporaires et la corbeille quand la place manque.', open: 'ms-settings:storagesense', icon: 'spark', ext: true }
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
    { id: 'dropbox', name: 'Dropbox', cat: 'Cloud', m: /^dropbox$/i, procs: ['Dropbox.exe'], run: /dropbox/i, heavy: true, tips: ['Suspendez la synchronisation pendant le jeu (icône Dropbox > Suspendre).'] },
    { id: 'gdrive', name: 'Google Drive', cat: 'Cloud', m: /^google drive$/i, procs: ['GoogleDriveFS.exe'], run: /google ?drive/i, heavy: true, tips: ['Suspendez la synchronisation pendant le jeu (icône Google Drive > Suspendre).'] },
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

  /* Pendant le Boost, ces programmes passent après le jeu (priorité basse, comme le « mode d'efficacité » du Gestionnaire des tâches).
   * tree : navigateurs, dont le programme principal n'est jamais touché. Un jeu ouvert depuis un site (Roblox) hériterait de sa priorité basse.
   * never : jamais mis en retrait, même gourmands : lanceurs (même raison), voix, son, capture, manettes et souris, ventilateurs, VPN, anti-triche, surcouches. */
  const BACK = {
    tree: /^(chrome|msedge|firefox|opera|brave|vivaldi|arc|zen|librewolf|waterfox|chromium|thorium|msedgewebview2)$/i,
    all: /^(onedrive|onedrive\.sync\.service|filecoauth|dropbox|googledrivefs|megasync|icloud\w*|nextcloud|pcloud|creative cloud|ccxprocess|cclibrary|adobeipcbroker|adobe desktop service|adobecollabsync|adobe cef helper|adobenotificationclient|acrotray|phoneexperiencehost|yourphone\w*|widgets|widgetservice|copilot|m365copilot|olk|outlook|winword|excel|powerpnt|onenotem?|qbittorrent|utorrent|bittorrent|deluge|transmission-qt|wallpaper(32|64|service32)|signalrgb|openrgb|googleupdate\w*|updater|microsoftedgeupdate|everything|grammarly\w*|notion|evernote)$/i,
    never: /launch|steam|epic|battle\.?net|eadesktop|eabackground|origin|ubisoft|uplay|^upc$|galaxy|riot|rockstar|socialclub|hoyo|playnite|heroic|curseforge|overwolf|vortex|modorganizer|prism|multimc|fivem|roblox|java|minecraft|gamingservices|xbox|gamebar|discord|teams|zoom|skype|webex|teamspeak|ts3client|mumble|slack|whatsapp|telegram|signal(?!rgb)|messenger|viber|spotify|deezer|tidal|music|itunes|foobar|aimp|winamp|vlc|voice|equalizer|peace|sonar|audio|sound|nahimic|realtek|rtk|dolby|dts|obs(32|64|$)|streamlabs|xsplit|medal|bandicam|action|fraps|capture|record|shadowplay|nvidia|nvcontainer|nvsphelper|amdrs|radeon|igcc|arccontrol|intel|vr|oculus|ovr|pico|virtualdesktop|parsec|sunshine|moonlight|anydesk|teamviewer|vpn|wireguard|tailscale|zerotier|exitlag|noping|haste|warp|lghub|logi|razer|synapse|icue|corsair|nzxt|^cam$|steelseries|armoury|asus|rog|msi|gigabyte|aorus|asrock|lian|fan|afterburner|rtss|rivatuner|hwinfo|aida|argus|throttle|ryzen|ds4|dualsense|rewasd|joy|xpadder|autohotkey|wooting|tablet|wacom|lossless|crosshair|specialk|anticheat|battleye|beservice|^vgc|vgtray|faceit|esea|defender|msmpeng|antivirus|avast|avg|bitdefender|kaspersky|norton|eset|malwarebytes|presentmon|zerolag/i
  };

  /* Optimisations par exécutable de jeu (générées pour chaque jeu). */
  function exeTweaks(exe) {
    const base = String(exe).split('\\').pop();
    return [
      { id: 'exe:gpu:' + exe, kind: 'toggle', title: 'Carte graphique haute performance', desc: 'Force la carte graphique dédiée (portables à deux GPU).',
        ops: [{ k: HKCU + '\\Software\\Microsoft\\DirectX\\UserGpuPreferences', n: exe, t: 'REG_SZ', part: 'kv', v: 'GpuPreference=2' }] },
      { id: 'exe:fso:' + exe, kind: 'toggle', title: 'Désactiver les optimisations plein écran', desc: 'Utile pour les anciens jeux DirectX 9/11 qui saccadent en plein écran.',
        ops: [{ k: HKCU + '\\Software\\Microsoft\\Windows NT\\CurrentVersion\\AppCompatFlags\\Layers', n: exe, t: 'REG_SZ', part: 'flag', v: 'DISABLEDXMAXIMIZEDWINDOWEDMODE' }] }
    ];
  }
  /* « Priorité haute » permanente par jeu : retirée en 1.1.15. Gardée pour remettre la valeur d'origine. */
  function exeRetired(id) {
    const m = String(id).match(/^exe:prio:(.+)$/); if (!m) return null;
    const base = m[1].split('\\').pop();
    return { id, admin: true, title: 'Priorité haute : ' + base.replace(/\.exe$/i, ''), ops: [{ k: HKLM + '\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Image File Execution Options\\' + base + '\\PerfOptions', n: 'CpuPriorityClass', t: 'REG_DWORD', v: 3 }] };
  }

  const x3dDual = n => /ryzen\s*9\s*(79[05]0x3d|99[05]0x3d|7945hx3d|9955hx3d)/i.test(String(n || ''));
  const C = { x3dDual, TABS, SECS, TWEAKS, RETIRED, PRESETS, COSTS, ACTIONS, APPS, BACK, exeTweaks, exeRetired, CLEAN_DEF, CLEAN_HOLD, BROWSER_MODES, SVC_Q,
    POWER: { balanced: '381b4222-f694-41f0-9685-ff5bb260df2e', high: '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c', ultimate: 'e9a42b02-d5df-448d-aa00-03f14749eb61' },
    byId: id => TWEAKS.find(t => t.id === id) };
  if (typeof module !== 'undefined' && module.exports) module.exports = C; else root.ZL_CATALOG = C;
})(typeof window !== 'undefined' ? window : globalThis);
