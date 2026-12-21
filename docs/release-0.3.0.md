<p align="center"><img src="https://raw.githubusercontent.com/gijoedu83-jpg/ZEROLAG-HUB/main/build/icon.png" width="96" alt="ZeroLag Hub"></p>

Troisième version de test de **ZeroLag Hub** : rapports de partie, Accueil allégé, fiche Système détaillée et une app plus légère en arrière-plan.

### Téléchargement
- **ZeroLag-Hub-Setup-0.3.0.exe** : installateur (sans droits administrateur, installation pour l'utilisateur).
- **ZeroLag-Hub-Portable-0.3.0.zip** : version portable, sans installation (à décompresser).

### Nouveautés
- **Mises à jour depuis le dépôt** : le bouton de version en bas à gauche affiche l'état (à jour, nouvelle version disponible, téléchargement en cours, prête à installer) ; un clic vérifie, puis télécharge, puis redémarre et installe (le Boost est rétabli avant). Rien n'est téléchargé sans votre accord. Vérification discrète au démarrage (désactivable dans Système › Réglages). Version portable : la nouvelle version est signalée et le clic ouvre la page de téléchargement.
- **Rapports de partie** (désactivés par défaut, interrupteur sur l'Accueil) : après une partie lancée avec le Boost, ce qui a limité votre PC (processeur, carte graphique, mémoire, images par seconde limitées). Mesures légères pendant le jeu seulement, rien n'est envoyé en ligne. Cloche des rapports non lus sur l'Accueil, sous-onglet Boost › Rapports de partie.
- **Accueil allégé** : textes plus courts, points de l'analyse repliés sur une ligne (bulle dépliable), boutons secondaires en icône, nettoyage rapide résumé en « taille à libérer · nombre de catégories », Boost automatique désactivé par défaut.
- **Système › Infos** : un pictogramme par composant, type de mémoire (DDR4/DDR5), barrettes, carte mère et version du BIOS, écrans avec définition et fréquence, stockage par disque avec l'espace libre de chaque lecteur. Bouton **« Copier ma configuration »** (aucune donnée personnelle : ni numéro de série ni nom du PC).
- **Bilan de santé** : deux vérifications en plus (une seule barrette de mémoire, jeux installés sur un disque dur).
- **Entretien** : « Réparer l'image Windows » (DISM) placé avant « Vérifier les fichiers système » (SFC), avec l'ordre expliqué ; la taille se met à jour quelques secondes après un nettoyage ; le cache des shaders devient un outil de dépannage (jamais dans les nettoyages groupés).
- **Présentation** : bandeau du haut agrandi, cartes et boutons homogènes de la petite à la grande fenêtre (Disques, Applications, Réglages).

### Plus léger
- Moniteur : une seule mesure continue tant qu'il est affiché (premier résultat en 2 s environ), arrêtée dès qu'on le quitte.
- Alertes pendant le jeu et rapports en priorité basse ; réglages lus en parallèle à l'ouverture.
- Retirés ou déclassés car sans effet en jeu : services « cartes, démo, fax » (rétablis automatiquement s'ils avaient été modifiés), miniatures hors nettoyage par défaut, réglages de confort signalés comme tels.

### ⚠️ Version de test
- Pas encore signée : Windows affichera « Windows a protégé votre ordinateur » → **Informations complémentaires → Exécuter quand même**.
- Aucune donnée n'est envoyée sur internet : seule la recherche de mise à jour lit la page publique des versions. Tout réglage est réversible.
