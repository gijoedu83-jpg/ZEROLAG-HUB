# Analyse et profils : proposition de rangement (validé et appliqué le 20/12)

> **Correction de l'utilisateur (20/12)** : l'analyse ne parle **pas des réglages**. Elle examine l'état du PC en général (composants, entretien) et recommande des actions d'entretien (ex. « nettoyage recommandé » si la corbeille est pleine ou trop de fichiers temporaires). Les **réglages** sont uniquement l'affaire des profils. Le tableau ci-dessous ne vaut donc que pour les profils (la colonne « Analyse » devient le socle commun des profils Équilibré, Performances et Compétitif).

Principe : l'**analyse** corrige ce qui est sans aucun inconvénient pour un PC de jeu. Les **profils** vont plus loin, par choix, et sont **cumulatifs** : chaque niveau reprend le précédent et ajoute des réglages plus stricts, avec leur coût affiché.

| Réglage | Analyse | Équilibré | Performances | Compétitif | Coût |
|---|:-:|:-:|:-:|:-:|---|
| Mode jeu de Windows | ● | ● | ● | ● | aucun |
| Couper la capture en arrière-plan | ● | ● | ● | ● | plus d'enregistrement « après coup » de la Game Bar |
| Optimisations des jeux fenêtrés | ● | ● | ● | ● | aucun |
| Priorité processeur des jeux | ● | ● | ● | ● | aucun |
| Réactivité système orientée jeu | ● | ● | ● | ● | aucun |
| Menus instantanés | ● | ● | ● | ● | aucun |
| Couper suggestions et installations automatiques | ● | ● | ● | ● | aucun |
| Couper le partage des mises à jour (P2P) | ● | ● | ● | ● | aucun |
| Supprimer le délai des programmes au démarrage | ● | ● | ● | ● | aucun |
| Planification GPU accélérée | | ● | ● | ● | redémarrage ; rarement instable sur vieux pilotes |
| Désactiver les widgets | | ● | ● | ● | plus de panneau actualités/météo |
| Mode d'alimentation | | Équilibré | Perf. élevées | Perf. ultimes | consommation et chaleur en hausse |
| Désactiver la transparence | | | ● | ● | barre des tâches et menus opaques |
| Bloquer les applications en arrière-plan | | | ● | ● | applis du Store : plus de notifications quand elles sont fermées |
| Couper le raccourci des touches rémanentes | | | ● | ● | raccourci d'accessibilité à réactiver si besoin |
| Couper la télémétrie | | | ● | ● | aucun pour l'usage, rapports à Microsoft réduits |
| Services inutiles (fax, démo, cartes hors ligne) | | | ● | ● | aucun pour la plupart |
| Effets visuels : priorité aux performances | | | | ● | Windows moins joli (animations, ombres) |
| Désactiver l'accélération de la souris | | | | ● | sensation du curseur différente au bureau |
| Supprimer la limitation réseau multimédia | | | | ● | redémarrage |

**Jamais dans un profil (choix manuel)** : veille prolongée (désactive le démarrage rapide), serveur DNS, services Windows (assistant guidé).

**Ce que l'analyse vérifie en plus** (conseils, rien d'automatique) : fichiers inutiles, programmes gourmands au démarrage, espace disque, dernier redémarrage, fréquence de l'écran, mémoire saturée ou limitée, Windows sur disque dur, vitesse de la RAM (XMP/EXPO), pilote graphique ancien, portable sur batterie, intégrité de la mémoire (info).
L'analyse peut **suggérer** un profil selon le matériel, sans l'appliquer. « Tout optimiser » = réglages de la colonne Analyse + nettoyage.

## Rangement des onglets

| Onglet | Aujourd'hui | Proposé |
|---|---|---|
| Accueil | analyse, profils, Boost, jeux | inchangé |
| Optimisation | Conseillés, Jeu, Alimentation, Visuel, Réseau, Arrière-plan, Services, Démarrage | Jeu, Alimentation, Visuel, Réseau, Arrière-plan, Services, Démarrage + filtre en haut **Tout / Conseillés seulement** (Services compris) |
| Entretien | Nettoyage, Réparation, Réseau, Disques | Nettoyage, Disques, Réparation (Réseau : DNS, réinitialisation… intégré à Réparation) |
| Applications | Détectées, Jeux | **Jeux**, Détectées |
| Boost | — | inchangé |
| Système | Infos, Moniteur, Historique, Réglages | inchangé |

**Depuis le 22/12** : Compétitif n'est conseillé qu'avec un jeu compétitif installé, sinon Performances. Portables : mode Équilibré gardé dans tous les profils, le Boost monte la puissance pendant le jeu.
