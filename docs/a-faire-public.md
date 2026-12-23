# Dépôt public : réglages GitHub

État vérifié le 23/12. Ces réglages se font dans GitHub, pas depuis Claude.

## Déjà en place (vérifié)
- Détection des secrets et blocage à l'envoi, alertes et mises à jour Dependabot.
- `main` protégée : pas de suppression ni d'envoi forcé.
- Fabrication : jeton en lecture seule partout, écriture seulement pour l'étape de publication ; paquets installés à l'identique (`npm ci`) sans accès au jeton.
- Pas de wiki ni de pages ; aucun secret, courriel ni chemin personnel dans les fichiers, les images et l'app livrée.

## À faire par le propriétaire
1. **Compte** › Settings › Emails : « Keep my email addresses private » et « Block command line pushes that expose my email ».
2. **Compte** › Settings › Password and authentication : double authentification.
3. **Dépôt** › Settings › Actions › General : « Require approval for all external contributors » et « Read repository contents and packages permissions ».
4. **Dépôt** › Settings › Advanced Security : « Private vulnerability reporting » → Enable (signalement discret d'une faille).
5. **Dépôt** › Settings › Collaborators, Deploy keys, Webhooks : rien d'inconnu.

## Pour chaque nouvelle version
- Demander à Claude : version X.Y.Z + texte `docs/release-X.Y.Z.md`, fusion dans `main`.
- Actions › Build Windows › Run workflow, branche `main`, cocher **publier** (ne pas cocher « nettoyer », qui supprime toutes les anciennes releases).
- Les utilisateurs de la version installée voient la mise à jour sur le bouton de version ; ceux de la version portable sont dirigés vers la page de téléchargement.

## À savoir
- Pas de licence : le code est visible mais tous droits réservés.
- Exe non signé : Windows affiche « Windows a protégé votre ordinateur » au premier lancement (Informations complémentaires → Exécuter quand même). Une signature de code payante supprimerait cet avertissement.
