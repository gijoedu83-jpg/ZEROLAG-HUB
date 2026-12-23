# Distribution sans blocage Windows / antivirus

Aucun logiciel ne peut *garantir* qu'il ne sera jamais signalé ; voici ce qui supprime en pratique les blocages.

1. **SmartScreen (« Windows a protégé votre ordinateur »)** : apparaît pour tout .exe **non signé** ou sans réputation.
   - Solution : signature Authenticode. Le moins cher et reconnu immédiatement : **Azure Trusted Signing** (≈ 10 $/mois, identité vérifiée ; electron-builder le gère via `win.azureSignOptions`). Alternative : certificat OV/EV chez un revendeur (≈ 200–400 €/an).
   - La réputation SmartScreen s'acquiert ensuite avec les téléchargements.
2. **Antivirus** : les outils d'optimisation sont souvent classés « PUP » quand ils sont non signés, empaquetés/obfusqués, ou lancent PowerShell de façon suspecte. ZeroLag Hub évite tout cela (règles dans CLAUDE.md, vérifiées par `tests/run.js`).
   - Après chaque version : soumettre l'exe à Microsoft (https://www.microsoft.com/wdsi/filesubmission, « développeur de logiciel ») et le vérifier sur VirusTotal.
3. **Installation partout** : installateur par utilisateur (pas d'admin requis) + version portable. Windows 10 21H2+ / 11, x64.

## Contrôle intelligent des applications (Windows 11), vérifié le 23/12
- Plus strict que SmartScreen : un programme **non signé et inconnu** est bloqué, sans bouton « Exécuter quand même » ni exception par application. L'installateur et la version portable sont concernés. Un programme signé par une autorité reconnue par Microsoft est autorisé même s'il est inconnu.
- Seul réglage côté utilisateur : couper toute la fonction (Sécurité Windows › Contrôle des applications et du navigateur). Réactivable sans réinstaller Windows seulement sur un Windows 11 à jour. Ne jamais le faire depuis l'app, ne pas le présenter comme anodin.
- Signature pour un particulier en France : Azure Artifact Signing **non** (particuliers : États-Unis et Canada seulement). Certificat ordinaire : environ 150 à 300 $ par an. Certum « Open Source » : 49 €, le nom de la personne apparaît comme éditeur. SignPath Foundation : gratuit, licence libre obligatoire, éditeur affiché « SignPath Foundation », accord au cas par cas. Microsoft Store (MSIX) : gratuit et signé par Microsoft, mais adaptation lourde pour une app qui modifie Windows.
- À vérifier avant toute démarche : tous les fichiers .exe et .dll doivent être signés, et les scripts PowerShell de l'app pourraient être limités quand cette protection est active.
- Sources : learn.microsoft.com (code-signing-options, smart-app-control/overview), support.microsoft.com (questions fréquentes), signpath.org/terms, shop.certum.eu.
- Pourquoi un PC bloque et pas un autre : la protection a trois états (Activé, Évaluation, Désactivé). En évaluation, Windows observe seulement ; il ne bloque qu'à l'état Activé. L'avis de Microsoft porte aussi sur chaque fichier et peut changer : chaque nouvelle version est un fichier neuf. Aucune version de ZeroLag n'a jamais été signée, ce n'est donc pas un changement de la 1.1.18.
