# Décisions (la plus récente en haut)

- **23/12, Boost, compteur FPS et rapports : trois choix séparés** (l’utilisateur : « j’ai volontairement scindé boost, fps, rapports ») : aucun n’en allume un autre. Activer les rapports n’allume plus le compteur (remplace la décision du 21/12). Les rapports restent désactivés d’origine et limités aux parties avec Boost ; le suivi par jeu n’utilise que ces rapports.

- **23/12, 1.1.18** (accord « Code les quatre ») : suivi des FPS par jeu, réglages annulés, test du Boost, rapport en image. L’app constate ce qui a changé, elle ne désigne pas de coupable. Baisse signalée seulement si au moins 3 parties de suite le confirment (8 % en moyenne ou 20 % sur le 1% low), une seule notification. Test du Boost : gain annoncé à partir de 5 % en moyenne ou 10 % sur le 1% low, sinon « aucun gain mesurable ». DNS et réglages propres à un jeu : jamais dans « réglages annulés ».

- **23/12, notifications** : une à la fois, la suivante attend 4 secondes ; durée selon la longueur ; doublons ignorés ; « Boost arrêté » suit le même réglage que « Boost activé » ; plusieurs applications gourmandes = un seul message.

- **23/12, style du salon général** (accord « Applique le style ») : la couleur choisie passe devant celle du grade ; droits et groupes inchangés.

- **23/12, question du comptoir seule** : parmi les trois rendez-vous proposés pour le salon général, seule la question est retenue. Le quiz et la soirée jeux du vendredi ne sont pas installés : ne pas les ajouter sans demande.

- **23/12, juke-box et vidéos** (accord « Applique les deux ») : l'écriture reste ouverte dans ces deux salons (les commandes de musique et les liens collés directement continuent). On ne vote pas pour sa propre vidéo. Ambiances : titres précis plutôt que recherches vagues.

- **23/12, bot Discord** (accord « Applique tout ») : pas de bot tiers ajouté, le bot existant anime le serveur sous le nom « Le Tavernier ». Votes et équipes dans un objet durable, jamais dans KV (lecture retardée possible). Textes des membres toujours neutralisés, seul le rôle du jeu choisi est prévenu.

- **23/12, serveur Discord** : noms de salons en lettres simples (retrouvés en tapant leur nom), thème taverne de pirates. Le bot n'a que les droits utiles au salon : pas de gestion des rôles ni du serveur.

