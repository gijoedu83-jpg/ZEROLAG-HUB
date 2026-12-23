# ZeroLag Hub — cerveau du projet

Launcher Windows tout-en-un (Electron) : optimisation de Windows pour le jeu, entretien, applications tierces, mode jeu (Boost).
Utilisateur francophone : répondre en français, concis. Style visuel : launcher moderne (sombre, typographie grasse italique, onglets inclinés), couleurs du logo cyan `#12d2ff` → vert `#2cff8c`.

## Règles de travail (impératives)
- **Dépôt unique du projet : https://github.com/gijoedu83-jpg/ZEROLAG-HUB** (demande de l'utilisateur, 19/12). Ne jamais modifier un autre dépôt pour ZeroLag Hub.
- **Début de conversation** : lire `docs/etat.md` avant toute action.
- **Branches** : travailler sur la branche `claude/…` de la session (commit + push à chaque étape, la CI compile les .exe). Ne recopier sur `main` que quand l'utilisateur valide ou dit « fusionne » (avance rapide : `git fetch origin main && git merge --ff-only` puis `git push origin HEAD:main`). `main` = toujours une version qui fonctionne.
- **Fin de chaque tâche** : mettre à jour `docs/etat.md` (fait, en cours, à tester) et ajouter en haut de `docs/decisions.md` toute décision validée, puis commit + push sur la branche `claude/…` de la session.
- Montrer un aperçu (captures `node tests/preview.js`, DPR=2 pour l'utilisateur) avant tout changement visuel important.
- **Tout doit être réversible** : une optimisation sauvegarde les valeurs d'origine avant d'écrire (moteur `src/shared/engine.js`) ; le registre corrigé est exporté en .reg avant suppression.
- **Anti-faux positifs antivirus** (voir `docs/distribution.md`) : uniquement des outils Windows standard (`reg.exe`, `powercfg`, `sc`, `ipconfig`, `netsh`, `taskkill`) et PowerShell 5.1 en `-Command` **sans** `-EncodedCommand`, `-ExecutionPolicy Bypass`, `iex`, téléchargement, ni fichier .ps1 temporaire ; aucun guillemet double dans les scripts ; paramètres en JSON base64 (`$P`). Pas de code natif, pas d'empaqueteur/obfuscation, pas d'accès réseau de l'app. Vérifié par `tests/run.js`.
- **Dépôt public** : aucun courriel, nom, autre dépôt ni chemin personnel dans les fichiers, les commits et les captures. Ne citer que des numéros de commit présents dans `main`.
- Honnêteté : pas de promesses chiffrées de FPS (« Impact estimé » relatif). Pas de « nettoyeur de registre » agressif : seulement des entrées orphelines vérifiables.
- Ne pas citer de marques de jeux/launchers concurrents dans l'UI (l'outil qui a servi de référence n'est jamais nommé, ni ici, ni dans les commits).

## Arborescence
| Fichier | Rôle |
|---|---|
| `src/shared/catalog.js` | onglets, optimisations (`TWEAKS` : ops registre `{k,n,t,v,a,d}` ou `handler`), profils (`PRESETS`), actions d'entretien (`ACTIONS`), applications connues (`APPS`), réglages par jeu (`exeTweaks`) |
| `src/shared/engine.js` | moteur commun : états, application/annulation avec sauvegarde, gestionnaires `powerPlan`, `hibernate`, `svc`, `dns` ; démarrage, applis, jeux, Boost, historique |
| `src/main/main.js` | Electron (fenêtre sans cadre, IPC à liste fermée `API`) |
| `src/main/backend-win.js`, `reg.js`, `ps-scripts.js`, `store.js` | backend Windows réel, registre via reg.exe, scripts PowerShell, stockage `%APPDATA%\ZeroLag Hub\zerolag.json` |
| `src/main/preload.js` | pont `window.zlBridge` |
| `src/renderer/` | `index.html` (intro + coquille), `styles.css`, `app.js` (vues), `mock-api.js` (simulation d'un PC dans un navigateur, vrai moteur) |
| `build/icon.ico` | icône (générée depuis le logo) |
| `src/main/uninstall.js` | désinstalleur : liste complète, suivi du programme de l'éditeur, restes (Corbeille, registre enregistré avant) ; règles en tête du fichier, à ne pas assouplir |
| `tests/run.js` | tests Node (catalogue, moteur, reg.exe, règles PowerShell) ; `tests/preview.js` captures dans `out/` |
| `.github/workflows/build-windows.yml` | tests + compilation `.exe` (installateur NSIS par utilisateur + portable), artefact téléchargeable |

## Commandes
- `node tests/run.js` — tests (doivent tous passer).
- `node tests/uninstall.ui.js`, `node tests/suivi.ui.js` — pages et fenêtres avec de vrais clics (navigateur). `tests/win-fenetre/desinst.js` — désinstalleur dans la vraie app, sur Windows Server et Windows 11 (CI).
- `tests/win-smoke.js` — scripts réels sur Windows en lecture seule, lancé par la CI (voir le journal de l'étape « Test sur Windows réel »). PowerShell ignore la casse : jamais deux variables qui ne diffèrent que par la casse.
- `node tests/preview.js` — captures de l'aperçu (`?fast`, `?admin=0` pour simuler sans droits, `?nointro`).
- Sur Windows : `npm install && npm start` ; `npm run dist` → `dist/`.
