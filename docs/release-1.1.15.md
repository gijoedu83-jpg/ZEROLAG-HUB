<p align="center"><img src="https://raw.githubusercontent.com/gijoedu83-jpg/ZEROLAG-HUB/main/build/icon.png" width="96" alt="ZeroLag Hub"></p>

**ZeroLag Hub 1.1.15** : une nouvelle interface, un compteur FPS qui ne reste qu'en jeu, et des conseils adaptés à chaque PC.

### Téléchargement
- **ZeroLag-Hub-Setup-1.1.15.exe** : installateur (sans droits administrateur, installation pour l'utilisateur).
- **ZeroLag-Hub-Portable-1.1.15.zip** : version portable, sans installation (à décompresser).

Déjà installé : cliquez sur le bouton de version en bas à gauche pour mettre à jour.

### Nouveau
- **Interface refaite** : menu à gauche en 5 rubriques, pages plus aérées, pictogrammes revus, taille de la fenêtre mémorisée.
- **Compteur FPS** : visible seulement devant le jeu, images générées comprises, nouveau style.
- **Boost** : garde l'écran allumé pendant le jeu et propose de fermer les applications gourmandes ouvertes. Boost automatique activé d'origine sur les nouvelles installations.
- **Rapports de partie** : courbe des FPS avec les saccades, une partie par jeu, et deux nouvelles explications (PC sur batterie, jeu lancé sur la puce intégrée). Les parties de moins de 2 minutes ne sont plus gardées.
- **Profils** : contenu revu et adapté au PC. « Équilibré » n’a plus aucune contrepartie, « Compétitif » n’est conseillé qu’avec un jeu compétitif installé, et changer de profil remet ce que le précédent avait modifié. Un profil déjà appliqué peut proposer quelques changements après la mise à jour.
- **Réglages ajoutés** : raccourci des touches rémanentes, fréquence variable pour tous les jeux (G-Sync / FreeSync).
- **Informations ajoutées** : Resizable BAR, limite de FPS conseillée selon l'écran, fin du suivi de Windows 10.
- **Moniteur** : chaque colonne se classe dans les deux sens.
- **Nettoyage** : anciens installateurs de pilotes NVIDIA et AMD, souvent plusieurs Go. Seul ce qui ne sert plus est coché d'origine ; les navigateurs et la corbeille restent à votre choix.
- **Jeux** : un jeu installé pendant que ZeroLag tourne est reconnu tout seul. L’ajout d’un jeu ouvert montre le plus gros programme en premier, et chaque jeu reçoit son vrai nom.

### Retiré
- Fonctions sans effet en jeu : bridage d'énergie, services Xbox, cache ARP, réparation du registre, « Priorité haute » par jeu. À la mise à jour, les valeurs d'avant sont remises (une ouverture en administrateur peut être demandée).

### Corrections
- Compteur FPS figé quand le jeu sature le processeur, ou affiché hors du jeu.
- Analyse : cartes Intel Arc et Radeon RX 400 / 500 mal reconnues, fausses alertes sur la vitesse de la mémoire, les gros disques, la mémoire vive et les télés 4K.
- Boost : ne ferme plus le lanceur du jeu en cours ; le mode d'alimentation d'origine est toujours rendu.
- « Copier ma configuration » : texte lisible sur Discord et Reddit.
- « Rétablir Windows pour cette section » ne faisait rien.
- Nettoyage : la taille annoncée est celle vraiment libérée, Windows Update n'est jamais touché pendant une installation, et vider le cache de Chrome ne bloque plus certaines extensions.
- Jeux : certains n’étaient pas trouvés à cause de leur nom, ou pas reconnus en DirectX 11 / Vulkan. Les logiciels vendus sur Steam (Wallpaper Engine, OBS…) ne sont plus pris pour des jeux. « Plein écran classique » et « GPU dédié » s’appliquent au vrai programme du jeu, plus à son lanceur.
- L’app s’ouvre plus vite, se ferme vraiment, et ne mesure plus rien quand elle est réduite. Les listes et les courbes sont à jour au retour.
- **Mises à jour** : l’app vérifie aussi en arrière-plan (une petite requête toutes les 6 h, jamais en jeu) et prévient une seule fois par version. Bouton de version plus clair.
- **Disques** : chaque lecteur propose seulement ce qui sert à son type (SSD, disque dur, USB). Température, usure, erreurs à réparer et entretien automatique de Windows affichés.
- **Pilotes** : page plus courte ; les mises à jour de BIOS et de batterie ne sont plus cochées d’office.
- **Réparation** : « Réparer Windows » enchaîne les deux outils de Windows dans une seule fenêtre. Nouveau : redémarrer le son, revenir à un point de restauration. « Renouveler l’adresse IP » vérifie vraiment le résultat.
- **Ouverture** : nouvelle animation, plus courte. Le logo ne change pas.
- **Clics** : un clic sur un menu pouvait être perdu s'il tombait pendant un rafraîchissement. Corrigé.

### Engagements
- Rien n'est envoyé en ligne ; aucune donnée personnelle.
- Tout changement est annulable ; un point de restauration est proposé avant les changements importants.
- ZeroLag ne télécharge ni n'installe de programmes lui-même.
