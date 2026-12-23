$ErrorActionPreference='Continue'
(Get-CimInstance Win32_OperatingSystem).Caption + ' ' + [Environment]::OSVersion.Version
'--- alimentation'; powercfg /list; powercfg /a | Select-Object -First 12; $o = powercfg -duplicatescheme e9a42b02-d5df-448d-aa00-03f14749eb61; "copie ultimes ($LASTEXITCODE) : $o"
powercfg /? | Select-String -Pattern 'overlay|OVERLAY'
powercfg /setactive 381b4222-f694-41f0-9685-ff5bb260df2e
$k='HKLM:\SYSTEM\CurrentControlSet\Control\Power\User\PowerSchemes'; Get-ItemProperty $k | Format-List Active*
foreach($c in '/overlaysetactive','/setactiveoverlay'){ $r = powercfg $c ded574b5-45a0-4f42-8737-46345c09c238 2>&1; "$c -> $LASTEXITCODE $r"; Get-ItemProperty $k | Format-List Active* }
powercfg /overlaysetactive overlay_scheme_none; "none -> $LASTEXITCODE"
Get-ItemProperty $k | Format-List Active*
'--- économiseur'; Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Power' | Format-List *Energy*,*Saver*; try { [void][Windows.System.Power.PowerManager,Windows.System.Power,ContentType=WindowsRuntime]; 'EnergySaverStatus ' + [Windows.System.Power.PowerManager]::EnergySaverStatus } catch { "WinRT : $_" }
'--- services'; $n='wuauserv','UsoSvc','DoSvc','WSearch','BITS','InstallService','WaaSMedicSvc','SysMain','TrustedInstaller'; Get-Service $n -ErrorAction SilentlyContinue | Format-Table Name,Status,StartType -AutoSize
foreach($s in 'wuauserv','UsoSvc','DoSvc','WSearch'){ sc.exe start $s | Out-Null }; Start-Sleep 3; foreach($s in 'WSearch','wuauserv','UsoSvc','DoSvc'){ sc.exe stop $s | Out-Null; "$s stop $LASTEXITCODE" }
$d=Get-Date; $last=''; while(((Get-Date)-$d).TotalSeconds -lt 75){ $l=(Get-Service 'wuauserv','UsoSvc','DoSvc','WSearch' -ErrorAction SilentlyContinue | ForEach-Object { $_.Name + '=' + $_.Status }) -join ' '; if($l -ne $last){ '{0,4} s  {1}' -f [int]((Get-Date)-$d).TotalSeconds,$l; $last=$l }; Start-Sleep 3 }
exit 0
