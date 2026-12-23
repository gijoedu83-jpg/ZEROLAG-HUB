<p align="center"><img src="https://raw.githubusercontent.com/gijoedu83-jpg/ZEROLAG-HUB/main/build/icon.png" width="96" alt="ZeroLag Hub"></p>

**ZeroLag Hub 1.1.16** : votre connexion passe à la loupe. L'app mesure la liaison avec votre box, dit ce qui la ralentit, et règle votre carte Wi-Fi ou Ethernet pour jouer.

<p align="center"><img src="https://raw.githubusercontent.com/gijoedu83-jpg/ZEROLAG-HUB/main/docs/images/connexion-1.1.16.png" width="820" alt="Page Réseau de ZeroLag Hub 1.1.16 (données d'exemple)"></p>

### Téléchargement
- **ZeroLag-Hub-Setup-1.1.16.exe** : installateur (sans droits administrateur, installation pour l'utilisateur).
- **ZeroLag-Hub-Portable-1.1.16.zip** : version portable, sans installation (à décompresser).

Déjà installé : cliquez sur le bouton de version en bas à gauche pour mettre à jour. Vos réglages, vos jeux et vos rapports sont gardés.

## Nouveautés

### Votre connexion en un coup d'œil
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

### Pendant le Boost
- **Priorité réseau au jeu** : les données du jeu en cours partent avant celles des autres programmes. Surtout utile en Wi-Fi, ou avec une box qui gère les priorités.
- La règle suit le jeu lancé, se règle jeu par jeu dans Mes jeux, et disparaît à l'arrêt du Boost.
- Demande d'ouvrir ZeroLag en administrateur, comme la pause de Windows Update.

### Rapports de partie
- Un téléchargement ou un envoi qui a occupé la connexion pendant la partie est signalé, avec son débit et sa durée.

## Corrections
- Analyse du PC : le conseil « Connexion à la box instable » ne pouvait jamais s'afficher.
- Une box qui ne répond pas au ping n'est plus déclarée instable, dans l'analyse comme dans les rapports.
- Une carte réseau limitée à 100 Mb/s n'est plus signalée comme un problème de câble.

## À savoir
- Aucun réglage du PC ne réduit la distance jusqu'au serveur : choisissez une région proche dans le jeu. Le câble reste plus stable que le Wi-Fi.
- Nous n'avons pas ajouté les réglages souvent cités mais sans effet en jeu (Nagle, MTU, DNS « pour le ping »).
- Ces réglages ne font partie d'aucun profil : rien ne change sans votre accord.

## Engagements
- Le ping va seulement à votre box. Aucune donnée personnelle n'est envoyée, le nom de votre réseau Wi-Fi n'est ni lu ni affiché.
- Tout réglage est annulable : vos valeurs d'avant sont gardées pour chaque carte.
- Rien n'est ajouté dans vos jeux : pas d'injection, compatible avec les anti-triches.
- ZeroLag ne télécharge ni n'installe d'autres programmes lui-même.

Windows 10 et 11, 64 bits. Les grandes nouveautés récentes (interface, nouveaux jeux reconnus, compteur FPS) sont décrites dans la [version 1.1.15](https://github.com/gijoedu83-jpg/ZEROLAG-HUB/releases/tag/v1.1.15).
