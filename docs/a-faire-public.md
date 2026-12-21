# Passage du dépôt en public : ce qu'il reste à faire (réglages GitHub)

Déjà fait (session du 21/12) : e-mail personnel retiré de l'historique (`main` réécrit), exécutions et artefacts Actions supprimés, anciennes releases et étiquettes supprimées par le workflow (option « nettoyer »), release v0.3.0 republiée depuis le nouvel historique (Setup .exe, Portable .zip, latest.yml, .blockmap).

Ces réglages ne peuvent pas être faits depuis Claude : ils se font dans GitHub.

## Avant de rendre le dépôt public
1. **Compte** › Settings › Emails : cocher « Keep my email addresses private » et « Block command line pushes that expose my email ».
2. **Dépôt** › Settings › Actions › General :
   - Fork pull request workflows from outside collaborators : « Require approval for all external contributors » ;
   - Workflow permissions : « Read repository contents and packages permissions » (le workflow demande lui-même l'écriture pour publier).
3. **Dépôt** › Settings › Code security : activer « Dependabot alerts » et « Dependabot security updates ».

## Rendre public
4. **Dépôt** › Settings › General › Danger Zone › Change visibility → Public.

## Après le passage en public
5. Settings › Code security : activer « Secret scanning » et « Push protection ».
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
