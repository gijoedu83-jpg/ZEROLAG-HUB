# Audit du 21/12 — efficacité, placebo, arrière-plan, rapidité

## 1. Corrigé (sans changement visible)
| Problème | Cause | Correction |
|---|---|---|
| Moniteur lent à s'ouvrir, coûteux | Un nouveau PowerShell toutes les 3 s (démarrage ~0,5-1 s de processeur chaque fois) + 8 lectures de compteurs WMI | Un seul PowerShell qui mesure en continu tant que le moniteur est affiché (`monitorLoop`), arrêté 12 s après la dernière lecture, à la fermeture de l'app, ou seul si l'app disparaît / après 15 min. Mesure lancée dès le survol de « Système » ou du raccourci du moniteur : l'écran s'ouvre avec des valeurs. |
| Alertes « application gourmande » pendant le jeu trop lourdes | Toutes les ~32 s pendant un Boost : le moniteur complet (WMI, processus, disques, réseau, GPU) en priorité normale | Lecture légère `procCpu` (temps processeur via Get-Process sur 2 s, sans WMI) en priorité basse |
| Ouverture / réglages lents | 20 réglages lus un par un (reg.exe, powercfg, PowerShell) | Lus 6 à la fois |

## 2. Arrière-plan : état (fenêtre fermée)
- Fenêtre cachée détruite après 5 min : seul le processus principal reste.
- Boost automatique (désactivé par défaut) : `tasklist` toutes les 8 s (~quelques ms), aucune autre lecture.
- Rapports (désactivés par défaut) : rien hors Boost ; pendant un Boost, Node (sans programme) toutes les 5 s + carte graphique toutes les 15 s en priorité basse.
- Minuteur du rapport : un test toutes les 5 s en mémoire (coût négligeable).
- Mini-moniteur de l'Accueil : seulement Accueil affiché ; carte graphique toutes les 6 s (PowerShell). Acceptable, mesuré seulement fenêtre visible.

## 3. Ajouts (vrai gain en jeu)
- Bilan : **une seule barrette de mémoire** (PC fixe) → simple canal, 10-25 % d'images/s en plus avec une 2e barrette.
- Bilan : **jeux installés sur un disque dur** → les déplacer sur un SSD.

## 4. À valider : présents mais inutiles en jeu (retrait seulement après accord)
| Fonction | Pourquoi | Proposition |
|---|---|---|
| Services inutiles en jeu (cartes hors connexion, démo magasin, fax) | Ces services ne tournent presque jamais : les couper ne change rien | Retirer (valeur d'origine remise si déjà appliqué) |
| Cache des miniatures dans le nettoyage rapide par défaut | Quelques Mo ; l'Explorateur les recrée aussitôt (travail en plus) | Retirer du nettoyage par défaut (garder en option) |
| Menus instantanés, suggestions et installations automatiques | Confort de Windows, aucun effet en jeu | Garder mais présenter comme « confort », pas comme gain de performance |
| Cache des shaders | Le vider fait recompiler : saccades au prochain lancement ; utile seulement en cas de problème | Garder en réparation, jamais conseillé (déjà hors nettoyage par défaut) |

## 5. Déjà justes (vérifiés)
Mode jeu, enregistrement en arrière-plan, HAGS (si utile), optimisations du mode fenêtré, accélération de la souris, mode d'alimentation (jamais sur X3D à deux blocs), bridage d'énergie, effets visuels / transparence (PC modestes), optimisation de la distribution, applications en arrière-plan, widgets, télémétrie, délai de démarrage, fichier d'échange, mise en veille prolongée (espace disque), Boost (fermeture d'applis, indexation et mises à jour en pause, synchronisation cloud, enregistrement en continu, priorité du jeu), GPU dédié et plein écran classique par jeu, bilan (écran 60 Hz, XMP/EXPO, écran sur la carte mère, pilote ancien, batterie, mémoire saturée, disques).
