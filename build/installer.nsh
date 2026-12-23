; Désinstallation propre (jamais pendant une mise à jour, qui passe aussi par le désinstalleur).
; 1. ZeroLag rend un Boost resté actif et se retire du démarrage de Windows (--menage : aucune fenêtre, se ferme seul).
; 2. Mesure des FPS sans mode administrateur : dossier et tâches protégés, retirés avec l'accord de Windows.
; 3. Copies d'installateurs gardées pour les mises à jour. Les réglages et sauvegardes (%APPDATA%\ZeroLag Hub) sont conservés.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    ExecWait '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --menage'
    ${if} ${FileExists} "$PROGRAMFILES64\ZeroLag Hub FPS\PresentMon.exe"
    ${andIfNot} ${Silent}
      MessageBox MB_YESNO|MB_ICONQUESTION "Retirer aussi la mesure des FPS sans mode administrateur ?$\r$\n$\r$\nWindows va demander votre accord." IDNO zlGarde
      ExecShellWait "runas" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "--menage"
      zlGarde:
    ${endIf}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "${APP_ID}"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "${APP_ID}"
    RMDir /r "$LOCALAPPDATA\zerolag-hub-updater"
    Sleep 700
  ${endIf}
!macroend
