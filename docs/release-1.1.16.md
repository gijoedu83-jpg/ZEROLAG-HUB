<p align="center"><img src="https://raw.githubusercontent.com/gijoedu83-jpg/ZEROLAG-HUB/main/build/icon.png" width="96" alt="ZeroLag Hub"></p>

**ZeroLag Hub 1.1.16** : un Boost qui rend vraiment au jeu la puissance prise par les autres programmes, votre connexion passée à la loupe, et une analyse qui commence par ce qui freine vos jeux.

<p align="center"><img src="https://raw.githubusercontent.com/gijoedu83-jpg/ZEROLAG-HUB/main/docs/images/boost-1.1.16.png" width="820" alt="Boost en marche dans ZeroLag Hub 1.1.16 (données d'exemple)"></p>

### Téléchargement
- **ZeroLag-Hub-Setup-1.1.16.exe** : installateur (sans droits administrateur, installation pour l'utilisateur).
- **ZeroLag-Hub-Portable-1.1.16.zip** : version portable, sans installation (à décompresser).

Déjà installé : cliquez sur le bouton de version en bas à gauche pour mettre à jour. Vos réglages, vos jeux et vos rapports sont gardés.

## Nouveautés

### Un Boost bien plus efficace
- **Programmes de fond après le jeu** : navigateur, synchronisation, bureautique, mises à jour d'applications… passent en priorité basse pendant la partie. Le processeur sert d'abord le jeu. Un programme qui se met à tirer dessus en pleine partie y passe à son tour.
- Jamais ralentis : le jeu, les lanceurs, Discord et les autres logiciels de voix, le son, la capture, la souris et le clavier, l'antivirus, l'anti-triche.
- **Alimentation adaptée à votre PC** : Performances ultimes sur un PC fixe, le mode « Meilleures performances » de Windows sur un portable branché, Équilibré sur les Ryzen X3D à deux blocs de cœurs (le pilote AMD en a besoin), rien de changé sur batterie.
- **Pause de Windows Update qui tient** : si Windows relance ses mises à jour en pleine partie, elles sont remises en pause. Jamais pendant une installation.
- **Mémoire** : quand elle manque, le Boost dit quelles applications fermer. Même chose pour la mémoire vidéo des cartes de 8 Go ou moins.
- **Alertes utiles** : économiseur d'énergie de Windows resté actif, téléchargement qui occupe la connexion pendant que vous jouez.
- Programmes de fond, alimentation, pause de Windows et priorité réseau se coupent pour tous les jeux ou jeu par jeu. Tout est rendu à l'arrêt.

Mesuré sur un vrai Windows 11, avec un programme de test à la place du jeu et un processeur à 4 cœurs :

| | Images par seconde | 1 % low |
|---|---|---|
| Jeu seul | 196 | 151 |
| Avec des programmes de fond qui travaillent | 134 | 59 |
| Les mêmes, Boost activé | **198** | **163** |

Le gain dépend de ce qui tourne chez vous : important si le processeur est chargé, faible si rien ne tourne à côté.

### Une analyse qui parle d'abord de vos jeux
- Le bilan est rangé : à traiter d'abord, **ce qui freine vos jeux**, santé du PC, entretien.
- Nouveau : économiseur d'énergie actif sur secteur, et carte graphique NVIDIA bridée par son port (mal enfoncée ou dans le mauvais emplacement).

<p align="center"><img src="https://raw.githubusercontent.com/gijoedu83-jpg/ZEROLAG-HUB/main/docs/images/bilan-1.1.16.png" width="820" alt="Bilan de santé de ZeroLag Hub 1.1.16 (données d'exemple)"></p>

### Votre connexion en un coup d'œil
<p align="center"><img src="https://raw.githubusercontent.com/gijoedu83-jpg/ZEROLAG-HUB/main/docs/images/connexion-1.1.16.png" width="820" alt="Page Réseau de ZeroLag Hub 1.1.16 (données d'exemple)"></p>

Page **Optimisation › Réglages Windows › Réseau** :
- Signal et bande du Wi-Fi, vitesse avec la box, ping de la box, pointes et pertes.
- Conseils adaptés à ce qui est mesuré : Wi-Fi en 2,4 GHz, signal faible, câble qui plafonne à 100 Mb/s, téléchargement en cours, VPN actif, câble branché mais Wi-Fi utilisé.
- Bouton **Corriger** quand un ancien logiciel d'optimisation a bridé la réception de Windows, ou quand la vitesse de la carte est bloquée.

### Réglages permanents de la carte réseau
Seuls ceux que votre carte propose sont affichés :
- **Prise Ethernet sans mise en veille** : coupe les économies d'énergie (EEE, Green Ethernet) qui peuvent créer des micro-coupures.
- **Wi-Fi à pleine puissance** : puissance maximale et toutes les antennes actives. Sur batterie, Windows garde ses économies.
- **Préférer le Wi-Fi 5 GHz** : moins encombré que le 2,4 GHz, si la box est proche.
- **Rester sur la même borne Wi-Fi** : moins de recherches de réseau, donc moins de pointes de ping.

Internet se coupe quelques secondes au moment d'appliquer : l'app prévient toujours avant.

### Priorité réseau pendant le Boost
- Les données du jeu en cours partent avant celles des autres programmes. Surtout utile en Wi-Fi, ou avec une box qui gère les priorités.
- La règle suit le jeu lancé, se règle jeu par jeu dans Mes jeux, et disparaît à l'arrêt du Boost.
- Demande d'ouvrir ZeroLag en administrateur, comme la pause de Windows Update.

### Rapports de partie
- Un téléchargement ou un envoi qui a occupé la connexion pendant la partie est signalé, avec son débit et sa durée.

## Corrections
- **Lectures de Windows accélérées** : l'app ne cherche plus que dans les outils de Windows. Sur un PC qui a beaucoup de modules PowerShell installés, chaque lecture pouvait prendre plus de 20 secondes, contre moins d'une maintenant. Le Boost démarre d'autant plus vite.
- Boost coupé juste après son lancement : l'indexation de Windows est toujours relancée.
- Un PC fixe branché sur un onduleur n'est plus pris pour un portable.
- L'analyse ne peut plus ouvrir une fenêtre d'outil Windows : elle lit, c'est tout.
- Analyse du PC : le conseil « Connexion à la box instable » ne pouvait jamais s'afficher.
- Une box qui ne répond pas au ping n'est plus déclarée instable, dans l'analyse comme dans les rapports.
- Une carte réseau limitée à 100 Mb/s n'est plus signalée comme un problème de câble.

## À savoir
- Aucun réglage du PC ne réduit la distance jusqu'au serveur : choisissez une région proche dans le jeu. Le câble reste plus stable que le Wi-Fi.
- Nous n'avons pas ajouté les réglages souvent cités mais sans effet en jeu (Nagle, MTU, DNS « pour le ping »).
- Les réglages permanents de la carte réseau ne font partie d'aucun profil : rien ne change sans votre accord.

## Engagements
- Le ping va seulement à votre box. Aucune donnée personnelle n'est envoyée, le nom de votre réseau Wi-Fi n'est ni lu ni affiché.
- Tout réglage est annulable : vos valeurs d'avant sont gardées pour chaque carte.
- Rien n'est ajouté dans vos jeux : pas d'injection, compatible avec les anti-triches.
- ZeroLag ne télécharge ni n'installe d'autres programmes lui-même.

Windows 10 et 11, 64 bits. Les grandes nouveautés récentes (interface, nouveaux jeux reconnus, compteur FPS) sont décrites dans la [version 1.1.15](https://github.com/gijoedu83-jpg/ZEROLAG-HUB/releases/tag/v1.1.15).
