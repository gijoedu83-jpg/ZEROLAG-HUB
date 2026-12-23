# Signature gratuite par SignPath Foundation : dossier (23/12)

Statut : **en préparation, rien n'est envoyé, licence du projet inchangée**. Conditions lues sur signpath.org/terms.

## Conditions, point par point
| Condition | ZeroLag Hub |
|---|---|
| Licence libre reconnue (OSI), sans double licence | **À faire** : choix de l'utilisateur (définitif pour les versions publiées) |
| Aucun composant fermé dans le programme | OK : Electron, electron-updater et PresentMon en licence libre, polices Exo 2 sous OFL. À trancher : droits sur le logo et les images |
| Projet publié, maintenu, décrit sur la page de téléchargement | OK (24 versions). Présentation à compléter, en anglais aussi |
| « Certaine réputation vérifiable » | **Point faible** : projet tout récent, 2 étoiles, peu de téléchargements. Aucun seuil publié, accord au cas par cas |
| Pas de programme malveillant ni « potentiellement indésirable » | OK : aucune publicité, rien d'installé en plus, aucune protection de Windows coupée, tout est réversible |
| Prévenir avant de modifier le système | OK : réglages choisis par l'utilisateur, sauvegarde avant changement |
| Désinstallation fournie | OK, vérifiée à chaque fabrication |
| Données envoyées annoncées | À écrire : l'app contacte seulement GitHub pour chercher une mise à jour |
| Double authentification sur GitHub et SignPath | À confirmer par l'utilisateur |
| Fabrication automatique depuis les sources | OK : GitHub Actions, machines de GitHub |
| Page « Code signing policy » liée depuis l'accueil et les téléchargements | Brouillon ci-dessous |
| Accord manuel pour chaque version signée | À prévoir : une validation sur SignPath à chaque publication |
| Seuls nos fichiers sont signés, pas ceux d'Electron | Prévu : app, désinstallateur, installateur |

## Brouillon de la page exigée (en anglais, comme demandé)
> **Code signing policy.** Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).
> Committers, reviewers and approvers: [gijoedu83-jpg](https://github.com/gijoedu83-jpg).
> Privacy: ZeroLag Hub only contacts GitHub to check for and download its own updates. It does not collect or send any personal data.

## Mesures sur machines d'essai (23/12, règle d'exemple de Microsoft, `test-controle.yml`)
- L'avis en ligne de Microsoft est bien consulté : 7-Zip 23.01 et 24.08 et yt-dlp, non signés mais connus, sont acceptés ; un programme compilé sur place est refusé.
- ZeroLag non signé 1.1.0, 1.1.10, 1.1.17, 1.1.18, 1.1.19 et portable : refusés, sous Windows 11 et Server. Le blocage ne vient donc pas de la 1.1.18.
- PowerShell reste complet : cette protection ne bride pas nos scripts.
- `ffmpeg.dll`, `vk_swiftshader.dll`, `vulkan-1.dll`, `dxcompiler.dll` d'Electron (14 versions, de 41 à 45) : refusés aussi. SignPath interdit de les signer avec son certificat.
- Désinstallateur non signé : refusé. À signer avec le reste.
- Seulement nos fichiers signés (ce que permet SignPath), Windows Server : app normale sans la protection, **ouverte mais sans réponse** avec elle. Confirmé deux fois, et de même sous Windows 11.
- Un PC avec la protection sur « Activé » a pourtant fait tourner des versions antérieures : cause pas encore trouvée. `tests/win-controle/releve.ps1` (lecture seule, essayé sous Windows 11 et Server) donne l'état, la fin de la période d'évaluation et les blocages de ZeroLag.
- **Tous les fichiers signés, ceux d'Electron compris (`win.signExts: ['.dll', '.node']`)** : avec la protection, app ouverte et utilisable (réglage appliqué, écran complet), installateur et désinstallateur acceptés, aucun fichier refusé, sous Windows 11 et Server. L'éditeur d'essai était autorisé à la main : à confirmer avec un vrai certificat.
- À revoir : sous Windows 11 ARM, la désinstallation silencieuse de cet essai s'est terminée sans erreur ni refus, mais l'app était encore là ; retirée normalement sous Server.

**Conclusion : SignPath ne convient pas en l'état** (il interdit de signer les fichiers d'Electron). Il faut un certificat permettant de tout signer. Avant toute dépense : comprendre pourquoi ZeroLag passait sur un PC déjà protégé (relevé attendu).

## PC réel protégé où ZeroLag passe (relevé du 23/12)
- Protection sur « Activé », règle active chargée à 22:27, ZeroLag 1.1.19 installé à 22:36 par la mise à jour intégrée : accepté. Plus aucun installateur téléchargé au navigateur n'y a été lancé depuis que les mises à jour se font dans l'app.
- Confiance transmise, mesurée sous Windows 11 et Server : un installateur accepté rend acceptés les fichiers qu'il écrit, mais **pas** ceux que ces fichiers écrivent ensuite. N'explique donc pas à elle seule des mises à jour en chaîne.
- Avis de Microsoft relevé de nouveau le 23/12 à 23:25 UTC : installateurs 1.1.0, 1.1.17, 1.1.18 et 1.1.19 toujours refusés sur les machines d'essai.
- **Installateur 1.1.19 téléchargé au navigateur puis ouvert sur ce même PC protégé : accepté**, sans aucun blocage de Windows. La vraie protection est donc moins stricte que la règle d'exemple utilisée sur les machines d'essai : leurs refus ne prouvent pas qu'un joueur sera bloqué.
- Le blocage signalé (1.1.18, première installation) dépend donc du PC ou du fichier. À faire : essai de la 1.1.19 sur le PC bloqué, avec une capture du message. **Aucune dépense ni changement de licence d'ici là.**

