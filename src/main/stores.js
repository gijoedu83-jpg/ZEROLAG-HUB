/* Nouveau jeu installé, mis à jour ou supprimé : la date des dossiers où Steam, Epic, Xbox, Riot et Roblox notent leurs jeux change.
 * Simple lecture de dates, sans PowerShell : la vraie recherche n'est relancée que si quelque chose a bougé. */
'use strict';
const fs = require('fs'), path = require('path');

function dirs(games, env) {
  const l = new Set([path.win32.join(env.ProgramData || 'C:\\ProgramData', 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests')]);
  l.add((env.SystemDrive || 'C:') + '\\XboxGames');
  l.add(path.win32.join(env.ProgramData || 'C:\\ProgramData', 'Riot Games', 'Metadata')); if (env.LOCALAPPDATA) l.add(path.win32.join(env.LOCALAPPDATA, 'Roblox', 'Versions')); // Roblox : nouveau dossier à chaque mise à jour
  for (const g of games || []) {
    const e = String((g || {}).exe || ''), m = e.match(/^(.*?\\steamapps)\\common\\/i) || e.match(/^([a-z]:\\XboxGames)\\/i); if (m) l.add(m[1]);
  }
  return [...l];
}
/* since : dernière recherche. Dossier encore en train de changer (téléchargement) : on attend une minute de calme. */
function changed(list, since, now, stat) {
  const f = stat || (d => { try { return fs.statSync(d).mtimeMs; } catch (e) { return 0; } }), t = Math.max(0, ...list.map(f));
  return t > since && now - t > 60000;
}
module.exports = { dirs, changed };
