<p align="center"><img src="https://raw.githubusercontent.com/gijoedu83-jpg/ZEROLAG-HUB/main/build/icon.png" width="96" alt="ZeroLag Hub"></p>

**ZeroLag Hub 1.1.15** : la plus grosse mise à jour depuis la 1.0. Une interface refaite, un compteur FPS qui ne reste qu'en jeu, beaucoup plus de jeux reconnus, et chaque page revue pour s'adapter à votre PC.

<p align="center"><img src="https://raw.githubusercontent.com/gijoedu83-jpg/ZEROLAG-HUB/main/docs/images/accueil-1.1.15.png" width="820" alt="Accueil de ZeroLag Hub 1.1.15 (données d'exemple)"></p>

### Téléchargement
- **ZeroLag-Hub-Setup-1.1.15.exe** : installateur (sans droits administrateur, installation pour l'utilisateur).
- **ZeroLag-Hub-Portable-1.1.15.zip** : version portable, sans installation (à décompresser).

Déjà installé : cliquez sur le bouton de version en bas à gauche pour mettre à jour. Vos réglages, vos jeux et vos rapports sont gardés.

### En bref
- Nouvelle interface et nouvelle animation d'ouverture.
- Jeux **Riot, Rockstar, HoYoverse, Roblox et Minecraft** trouvés tout seuls, en plus de Steam, Epic, EA, Ubisoft, GOG, Battle.net et Xbox.
- **Masquer** ou **renommer** un jeu.
- Compteur FPS visible seulement devant le jeu, images générées comprises.
- Pages Disques, Pilotes, Réparation, Nettoyage et profils revues une par une.
- App plus légère en arrière-plan : 0,04 % du processeur et 174 Mo de mémoire sur notre PC de test (294 Mo avant).

## Nouveautés

### Interface
- Menu à gauche en 5 rubriques : Accueil, Jeux, Optimisation, Entretien, Mon PC.
- Pages plus aérées, pictogrammes revus, taille et place de la fenêtre mémorisées.
- Nouvelle animation d'ouverture, plus courte. Elle se coupe dans les Réglages.
- Recherche en haut de la fenêtre : tapez ce que vous voulez faire, l'app vous y emmène.

### Jeux
- **Riot** (VALORANT, League of Legends, Legends of Runeterra, 2XKO) : lancés par le client Riot. Pour League of Legends, le Boost attend la partie tant que le client est ouvert.
- **Rockstar** (GTA, Red Dead Redemption…), **HoYoverse** (Genshin Impact, Honkai: Star Rail, Zenless Zone Zero…), **Roblox** et **Minecraft** (Java et Windows).
- **Masquer un jeu** : il ne déclenche plus rien et ne revient pas à la recherche suivante. Un lien en bas de la liste permet de le réafficher.
- **Renommer un jeu** : crayon à côté du nom. Le nom choisi est gardé après les mises à jour, et vos rapports le reprennent.
- Un jeu installé pendant que ZeroLag tourne est reconnu sans rouvrir l'app.
- Ajout d'un jeu ouvert : le plus gros programme est proposé en premier, et chaque jeu reçoit son vrai nom.
- Interrupteurs par jeu : Boost automatique, compteur FPS, plein écran classique et carte graphique dédiée (PC à deux cartes).

### Boost
- Garde l'écran allumé pendant le jeu.
- Propose de fermer les applications gourmandes ouvertes, et laisse toujours le lanceur du jeu en cours.
- Boost automatique activé d'origine sur les nouvelles installations. Votre choix ne change pas si vous mettez à jour.

### Compteur FPS et rapports de partie
- Le compteur s'affiche seulement devant le jeu : ni sur le bureau, ni dans le navigateur.
- Il compte toutes les images affichées, images générées comprises (DLSS, FSR).
- Rapports : courbe des FPS avec les saccades, une partie par jeu, comparaison avec la partie précédente.
- Deux nouvelles explications : PC sur batterie, jeu lancé sur la puce graphique intégrée.
- Les parties de moins de 2 minutes ne sont plus gardées.

### Profils d'optimisation
- **Équilibré** n'a plus aucune contrepartie.
- **Compétitif** n'est conseillé que si un jeu compétitif est installé.
- Chaque profil indique ce qu'il change et ce qu'il faut savoir avant.
- Contenu adapté au PC : portable, disque dur, peu de mémoire, carte graphique.
- Passer à un profil plus léger remet ce que le précédent avait modifié.
- Réglages ajoutés, au choix : raccourci des touches rémanentes, fréquence variable pour tous les jeux (G-Sync, FreeSync).

### Analyse du PC
- Conseils adaptés à chaque machine, avec Resizable BAR, limite de FPS selon l'écran et fin du suivi de Windows 10.

### Nettoyage
- Nouveau : anciens installateurs de pilotes NVIDIA et AMD, souvent plusieurs Go.
- Seul ce qui ne sert plus est coché d'origine. Les navigateurs et la corbeille restent à votre choix.
- La taille annoncée est celle vraiment libérée.

### Disques
- Chaque lecteur propose seulement ce qui sert à son type : SSD, disque dur ou USB.
- Affichage de la température, de l'usure, des erreurs à réparer et de l'entretien automatique de Windows.

### Pilotes
- Page plus courte, pilotes installés toujours visibles.
- Les mises à jour de BIOS et de batterie ne sont plus cochées d'office.

### Réparation
- **Réparer Windows** enchaîne les deux outils de Windows (DISM et SFC) dans une seule fenêtre.
- Nouveau : redémarrer le son, revenir à un point de restauration, date du dernier point.
- « Renouveler l'adresse IP » vérifie que la connexion est revenue.

### Moniteur
- Chaque colonne se classe dans les deux sens.
- Les courbes sont à jour dès que vous revenez sur l'app.

### Mises à jour
- Recherche aussi en arrière-plan : une petite requête toutes les 6 heures, jamais pendant une partie.
- Une seule notification par version, et un bouton de version plus clair.

## Retiré
Ces fonctions n'apportaient rien en jeu : bridage d'énergie, services Xbox, cache ARP, réparation du registre, « Priorité haute » par jeu.

À la mise à jour, vos valeurs d'avant sont remises. Une ouverture en administrateur peut être demandée une fois.

## Corrections
- Compteur FPS figé quand le jeu sature le processeur, ou affiché hors du jeu.
- Un clic sur un menu pouvait être perdu s'il tombait pendant un rafraîchissement.
- Analyse : cartes Intel Arc et Radeon RX 400 / 500 mal reconnues, fausses alertes sur la vitesse de la mémoire, les gros disques, la mémoire vive et les télés 4K.
- Boost : ne ferme plus le lanceur du jeu en cours, et rend toujours le mode d'alimentation d'origine.
- Jeux : certains n'étaient pas trouvés à cause de leur nom, ou pas reconnus en DirectX 11 ou Vulkan. Les logiciels vendus sur Steam (Wallpaper Engine, OBS…) ne sont plus pris pour des jeux.
- « Plein écran classique » et « GPU dédié » s'appliquent au vrai programme du jeu, plus à son lanceur.
- Nettoyage : Windows Update n'est jamais touché pendant une installation, et vider le cache de Chrome ne bloque plus certaines extensions.
- « Copier ma configuration » : texte lisible sur Discord et Reddit.
- « Rétablir Windows pour cette section » ne faisait rien.
- L'app s'ouvre plus vite et se ferme vraiment. Fenêtre réduite, elle ne mesure plus rien pour l'affichage.

## À savoir
- Un profil déjà appliqué peut proposer quelques changements après la mise à jour : son contenu a été revu.
- Un jeu manque ? Page Jeux, bouton « Jeu ouvert » ou « Fichier du jeu… ».
- Les jeux Minecraft lancés par un autre lanceur (Prism, CurseForge…) s'ajoutent avec « Jeu ouvert ».

## Engagements
- Aucune donnée personnelle n'est envoyée.
- Tout réglage est annulable ; un point de restauration est proposé avant les changements importants.
- Rien n'est ajouté dans vos jeux : pas d'injection, compatible avec les anti-triches.
- ZeroLag ne télécharge ni n'installe d'autres programmes lui-même.

Windows 10 et 11, 64 bits.
