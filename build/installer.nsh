; L'app est-elle encore ouverte ? Vérification classique de Windows (tasklist, taskkill), prévue par electron-builder quand PowerShell est absent.
; Avec PowerShell, l'installateur et l'ancien désinstalleur en lançaient trois chacun : 10 s d'attente sur un PC, plusieurs minutes sous Windows 11 ARM.
!include "getProcessInfo.nsh" ; plus inclus d'office par electron-builder quand cette vérification est personnalisée
Var pid
!macro customCheckAppRunning
  Var /GLOBAL IsPowerShellAvailable
  StrCpy $IsPowerShellAvailable 1
  !insertmacro _CHECK_APP_RUNNING
!macroend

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
