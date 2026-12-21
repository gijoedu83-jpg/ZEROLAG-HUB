# Passage du dépôt en public : ce qu'il reste à faire (réglages GitHub)

Déjà fait (session du 21/12) : e-mail personnel retiré de l'historique (`main` réécrit), exécutions et artefacts Actions supprimés, anciennes releases et étiquettes supprimées par le workflow (option « nettoyer »), release v0.3.0 republiée depuis le nouvel historique (Setup .exe, Portable .zip, latest.yml, .blockmap).

Ces réglages ne peuvent pas être faits depuis Claude : ils se font dans GitHub.

## Avant de rendre le dépôt public
1. **Compte** › Settings › Emails : cocher « Keep my email addresses private » et « Block command line pushes that expose my email ».
2. **Dépôt** › **Settings** › (colonne de gauche) **Actions** › **General** :
   - section **« Approval for running fork pull request workflows from contributors »** (ancien nom : « Fork pull request workflows from outside collaborators ») : choisir **« Require approval for all external contributors »**, puis **Save** ;
   - section **« Workflow permissions »** (en bas de la page) : choisir **« Read repository contents and packages permissions »**, laisser décoché « Allow GitHub Actions to create and approve pull requests », puis **Save**.
3. **Dépôt** › **Settings** › (colonne de gauche) **Advanced Security** (ancien nom : « Code security and analysis ») :
   - **« Dependabot alerts »** → **Enable** ;
   - **« Dependabot security updates »** → **Enable**.

## Rendre public
4. **Dépôt** › Settings › General › Danger Zone › Change visibility → Public.

## Après le passage en public
5. Settings › **Advanced Security** : **« Secret Protection »** (ou « Secret scanning ») → **Enable**, puis **« Push protection »** → **Enable**.
6. Settings › Branches › Add branch ruleset (ou « Add rule ») sur `main` : bloquer le push forcé et la suppression.
7. Vérifier : ouvrir l'app installée 0.3.0, cliquer sur le bouton de version en bas → « À jour ».

## Pour chaque nouvelle version
- Demander à Claude : version X.Y.Z + texte `docs/release-X.Y.Z.md`, fusion dans `main`.
- Actions › Build Windows › Run workflow, branche `main`, cocher **publier** (ne pas cocher « nettoyer », qui supprime toutes les anciennes releases).
- Les utilisateurs de la version installée voient la mise à jour sur le bouton de version ; ceux de la version portable sont dirigés vers la page de téléchargement.

## À savoir
- Pas de licence : le code est visible mais tous droits réservés.
- Exe non signé : Windows affiche « Windows a protégé votre ordinateur » au premier lancement (Informations complémentaires → Exécuter quand même). Une signature de code payante supprimerait cet avertissement.
- GitHub peut garder quelque temps en cache les anciens commits par leur identifiant ; ils ne sont plus liés à aucune branche, étiquette ou release.
