# État courant

- **19/12 — v0.1.0 (première base)**. Dépôt `gijoedu83-jpg/ZEROLAG-HUB`, branche `claude/great-einstein-srbvrd`.
  - Fait : intro animée avec le logo ; 5 onglets (Optimisation : Jeu, Alimentation, Visuel, Réseau, Arrière-plan, Démarrage · Entretien : Nettoyage, Réparation, Réseau, Disques · Applications : Détectées, Jeux · Mode jeu · Système : Infos, Historique, Réglages) ; profils Windows/Équilibré/Performances/Compétitif/Personnalisé ; modifications en attente puis « APPLIQUER (n) » ; Boost avec restauration ; recherche de réglage (Ctrl+F) ; point de restauration automatique avant la 1re modification.
  - Tests : `tests/run.js` 329/329. Aperçu navigateur sans erreur.
  - **Jamais lancé sur un vrai Windows** : à tester (CI GitHub Actions « Build Windows » fournit les .exe en artefact).
- **À faire ensuite** : test réel sur Windows 11 ; signature de code (voir docs/distribution.md) ; mises à jour automatiques (electron-updater + GitHub Releases) ; vider la mémoire en veille (nécessite un petit utilitaire natif signé) ; optimisations réseau par carte (Nagle) ; réglages NVIDIA/AMD ; icônes réelles des applications détectées.