- **23/12** : Vignettes (accord « Applique tout ») : bleu à faire, vert en marche, orange à surveiller, gris information. « Actif » seulement sur les listes de choix. « Après redémarrage » et « Prochaine session » (jamais « Reconnexion ») en gris, masquées une fois le réglage fait. Droits administrateur : écusson gris quand l'app les a. Version d'une application en petit texte. Bulle d'onglet seulement pour de vrais réglages conseillés.
- **23/12** : Services (même accord) : « Tri guidé des services », une seule page d'usages, seulement les services en marche ou lancés avec Windows ; matériel absent coupé d'office sauf impression et Bluetooth. Plus de vignette ni de filtre « Conseillés seulement » sur cette page ; rapports d'erreurs hors du tri (rien à gagner). Ne jamais annoncer de gain de FPS.
- **23/12** : Recherche et menus ouverts : la zone de déplacement de la fenêtre est retirée tant que la liste est affichée (Windows garde les clics de cette zone), pour qu'un clic en haut la ferme.
- **23/12** : 1.1.17 publiée en tout dernier, une fois toutes les autres tâches finies (demande de l'utilisateur). Le salon Discord est mis en ligne juste après.
- **23/12** : Scripts PowerShell : jamais une fonction du nom d'un raccourci de PowerShell (il passe avant elle ; `rd` efface un dossier). Contrôle automatique dans `tests/run.js`.
- **23/12** : Moniteur et carte graphique de l'Accueil : compteurs de Windows lus directement (.NET, `PerformanceCounterCategory`), plus par WMI qui prend deux mesures à 250 ms pour chaque famille (3,5 à 6 s par lecture, 9 s pour la première sur un PC chargé). WMI reste en secours si les compteurs sont illisibles. Une mesure par seconde ; la pause dure au moins trois fois la lecture (`turn` dans `ps-scripts.js`).
- **23/12** : Relance en administrateur : l'intro est la première image et son animation va au bout (1,9 s au moins). Une ouverture sans intro est réservée au cas où les données sont déjà en mémoire (`q` dans `createWindow`).
- **23/12** : Bouton en attente (`.btn.busy`) : le rond d'attente remplace l'icône, jamais les deux.
- **23/12** : Icônes (accord « Applique les icônes ») : Z et éclair seuls en 16, 20, 24, 32 et 40 px (`icon.ico` ; Windows prend le 32 px pour la barre des tâches et le réduit) et à toutes les tailles près de l'horloge (`tray.ico`) ; emblème seul dans les notifications (`embleme.png`).
- **23/12** : Grands écrans (accord « Oui ») : l'interface grandit avec la fenêtre au-delà du 1080p, par pas de 5 %, 25 % en 1440p et 75 % au plus en 4K (`zoomFor` dans `main.js`).
- **23/12** : Désinstallation : ZeroLag rend un Boost actif, se retire du démarrage de Windows et efface ses copies d'installateurs (`--menage`, `build/installer.nsh`). La mesure des FPS (tâches et dossier protégés) est retirée avec l'accord de Windows. Réglages et sauvegardes conservés, réglages de Windows laissés tels quels (« Restaurer mon PC d'origine » avant de désinstaller).
- **23/12** : Petit écran agrandi par Windows (moins de 1000 × 600 utiles) : fenêtre limitée à l'écran et interface réduite d'autant (`fitZoom`), plutôt qu'une mise en page de plus.
- **23/12** : Clavier : une fenêtre prend la sélection et la rend au même bouton ; un élément redessiné garde la sélection ; chaque interrupteur a un nom et un état (`names`, `fMark`, `fBack` dans `app.js`).
- **23/12** : DNS gardé pour son vrai usage : fiabilité, confidentialité, site bloqué ou en panne chez le fournisseur (ajouté à la description du réglage, accord donné). Toujours jamais conseillé pour le ping, ni dans un profil.
- **23/12** : Scripts PowerShell limités aux modules de Windows (première ligne de `PRE`, `ps-scripts.js`). Sinon PowerShell fouille à chaque lecture tous les modules installés sur le PC : 22 s par lecture sur la machine d'essai Windows 11, qui en a beaucoup. Aucun script de l'app n'utilise un module ajouté. Un essai sur vrai Windows refuse une lecture simple de plus de 3 s.
- **23/12** : Service mis en pause : relance attendue s'il finit encore de s'arrêter (`svcStart`), sinon un Boost coupé aussitôt lancé laissait l'indexation arrêtée.
- **23/12** : Objectif de l'app rappelé par l'utilisateur, à vérifier avant chaque version : analyse intelligente, efficace, sans danger ; profils fidèles à leur nom ; Boost qui joue son rôle ; app adaptée au PC ; en jeu, latence (connexion et composants) minimale et images par seconde au maximum.
- **23/12** : Boost, programmes de fond en priorité « basse » pendant la partie (activé d'origine, réglable par jeu). « Inférieure à la normale » ne suffit pas (mesuré sur Windows 11 : 198 images/s seul, 104 avec du travail de fond, 162 en « inférieure », 198 en « basse »). Navigateurs : seulement les programmes enfants, jamais le programme principal (ce qu'il ouvre hériterait de sa priorité). Jamais : jeu, lanceurs, voix, son, capture, périphériques, ventilation, VPN, antivirus, anti-triche, surcouches (`C.BACK.never`). La priorité du jeu lui-même n'est toujours jamais touchée.
- **23/12** : Alimentation du Boost selon le PC : fixe = Performances ultimes (sinon élevées) ; portable branché = Équilibré + « Meilleures performances » (mode prévu par Microsoft pour ces PC) ; Ryzen X3D à deux blocs = Équilibré ; batterie = inchangé. Portable = batterie ET châssis portable (un onduleur ne compte pas).
- **23/12** : Pause de Windows Update tenue pendant la partie (`holdPause`, environ 1 min), jamais pendant une installation. Alertes : économiseur d'énergie, téléchargement ≥ 15 Mb/s (une fois par Boost), mémoire vive et mémoire vidéo avec le nom des applications à fermer.
- **23/12** : Bilan rangé par utilité (à traiter d'abord, ce qui freine vos jeux, santé, entretien), même ordre pour les pastilles de l'Accueil. Port de la carte graphique NVIDIA vérifié (4 voies ou moins au lieu de 8 et plus). Resizable BAR : toujours information seulement.
- **23/12** : Écartés du Boost, sans effet prouvé ou risqués : nettoyeurs de mémoire vive, résolution du minuteur, affinité des cœurs, priorité du jeu, MMCSS, réglages de Defender, pause de BITS.
- **23/12** : Connexion (carte blanche). Permanents, dans Réglages Windows › Réseau, affichés seulement si la carte les propose : prise Ethernet sans mise en veille, Wi-Fi à pleine puissance, préférer le 5 GHz, rester sur la même borne. Jamais dans un profil ni « Conseillé » (ils coupent Internet quelques secondes, toujours confirmé). Valeurs d'avant gardées par carte et par propriété.
- **23/12** : Pendant le Boost : priorité réseau au jeu en cours (règle Windows DSCP 46, en mémoire seulement, activée d'origine, réglable par jeu, administrateur). Vérifié sur vrai Windows : 156 paquets sur 156 marqués. Aucun effet promis sur Ethernet : dépend de la box.
- **23/12** : Carte « connexion » : mesure de la liaison avec la box et conseils, mêmes règles que l'analyse (`netcard.js`). Box qui ne répond pas au ping : « Non mesuré », jamais « instable ». Le nom du réseau Wi-Fi n'est ni lu ni affiché.
- **23/12** : Écartés, car sans effet en jeu ou risqués : Nagle, MTU, tampons et délestages de la carte, modération des interruptions, contrôle de flux, coupure de la recherche Wi-Fi (`netsh wlan set autoconfig`, déjà interdite), DNS « pour le ping ».
- **23/12** : Jeux Riot, Rockstar, HoYoverse, Roblox et Minecraft trouvés tout seuls (accord « 1 2 et 3 »), lecture seule. Riot : toujours lancé par son client (raccourci dans le dossier de l'app). `javaw.exe` (Java) reconnu par son emplacement, Roblox par sa fenêtre (il peut rester près de l'horloge). League of Legends : le Boost lancé par « Jouer » attend la partie tant que le client est ouvert. Dossier changé par une mise à jour : nom, réglages Windows et emplacement de l'Accueil suivent.
- **23/12** : Masquer un jeu trouvé (il ne revient pas, ses réglages Windows sont rendus, liste « jeux masqués » pour le réafficher). Renommer un jeu (crayon près du nom ; le nom d'origine reste le repère interne, les rapports suivent).
- **23/12** : Mails d'échec GitHub (demande) : sur la branche de travail, un essai raté reste rouge sur le travail (« job ») mais ne met plus l'exécution en échec, donc plus de mail. `main` et publication : toujours bloquants. **Lire le résultat des travaux et des journaux, pas celui de l'exécution.**
- **23/12** : Boutons des menus, sous-menus, Réglages et barre du bas mis à jour en place (`morph`), jamais recréés : un clic tombé pendant un rafraîchissement était perdu.
- **23/12** : Intro refaite, logo inchangé (demande) : trait lumineux, deux moitiés du logo qui s'emboîtent, nom, puis ouverture en diagonale sur l'app. 3,4 s au lieu de 4,2 s. Seulement `transform` et `opacity`. Retirée de la page ensuite. **Aperçu (GIF) envoyé, accord attendu avant publication.**
- **23/12** : Réparation (accord pour modifier) : trois rangées de trois, du plus simple au plus radical. DISM et SFC à la suite dans une seule fenêtre (« Réparer Windows ») ; SFC seul gardé en vérification rapide. Ajoutés : « Redémarrer le son », « Revenir en arrière » (outil de Windows), date du dernier point de restauration, bouton « Redémarrer » après la réinitialisation réseau. Point de restauration possible à tout moment (limite de 24 h levée le temps de la création). Pas de wsreset (Microsoft Store) : technique connue des antivirus. Vignettes toujours en bas à gauche.
- **23/12** : Mises à jour de l’app : vérification aussi en arrière-plan, toutes les 6 h (une petite requête, date gardée sur le disque), 1 h fenêtre visible, 10 min à la réouverture, jamais en jeu ; échec réseau = nouvel essai au passage suivant. Une seule notification par version, rappel dans le menu près de l’horloge. Remplace « jamais en arrière-plan ».
- **23/12** : Bouton de version refait (accord : à mon goût, sans aperçu) : rond d’état (anneau pendant le téléchargement) + texte qui dit ce que fait le clic.
- **23/12** : Pilotes : pilotes installés dans la colonne de droite ; puce graphique intégrée à côté d’une carte jamais dite « ancienne » ; micrologiciels (BIOS, batterie) décochés par défaut.
- **23/12** : Disques (accord pour ajouter et retirer) : chaque lecteur n’a que ce qui sert à son type et à son format (`HW.diskOps`). Retiré : « Défragmenter » sur un SSD. Ajouté : « Réparer » quand Windows a trouvé une erreur, température et usure, disque en panne signalé, optimisation automatique de Windows (état et réactivation).
- **23/12** : Profils (accord donné par l’utilisateur pour ajouter et retirer). Équilibré = aucune contrepartie : widgets et enregistrement Game Bar montés dans Performances, touches rémanentes descendues dans Équilibré. Transparence et applications du Store en arrière-plan : Compétitif, et Performances seulement sur un PC modeste (puce intégrée, 4 threads, 8 Go). Télémétrie hors profils (peut bloquer les succès Xbox, sans gain en jeu). Disque dur : délai de démarrage gardé. Descendre d’un profil remet ce que le profil plus strict avait changé.
- **23/12** : Vie de l’app : fenêtre affichée avant la fin de la préparation ; fermeture = tout disparaît tout de suite ; app rouverte pendant sa fermeture = elle repart. « Lancer avec Windows » respecte ce qui est choisi dans le Gestionnaire des tâches. Lancée avec Windows : pas de recherche de jeux au démarrage.
- **22/12** : Jeux. Un jeu = plusieurs programmes possibles (`alt` vrai programme, `also` variantes, `real` chemin complet) : tout ce qui parle d’un jeu (Boost, compteur, fermeture d’applications, doublons, réglages Windows) les prend tous. Les logiciels vendus sur Steam ne sont jamais des jeux. Un programme protégé par l’anti-triche est montré mais pas ajouté en un clic (emplacement inconnu). Retirer un jeu rend ses réglages Windows.
- **22/12** : Nettoyage (carte blanche de l’utilisateur). Sélection d’origine du nettoyage : fichiers temporaires, installateurs de pilotes, Windows Update, rapports d’erreurs. Navigateurs décochés (leur cache se recrée et il fallait les fermer à chaque fois), corbeille jamais vidée sans être cochée. Fichiers temporaires gardés 24 h (au lieu de 1 h, remplace la décision du même jour). La taille annoncée est toujours celle qui sera supprimée. Pas de nettoyage des caches de Discord, Steam ou Epic : peu de gain, et ce sont des dossiers visés par les voleurs de données (antivirus).
- **22/12** : Profil Compétitif conseillé seulement si un jeu compétitif est installé, sinon Performances. Portables : mode Équilibré gardé, le Boost monte la puissance en jeu. Touches rémanentes coupées dans Performances et Compétitif (remplace « hors profils » ; la fréquence variable reste au choix).
- **22/12** : Rapport de partie : dernière partie ouverte, les autres repliées ; aucune partie de moins de 2 minutes gardée ; batterie et puce intégrée signalées.
- **22/12** : Pictogrammes : un seul dessin par sens dans les pages, même trait que le panneau de gauche. Flèche ronde = actualiser, et rien d’autre.
- **22/12** : Boost : jamais de changement de priorité du jeu (anti-triche, son, enregistrement) ni de l’enregistrement en continu (choix de l’utilisateur). Boost auto activé par défaut pour les nouvelles installations seulement (remplace la décision du 21/12). Rapport de partie : un seul interrupteur, tout est mesuré.
- **22/12** : Compteur FPS : style de la refonte, taille et informations inchangées.
- **22/12** : Fonctions sans effet en jeu retirées (bridage d’énergie, services Xbox, cache ARP, réparation du registre, « Priorité haute » par jeu). Toute fonction retirée remet la valeur d’avant chez ceux qui mettent à jour ; les anciennes copies .reg ne sont pas réimportées (entrées mortes).
- **22/12** : Touches rémanentes et fréquence variable : au choix, hors profils. Resizable BAR et limite d’images : information seulement.
- **22/12** : Barre du bas : seulement ce qui change ou ce qui va se passer, jamais une information fixe déjà visible ailleurs.
- **22/12** : ZeroLag un cran au-dessus de la normale pendant la mesure des FPS seulement (lecture et dessin du compteur), jamais plus haut, rendu à la fin : sinon le compteur gèle quand le jeu sature le processeur (vérifié sur un vrai Windows).
- **22/12** : Moniteur : chaque colonne se classe dans les deux sens (demande de l’utilisateur). Toute suppression ou tout ajout de fonction lui est proposé avant.
- **22/12** : Refonte poussée choisie : barre latérale à gauche, sous-pages en pastilles, surfaces sans contours, couleur de chaque jeu ; seul BOOST garde la forme penchée. Transitions dans le sens des menus, score animé une fois. Halo de « Boost auto » : trois vagues à l’ouverture de l’accueil, plus jamais en continu. Accueil : crayon à côté du bouton de lecture, jamais flottant dans l’angle.
- 22/12/2026 : 1240 × 860 reste la taille de référence de la fenêtre ; les proportions sont pensées pour une fenêtre de travail (pas pour le plein écran), avec adaptation au plein écran et aux petites fenêtres. Rangement en 5 onglets + roue dentée : nombre d’onglets et de sous-onglets jugé bon, ne pas réduire davantage.
- **22/12** : Boost : jamais le lanceur du jeu en cours fermé ; fermeture normale d’abord, une application qui attend une réponse reste ouverte.
- **22/12** : Pendant un Boost, le mode d’alimentation est seulement prêté : affichage et choix portent sur le réglage de l’utilisateur, appliqué à l’arrêt.
- **22/12** : Nettoyage : fichiers temporaires de moins d’1 h gardés (installations en cours), jonctions jamais suivies.
- **22/12** : Jeux de magasin lancés par l’adresse du magasin ; applications ouvertes par ZeroLag avec les droits normaux.
- **22/12** : Compteur FPS visible seulement si le jeu est la fenêtre du dessus : ordre des fenêtres lu 2 fois par seconde par Electron (`desktopCapturer`, taille d’image 0, `front.js`) ; ni script en boucle, ni code natif, aucun titre enregistré.
- **22/12** : FPS = images réellement affichées à l’écran, images générées comprises (demande utilisateur). Repli sur les images présentées si Windows ne suit pas l’affichage.
- **22/12** : Une seule mesure PresentMon pour toute l’app (compteur + rapport), jamais deux sessions. Jamais en priorité basse : processeur à 100 %, PresentMon ne rend alors plus rien (vérifié sur un vrai Windows).
- **22/12** : « Masquer s’il ralentit l’affichage » désactivé par défaut (`ovLag`) : n’avait jamais fonctionné et masquerait le compteur toute la partie sur certains PC.
- **22/12** : Un lanceur n’est jamais mesuré à la place du jeu.
- **22/12** : Statuts jamais figés dans tous les onglets : réussites effacées après 20 s, listes (démarrage, applications, disques) relues après 1 min et au retour dans l’app.
- **22/12** : Statuts d’actions jamais figés : « en cours dans une fenêtre séparée » disparaît à la fermeture de la fenêtre, « outil ouvert » après quelques secondes.
- **22/12** : Compteur FPS affiché seulement quand le jeu envoie des images (sinon masqué, plus d’« FPS en attente » à l’écran).
- **22/12** : Vos jeux : ligne d’en-tête des fonctions + interrupteurs en colonnes ; bulle au survol = nom de la fonction + explication ; interrupteur Compteur FPS par jeu (actif par défaut).
- **22/12** : ~~Compteur FPS hors du jeu : masqué grâce au mode d’affichage mesuré par PresentMon~~ (n’a jamais fonctionné : l’option `--no_track_display` supprimait cette colonne). Remplacé par l’ordre des fenêtres, voir plus haut. UI Automation reste écartée (risque antivirus).
- **22/12** : Plus de flèche jaune au-dessus du bouton de version ; le bouton seul signale la mise à jour.
- **22/12** : La surcouche s’appelle « Compteur FPS ». Opacité du fond 0/25/50/75/100 % (75 % par défaut). La recherche mène aussi aux pages (« fps » → Compteur FPS).
- **22/12** : Surcouche alignée sur la méthode de l’overlay de référence (courbe des durées d’image, seuil 1,5 × médiane ≥ 30 ms, 1 % bas sur 60 s). La courbe de stabilité est abandonnée.
- **22/12** : Courbe de la surcouche = stabilité (pas les FPS) ; rafraîchissement 4×/s en mémoire, pas de mesure supplémentaire.
- **22/12** : Exclusion par jeu du Boost automatique seulement (interrupteur « Boost auto », activé par défaut). Les boutons « Jouer » (« Jouer avec Boost ») boostent toujours.
- **22/12** : Moniteur, courbe réseau : 100 % = plus haut débit mesuré (mémorisé), pas la vitesse de l’adaptateur (courbe sinon plate).
- **22/12** : Impact estimé : pourcentage + jauge en crans (gris / vert / rouge) ; courbes : tracé à 0 par défaut à l’ouverture.
- **22/12** : Courbes Accueil / Moniteur : seuls les pics se colorent (jaune-orangé > 75 %, rouge > 90 %).
- **22/12** : Accueil : courbes 60 s façon surcouche par défaut, Moniteur pareil ; jauges en option dans les réglages (`homeBars`, Accueil et Moniteur).
- **22/12** : Jauges de l’Accueil : valeur exacte (pas de moyenne), la barre glisse sans arrêt entre deux actualisations (durée = intervalle mesuré +15 %).
- **22/12** : Bouton de version : « Vérifié » expire après 10 min ; vérification auto au lancement, toutes les heures et à la réouverture, jamais fenêtre réduite, dans la zone de notification ou en jeu.
- **22/12** : Impact : jauge pleine = profil Compétitif adapté au PC (`adapt`) ; DNS, hibernation et réglages indisponibles hors du maximum ; un réglage compte au plus jusqu’à sa valeur optimale. Vérifié : 100 % sur 3 PC types.
- **22/12** : Impact estimé : plus de pourcentages ; gris = actuel, vert/rouge = effet des modifications en attente, plein = toutes les améliorations possibles pour CE PC ; poids par jauge selon le matériel (`hwW`).
- **22/12** : température processeur NON ajoutée : zone thermique Windows fixe chez l utilisateur (27,9 °C en jeu), pilote noyau exclu (antivirus).
- **22/12** : surcouche affichée sur l écran principal par défaut (réglage Écran : Principal / Secondaire / Automatique).
- **22/12** : bouton de version compact (B) : action visible à droite (vérifier, télécharger, installer), largeur fixe 178 px, bleu jamais au-delà du trait.
- **22/12** : mesures de l affichage (Accueil, moniteur) jamais pendant une partie ni fenêtre cachée ou réduite : seuls le rapport et la surcouche mesurent en jeu.
- **22/12** : mise à jour disponible : flèche jaune (couleur avertissement admin) animée au-dessus du bouton de version.
- **22/12** : intro de lancement : on ne peut plus la passer d’un clic (évite une app vide).
- **22/12** : tâche FPS : sortie par redirection cmd (jamais --output_file, verrouillé) + tâche d’arrêt dédiée.
- **22/12** : FPS : la mesure ne dépend plus du seul exe enregistré (lanceur ≠ jeu) : repli sur le programme qui affiche le plus d’images, hors navigateurs/lanceurs/surcouches.
- **22/12** : tâche de mesure des FPS en S4U (arrière-plan, aucune fenêtre), jamais Interactive ; pas de « conhost --headless » ni autre astuce de masquage (risque antivirus).
- **22/12** : Accueil : un seul bouton en couleur par zone importante (Tout entretenir, Appliquer ce profil, ▶, BOOST) ; doublons en contour.
- **22/12** : « Copier ma configuration » = format Discord / Reddit (gras + citation, « -# Relevé avec ZeroLag Hub »), choisi parmi 2 aperçus.
- **22/12** : navigateurs ouverts au nettoyage : proposer de les fermer normalement (jamais d’arrêt forcé : comportement de voleur de données pour les antivirus), sinon ignorés.
- **22/12** : publication de la 1.1.1 validée par l’utilisateur.
- **22/12** : carte Boost de l’Accueil : « Boost auto », « Rapports », « FPS en jeu » (intitulés courts sur une ligne, détail au survol).
- **22/12** : Accueil : le cadre des modifications d’un profil se replie après application et réapparaît au choix d’un autre profil.
- **22/12** : Accueil : nettoyage à côté des performances (visuels distincts, même hauteur) ; 4 emplacements de jeux choisis par l’utilisateur, un seul rempli par défaut.
- **22/12** : bouton GitHub à gauche de la version (bas de fenêtre), ouvre le dépôt public.
- **22/12** : pictos de la mise à jour de l’app : loupe (rechercher), téléchargement (flèche sur un trait), « Redémarrer » façon Windows (installer), lien externe (page portable).
- **21/12** : FPS sans mode administrateur par tâche planifiée (outil signé Intel copié dans Program Files, aucun démarrage automatique), activé par défaut ; surcouche redimensionnable 50–150 % avec marge fixe de 16 px.
- **21/12** : surcouche en jeu (fenêtre transparente, rien d’injecté), interrupteur propre désactivé par défaut, allumée avec le rapport, masquée automatiquement si elle dégrade l’affichage ; mode admin proposé avant de jouer (relance puis lancement du jeu).
- **21/12** : Boost : sur batterie, pas de Performances ultimes (mode d’alimentation inchangé). Rapports de partie toujours désactivés par défaut.
- **21/12** : détection automatique des jeux EA, Ubisoft, GOG, Battle.net et Xbox (lecture seule), en plus de Steam et Epic.
- **21/12** : rapport de partie : applications actives pendant les saccades et température NVIDIA (désactivables) ; réglages du Boost propres à chaque jeu, appliqués seulement quand ce jeu lance le Boost.
- **21/12** : onglet Système › Pilotes : mises à jour de pilotes installées par Windows Update lui-même depuis l’app (jamais la carte graphique : infos + outil du fabricant), garde-fous contre les conflits avec Windows Update et le Boost, point de restauration avant.
- **21/12** : **Internet autorisé** (précision de l’utilisateur) : la règle « aucune connexion en ligne » est levée. Seule contrainte : ne pas déclencher le blocage de téléchargement de Chrome, SmartScreen ni l’antivirus. Donc l’app ne télécharge ni n’exécute d’installateur elle-même ; toujours aucune donnée personnelle envoyée.
- **21/12** : mesures de partie : FPS par PresentMon (admin seulement, désactivable), bridage, ping de la box (privée seulement), comparaison avec la partie précédente du même jeu, conseils par jeu dans un catalogue local. Chaque mesure se coupe dans Boost.
- **21/12** : Analyse : points matériels ou choix personnels ignorables (hors score, rétablissables), jamais la sécurité ni les disques défaillants ; démarrage rapide pris en compte pour « Dernier redémarrage » ; suppositions (vitesse mémoire inconnue) en information.
- **21/12** : Mesures en direct : mise à jour en place avec barres animées ; Accueil 1 s (processeur, mémoire) et 4 s (carte graphique) ; Moniteur affiché à chaque nouvelle mesure (toutes les 2 s), sans mesure supplémentaire.
- **21/12** : Nettoyage : ce qui ne peut pas être supprimé (fichiers utilisés) ne relance plus « Nettoyage recommandé » pendant 7 jours ; progression et résultat affichés sur l’Accueil ; le mode administrateur n’est pas un point à améliorer.
- **21/12** : Publication des releases par le workflow (option « publier », depuis main, préversion, 4 fichiers dont latest.yml).
- **21/12** : Mises à jour par les releases GitHub (electron-updater) : rien sans accord ; bouton de version en bas = état + action au clic ; vérification au démarrage désactivable ; portable = signalement + page de téléchargement. Chaque release doit contenir Setup .exe, Portable .zip, latest.yml et .blockmap.
- **21/12** : Santé du PC : points de l’analyse repliés sur une ligne (bulle dépliable), boutons sur une seule ligne quelle que soit la largeur.
- **21/12** : Accueil « entre deux » validé : mêmes cases du haut, textes courts, boutons secondaires en icône, nettoyage rapide résumé en taille + nombre de catégories, pas de pastilles de catégories sous le profil.
- **21/12** : Bandeau du haut agrandi (104 px, onglets jusqu’à 23 px) pour être proportionné au reste de l’app.
- **21/12** : Grilles de cartes à actions (Disques, outils Windows, Applications détectées, tuiles de stockage) : au plus 3 colonnes qui remplissent la largeur, 2 en petite fenêtre ; boutons d’action de même largeur.
- **21/12** : Système : Stockage en tuiles (une par disque, barre d’utilisation) sur toute la largeur ; définition et fréquence de chaque écran. Disques : bouton dossier en haut de chaque carte, actions de même largeur.
- **21/12** : Système › Infos : un pictogramme par composant ; carte mère et BIOS, écrans, type de mémoire ; espace libre pour tous les lecteurs ou aucun ; « Copier ma configuration » sans donnée personnelle (ni numéro de série ni nom de PC).
- **21/12** : Rapport de partie : mesures seulement pendant qu'un jeu détecté tourne, carte graphique par un seul PowerShell en priorité basse ; sans jeu détecté, pas de rapport. Nettoyage : résultat affiché 4 s puis nouvelle taille.
- **21/12** : Retirés ou déclassés car inutiles en jeu : services cartes/démo/fax (retiré), miniatures (hors nettoyage par défaut), menus instantanés et suggestions (« Confort »), cache des shaders (dépannage seulement, jamais dans les nettoyages groupés).
- **21/12** : Audit : moniteur = un seul PowerShell en continu tant qu'il est affiché ; alertes pendant le jeu sans WMI, en priorité basse ; bilan + simple canal mémoire et jeux sur disque dur. Retraits « inutiles en jeu » seulement après accord.
- **21/12** : Boost automatique au lancement d’un jeu désactivé par défaut.
- **21/12** : Accueil : halo en vague de « Automatique » visible qu’il soit activé ou éteint ; l’interrupteur « Rapports de partie » n’a jamais de lumière.
- **21/12** : Rapports de partie désactivés par défaut (activables depuis l’Accueil ou les réglages du Boost).
- **21/12** : Accueil : interrupteur « Rapports de partie » à côté de « Automatique » ; « Automatique » activé = halo en vague, sans reflet intérieur ; bouton « Rapports » avec cloche. Onglet Boost : plus de bouton BOOST dans l’en-tête (celui de la barre du bas suffit).
- **21/12** : Wi-Fi du Boost (`netsh wlan set autoconfig`) et Ne pas déranger (`ToastEnabled`) abandonnés : la compilation sans eux passe dans Chrome ; comportements associés aux logiciels malveillants, à ne pas réintroduire.
- **21/12** : Rapport de partie : mesures légères (Node pour processeur et mémoire, carte graphique toutes les 15 s en priorité basse), lecture seule, rien en ligne.
- **20/12** : Boost : ajout synchronisation cloud suspendue, recherche Wi-Fi coupée (pics de ping), enregistrement en continu en pause ; tous rétablis à l’arrêt. Refusés car placebo ou risqués : nettoyeurs de RAM, résolution du minuteur, Nagle, priorité des interruptions, antivirus, SysMain.
- **20/12** : Boost sans placebo : plus de « mode jeu » (déjà actif dans Windows) ; Ryzen 9 X3D à deux blocs : jamais Performances ultimes ni élevées (Boost et profils), le mode Équilibré est requis par le pilote AMD.
- **20/12** : Pas de fonction placebo. Retirés car sans effet en jeu : priorité MMCSS des jeux, SystemResponsiveness, NetworkThrottlingIndex (valeur d’origine remise si déjà appliqués). DNS gardé mais jamais conseillé (ni profils ni « Conseillé »). Réparation du registre gardée mais jamais conseillée (hors bilan, hors profils). Aucun service qui peut casser des jeux (Xbox) n’est proposé par l’assistant.
- **20/12** : Ajouts réels : écran sur la carte mère, XMP/EXPO, fichier d’échange (réglage réversible, hors profils), Ne pas déranger pendant le Boost (activé par défaut), espace du disque des jeux.
- **20/12** : Onglets : lectures Windows en parallèle + préchargement discret après le démarrage (lecture seule, jamais pendant un Boost ni fenêtre cachée) ; nettoyage réanalysé au plus toutes les 60 s.
- **20/12** : Interrupteur « Automatique » activé : reflet du bouton BOOST (déplacement et opacité seulement) + halo vert.
- **20/12** : Réouverture de la fenêtre : jamais l’app vide avant le logo ; le logo de chargement s’affiche dès le départ quand les données ne sont pas gardées.
- **20/12** : Signature « by Gijoe » sous le titre de l’app, discrète (gris, italique, 10,5 px).
- **20/12** : Appliquer (profil ou barre du bas) est verrouillé pendant l’application : un double clic ne relance plus tout.
- **20/12** : Applis en arrière-plan : ajout de la stratégie officielle LetAppsRunInBackground (Windows 11 a retiré l’interrupteur général) ; réglage passé en Admin.
- **20/12** : Accueil, cadres Santé / Boost : on garde la disposition actuelle (alignement des boutons et interrupteur « Auto » en haut à droite refusés).
- 20/12 — Chrome bloque de nouveau la compilation `main` (ancien commit) alors que (ancien commit) passait ; seul changement côté Windows : `fltmc.exe` pour vérifier les droits admin. **Test : fltmc retiré** (retour au script PowerShell isAdmin, jamais signalé par Bitdefender). Résultat : la compilation sans fltmc passe dans Chrome → **ne pas utiliser fltmc.exe**. Le verdict reste fragile sans signature (certificat à envisager).

- 20/12 — Détail du profil allégé : « Aucun ajustement nécessaire… » passe en infobulle du bouton Appliquer ; ligne admin courte (« N demandent les droits administrateur. ») ; inconvénients raccourcis (« À savoir : … ») en infobulle du bouton Appliquer ; **« Chaque valeur est sauvegardée et peut être rétablie. » reste affiché** (préféré par l'utilisateur au message orange) ; « Adapté à ce PC » affiché seulement s'il y a un ajustement.

- 20/12 — Profils de l'Accueil : étiquettes **Actuel / Conseillé posées à cheval sur le bord haut** de la vignette (côte à côte si les deux), elles ne recouvrent plus le nom (débordaient en fenêtre moyenne). Filigrane du logo rogné par un conteneur `.wmc`.

- 20/12 — **Boutons de fenêtre inactifs** (réduire/agrandir/fermer) depuis leur passage dans l'en-tête : la zone de déplacement de l'en-tête, placée après eux dans la page, les recouvrait (Electron applique les zones dans l'ordre de la page). Boutons déplacés après le bas de fenêtre + test. **En-tête agrandi à 88 px** (trop réduit à 70 px).

- 20/12 — **Relance en admin plus rapide** (> 10 s signalé) : message « Relance en administrateur… » au clic ; ancienne fenêtre cachée dès l'accord UAC (fermeture 50 ms après) ; nouvelle instance sans intro ; droits admin lus par `fltmc.exe` (~50 ms) au lieu de PowerShell (~1 s), PowerShell en secours. Test Windows : fltmc = PowerShell.

- 20/12 — **Chrome bloque l'artefact (« Ce fichier est dangereux »)** alors que la version précédente passait ; aucun code nouveau suspect entre les deux (seul le test de débit a été retiré) → verdict probable sur un fichier neuf non signé, jugé sur son contenu. Motifs « voleur de données » retirés : **navigateurs = cache seulement** (modes Historique et Complet supprimés, aucun nom de fichier de données personnelles dans l'app) ; **paramètres PowerShell en JSON clair via la variable d'environnement ZL_P** (plus de base64 / FromBase64String). Test Windows (win-smoke) de la lecture de ZL_P. Résultat : l'artefact suivant passe dans Chrome.

- 20/12 — Détail du profil (Accueil) : **une case par réglage** (cochée par défaut ; 🔒 si admin requis). Décocher = ce réglage n'est pas appliqué ; bouton « Appliquer N réglages » + mention « votre PC sera en profil Personnalisé ». Après application, le profil actuel devient automatiquement Personnalisé (détection existante). Les cases se réinitialisent en changeant de profil consulté (`S.pdSkip`, non conservé).

- 20/12 — **Gain de place** : boutons de fenêtre dans l'en-tête (plus de bande de 30 px), ligne de sous-onglets masquée quand il n'y en a pas (Accueil, Boost…), barre du bas 70 px. Accueil : au plus 5 points dans le bilan puis « + N autres », profils, détail du profil et Nettoyage rapide resserrés. **Performances en direct inchangées** (infos sous les pourcentages, choix de l'utilisateur).

- 20/12 — Accueil : barre **Nettoyage rapide** sous les cadres Santé du PC / Boost (pas dans le cadre de l'analyse, pour ne pas la croire liée) : liste des nettoyages cochés dans Entretien › Nettoyage, « Modifier la sélection », « Nettoyer » (= Tout nettoyer, mode navigateurs choisi + confirmation s'il touche historique/cookies). Si la sélection n'a jamais été modifiée : message unique « Avez-vous vérifié la sélection ? » (Oui = nettoie, Non = ouvre Nettoyage ; `settings.cleanAsked`). Le clic droit de l'icône garde ses navigateurs en mode Cache seul (pas de confirmation possible).

- 20/12 — **Test de débit supprimé** (à la demande de l'utilisateur) : `speedtest.js`, carte de Réseau, API et stockage retirés. Retour à la règle **aucune connexion en ligne** (test `hors ligne` dans run.js : aucun fetch/http/WebSocket dans src). Annule la décision « Test de débit intégré » ci-dessous.
- 20/12 — Optimisation › Services : l'**optimisation guidée des services** est conseillée avec **tout profil sauf Windows** : « 1 » sur le sous-onglet Services + étiquette standard « Conseillé » dans l'encart, jusqu'à ce que l'assistant soit mené au bout (`settings.svcWizAt` ; Arrêter/Annuler ne compte pas).

- 20/12 — Option de jeu « Priorité haute permanente » : étiquette **standard** des autres onglets (`badge adm` : « 🔒 Admin » sans droits, « Admin » avec) dans le titre du cadre explicatif, pas sur la ligne du jeu (l'interrupteur grisé garde une infobulle).

- 20/12 — Recherche en fenêtre étroite (< 1240 px) : champ de 280 px aligné à droite sur la ligne des sous-onglets (même taille qu'en grande fenêtre), plus de pleine largeur.

- 20/12 — Détail du profil (Accueil) : le titre compte **tous** les réglages à modifier (comme les pastilles par onglet) ; sans droits admin, « Dont N demandant les droits administrateur… », boutons « Relancer en admin » + « Appliquer X sur Y ».

- 20/12 — Accueil : cadres « Santé du PC » / « Boost » en proportions 1,3 / 1 (grande fenêtre, texte de l'analyse limité en largeur) ; sous 1240 px version compacte (cercle 96 px, titres et marges réduits) ; côte à côte jusqu'à 900 px, empilés en dessous.

- 20/12 — En-tête : recherche en **loupe** à droite des onglets (clic ou Ctrl+F l'ouvre en champ de 280 px ; fenêtre < 1240 px : le champ prend la ligne des sous-onglets, masqués pendant la saisie). Statut **Administrateur** / « Relancer en admin » dans la barre du bas, à côté de la version.

- 20/12 — **Test de débit intégré** (Optimisation › Réseau, colonne de droite) avec Cloudflare (speed.cloudflare.com). **Exception à la règle « aucune donnée en ligne »** : seule connexion de l'app, uniquement au clic, depuis le processus principal (`src/main/speedtest.js`, l'interface reste sans accès extérieur), données aléatoires en mémoire (jamais de fichier), ≤ ~100 Mo reçus / ~25 Mo envoyés. Résultat + précédent gardés pour comparer. Pas d'Ookla (licence) ni M-Lab (publie l'IP). Remplace la décision précédente « pas de test de débit ».

- 20/12 — Bilan de santé enrichi de 9 vérifications (lecture seule) : usure/température/erreurs des disques (compteurs de fiabilité, admin), écrans bleus et arrêts brutaux sur 30 jours, périphériques en erreur, redémarrage en attente, Microsoft Defender (temps réel, âge des définitions ; autre antivirus = info), points de restauration (admin), usure de la batterie, TRIM désactivé (bouton « Réactiver »), Ethernet ≤ 100 Mb/s / Wi-Fi faible. Pas de température CPU/GPU ni durée de démarrage (peu fiable). Score = 100·e^(−poids/70). Pas de test de débit (refusé par l'utilisateur, ni lien ni intégration).

- 20/12 — **Analyse = bilan de santé du PC** (entretien et composants : nettoyage recommandé avec détail corbeille/temporaires/navigateurs…, état et espace de chaque disque, démarrage, mémoire, pilote, fréquence d'écran, XMP, registre, redémarrage) ; elle ne parle jamais des réglages et ne suggère pas de profil. « Tout optimiser » → **« Tout entretenir »** (nettoyage seul, corbeille vidée seulement si ≥ 1 Go, annoncé). **Réglages = profils cumulatifs** : socle commun → Équilibré (+ GPU accéléré, widgets) → Performances (+ alim. élevées, transparence, applis en arrière-plan, télémétrie, services inutiles) → Compétitif (+ alim. ultimes, bridage d'énergie, effets visuels, souris, réseau multimédia) ; coût affiché pour chaque profil. Veille prolongée, DNS et services : jamais dans un profil. Onglets : sous-onglet « Conseillés » remplacé par le filtre **Tout / Conseillés seulement** (toutes catégories, Services compris) ; Entretien = Nettoyage, Disques, Réparation (ancien Réseau intégré à Réparation) ; Applications = Jeux puis Détectées.

- 20/12 — Fermer la fenêtre la **cache** ; elle n'est détruite qu'après 5 min cachée (réouverture instantanée, sans rechargement ni intro). Intro réservée au lancement à froid. Services : interrupteur allumé = service actif. Compteurs des sous-onglets d'Optimisation = réglages conseillés restant à faire. Assistant renommé « Optimisation des services guidée ». Ajout d'un jeu : « Jeu ouvert » (choix parmi les applications ouvertes) + « Fichier du jeu… ».

- 20/12 — Bitdefender bloquait la ligne de commande PowerShell du nettoyage des navigateurs (« ligne de commande malveillante » : chemins de profils, cookies, historique = signature de voleur de données). Le nettoyage des navigateurs est désormais fait par l'application elle-même (`src/main/browsers.js`, Node) ; plus aucun script PowerShell ne nomme un profil de navigateur (test). Version portable = **.zip** (dossier prêt à l'emploi) au lieu du .exe auto-extractible (lent : ~90 Mo décompressés à chaque lancement, analysés par l'antivirus).

- 19/12 — Analyse lancée à la main uniquement. Réglages conseillés regroupés dans Optimisation › Conseillés ; « Actif » / « Conseillé » écrits en toutes lettres (plus de voyant seul). Intro ≈ 4 s.

- 19/12 — Profils : couleur pleine = profil appliqué, contour = profil consulté ; « Conseillé » n'est qu'une étiquette.

- 19/12 — Un seul nom par chose : **Boost** = notre fonction (onglet, carte, bouton) ; **Mode jeu de Windows** = uniquement le réglage Windows ; **Profil** = réglages permanents. Ne plus employer « Mode jeu » seul.

- 19/12 — Profil = réglages permanents ; Boost = actions temporaires de la partie (fermeture des applis, priorité, pauses). Doublons signalés « Déjà réglé par votre profil ». Boost automatique réglable depuis l'Accueil.

- 19/12 — Profils dans l'**Accueil** (zone rapide tout-en-un), pas dans Optimisation. Services : seulement des services non essentiels, assistant Oui/Non/Je ne sais pas (« Je ne sais pas » = rien), aucun service sensible proposé. Analyse et impact adaptés au matériel ; intégrité de la mémoire jamais désactivée par l'app. Nettoyage : sélection à cocher mémorisée.

- 19/12 — Onglet **Accueil** en premier : analyse en lecture seule + score indicatif, « Tout optimiser » = profil conseillé + nettoyage seulement (démarrage et registre restent au choix de l'utilisateur). « Jouer » = Boost arrêté à la fermeture du jeu.

- 19/12 — Moniteur dans **Système** (outil général, pas seulement en jeu) avec raccourci depuis le Boost. Boost automatique affiché et réglable directement dans Mode jeu.

- 19/12 — Notifications = **fenêtre de l'app** (style ZeroLag), pas les notifications Windows (repli Windows seulement si la fenêtre échoue). Moniteur en CIM (noms de compteurs non traduits), jamais en permanence. RAM « libérée » = consommation réelle des applis fermées mesurée juste avant. Pas de nettoyeur de RAM en boucle, pas d'exclusion Defender, pas de minuteur/affinité, SysMain conservé. Boost rétabli à la sortie de l'app et au démarrage après plantage.

- 19/12 — Boost : **pas de vidage DNS** (aucun gain en jeu ; bouton conservé dans Entretien) ; priorité « Élevée » du jeu (jamais Temps réel) ; mémoire : alerte seulement (pas de purge de la liste en veille sans utilitaire natif signé) ; réglages pilote NVIDIA/AMD = guide, jamais modifiés par l'app ; Nagle non retenu (jeux de tir en UDP).

- 19/12 — Méthode validée : travail sur branche `claude/…`, recopie sur `main` seulement sur « fusionne » / validation.

- 19/12 — Seul dépôt pour ZeroLag Hub : `gijoedu83-jpg/ZEROLAG-HUB`. Code fusionné dans `main` ((ancien commit)).

- 19/12 — Usage permanent : fenêtre détruite à la fermeture (zone de notification), détection des jeux par `tasklist` toutes les 8 s (pas de service, pilote ni WMI permanent), menu clic droit icône + liste de raccourcis de la barre des tâches. Options : zone de notification (oui), Boost auto (oui), lancer avec Windows (non par défaut).

- 19/12 — Demande de l’utilisateur : profil d’origine enregistré au 1er lancement + restauration en un clic + retour aux valeurs Windows (`snapshot`/`restoreOriginal`/`windowsDefaults` dans engine.js). La photo d’origine n’est jamais remplacée automatiquement.

- 19/12 — **Electron** (interface web, testable en aperçu, captures) plutôt que WPF/Tauri ; logique système dans un moteur commun testé hors Windows avec un registre simulé.
- 19/12 — Installation **par utilisateur** sans droits admin (NSIS oneClick, `perMachine:false`) + version portable ; l'app démarre en mode standard (`asInvoker`) et propose « Relancer en admin » pour les réglages système (pas d'élévation forcée).
- 19/12 — Registre via `reg.exe`, PowerShell 5.1 en `-Command` sans construction suspecte (règles dans CLAUDE.md), aucune connexion réseau de l'app.
- 19/12 — « Réparation du registre » limitée aux entrées orphelines vérifiables (démarrage, App Paths, préférences par exe, MuiCache), export .reg avant suppression.
- 19/12 — Police Exo 2 (OFL) intégrée ; couleurs du logo.

## 2026-12-20 — Désinstaller, moniteur disques/réseau, ouverture du moniteur
- Applications détectées : bouton **Désinstaller** (applis installées) → confirmation, puis lancement du programme de désinstallation de l'appli (`UninstallString` du registre, via `start` pour l'élévation ; caractères `& | < > ^ %` refusés) ; sans programme connu (Store) : Paramètres › Applications. L'app ne supprime rien elle-même. Désinstalleurs sans fenêtre (type Squirrel, `Update.exe --uninstall` : Discord, Slack…) repérés (`uninstDirect`) : la confirmation prévient que la suppression commence tout de suite (bouton « Désinstaller maintenant »). « Désinstaller » toujours à gauche, « Fermer maintenant » ensuite (positions fixes).
- Moniteur : **Disques** par lecteur (activité %, lecture/écriture par seconde, `PerfDisk_LogicalDisk`) et **Réseau** par carte active (réception/envoi, débit de la carte, `Tcpip_NetworkInterface` ; cartes virtuelles masquées sauf trafic).
- Ouverture du moniteur : processeur et mémoire affichés tout de suite (mesure de l'app), le reste arrive quand Windows a préparé ses compteurs (1re lecture de quelques secondes : démarrage de PowerShell + compteurs de performance).

## 2026-12-20 — Disques : tous les lecteurs
- Indexation de la recherche : l'app lit les règles d'indexation (`idxState`, CrawlScopeManager, lecture seule) et affiche « Recherche classique : rien à faire » / « Indexation désactivée » / « Indexé en plus de vos dossiers : D:\ … ». Le bouton ouvre la page Windows 11 « Rechercher dans Windows » (`ms-settings:cortana-windowssearch`) au lieu de l'ancienne fenêtre Options d'indexation.
- Outils Windows (Indexation, Assistant de stockage) présentés comme les lecteurs (carte `vol` : icône, titre, « Outil Windows », note, bouton en bas) ; textes raccourcis.
- Annotation sur chaque lecteur : à quoi sert le TRIM (SSD) ou la défragmentation (disque dur).
- Bouton selon le support : SSD = **TRIM** + **Défragmenter** (`defrag X: /D`, confirmation « non recommandé ») ; disque dur = **Défragmenter** (`/O`) ; type inconnu = **Optimiser** (`/O`, Windows choisit TRIM ou défragmentation).
- Entretien › Disques : section des lecteurs internes (`volumes` : lettre, nom, SSD / disque dur, bus, espace libre, état Windows « À vérifier »). Par lecteur : **TRIM** (SSD, `Optimize-Volume -ReTrim`, résultat dans l'app) ou **Défragmenter** (disque dur / inconnu : `defrag X: /O /U /V` dans une fenêtre, car trop long pour l'app), **Analyser** (`chkdsk X: /scan`, fenêtre), ouvrir dans l'Explorateur. Admin requis sauf ouvrir. Lettre vérifiée (`^[A-Z]$`). Anciennes cartes « disque système » masquées ; Indexation et Assistant de stockage sous « Outils Windows ».

## 2026-12-20 — Nettoyages cochés par défaut
- Par défaut (sans risque) : Fichiers temporaires, Miniatures, Navigateurs (mode Cache), Windows Update et Distribution (admin, sautés sans droits). Décochés : Shaders (saccades au 1er lancement), Rapports d'erreurs (diagnostic), Corbeille (définitif). Choix déjà modifiés conservés.
- Nettoyage rapide (clic droit, sans confirmation) : navigateurs toujours en mode Cache, quel que soit le mode choisi.

## 2026-12-20 — Nettoyage : navigateurs (3 modes) et caches Windows
- Navigateurs : Chrome, Edge, Brave, Vivaldi, Opera / Opera GX (tous profils), Firefox. Modes : **Cache** (défaut : cache, cache du code, GPU, service workers), **+ Historique** (pages visitées, téléchargements ; Firefox : cache seulement car l'historique partage le fichier des favoris), **Complet** (+ cookies et données des sites → déconnexion, confirmation). Jamais : mots de passe, favoris, extensions, réglages, saisie automatique. Navigateur ouvert = ignoré et signalé. Mode conservé (`browserMode`).
- Nouvelles cartes : Cache de distribution Windows (Optimisation de la distribution, admin) ; Rapports d'erreurs et vidages (WER, CrashDumps, Minidump, LiveKernelReports, MEMORY.DMP). Toutes décochées de « Tout nettoyer » par défaut.
- Nettoyage compact : case de sélection seule (libellé « Tout nettoyer » retiré, info-bulle conservée), carte Navigateurs sans sous-titre, explication du mode seulement pour + Historique / Complet (info-bulle sur chaque mode).
- Nettoyage : toutes les cartes à la même taille (grille 3 × 3, `grid.even` = lignes égales) ; carte Navigateurs au format normal, textes courts (texte complet dans la confirmation).
- Filtre admin de « Tout nettoyer » / nettoyage rapide généralisé (toute action admin, plus seulement Windows Update).

## 2026-12-19 — Bouton BOOST incandescent, nettoyage par défaut
- Bouton BOOST : incandescence (braise cyan/vert de gauche à droite, déplacements et opacité seulement) en boucle au repos ; à l'activation, un passage unique (0,95 s) dévoile le bouton « ARRÊTER / LE BOOST » juste derrière la braise, au fur et à mesure, même taille 250×56. Arrêtée pendant un Boost et quand des modifications attendent.
- Entretien › Nettoyage : seul « Fichiers temporaires » coché par défaut (choix utilisateur conservé). Texte du cache des shaders raccourci.
