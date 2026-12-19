# Distribution sans blocage Windows / antivirus

Aucun logiciel ne peut *garantir* qu'il ne sera jamais signalé ; voici ce qui supprime en pratique les blocages.

1. **SmartScreen (« Windows a protégé votre ordinateur »)** : apparaît pour tout .exe **non signé** ou sans réputation.
   - Solution : signature Authenticode. Le moins cher et reconnu immédiatement : **Azure Trusted Signing** (≈ 10 $/mois, identité vérifiée ; electron-builder le gère via `win.azureSignOptions`). Alternative : certificat OV/EV chez un revendeur (≈ 200–400 €/an).
   - La réputation SmartScreen s'acquiert ensuite avec les téléchargements.
2. **Antivirus** : les outils d'optimisation sont souvent classés « PUP » quand ils sont non signés, empaquetés/obfusqués, ou lancent PowerShell de façon suspecte. ZeroLag Hub évite tout cela (règles dans CLAUDE.md, vérifiées par `tests/run.js`).
   - Après chaque version : soumettre l'exe à Microsoft (https://www.microsoft.com/wdsi/filesubmission, « développeur de logiciel ») et le vérifier sur VirusTotal.
3. **Installation partout** : installateur par utilisateur (pas d'admin requis) + version portable. Windows 10 21H2+ / 11, x64.
