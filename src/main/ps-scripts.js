/* Scripts PowerShell (Windows PowerShell 5.1, présent sur tout Windows 10/11).
 * Règles (vérifiées par tests/ps.test.js) :
 *  - AUCUN guillemet double : le script part en argument de « powershell -Command » (pas de -EncodedCommand,
 *    pas de -ExecutionPolicy Bypass, pas de fichier .ps1 temporaire → rien qui ressemble à un logiciel malveillant).
 *  - paramètres passés en JSON dans la variable d'environnement ZL_P, lus dans $P (jamais concaténés dans le code).
 *  - chaque script écrit UN objet JSON sur la sortie (fonction J).
 */
'use strict';

const PRE = [
  // Seulement les modules de Windows : sinon PowerShell fouille à chaque lecture tous ceux installés sur le PC (mesuré : 22 s au lieu de moins d'une seconde quand il y en a beaucoup)
  "$env:PSModulePath=$PSHOME+'\\Modules'",
  "$ErrorActionPreference='SilentlyContinue'; $ProgressPreference='SilentlyContinue'",
  '[Console]::OutputEncoding=[Text.Encoding]::UTF8',
  'function J($o){ ConvertTo-Json -InputObject $o -Compress -Depth 6 }',
  'function sz($p){ if($p -and (Test-Path -LiteralPath $p)){ [int64](Get-ChildItem -LiteralPath $p -Recurse -Force -File | Measure-Object -Property Length -Sum).Sum } else { [int64]0 } }'
].join('\n');
// Fonctions du nettoyage, ajoutées seulement aux scripts de nettoyage
const CLEAN = [
  // Liens et jonctions : seul le lien est retiré, jamais le contenu du dossier visé ; $h (heures) : ce qui est plus récent est gardé
  'function unlinks($e){ if($e.Attributes -band [IO.FileAttributes]::ReparsePoint){ @($e) } elseif($e.PSIsContainer){ @(Get-ChildItem -LiteralPath $e.FullName -Recurse -Force -Attributes Directory+ReparsePoint) } }',
  'function drop($e){ foreach($l in @(unlinks $e)){ if($l){ try { if($l.PSIsContainer){ [IO.Directory]::Delete($l.FullName,$false) } else { [IO.File]::Delete($l.FullName) } } catch {} } }; if((Test-Path -LiteralPath $e.FullName) -and -not ($e.Attributes -band [IO.FileAttributes]::ReparsePoint)){ Remove-Item -LiteralPath $e.FullName -Recurse -Force } }',
  // Ce qui peut être supprimé dans $p (dossier ou fichier) et sa taille : rien de plus récent que $h heures, même au fond d'un dossier ; rien d'un programme en cours ($b)
  "function olds($p,$h,$b){ if($p -and (Test-Path -LiteralPath $p)){ $lim=(Get-Date).AddHours(-[double]$h); $nm='\\'+(Split-Path $p -Leaf)+'\\'; $all=if(Test-Path -LiteralPath $p -PathType Container){ Get-ChildItem -LiteralPath $p -Force } else { Get-Item -LiteralPath $p -Force }; foreach($e in @($all)){ if($h -and ($e.LastWriteTime -gt $lim -or $e.CreationTime -gt $lim)){ continue }; $n=[int64]0; $k=$false; $x=$nm+$e.Name+'\\'; foreach($q in $b){ if($q.IndexOf($x,[StringComparison]::OrdinalIgnoreCase) -ge 0){ $k=$true; break } }; if($k){ continue }; if(-not ($e.Attributes -band [IO.FileAttributes]::ReparsePoint)){ if($e.PSIsContainer){ foreach($f in @(Get-ChildItem -LiteralPath $e.FullName -Recurse -Force -File)){ $n+=$f.Length; if($h -and ($f.LastWriteTime -gt $lim -or $f.CreationTime -gt $lim)){ $k=$true; break } } } else { $n=$e.Length } }; if(-not $k){ [pscustomobject]@{e=$e; n=$n} } } } }",
  'function tot($l){ $t=[int64]0; foreach($x in $l){ $t+=$x.n }; $t }',
  // Reste mesuré sur les mêmes éléments : un dossier vidé à moitié devient « récent » et ne serait plus compté
  'function rest($l){ $t=[int64]0; foreach($x in $l){ if(-not ($x.e.Attributes -band [IO.FileAttributes]::ReparsePoint)){ $t+=(sz $x.e.FullName) } }; $t }',
  'function clean($l){ $b=tot $l; foreach($x in $l){ drop $x.e }; $a=rest $l; J @{ok=$true; freed=[int64][math]::Max(0,$b-$a); left=[int64]$a} }',
  // Programmes en cours et fichiers que Windows doit déplacer au prochain redémarrage (fin d'une installation)
  "function used(){ $l=@(Get-CimInstance Win32_Process -Property ExecutablePath | ForEach-Object { $_.ExecutablePath }); $l+=@((Get-ItemProperty -LiteralPath 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager').PendingFileRenameOperations); @($l | Where-Object { $_ } | ForEach-Object { $_+'\\' }) }",
  "function shaderL(){ $l=$env:LOCALAPPDATA; $w=Join-Path (Split-Path $l) 'LocalLow'; foreach($d in (Join-Path $l 'D3DSCache'),(Join-Path $l 'NVIDIA\\DXCache'),(Join-Path $l 'NVIDIA\\GLCache'),(Join-Path $l 'AMD\\DxCache'),(Join-Path $l 'AMD\\DxcCache'),(Join-Path $l 'AMD\\GLCache'),(Join-Path $l 'AMD\\VkCache'),(Join-Path $l 'Intel\\ShaderCache'),(Join-Path $w 'NVIDIA\\PerDriverVersion\\DXCache'),(Join-Path $w 'Intel\\ShaderCache')){ olds $d 0 } }",
  "function tempL(){ $b=used; foreach($d in $env:TEMP,(Join-Path $env:windir 'Temp')){ olds $d 24 $b } }",
  // Rapports de plus de 30 jours. Ceux de Windows : seulement avec les droits (sinon la taille annoncée serait fausse)
  "function werL(){ $u=Join-Path $env:LOCALAPPDATA 'Microsoft\\Windows\\WER'; $d=@((Join-Path $u 'ReportArchive'),(Join-Path $u 'ReportQueue'),(Join-Path $env:LOCALAPPDATA 'CrashDumps')); if(([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){ $w=Join-Path $env:ProgramData 'Microsoft\\Windows\\WER'; $d+=@((Join-Path $w 'ReportArchive'),(Join-Path $w 'ReportQueue'),(Join-Path $w 'Temp'),(Join-Path $env:windir 'Minidump'),(Join-Path $env:windir 'MEMORY.DMP')); $d+=@(Get-ChildItem -LiteralPath (Join-Path $env:windir 'LiveKernelReports') -Recurse -Force -File | ForEach-Object { $_.FullName }) }; foreach($x in $d){ olds $x 720 } }",
  // Pilotes graphiques : dossiers où les installateurs NVIDIA et AMD se décompressent (le pilote installé est ailleurs). Une semaine de marge pour revenir en arrière
  "function pkgL(){ $r=$env:SystemDrive+'\\'; $b=used; olds ($r+'NVIDIA\\DisplayDriver') 168 $b | Where-Object { $_.e.PSIsContainer -and $_.e.Name -match '^\\d{3}\\.\\d{2}' }; olds ($r+'AMD') 168 $b | Where-Object { $_.e.PSIsContainer -and $_.e.Name -match 'adrenalin|radeon|amd-software' -and (Test-Path -LiteralPath (Join-Path $_.e.FullName 'Setup.exe')) } }",
  // Corbeille : celle de cette session seulement (Windows ne vide que celle-là), disques internes et externes, pas le réseau
  "function bin(){ $u=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value; $t=[int64]0; foreach($d in [IO.DriveInfo]::GetDrives()){ if($d.IsReady -and ([string]$d.DriveType -match '^(Fixed|Removable)$')){ $p=Join-Path $d.RootDirectory.FullName ('$Recycle.Bin\\'+$u); if(Test-Path -LiteralPath $p){ $t+=[int64](Get-ChildItem -LiteralPath $p -Recurse -Force -File | Where-Object { $_.Name -ne 'desktop.ini' } | Measure-Object -Property Length -Sum).Sum } } }; $t }",
  // Windows Update : jamais pendant une installation ni avec un redémarrage en attente ; téléchargements de moins d'une semaine gardés
  "function wuHold(){ $k='HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\'; if([string](Get-Service -Name TrustedInstaller).Status -notmatch '^(Stopped)?$'){ 'busy' } elseif((Test-Path -LiteralPath ($k+'WindowsUpdate\\Auto Update\\RebootRequired')) -or (Test-Path -LiteralPath ($k+'Component Based Servicing\\RebootPending'))){ 'reboot' } else { '' } }",
  "function wuL(){ olds (Join-Path $env:windir 'SoftwareDistribution\\Download') 168 }",
  "function share(){ sz (Join-Path $env:windir 'ServiceProfiles\\NetworkService\\AppData\\Local\\Microsoft\\Windows\\DeliveryOptimization\\Cache') }"
].join('\n');

// Cartes réseau reliées à Internet : cartes physiques (sauf celles prêtées à un commutateur Hyper-V : elles n'ont plus d'adresse IP) et carte Hyper-V qui les remplace
const NICS = "function nics { $l=@(Get-NetAdapter -Physical | Where-Object { $_.Status -eq 'Up' }); $l+=@(Get-NetAdapter | Where-Object { $_.Status -eq 'Up' -and $_.InterfaceDescription -match '^Hyper-V Virtual Ethernet' -and (Get-NetRoute -InterfaceIndex $_.ifIndex -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue) }); $l | Where-Object { Get-DnsClientServerAddress -InterfaceIndex $_.ifIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue } }";
const S = {
  isAdmin: 'J ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)',

  sysinfo: `
$cpu=Get-CimInstance Win32_Processor | Select-Object -First 1
$cs=Get-CimInstance Win32_ComputerSystem
$os=Get-CimInstance Win32_OperatingSystem
$gpus=@(Get-CimInstance Win32_VideoController | ForEach-Object { $age=-1; if($_.DriverDate){ $age=[int]((Get-Date)-$_.DriverDate).TotalDays }; @{name=[string]$_.Name; driver=[string]$_.DriverVersion; hz=$_.CurrentRefreshRate; maxHz=$_.MaxRefreshRate; drvAge=$age; w=$_.CurrentHorizontalResolution; h=$_.CurrentVerticalResolution} })
foreach($x in $gpus){ if($x.w){ $mh=[int](Get-CimInstance CIM_VideoControllerResolution -Filter ('HorizontalResolution='+$x.w+' AND VerticalResolution='+$x.h) | Measure-Object -Property RefreshRate -Maximum).Maximum; if($mh -gt 0){ $x.modeHz=$mh } } }
$vram=@(Get-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*' | Where-Object { $_.'HardwareInformation.qwMemorySize' } | ForEach-Object { @{name=[string]$_.DriverDesc; bytes=[int64]$_.'HardwareInformation.qwMemorySize'} })
$pdk=@(Get-PhysicalDisk); $rdk=@($pdk | Where-Object { [string]$_.BusType -notlike '*Virtual*' }); if($rdk.Count){ $pdk=$rdk }
$disks=@($pdk | ForEach-Object { @{name=[string]$_.FriendlyName; media=[string]$_.MediaType; bus=[string]$_.BusType; size=[int64]$_.Size} })
$c=Get-PSDrive ($env:SystemDrive.Substring(0,1))
$mods=@(Get-CimInstance Win32_PhysicalMemory)
$sm=''; try { $dn=(Get-Partition -DriveLetter $env:SystemDrive.Substring(0,1) | Get-Disk).Number; $sm=[string](Get-PhysicalDisk | Where-Object { $_.DeviceId -eq [string]$dn } | Select-Object -First 1).MediaType } catch {}
$vbs=0; try { $dg=Get-CimInstance -Namespace root\\Microsoft\\Windows\\DeviceGuard -ClassName Win32_DeviceGuard; if(@($dg.SecurityServicesRunning) -contains 2){ $vbs=2 } elseif($dg.VirtualizationBasedSecurityStatus -eq 2){ $vbs=1 } } catch {}
$bat=@(Get-CimInstance Win32_Battery)
$ct=@((Get-CimInstance Win32_SystemEnclosure).ChassisTypes); $lap=[bool]($bat.Count -and ((@(2,8) -contains [int]$cs.PCSystemType) -or @($ct | Where-Object { @(8,9,10,11,12,14,18,21,30,31,32) -contains $_ }).Count))
$es=$false; try { [void][Windows.System.Power.PowerManager,Windows.System.Power,ContentType=WindowsRuntime]; $es=[string][Windows.System.Power.PowerManager]::EnergySaverStatus -eq 'On' } catch {}
$bb=Get-CimInstance Win32_BaseBoard | Select-Object -First 1; $bi=Get-CimInstance Win32_BIOS | Select-Object -First 1
$bdate=''; if($bi.ReleaseDate){ $bdate=$bi.ReleaseDate.ToString('yyyy-MM-dd') }
function txt($a){ if($a){ (-join ([char[]]@($a | Where-Object { $_ -gt 0 }))).Trim() } else { '' } }
$mp=@{}; foreach($x in @(Get-CimInstance -Namespace root\\wmi -ClassName WmiMonitorBasicDisplayParams)){ $mp[[string]$x.InstanceName]=[math]::Round([math]::Sqrt([math]::Pow([double]$x.MaxHorizontalImageSize,2)+[math]::Pow([double]$x.MaxVerticalImageSize,2))/2.54,0) }
$modes=@(); try { $cfg=Get-ChildItem 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers\\Configuration' | Sort-Object { [int64](Get-ItemProperty -LiteralPath $_.PSPath).Timestamp } -Descending | Select-Object -First 1
if($cfg){ foreach($k in @(Get-ChildItem -LiteralPath $cfg.PSPath)){ $m=Get-ItemProperty -LiteralPath (Join-Path $k.PSPath '00'); if($m -and $m.'ActiveSize.cx'){ $fn=[double]$m.'VSyncFreq.Numerator'; $fd=[double]$m.'VSyncFreq.Denominator'; $modes+=@{w=[int]$m.'ActiveSize.cx'; h=[int]$m.'ActiveSize.cy'; hz=$(if($fd -gt 0){ [int][math]::Round($fn/$fd) } else { 0 })} } } } } catch {}
$mons=@(Get-CimInstance -Namespace root\\wmi -ClassName WmiMonitorID | ForEach-Object { @{name=(txt $_.UserFriendlyName); brand=(txt $_.ManufacturerName); inch=[int]$mp[[string]$_.InstanceName]} })
$pf=@{auto=[bool]$cs.AutomaticManagedPagefile; set=@(Get-CimInstance Win32_PageFileSetting | ForEach-Object { @{n=[string]$_.Name; i=[int]$_.InitialSize; m=[int]$_.MaximumSize} }); use=@(Get-CimInstance Win32_PageFileUsage | ForEach-Object { @{n=[string]$_.Name; a=[int]$_.AllocatedBaseSize} })}
$fb=[int](Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Power' -ErrorAction SilentlyContinue).HiberbootEnabled
J @{pf=$pf; fastBoot=$fb; ramParts=@($mods | ForEach-Object { ([string]$_.PartNumber).Trim() }); ramRated=[int](($mods | Measure-Object -Property Speed -Maximum).Maximum); modules=$mods.Count; ramMhz=[int](($mods | Measure-Object -Property ConfiguredClockSpeed -Maximum).Maximum); ramFree=([int64]$os.FreePhysicalMemory*1024); cpu=([string]$cpu.Name).Trim(); cores=$cpu.NumberOfCores; threads=$cpu.NumberOfLogicalProcessors; mhz=$cpu.MaxClockSpeed; gpus=$gpus; vram=$vram; ram=[int64]$cs.TotalPhysicalMemory; maker=[string]$cs.Manufacturer; model=[string]$cs.Model; os=[string]$os.Caption; build=[string]$os.BuildNumber; ver=[string](Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion').DisplayVersion; uptime=[int]((Get-Date)-$os.LastBootUpTime).TotalMinutes; disks=$disks; cFree=[int64]$c.Free; cUsed=[int64]$c.Used; laptop=$lap; saver=$es; onBattery=[bool](@($bat | Where-Object { $_.BatteryStatus -eq 1 }).Count); batPct=[int]($bat | Select-Object -First 1).EstimatedChargeRemaining; sysMedia=$sm; vbs=$vbs; ramType=[int]($mods | Select-Object -First 1).SMBIOSMemoryType; ramMods=@($mods | ForEach-Object { @{maker=([string]$_.Manufacturer).Trim(); size=[int64]$_.Capacity} }); board=@{maker=([string]$bb.Manufacturer).Trim(); model=([string]$bb.Product).Trim()}; bios=@{ver=([string]$bi.SMBIOSBIOSVersion).Trim(); date=$bdate}; monitors=$mons; modes=@($modes)}`,

  startupList: `
$L=New-Object System.Collections.ArrayList
function on($hive,$src,$name){ $k=$hive+':\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\'+$src; $v=(Get-ItemProperty -LiteralPath $k -Name $name).$name; if($v -is [byte[]] -and $v.Length -gt 0){ return (($v[0] -band 1) -eq 0) }; return $true }
$runs=@(@('HKCU','HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run','run','Run'),@('HKLM','HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run','run','Run'),@('HKLM','HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Run','run32','Run32'))
foreach($r in $runs){ $it=Get-Item -LiteralPath $r[1]; if($it){ foreach($n in $it.GetValueNames()){ if($n -eq ''){ continue }; [void]$L.Add(@{name=$n; cmd=[string]$it.GetValue($n); hive=$r[0]; src=$r[2]; enabled=(on $r[0] $r[3] $n)}) } } }
foreach($f in @(@('HKCU',[Environment]::GetFolderPath('Startup')),@('HKLM',[Environment]::GetFolderPath('CommonStartup')))){ Get-ChildItem -LiteralPath $f[1] -File -Force | Where-Object { $_.Name -ne 'desktop.ini' } | ForEach-Object { [void]$L.Add(@{name=$_.Name; cmd=$_.FullName; hive=$f[0]; src='folder'; enabled=(on $f[0] 'StartupFolder' $_.Name)}) } }
J @($L)`,

  installed: `
$p=@('HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*')
J @(Get-ItemProperty -Path $p | Where-Object { $_.DisplayName } | ForEach-Object { @{name=[string]$_.DisplayName; version=[string]$_.DisplayVersion; loc=[string]$_.InstallLocation; u=[string]$_.UninstallString} })`,

  /* Désinstalleur : tout ce qui est installé, comme la liste de Windows (sans les composants et les correctifs qu'elle masque aussi). */
  programs: String.raw`
$L=New-Object System.Collections.ArrayList
foreach($r in 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall','HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall','HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall'){
  foreach($k in @(Get-ChildItem -LiteralPath $r)){
    $n=[string]$k.GetValue('DisplayName'); if(-not $n -or $k.GetValue('SystemComponent') -eq 1 -or $k.GetValue('ParentKeyName') -or $k.GetValue('ParentDisplayName') -or [string]$k.GetValue('ReleaseType') -match 'Update|Hotfix|Service Pack'){ continue }
    $loc=[string]$k.GetValue('InstallLocation'); $d=[string]$k.GetValue('InstallDate')
    if($d -notmatch '^\d{8}$'){ $d=''; if($loc -and (Test-Path -LiteralPath $loc.Trim([char]34))){ $d=[string][int64]((Get-Item -LiteralPath $loc.Trim([char]34) -Force).CreationTimeUtc-[datetime]'1970-01-01').TotalMilliseconds } }
    [void]$L.Add(@{key=$r+'\'+$k.PSChildName; name=$n; pub=[string]$k.GetValue('Publisher'); ver=[string]$k.GetValue('DisplayVersion'); kb=[double]$k.GetValue('EstimatedSize'); date=$d; loc=$loc; icon=[string]$k.GetValue('DisplayIcon'); u=[string]$k.GetValue('UninstallString'); lock=($k.GetValue('NoRemove') -eq 1)})
  }
}
J @($L)`,
  // Applications du Microsoft Store visibles dans le menu Démarrer (pas les composants)
  storeApps: String.raw`
$n=@{}; foreach($s in @(Get-StartApps)){ $i=([string]$s.AppID).Split('!'); if($i.Count -eq 2 -and -not $n[$i[0]]){ $n[$i[0]]=[string]$s.Name } }
J @(Get-AppxPackage | Where-Object { -not $_.IsFramework -and -not $_.IsResourcePackage -and [string]$_.SignatureKind -match 'Store|Developer' -and $n[$_.PackageFamilyName] } | ForEach-Object { @{full=[string]$_.PackageFullName; fam=[string]$_.PackageFamilyName; pkg=[string]$_.Name; name=$n[$_.PackageFamilyName]; pub=[string]$_.Publisher; ver=[string]$_.Version; loc=[string]$_.InstallLocation; lock=[bool]$_.NonRemovable} })`,
  storeRemove: "try { Remove-AppxPackage -Package $P.id -ErrorAction Stop; $l=@(Get-AppxPackage | Where-Object { $_.PackageFullName -eq $P.id }).Count; J @{ok=($l -eq 0); msg=''} } catch { J @{ok=$false; msg=[string]$_.Exception.Message} }",
  // Temps limité : m secondes par dossier, s en tout ; au-delà, taille inconnue (0)
  dirSizes: String.raw`
$t=[Diagnostics.Stopwatch]::StartNew(); $r=New-Object System.Collections.ArrayList
foreach($d in @($P.l)){
  $n=[int64]0; $end=[Math]::Min([double]$P.s,$t.Elapsed.TotalSeconds+$P.m); $q=New-Object System.Collections.Stack; $q.Push([string]$d)
  while($q.Count){
    if($t.Elapsed.TotalSeconds -gt $end){ $n=[int64]0; break }
    try { foreach($f in ([IO.DirectoryInfo][string]$q.Pop()).EnumerateFileSystemInfos()){ $a=[int]$f.Attributes; if($a -band 1024){ continue }; if($a -band 16){ $q.Push($f.FullName) } else { $n+=$f.Length } } } catch { }
  }
  [void]$r.Add($n)
}
J @($r)`,
  keyHere: 'J ([bool](Test-Path -LiteralPath $P.key))',
  // Suit le programme de désinstallation et tout ce qu'il lance (beaucoup se copient ailleurs puis se relancent) jusqu'à sa fin
  uninstWatch: String.raw`
$K=@{}; if($P.pid){ $K[[int]$P.pid]=[int64]0 }; $t0=([datetime]'1970-01-01').AddMilliseconds([double]$P.at-1000).ToLocalTime(); $ses=(Get-Process -Id $P.pp).SessionId
# Lancé par un programme déjà fermé : retenu seulement s'il vient d'un dossier temporaire ou de celui de l'application (Windows démarre sans cesse des programmes de ce genre)
function mine($x){
  $e=[string]$x.ExecutablePath
  if($e){ return [bool]($e -match '\\Temp\\' -or ($P.dir -and $e.StartsWith([string]$P.dir+'\',[StringComparison]::OrdinalIgnoreCase))) }
  ($x.SessionId -eq $ses) -and ($x.CreationDate -lt $t0.AddSeconds(8))
}
while(Get-Process -Id $P.pp){
  $w=@(Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,Name,CreationDate,ExecutablePath,SessionId); $on=@{}; foreach($x in $w){ $on[[int]$x.ProcessId]=1 }
  $all=@($w | Where-Object { $_.CreationDate -gt $t0 })
  foreach($x in $all){ $i=[int]$x.ProcessId; if(-not $K.ContainsKey($i) -and ($x.Name -match '^(au_|un_[a-z]|_iu|_unins|unins\d|uninst)' -or (-not $on[[int]$x.ParentProcessId] -and (mine $x)))){ $K[$i]=$x.CreationDate.Ticks } }
  do { $add=0; foreach($x in $all){ $i=[int]$x.ProcessId; if(-not $K.ContainsKey($i) -and $K.ContainsKey([int]$x.ParentProcessId)){ $K[$i]=$x.CreationDate.Ticks; $add++ } } } while($add)
  # Numéro rendu par un programme fermé puis repris par un autre : oublié
  $l=@(); foreach($x in $all){ $i=[int]$x.ProcessId; if(-not $K.ContainsKey($i)){ continue }; if($K[$i] -eq $x.CreationDate.Ticks -or ($K[$i] -eq 0 -and $x.Name -eq 'cmd.exe')){ $l+=[string]$x.Name } else { $K.Remove($i) } }
  J @{n=@($l); key=[bool](Test-Path -LiteralPath $P.key); exe=[bool]($P.exe -and (Test-Path -LiteralPath $P.exe))}
  Start-Sleep -Milliseconds 500
}`,
  // Clés de registre portant le nom exact du programme, seules ou sous le nom de son éditeur
  regLeft: String.raw`
function plat($s){ [regex]::Replace(([string]$s).Normalize('FormD'),'\p{Mn}','').ToLowerInvariant() -replace '[^\p{L}\p{N}+#]','' }
function cnt($k){ $t=$k.ValueCount; foreach($c in @(Get-ChildItem -LiteralPath $k.PSPath -Recurse)){ $t+=$c.ValueCount; if($t -gt 5000){ break } }; $t }
$L=New-Object System.Collections.ArrayList
foreach($h in @($P.here)){ if($h -and (Test-Path -LiteralPath $h)){ [void]$L.Add(@{i=-1; key=$h; n=(cnt (Get-Item -LiteralPath $h))}) } }
foreach($r in 'HKCU:\Software','HKLM:\SOFTWARE','HKLM:\SOFTWARE\WOW6432Node'){
  foreach($k in @(Get-ChildItem -LiteralPath $r)){ $f=plat $k.PSChildName; if(-not $f){ continue }
    foreach($a in @($P.apps)){
      if(@($a.names) -contains $f){ [void]$L.Add(@{i=$a.i; key=$r+'\'+$k.PSChildName; n=(cnt $k)}) }
      elseif(@($a.pubs) -contains $f){ foreach($c in @(Get-ChildItem -LiteralPath $k.PSPath)){ if(@($a.names) -contains (plat $c.PSChildName)){ [void]$L.Add(@{i=$a.i; key=$r+'\'+$k.PSChildName+'\'+$c.PSChildName; n=(cnt $c)}) } } }
    }
  }
}
J @($L)`,

  /* Moniteur : compteurs de performance via CIM (noms non traduits, contrairement à Get-Counter sur un Windows français). */
  monitor: String.raw`$cores=[Environment]::ProcessorCount
$os=Get-CimInstance Win32_OperatingSystem
$cpu=(Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor | Where-Object { $_.Name -eq '_Total' }).PercentProcessorTime
$gp=@{}; foreach($x in Get-Process){ $gp[$x.Id]=$x }
$vm=@{}; $gu=@{}; $gl=@{}; $vt=[int64]0
foreach($x in Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUProcessMemory){ if($x.Name -match '^pid_(\d+)_'){ $k=[int]$matches[1]; $vm[$k]=[int64]$vm[$k]+[int64]$x.DedicatedUsage } }
foreach($x in Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine){ if($x.Name -match '^pid_(\d+)_(luid_[0-9A-Fa-fx]+_[0-9A-Fa-fx]+).*engtype_3D'){ $k=[int]$matches[1]; $q=$matches[2]; $gu[$k]=[int]$gu[$k]+[int]$x.UtilizationPercentage; $gl[$q]=[int]$gl[$q]+[int]$x.UtilizationPercentage } }
$gx=0; foreach($y in $gl.Values){ if($y -gt $gx){ $gx=$y } }; if($gx -gt 100){ $gx=100 }
foreach($x in Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUAdapterMemory){ if([int64]$x.DedicatedUsage -gt $vt){ $vt=[int64]$x.DedicatedUsage } }
$L=New-Object System.Collections.ArrayList
foreach($x in Get-CimInstance Win32_PerfFormattedData_PerfProc_Process){ $id=[int]$x.IDProcess; if($id -le 0 -or $id -eq $PID){ continue }; $c=[double]$x.PercentProcessorTime/$cores; $m=[int64]$x.WorkingSetPrivate; $v=[int64]$vm[$id]; if($c -lt 0.5 -and $m -lt 20MB -and $v -le 0){ continue }; $q=$gp[$id]; $n=$(if($q){ $q.ProcessName } else { ($x.Name -split '#')[0] }); [void]$L.Add(@{i=$id; n=[string]$n; c=[math]::Round($c,1); m=$m; v=$v; g=[int]$gu[$id]; p=$(if($q){ [string]$q.Path } else { '' })}) }
$Dk=New-Object System.Collections.ArrayList; foreach($y in Get-CimInstance Win32_PerfFormattedData_PerfDisk_LogicalDisk){ if($y.Name -match '^[A-Z]:$'){ [void]$Dk.Add(@{l=$y.Name.Substring(0,1); r=[int64]$y.DiskReadBytesPersec; w=[int64]$y.DiskWriteBytesPersec; a=[math]::Max(0,[math]::Min(100,100-[int]$y.PercentIdleTime))}) } }
$Nt=New-Object System.Collections.ArrayList; foreach($y in Get-CimInstance Win32_PerfFormattedData_Tcpip_NetworkInterface){ if([int64]$y.CurrentBandwidth -gt 0 -and $y.Name -notmatch 'isatap|Teredo|Loopback|Pseudo'){ [void]$Nt.Add(@{n=[string]$y.Name; rx=[int64]$y.BytesReceivedPersec; tx=[int64]$y.BytesSentPersec; bw=[int64]$y.CurrentBandwidth}) } }
J @{cpu=[int]$cpu; cores=$cores; ramTotal=([int64]$os.TotalVisibleMemorySize*1024); ramFree=([int64]$os.FreePhysicalMemory*1024); vramUsed=$vt; gpu=$gx; procs=$L; disks=@($Dk); net=@($Nt)}`,
  /* Applications gourmandes pendant un Boost : temps processeur de chaque programme sur 2 s (Get-Process, sans compteurs WMI). */
  procTree: String.raw`J @(Get-CimInstance Win32_Process -Property Name,ProcessId,ParentProcessId | ForEach-Object { @{n=[string]$_.Name; id=[int]$_.ProcessId; p=[int]$_.ParentProcessId} })`,
  procCpu: String.raw`$cores=[Environment]::ProcessorCount; $ni=$null; $r0=0; try { $ni=@([Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() | Where-Object { ([string]$_.OperationalStatus -eq 'Up') -and (@('Ethernet','GigabitEthernet','Wireless80211') -contains [string]$_.NetworkInterfaceType) -and @($_.GetIPProperties().GatewayAddresses).Count })[0]; if($ni){ $r0=$ni.GetIPStatistics().BytesReceived } } catch {}
$a=@{}; foreach($x in Get-Process){ $a[$x.Id]=[double]$x.TotalProcessorTime.TotalMilliseconds }
$sw=[Diagnostics.Stopwatch]::StartNew(); Start-Sleep -Seconds 2; $el=[double]$sw.Elapsed.TotalMilliseconds
$rx=0; if($ni){ try { $rx=[math]::Round(($ni.GetIPStatistics().BytesReceived-$r0)*8/$el/1000,1) } catch {} }
$S=@{}; $W=@{}; foreach($x in Get-Process){ if($x.Id -ne $PID -and $a.ContainsKey($x.Id)){ $c=([double]$x.TotalProcessorTime.TotalMilliseconds-$a[$x.Id])/$el/$cores*100; $nm=[string]$x.ProcessName; if($c -gt 0){ $S[$nm]=[double]$S[$nm]+$c; if(-not $W[$nm]){ $W[$nm]=[string]$x.Path } } } }
$L=New-Object System.Collections.ArrayList; foreach($nm in @($S.Keys)){ if($S[$nm] -ge 5){ [void]$L.Add(@{n=$nm; c=[math]::Round($S[$nm],1); p=$W[$nm]}) } }
J @{l=@($L); rx=$rx}`,
  /* Programmes qui dessinent à l'écran (moteur 3D de la carte graphique), le plus gros d'abord : sert à reconnaître un jeu absent de la liste. */
  gpuWho: String.raw`$gw=@{}; foreach($x in Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine -Property Name,UtilizationPercentage){ if($x.Name -match '^pid_(\d+)_.*engtype_3D'){ $k=[int]$matches[1]; $gw[$k]=[int]$gw[$k]+[int]$x.UtilizationPercentage } }
$L=New-Object System.Collections.ArrayList; foreach($y in @($gw.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 12)){ $q=Get-Process -Id $y.Key -ErrorAction SilentlyContinue; if($q){ [void]$L.Add(@{n=[string]$q.ProcessName; g=[int]$y.Value; p=[string]$q.Path}) } }
J @{l=@($L)}`,
  gpuQuick: String.raw`$ul=@{}; foreach($x in Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine){ if($x.Name -match 'luid_(0x[0-9A-Fa-f]+_0x[0-9A-Fa-f]+).*engtype_3D$'){ $k=$matches[1]; $ul[$k]=[int]$ul[$k]+[int]$x.UtilizationPercentage } }
$u=0; foreach($y in $ul.Values){ if($y -gt $u){ $u=$y } }
$v=[int64]0; foreach($x in Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUAdapterMemory){ if([int64]$x.DedicatedUsage -gt $v){ $v=[int64]$x.DedicatedUsage } }
J @{gpu=[math]::Min(100,$u); vram=$v}`,
  svcHw: String.raw`$bt=@(Get-PnpDevice -Class Bluetooth -PresentOnly -ErrorAction SilentlyContinue).Count; $bio=@(Get-PnpDevice -Class Biometric -PresentOnly -ErrorAction SilentlyContinue).Count
$sc=@(Get-PnpDevice -Class SmartCardReader -PresentOnly -ErrorAction SilentlyContinue).Count; $img=@(Get-PnpDevice -Class Image -PresentOnly -ErrorAction SilentlyContinue).Count
$sen=@(Get-PnpDevice -Class Sensor -PresentOnly -ErrorAction SilentlyContinue).Count; $pr=@(Get-Printer -ErrorAction SilentlyContinue | Where-Object { $_.Name -notmatch 'Microsoft|OneNote|Fax|PDF|XPS' }).Count
J @{bluetooth=$bt; biometric=$bio; smartcard=$sc; scanner=$img; sensor=$sen; printer=$pr}`,
  gameWin: '$gp=if($P.id){ Get-Process -Id ([int]$P.id) -ErrorAction SilentlyContinue } else { Get-Process -Name $P.n -ErrorAction SilentlyContinue }; J @($gp | Where-Object { $_.MainWindowHandle -ne 0 } | ForEach-Object { [string]$_.MainWindowHandle })',
  setPriority: '$r=@(); Get-Process -Name $P.n | ForEach-Object { $r+=[string]$_.PriorityClass; $_.PriorityClass=$P.c }; J @{ok=($r.Count -gt 0); prev=$r}',
  memFree: String.raw`$o=Get-CimInstance Win32_OperatingSystem; $es=$false; try { [void][Windows.System.Power.PowerManager,Windows.System.Power,ContentType=WindowsRuntime]; $es=[string][Windows.System.Power.PowerManager]::EnergySaverStatus -eq 'On' } catch {}
J @{free=([int64]$o.FreePhysicalMemory*1024); total=([int64]$o.TotalVisibleMemorySize*1024); saver=$es}`,
  // up : programme protégé ou lancé en administrateur, dont Windows ne donne pas l'emplacement par la voie normale (path vide s'il reste inconnu)
  appProcs: '$l=@(Get-Process | Where-Object { $_.Path -or $_.MainWindowHandle -ne 0 }); $w=@{}; if(@($l | Where-Object { -not $_.Path }).Count){ Get-CimInstance Win32_Process -Property ProcessId,ExecutablePath | ForEach-Object { if($_.ExecutablePath){ $w[[int]$_.ProcessId]=[string]$_.ExecutablePath } } }; J @($l | ForEach-Object { $q=[string]$_.Path; $up=-not $q; if($up){ $q=[string]$w[[int]$_.Id] }; @{n=$_.ProcessName; path=$q; up=$up; desc=[string]$_.Description; win=($_.MainWindowHandle -ne 0); mem=[int64]$_.WorkingSet64} })',
  processes: 'J @(Get-Process | ForEach-Object { @{n=$_.ProcessName; id=$_.Id; path=$_.Path; mem=[int64]$_.WorkingSet64} })',

  games: `
$G=New-Object System.Collections.ArrayList
$never='^unins|setup|^install|installer|redist|^vc_|dxsetup|prereq|^crash(pad|report|send|handl|dump)|crash_?(report|handl)|anti_?cheat|battleye|start_protected_game|cleanup|touchup|dotnet'
$skip=$never+'|bugreport|reporter|helper|launch(er|helper)|^launch[.]exe|^(be|eac)(service|launcher)|_(be|eac)[.]exe$|^be_|^cef|cefprocess|subprocess|webhelper|update|benchmark|(?<!ob)server|editor[.]exe$|tool(s|kit|box)?[.]exe$|^(ffmpeg|ffprobe|pythonw?|7za?|curl|node|javaw?|yt-dlp|aria2c|vconsole2?)[.]exe$'
$notG='^(Wallpaper Engine|SteamVR|OBS Studio|Blender|Soundpad|Lossless Scaling|Borderless Gaming|DisplayFusion|VTube Studio|Crosshair (X|V2)|Aseprite|Krita|3DMark|PCMark 10|Godot Engine|XSOverlay|fpsVR|Live2DViewerEX|Controller Companion|Source Filmmaker|MyDockFinder|Virtual Desktop( Classic)?|Bongo Cat|Desktop Mate|FaceRig|Animaze.*|RPG Maker.*|OVR .*|GameMaker.*)$|Steamworks|Redistributable|^Proton|Steam Linux Runtime|\\bSDK\\b|Soundtrack|Dedicated Server'
# Programmes plausibles d un jeu, du plus probable au moins probable : jamais un outil ; dossier Nom_Data = jeu Unity ; sinon les plus gros (DirectX 11 / Vulkan : tailles voisines)
function exes($d){
  $all=@(Get-ChildItem -LiteralPath $d -Filter *.exe -Recurse -Depth 3 -File | Where-Object { $_.FullName -notmatch '\\\\(__Installer|_CommonRedist|Redist|EasyAntiCheat|BattlEye)\\\\' })
  $l=@($all | Where-Object { $_.Name -notmatch $skip }); if(-not $l.Count){ $l=@($all | Where-Object { $_.Name -notmatch $never }) }
  $ud=@($l | Where-Object { Test-Path -LiteralPath (($_.FullName -replace '[.]exe$','')+'_Data') -PathType Container })
  if($ud.Count){ $l=$ud } elseif($l.Count -and -not @($l | Where-Object { $_.Length -ge 2MB }).Count){ $x=@(ship $d 5); if($x.Count){ $l=$x } }
  $l=@($l | Sort-Object Length -Descending); if($l.Count){ $m=$l[0].Length/5; $l | Where-Object { $_.Length -ge $m } | Select-Object -First 5 }
}
# Vrai programme des jeux Unreal (...-Shipping.exe), sans les versions de lancement de l anti-triche
function ship($d,$n){ Get-ChildItem -LiteralPath $d -Filter '*Shipping*.exe' -Recurse -Depth $n -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -notmatch '_(BE|EAC)' } }
function shipOf($root,$dir){ @(@($dir) + @(Get-ChildItem -LiteralPath $root -Directory -ErrorAction SilentlyContinue | ForEach-Object { Join-Path $_.FullName 'Binaries\\Win64' }) | Select-Object -Unique | Where-Object { Test-Path -LiteralPath $_ } | ForEach-Object { ship $_ 0 } | Select-Object -First 4) }
function also($q,$e){ @($q | Where-Object { $_.FullName -ne $e } | ForEach-Object { $_.Name } | Select-Object -Unique) }
function vdf($txt,$key){ $m=[regex]::Match($txt,'\\x22'+$key+'\\x22\\s+\\x22([^\\x22]*)\\x22'); if($m.Success){ $m.Groups[1].Value.Replace('\\\\','\\') } }
$steam=[string](Get-ItemProperty 'HKCU:\\Software\\Valve\\Steam').SteamPath
if($steam){
  $steam=$steam.Replace('/','\\'); $libs=New-Object System.Collections.ArrayList; [void]$libs.Add($steam)
  $lf=Join-Path $steam 'steamapps\\libraryfolders.vdf'
  if(Test-Path -LiteralPath $lf){ foreach($m in [regex]::Matches((Get-Content -LiteralPath $lf -Raw -Encoding UTF8),'\\x22path\\x22\\s+\\x22([^\\x22]+)\\x22')){ $x=$m.Groups[1].Value.Replace('\\\\','\\'); if(-not ($libs -contains $x)){ [void]$libs.Add($x) } } }
  foreach($lib in $libs){ Get-ChildItem -LiteralPath (Join-Path $lib 'steamapps') -Filter 'appmanifest_*.acf' | ForEach-Object {
    $t=Get-Content -LiteralPath $_.FullName -Raw -Encoding UTF8; $n=vdf $t 'name'; $i=vdf $t 'installdir'
    if($n -and $i -and ($n -notmatch $notG)){ $q=@(exes (Join-Path $lib ('steamapps\\common\\'+$i))); if($q.Count){ [void]$G.Add(@{name=$n; exe=$q[0].FullName; also=@(also $q $q[0].FullName); store='Steam'; uri=('steam://rungameid/'+([string]$_.BaseName).Replace('appmanifest_',''))}) } } } }
}
$em=Join-Path $env:ProgramData 'Epic\\EpicGamesLauncher\\Data\\Manifests'
Get-ChildItem -LiteralPath $em -Filter *.item | ForEach-Object { $j=Get-Content -LiteralPath $_.FullName -Raw -Encoding UTF8 | ConvertFrom-Json; if($j.LaunchExecutable -and $j.InstallLocation -and ($j.AppCategories -contains 'games')){ $x=(Join-Path $j.InstallLocation $j.LaunchExecutable); $sh=@(shipOf $j.InstallLocation (Split-Path $x)); $real=$null; $al=@(); if($sh.Count){ if($sh[0].FullName -ne $x){ $real=$sh[0].FullName } } else { $q=@(exes $j.InstallLocation); if($q.Count){ $len=[int64]0; $fx=Get-Item -LiteralPath $x -ErrorAction SilentlyContinue; if($fx){ $len=$fx.Length }; if($q[0].FullName -ne $x -and (((Split-Path $x -Leaf) -match $skip) -or $len -lt $q[0].Length/5)){ $sh=$q; $real=$q[0].FullName } else { $al=@(also $q $x) } } }; $alt=@($sh | ForEach-Object { $_.Name } | Select-Object -Unique); $uri=$null; if($j.CatalogNamespace -and $j.CatalogItemId -and $j.AppName){ $uri='com.epicgames.launcher://apps/'+[uri]::EscapeDataString([string]$j.CatalogNamespace+':'+[string]$j.CatalogItemId+':'+[string]$j.AppName)+'?action=launch&silent=true' }; [void]$G.Add(@{name=[string]$j.DisplayName; exe=$x; store='Epic'; alt=$alt; also=$al; real=$real; uri=$uri}) } }
function known($loc){ $l=($loc.TrimEnd('\\')+'\\').ToLower(); foreach($gm in $G){ if(([string]$gm.exe).ToLower().StartsWith($l)){ return $true } }; return $false }
function addG($n,$e,$st,$app,$uri,$al){ if($n -and $e -and (Test-Path -LiteralPath $e)){ [void]$G.Add(@{name=[string]$n; exe=[string]$e; store=$st; app=$app; uri=$uri; also=@($al)}) } }
try { foreach($k in @(Get-ItemProperty -Path 'HKLM:\\SOFTWARE\\WOW6432Node\\GOG.com\\Games\\*' -ErrorAction SilentlyContinue)){ $loc=[string]$k.path; if($k.exe -and $k.gameName -and $loc -and -not (known $loc)){ addG $k.gameName ([string]$k.exe) 'GOG' $null } } } catch {}
$U=@('HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*')
foreach($k in @(Get-ItemProperty -Path $U -ErrorAction SilentlyContinue)){ try {
  $n=[string]$k.DisplayName; $loc=([string]$k.InstallLocation).Trim().Trim([char]34).TrimEnd('\\'); $pub=[string]$k.Publisher; $id=[string]$k.PSChildName; $us=[string]$k.UninstallString
  if(-not $n -or -not $loc -or $id -match '^Steam App'){ continue }
  $st=$null
  if($id -match '^Uplay Install' -or $us -match 'upc.exe|Ubisoft Game Launcher'){ $st='Ubisoft' }
  elseif($id -match '_is1$' -and $pub -match '^GOG'){ $st='GOG' }
  elseif($us -match 'Battle.net' -or $pub -match '^Blizzard'){ $st='Battle.net' }
  elseif($us -match 'EAInstaller|EA Desktop|Origin' -or $pub -match '^Electronic Arts'){ $st='EA' }
  if(-not $st){ continue }
  if($n -match '^(EA app|EA|Origin|Battle.net|Ubisoft Connect|Uplay|GOG GALAXY)$|Redistributable|Runtime|DirectX|Anti-?Cheat|Helper|Overlay'){ continue }
  if(-not (Test-Path -LiteralPath $loc) -or (known $loc)){ continue }
  $e=$null; $di=([string]$k.DisplayIcon).Split(',')[0].Trim().Trim([char]34); $q=@(exes $loc)
  if($q.Count){ $e=$q[0].FullName; if($q.FullName -contains $di){ $e=$di } } elseif($di -match '[.]exe$' -and (Split-Path $di -Leaf) -notmatch $skip -and (Test-Path -LiteralPath $di) -and $di.ToLower().StartsWith($loc.ToLower())){ $e=$di }
  $uri=$null; if($st -eq 'Ubisoft' -and $id -match '^Uplay Install (\d+)$'){ $uri='uplay://launch/'+$matches[1]+'/0' }
  addG $n $e $st $null $uri (also $q $e)
} catch {} }
foreach($dr in [IO.DriveInfo]::GetDrives()){ try {
  if($dr.DriveType -ne 'Fixed' -or -not $dr.IsReady){ continue }
  $rt=$dr.RootDirectory.FullName; $roots=@(Join-Path $rt 'XboxGames'); $gr=Join-Path $rt '.GamingRoot'
  if(Test-Path -LiteralPath $gr){ $by=[IO.File]::ReadAllBytes($gr); if($by.Length -gt 8){ foreach($q in [Text.Encoding]::Unicode.GetString($by,8,$by.Length-8).Split([char]0)){ if($q){ $roots+=(Join-Path $rt $q) } } } }
  foreach($r in ($roots | Select-Object -Unique)){ if(-not (Test-Path -LiteralPath $r)){ continue }
    foreach($d in Get-ChildItem -LiteralPath $r -Directory -ErrorAction SilentlyContinue){ try {
      $cf=Join-Path $d.FullName 'Content\\MicrosoftGame.config'; if(-not (Test-Path -LiteralPath $cf)){ continue }
      $x=[xml](Get-Content -LiteralPath $cf -Raw -Encoding UTF8); $ex=@($x.Game.ExecutableList.Executable)[0]; if(-not $ex -or ($x.Game.Identity -and $x.Game.Identity.GetAttribute('Name') -eq 'Microsoft.4297127D64EC6')){ continue } # lanceur de Minecraft : traité plus bas
      $e=Join-Path $d.FullName ('Content\\'+$ex.GetAttribute('Name')); if(known (Split-Path $e)){ continue }
      $nm=[string]$x.Game.ShellVisuals.DefaultDisplayName; if(-not $nm -or $nm -match '^ms-resource'){ $nm=$d.Name }
      $app=$null; $idn=$null; if($x.Game.Identity){ $idn=$x.Game.Identity.GetAttribute('Name') }; $aid=$ex.GetAttribute('Id')
      if($idn -and $aid){ $pk=Get-AppxPackage -Name $idn -ErrorAction SilentlyContinue | Select-Object -First 1; if($pk){ $app=$pk.PackageFamilyName+'!'+$aid } }
      addG $nm $e 'Xbox' $app $null @($x.Game.ExecutableList.Executable | ForEach-Object { Split-Path $_.GetAttribute('Name') -Leaf } | Where-Object { $_ -ne (Split-Path $e -Leaf) } | Select-Object -Unique -First 4)
    } catch {} } }
} catch {} }
# Riot Games : fiches du client Riot. Le jeu est toujours lancé par le client, jamais directement (anti-triche). hold : client ouvert = partie encore possible
try {
  $rj=Join-Path $env:ProgramData 'Riot Games\\RiotClientInstalls.json'; $rc=$null
  if(Test-Path -LiteralPath $rj){ $j=Get-Content -LiteralPath $rj -Raw -Encoding UTF8 | ConvertFrom-Json; $rc=@(@($j.rc_default,$j.rc_live) | Where-Object { $_ } | ForEach-Object { ([string]$_).Replace('/','\\') } | Where-Object { Test-Path -LiteralPath $_ })[0] }
  $rg=@{valorant=@('VALORANT','ShooterGame\\Binaries\\Win64\\VALORANT-Win64-Shipping.exe',$null); league_of_legends=@('League of Legends','Game\\League of Legends.exe','LeagueClient.exe'); bacon=@('Legends of Runeterra','LoR.exe',$null); lion=@('2XKO','Lion\\Binaries\\Win64\\Lion-Win64-Shipping.exe',$null)}
  foreach($d in @(Get-ChildItem -LiteralPath (Join-Path $env:ProgramData 'Riot Games\\Metadata') -Directory -ErrorAction SilentlyContinue)){
    if($d.Name -notmatch '^([a-z_]+)[.](live|pbe)$'){ continue }; $id=$matches[1]; $pl=$matches[2]; $t=$rg[$id]; if(-not $t){ continue }
    $f=@(Get-ChildItem -LiteralPath $d.FullName -Filter '*.product_settings.yaml' -File)[0]; if(-not $f){ continue }
    $m=[regex]::Match((Get-Content -LiteralPath $f.FullName -Raw -Encoding UTF8),'product_install_full_path:[ \\t]*([^\\r\\n]+)'); if(-not $m.Success){ continue }
    $x=[IO.Path]::Combine($m.Groups[1].Value.Trim().Trim([char]34).Trim([char]39).Replace('/','\\').TrimEnd('\\'),$t[1])
    if(Test-Path -LiteralPath $x){ [void]$G.Add(@{name=($t[0]+$(if($pl -eq 'pbe'){ ' (PBE)' })); exe=$x; store='Riot'; run=$rc; arg=('--launch-product='+$id+' --launch-patchline='+$pl); hold=$t[2]}) }
  }
} catch {}
# Rockstar Games : dossiers notés dans le registre. Le petit programme Play... passe par le lanceur Rockstar, le vrai jeu est le plus gros
try {
  $rk=@(); foreach($k in @(Get-ItemProperty -Path 'HKLM:\\SOFTWARE\\WOW6432Node\\Rockstar Games\\*','HKLM:\\SOFTWARE\\Rockstar Games\\*' -ErrorAction SilentlyContinue)){ $rk+=@{n=[string]$k.PSChildName; l=[string]$k.InstallFolder} }
  foreach($k in @(Get-ItemProperty -Path $U -ErrorAction SilentlyContinue)){ if([string]$k.UninstallString -match 'Rockstar Games.+Launcher[.]exe'){ $rk+=@{n=[string]$k.DisplayName; l=[string]$k.InstallLocation} } }
  foreach($r in $rk){ $loc=([string]$r.l).Trim().Trim([char]34).TrimEnd('\\'); if(-not $r.n -or -not $loc -or $r.n -match 'Launcher|Social Club' -or -not (Test-Path -LiteralPath $loc) -or (known $loc)){ continue }
    $q=@(exes $loc); if(-not $q.Count){ continue }
    $pg=@(Get-ChildItem -LiteralPath $loc -Filter 'Play*.exe' -File | Where-Object { $_.Name -cmatch '^Play[A-Z0-9]{3,8}[.]exe$' -and $_.FullName -ne $q[0].FullName })[0]
    if($pg){ [void]$G.Add(@{name=$r.n; exe=$pg.FullName; store='Rockstar'; alt=@($q[0].Name); real=$q[0].FullName; also=@(also $q $q[0].FullName)}) } else { addG $r.n $q[0].FullName 'Rockstar' $null $null (also $q $q[0].FullName) } }
} catch {}
# HoYoverse : HoYoPlay note chaque jeu dans le registre, sous un numéro de version qui change
try {
  $hn=@{hk4e='Genshin Impact'; hkrpg='Honkai: Star Rail'; nap='Zenless Zone Zero'; bh3='Honkai Impact 3rd'}
  foreach($k in @(Get-ItemProperty -Path 'HKCU:\\Software\\Cognosphere\\HYP\\*\\*','HKCU:\\Software\\miHoYo\\HYP\\*\\*' -ErrorAction SilentlyContinue)){
    $loc=([string]$k.GameInstallPath).Trim().Replace('/','\\').TrimEnd('\\'); if(-not $loc -or -not (Test-Path -LiteralPath $loc) -or (known $loc)){ continue }
    $q=@(exes $loc); if(-not $q.Count){ continue }; $n=$hn[([string]$k.PSChildName).Split('_')[0]]; if(-not $n){ $n=$q[0].BaseName }
    addG $n $q[0].FullName 'HoYoverse' $null $null (also $q $q[0].FullName) }
} catch {}
# Roblox : dossier différent à chaque mise à jour, celui de l adresse roblox-player fait foi (un autre lanceur peut s y être inscrit : il est gardé pour Jouer)
$pf=[Environment]::GetFolderPath('ProgramFilesX86')
try {
  $rb=$null; $rl=$null; $vd=@()
  foreach($c in @('HKCU:\\Software\\Classes\\roblox-player\\shell\\open\\command','HKLM:\\SOFTWARE\\Classes\\roblox-player\\shell\\open\\command')){
    $m=[regex]::Match([string](Get-ItemProperty -LiteralPath $c -ErrorAction SilentlyContinue).'(default)','^\\x22?(.+?[.]exe)'); if(-not $m.Success){ continue }
    $x=$m.Groups[1].Value; if($rb -or $rl -or -not (Test-Path -LiteralPath $x)){ continue }
    if((Split-Path $x -Leaf) -eq 'RobloxPlayerBeta.exe'){ $rb=$x } else { $rl=$x; $vd+=(Join-Path (Split-Path $x) 'Versions') } }
  $vd+=(Join-Path $env:LOCALAPPDATA 'Roblox\\Versions'); $vd+=(Join-Path $pf 'Roblox\\Versions')
  if(-not $rb){ foreach($v in $vd){ if($rb -or -not (Test-Path -LiteralPath $v)){ continue }; $rb=@(Get-ChildItem -LiteralPath $v -Directory | ForEach-Object { Join-Path $_.FullName 'RobloxPlayerBeta.exe' } | Where-Object { Test-Path -LiteralPath $_ } | Get-Item | Sort-Object LastWriteTime -Descending | ForEach-Object { $_.FullName })[0] } }
  if($rb){ [void]$G.Add(@{name='Roblox'; exe=$rb; store='Roblox'; run=$rl}) }
} catch {}
# Minecraft : édition Java (programme javaw.exe fourni par le lanceur officiel, lancé par lui) et ancienne édition Windows (la nouvelle est trouvée avec les jeux Xbox)
function appId($k){ $x=@((Get-AppxPackageManifest $k).Package.Applications.Application)[0]; if($x){ $k.PackageFamilyName+'!'+$x.Id } }
try {
  $mr=@((Join-Path $env:LOCALAPPDATA 'Packages\\Microsoft.4297127D64EC6_8wekyb3d8bbwe\\LocalCache\\Local\\runtime'),(Join-Path $env:APPDATA '.minecraft\\runtime'),(Join-Path $pf 'Minecraft Launcher\\runtime'))
  $jw=@($mr | Where-Object { Test-Path -LiteralPath $_ } | ForEach-Object { Get-ChildItem -LiteralPath $_ -Filter javaw.exe -Recurse -Depth 6 -File } | Sort-Object LastWriteTime -Descending)[0]
  if($jw){ $ml=Join-Path $pf 'Minecraft Launcher\\MinecraftLauncher.exe'; $app=$null; if(-not (Test-Path -LiteralPath $ml)){ $ml=$null; $pk=Get-AppxPackage -Name 'Microsoft.4297127D64EC6' -ErrorAction SilentlyContinue | Select-Object -First 1; if($pk){ $app=appId $pk } }
    [void]$G.Add(@{name='Minecraft: Java Edition'; exe=$jw.FullName; store='Minecraft'; app=$app; run=$ml}) }
  if((Test-Path -LiteralPath (Join-Path $env:LOCALAPPDATA 'Packages\\Microsoft.MinecraftUWP_8wekyb3d8bbwe')) -and -not @($G | Where-Object { [string]$_.exe -match 'Minecraft[.]Windows[.]exe$' }).Count){ $pk=Get-AppxPackage -Name 'Microsoft.MinecraftUWP' -ErrorAction SilentlyContinue | Select-Object -First 1; if($pk){ addG 'Minecraft for Windows' (Join-Path $pk.InstallLocation 'Minecraft.Windows.exe') 'Xbox' (appId $pk) } }
} catch {}
# Jeux ajoutés par l utilisateur : fichier toujours là, et vrai programme si c est la racine d un jeu Unreal (dossier Engine à côté)
if($P){ foreach($c in @($P.custom)){ if(-not $c){ continue }; $o=@{exe=[string]$c; custom=$true; gone=(-not (Test-Path -LiteralPath $c)); alt=@()}
  if(-not $o.gone){ $r=Split-Path $c; if(Test-Path -LiteralPath (Join-Path $r 'Engine')){ $sh=@(shipOf $r $r); if($sh.Count -and $sh[0].FullName -ne $c){ $o.alt=@($sh | ForEach-Object { $_.Name } | Select-Object -Unique); $o.real=$sh[0].FullName } } }
  [void]$G.Add($o) } }
J @($G)`,
  // Programme qui ne suffit pas à reconnaître un jeu par son nom (Java, Roblox resté près de l'horloge) : emplacement et fenêtre de chaque exemplaire ouvert
  procWin: 'J @(Get-Process -Name $P.n -ErrorAction SilentlyContinue | ForEach-Object { @{id=$_.Id; path=[string]$_.Path; win=($_.MainWindowHandle -ne 0)} })',
  exeInfo: '$v=(Get-Item -LiteralPath $P.exe).VersionInfo; J @{desc=[string]$v.FileDescription; prod=[string]$v.ProductName; none=(-not (Test-Path -LiteralPath $P.exe))}',

  /* Rapport de partie : utilisation 3D de la carte graphique la plus chargée et sa mémoire vidéo (lecture seule, toutes les 15 s). */
  gpuLite: `$u=@{}; foreach($x in Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine){ if($x.Name -match 'luid_(0x[0-9A-Fa-f]+_0x[0-9A-Fa-f]+).*engtype_3D$'){ $k=$matches[1]; $u[$k]=[int]$u[$k]+[int]$x.UtilizationPercentage } }
$g=0; foreach($v in $u.Values){ if($v -gt $g){ $g=$v } }; if($g -gt 100){ $g=100 }
$vu=[int64]0; foreach($x in Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUAdapterMemory){ if([int64]$x.DedicatedUsage -gt $vu){ $vu=[int64]$x.DedicatedUsage } }
if($P -and $P.vn -and -not $gn){ $gn=@(Get-CimInstance Win32_VideoController -Property Name | ForEach-Object { [string]$_.Name }) }
$vt=[int64]0; $vn=''; foreach($x in @(Get-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*')){ $m=[int64]$x.'HardwareInformation.qwMemorySize'; if($m -gt $vt -and (-not $gn -or $gn -contains [string]$x.DriverDesc)){ $vt=$m; $vn=[string]$x.DriverDesc } }
J @{gpu=$g; vu=$vu; vt=$vt; vn=$vn}`,
  /* Fichier d'échange : lecture, gestion automatique par Windows, retour aux réglages sauvegardés ($P.auto, $P.set). */
  pfGet: `$cs=Get-CimInstance Win32_ComputerSystem
J @{auto=[bool]$cs.AutomaticManagedPagefile; set=@(Get-CimInstance Win32_PageFileSetting | ForEach-Object { @{n=[string]$_.Name; i=[int]$_.InitialSize; m=[int]$_.MaximumSize} }); use=@(Get-CimInstance Win32_PageFileUsage | ForEach-Object { @{n=[string]$_.Name; a=[int]$_.AllocatedBaseSize} })}`,
  pfAuto: `Set-CimInstance -InputObject (Get-CimInstance Win32_ComputerSystem) -Property @{AutomaticManagedPagefile=$true}
J @{ok=[bool](Get-CimInstance Win32_ComputerSystem).AutomaticManagedPagefile}`,
  pfRestore: `Set-CimInstance -InputObject (Get-CimInstance Win32_ComputerSystem) -Property @{AutomaticManagedPagefile=$false}
Get-CimInstance Win32_PageFileSetting | Remove-CimInstance
foreach($x in @($P.set)){ if($x.n){ New-CimInstance -ClassName Win32_PageFileSetting -Property @{Name=[string]$x.n} | Out-Null; $e=Get-CimInstance Win32_PageFileSetting | Where-Object { $_.Name -eq [string]$x.n }; if($e){ Set-CimInstance -InputObject $e -Property @{InitialSize=[uint32]$x.i; MaximumSize=[uint32]$x.m} } } }
if($P.auto){ Set-CimInstance -InputObject (Get-CimInstance Win32_ComputerSystem) -Property @{AutomaticManagedPagefile=$true} }
J @{ok=$true; auto=[bool](Get-CimInstance Win32_ComputerSystem).AutomaticManagedPagefile}`,
  dnsGet: NICS + `; J @(nics | ForEach-Object { $k='HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces\\'+$_.InterfaceGuid; @{idx=$_.ifIndex; name=[string]$_.Name; static=[string](Get-ItemProperty -LiteralPath $k).NameServer; static6=[string](Get-ItemProperty -LiteralPath $k.Replace('\\Tcpip\\','\\Tcpip6\\')).NameServer} })`,

  dnsSet: NICS + `
try {
  $n=@(nics); if(-not $n.Count -and -not $P.per){ J @{ok=$false; msg='Aucune carte réseau connectée'}; return }
  foreach($a in $n){
    $s4=@($P.servers | Where-Object { $_ }); $s6=@($P.v6 | Where-Object { $_ })
    if($P.per){ $m=@($P.per | Where-Object { $_.name -eq $a.Name -or (-not $_.name -and $_.idx -eq $a.ifIndex) })[0]; if(-not $m){ continue }; $s4=@($m.servers | Where-Object { $_ }); $s6=@($m.v6 | Where-Object { $_ }) }
    elseif($s6.Count -and -not @(Get-NetIPAddress -InterfaceIndex $a.ifIndex -AddressFamily IPv6 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -match '^[23]' }).Count){ $s6=@() }
    Set-DnsClientServerAddress -InterfaceIndex $a.ifIndex -ResetServerAddresses -ErrorAction Stop
    if($s4.Count){ Set-DnsClientServerAddress -InterfaceIndex $a.ifIndex -ServerAddresses $s4 -ErrorAction Stop }
    if($s6.Count){ try { Set-DnsClientServerAddress -InterfaceIndex $a.ifIndex -ServerAddresses $s6 -ErrorAction Stop } catch {} }
  }
  Clear-DnsClientCache; J @{ok=$true}
} catch { J @{ok=$false; msg=$_.Exception.Message} }`,

  tempScan: 'J @{bytes=(tot @(tempL))}',
  tempClean: 'clean @(tempL)',
  shaderScan: 'J @{bytes=(tot @(shaderL))}',
  shaderClean: 'clean @(shaderL)',
  werScan: 'J @{bytes=(tot @(werL))}',
  werClean: 'clean @(werL)',
  pkgScan: 'J @{bytes=(tot @(pkgL))}',
  pkgClean: 'clean @(pkgL)',
  recycleScan: 'J @{bytes=(bin)}',
  recycleClean: '$b=bin; Clear-RecycleBin -Force; $a=bin; J @{ok=$true; freed=[int64][math]::Max(0,$b-$a); left=$a}',
  // old : Windows.old laissé là après les 10 jours où Windows permet de revenir en arrière
  wuScan: "$k=[string](wuHold); $t=[int64]0; if(-not $k){ $t=(tot @(wuL))+(share) }; $o=Get-Item -LiteralPath (Join-Path $env:SystemDrive 'Windows.old') -Force; J @{bytes=$t; hold=$k; old=[bool]($o -and $o.CreationTime -lt (Get-Date).AddDays(-10))}",
  // Le service n'est arrêté que s'il tourne et qu'il y a des restes ; il est relancé seulement s'il tournait (une pause du Boost est respectée)
  wuClean: "$k=[string](wuHold); if($k){ J @{ok=$false; hold=$k} } else { $l=@(wuL); $b=(tot $l)+(share); if($l.Count){ $on=[string](Get-Service -Name wuauserv).Status -eq 'Running'; if($on){ Stop-Service -Name wuauserv -Force }; foreach($x in $l){ drop $x.e }; if($on){ Start-Service -Name wuauserv } }; if((Get-Command Delete-DeliveryOptimizationCache) -and -not @(Get-DeliveryOptimizationStatus | Where-Object { [string]$_.Status -match 'Downloading|Paused' }).Count){ $null=Delete-DeliveryOptimizationCache -Force }; $a=(rest $l)+(share); J @{ok=$true; freed=[int64][math]::Max(0,$b-$a); left=[int64]$a} }",

  restartExplorer: "Stop-Process -Name explorer -Force; Start-Sleep -Milliseconds 1500; if(-not (Get-Process -Name explorer)){ Start-Process explorer.exe }; J @{ok=$true}",
  /* Icônes et miniatures : l'Explorateur tient ces fichiers ouverts, ils ne se suppriment qu'une fois fermé. Windows les recrée. */
  iconsReset: "function ic(){ @(Get-ChildItem -LiteralPath (Join-Path $env:LOCALAPPDATA 'Microsoft\\Windows\\Explorer') -Force | Where-Object { $_.Name -match '^(icon|thumb)cache_.*\\.db$' }) }; $was=(ic).Count; Stop-Process -Name explorer -Force; for($i=0; $i -lt 10; $i++){ ic | Remove-Item -Force; if(-not (ic).Count){ break }; Start-Sleep -Milliseconds 120 }; $left=(ic).Count; Start-Sleep -Milliseconds 1200; if(-not (Get-Process -Name explorer)){ Start-Process explorer.exe }; ie4uinit.exe -show; J @{ok=$true; was=$was; left=$left; msg='Icônes et miniatures recréées par Windows.'}",
  /* Son : le service Audiosrv dépend d'AudioEndpointBuilder, relancés tous les deux */
  audioReset: String.raw`$s=Get-Service -Name Audiosrv; if(-not $s -or [string]$s.StartType -eq 'Disabled'){ J @{ok=$false; msg='Le service audio de Windows est coupé sur ce PC'}; return }
Restart-Service -Name AudioEndpointBuilder -Force; Start-Service -Name Audiosrv
for($i=0; $i -lt 10; $i++){ if([string](Get-Service -Name Audiosrv).Status -eq 'Running'){ break }; Start-Sleep -Milliseconds 300 }
if([string](Get-Service -Name Audiosrv).Status -eq 'Running'){ J @{ok=$true; msg='Service audio relancé.'} } else { J @{ok=$false; msg='Le service audio reste arrêté : redémarrez le PC.'} }`,
  /* Adresse IP : vraie vérification (une adresse reçue de la box), pas seulement « commande lancée » */
  ipRenew: String.raw`$if=@(Get-NetIPInterface -AddressFamily IPv4 -Dhcp Enabled -ConnectionState Connected | Where-Object { $_.InterfaceAlias -notlike 'Loopback*' })
if(-not $if.Count){ J @{ok=$true; msg='Adresse fixe ou aucun réseau branché : rien à renouveler.'}; return }
$o=(ipconfig /release | Out-String); if($o -match '.l.vation|elevation'){ J @{ok=$false; code='ADMIN'}; return }
ipconfig /renew | Out-Null; $ip=@()
for($i=0; $i -lt 12; $i++){ $ip=@(Get-NetIPAddress -AddressFamily IPv4 -PrefixOrigin Dhcp -AddressState Preferred | ForEach-Object { [string]$_.IPAddress }); if($ip.Count){ break }; Start-Sleep -Milliseconds 500 }
if($ip.Count){ J @{ok=$true; msg=('Adresse reçue de la box : '+($ip -join ', '))} } else { J @{ok=$false; msg='Aucune adresse reçue : redémarrez la box, puis le PC.'} }`,
  /* Dernier point de restauration (administrateur) */
  // Date de la dernière mise à jour de Windows installée (AAAA-MM-JJ), lue seulement quand la version de Windows a changé
  winUpdAt: String.raw`$m=$null; foreach($q in @(Get-CimInstance Win32_QuickFixEngineering)){ $t=$null; if($q.InstalledOn -is [datetime]){ $t=$q.InstalledOn } elseif($q.InstalledOn){ try { $t=[datetime]::Parse([string]$q.InstalledOn,[Globalization.CultureInfo]::InvariantCulture) } catch {} }; if($t -and $t -le (Get-Date) -and (-not $m -or $t -gt $m)){ $m=$t } }; $d=''; if($m){ $d=$m.ToString('yyyy-MM-dd',[Globalization.CultureInfo]::InvariantCulture) }; J @{ok=$true; d=$d}`,
  rpLast: String.raw`$r=@(Get-ComputerRestorePoint | Sort-Object SequenceNumber); $d=$null; if($r.Count){ $d=[int]((Get-Date)-$r[-1].ConvertToDateTime($r[-1].CreationTime)).TotalDays }; J @{ok=$true; n=$r.Count; days=$d}`,
  /* Lecteurs internes et disques externes. Type « non précisé » : NVMe ou vitesse de rotation. Usure et température : administrateur seulement. */
  volumes: String.raw`$Vols=New-Object System.Collections.ArrayList; $sd=$env:SystemDrive.Substring(0,1); $Pds=@(Get-PhysicalDisk); $Rc=@{}
foreach($v in (Get-Volume | Where-Object { $_.DriveLetter -and $_.DriveType -eq 'Fixed' } | Sort-Object DriveLetter)){
  $m=''; $bus=''; $dn=''; $ph=''; $w=$null; $tc=$null; $part=Get-Partition -DriveLetter $v.DriveLetter
  if($part){ $n=[string]$part.DiskNumber; $pd=$Pds | Where-Object { $_.DeviceId -eq $n } | Select-Object -First 1
    if($pd){ $m=[string]$pd.MediaType; $bus=[string]$pd.BusType; $dn=[string]$pd.FriendlyName; $ph=[string]$pd.HealthStatus
      if($m -ne 'SSD' -and $m -ne 'HDD'){ $sp=[int64]$pd.SpindleSpeed; if($bus -eq 'NVMe'){ $m='SSD' } elseif($sp -gt 0 -and $sp -lt 4294967295 -and $bus -ne 'USB'){ $m='HDD' } }
      if(-not $Rc.ContainsKey($n)){ $Rc[$n]=$pd | Get-StorageReliabilityCounter }
      $r=$Rc[$n]; if($r){ $w=$r.Wear; $tc=$r.Temperature } } }
  [void]$Vols.Add(@{l=[string]$v.DriveLetter; label=[string]$v.FileSystemLabel; fs=[string]$v.FileSystem; size=[int64]$v.Size; free=[int64]$v.SizeRemaining; health=[string]$v.HealthStatus; op=[string]$v.OperationalStatus; media=$m; bus=$bus; disk=$dn; ph=$ph; wear=$w; temp=$tc; sys=([string]$v.DriveLetter -eq $sd)}) }
J @($Vols)`,
  /* Entretien automatique de Windows : tâche d'optimisation des disques, TRIM, Assistant de stockage (lecture seule) */
  volCare: String.raw`$t=$null; $x=Get-ScheduledTask -TaskPath '\Microsoft\Windows\Defrag\' -TaskName 'ScheduledDefrag'; if($x){ $t=([string]$x.State -ne 'Disabled') }
$tr=(Get-ItemProperty -LiteralPath 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem').DisableDeleteNotification
$ss=(Get-ItemProperty -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\StorageSense\Parameters\StoragePolicy').'01'
J @{ok=$true; task=$t; trim=([int]$tr -ne 1); ss=([int]$ss -eq 1)}`,
  /* Indexation Windows : emplacements inclus / exclus (lecture seule) */
  /* Bilan de santé (lecture seule) : disques (fiabilité), plantages, périphériques, système, réseau local. */
  trimOn: String.raw`fsutil behavior set DisableDeleteNotify 0 | Out-Null; $n=@{TaskPath='\Microsoft\Windows\Defrag\'; TaskName='ScheduledDefrag'}
if(Get-ScheduledTask @n){ Enable-ScheduledTask @n | Out-Null }; $x=Get-ScheduledTask @n
if($x -and [string]$x.State -eq 'Disabled'){ J @{ok=$false; msg='Windows a refusé la réactivation'} } else { J @{ok=$true; msg='Entretien automatique des disques réactivé'} }`,
  hlDisks: String.raw`$Out=New-Object System.Collections.ArrayList
foreach($d in @(Get-PhysicalDisk | Where-Object { [string]$_.BusType -notlike '*Virtual*' })){ $rc=$d | Get-StorageReliabilityCounter
  [void]$Out.Add(@{n=[string]$d.FriendlyName; m=[string]$d.MediaType; h=[string]$d.HealthStatus; wear=$(if($rc){$rc.Wear}else{$null}); temp=$(if($rc){$rc.Temperature}else{$null}); tmax=$(if($rc){$rc.TemperatureMax}else{$null}); rerr=$(if($rc){$rc.ReadErrorsUncorrected}else{$null})}) }
J @{ok=$true; list=@($Out)}`,
  hlEvents: String.raw`$t0=(Get-Date).AddDays(-30)
$bsod=@(Get-WinEvent -FilterHashtable @{LogName='System'; Id=1001; ProviderName='Microsoft-Windows-WER-SystemErrorReporting'; StartTime=$t0}).Count
$pw=@(Get-WinEvent -FilterHashtable @{LogName='System'; Id=41; ProviderName='Microsoft-Windows-Kernel-Power'; StartTime=$t0}).Count
J @{ok=$true; bsod=[int]$bsod; power=[int]$pw}`,
  hlSys: String.raw`$pnp=@(Get-CimInstance Win32_PnPEntity | Where-Object { $_.ConfigManagerErrorCode -and @(21,22,45,47) -notcontains [int]$_.ConfigManagerErrorCode } | ForEach-Object { @{n=[string]$_.Name; c=[int]$_.ConfigManagerErrorCode} })
$rb=(Test-Path -LiteralPath 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\WindowsUpdate\Auto Update\RebootRequired') -or (Test-Path -LiteralPath 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\RebootPending')
$mp=Get-MpComputerStatus; $av=$null
if($mp){ $av=@{mode=[string]$mp.AMRunningMode; rt=[bool]$mp.RealTimeProtectionEnabled; age=[int]$mp.AntivirusSignatureAge} }
$adm=([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
$rp=$null
if($adm){ $pts=@(Get-ComputerRestorePoint | Sort-Object SequenceNumber); $lastp=$null; if($pts.Count){ $lastp=[int]((Get-Date)-$pts[-1].ConvertToDateTime($pts[-1].CreationTime)).TotalDays }; $rp=@{n=$pts.Count; days=$lastp} }
$bd=Get-CimInstance -Namespace root/wmi -ClassName BatteryStaticData | Select-Object -First 1
$bf=Get-CimInstance -Namespace root/wmi -ClassName BatteryFullChargedCapacity | Select-Object -First 1
$bat=$null; if($bd -and $bf -and $bd.DesignedCapacity){ $bat=@{design=[int64]$bd.DesignedCapacity; full=[int64]$bf.FullChargedCapacity} }
$tr=(Get-ItemProperty -LiteralPath 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem').DisableDeleteNotification
$sdf=Get-ScheduledTask -TaskPath '\Microsoft\Windows\Defrag\' -TaskName 'ScheduledDefrag'
J @{ok=$true; pnp=$pnp; reboot=[bool]$rb; av=$av; rp=$rp; bat=$bat; trimOff=([int]$tr -eq 1); careOff=([bool]$sdf -and [string]$sdf.State -eq 'Disabled'); admin=[bool]$adm}`,
  /* Connexion : cartes actives, Wi-Fi (signal, bande, norme ; jamais le nom du réseau), 20 pings de la box (aucun si elle n'y répond pas), trafic pendant ce temps. Rien ne sort du réseau local. */
  hlNet: String.raw`function phy($i){ $c=Get-NetAdapter -InterfaceIndex $i; $c -and ($c.HardwareInterface -or [string]$c.InterfaceDescription -match 'Hyper-V|VMware|VirtualBox|Multiplexor|Bridge') }
$Ad=New-Object System.Collections.ArrayList
foreach($a in Get-NetAdapter -Physical | Where-Object { $_.Status -eq 'Up' }){ $w=[bool](([string]$a.PhysicalMediaType + ' ' + [string]$a.InterfaceDescription) -match '802\.11|Wireless|Wi-Fi|WLAN'); $sd=$null
  if(-not $w){ $sd=Get-NetAdapterAdvancedProperty -Name ([WildcardPattern]::Escape([string]$a.Name)) | Where-Object { [string]$_.RegistryKeyword -eq '*SpeedDuplex' } | Select-Object -First 1 }
  $sv=$null; $sl=@(); if($sd){ $sv=[string]@($sd.RegistryValue)[0]; $sl=@($sd.ValidDisplayValues) }
  [void]$Ad.Add(@{n=[string]$a.InterfaceDescription; id=[string]$a.InterfaceGuid; ix=[int]$a.ifIndex; sp=[int64]$a.ReceiveLinkSpeed; wifi=$w; sd=$sv; sm=$sl}) }
$sig=$null; $band=$null; $rad=$null; $chn=0; $bars=$null
if(@($Ad | Where-Object { $_.wifi }).Count){
  foreach($ln in (netsh wlan show interfaces)){ if($ln -match '^\s*Signal\s*:\s*(\d+)\s*%'){ $sig=[int]$Matches[1] } elseif($ln -match ':\s*802\.11(\w+)\s*$'){ $rad=$Matches[1] } elseif($ln -match ':\s*(2[.,]4|5|6)\s*GHz\s*$'){ $band=$Matches[1].Replace(',','.') } elseif($ln -match '^\s*(Canal|Channel|Kanal)\s*:\s*(\d+)\s*$'){ $chn=[int]$Matches[2] } }
  if(-not $band -and $chn){ $band=$(if($chn -le 14){ '2.4' } else { '5' }) }
  if($null -eq $sig){ try { $pf=[Windows.Networking.Connectivity.NetworkInformation,Windows.Networking.Connectivity,ContentType=WindowsRuntime]::GetInternetConnectionProfile(); if($pf -and $pf.IsWlanConnectionProfile){ $bars=[int]$pf.GetSignalBars() } } catch {} }
}
$rts=@(Get-CimInstance Win32_IP4RouteTable -Filter 'Destination=''0.0.0.0''' | Sort-Object Metric1); $rt=$null; $vpn=$false
foreach($q in $rts){ if(phy $q.InterfaceIndex){ if(-not $rt -and [string]$q.Mask -eq '0.0.0.0'){ $rt=$q } } elseif(Get-NetAdapter -InterfaceIndex $q.InterfaceIndex){ $vpn=$true } }
$ix=0; $ni=$null; $s0=$null; if($rt){ $ix=[int]$rt.InterfaceIndex; $ni=@([Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() | Where-Object { try { $_.GetIPProperties().GetIPv4Properties().Index -eq $ix } catch { $false } })[0] }
if($ni){ $s0=$ni.GetIPStatistics() }; $sw=[Diagnostics.Stopwatch]::StartNew()
$pg=$null; try {
if($rt -and ([string]$rt.NextHop) -match '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)'){ $png=New-Object System.Net.NetworkInformation.Ping; $ok=0; $t=@()
for($i=0;$i -lt 20;$i++){ try { $r=$png.Send([string]$rt.NextHop,1000,[byte[]]::new(32)); if($r.Status -eq 'Success'){ $ok++; $t+=[int]$r.RoundtripTime } } catch {}; if($i -eq 3 -and $ok -eq 0){ break }; Start-Sleep -Milliseconds 100 }
if($ok){ $pg=@{n=20; ok=$ok; t=$t} } } } catch {}
$rx=$null; $tx=$null; if($s0){ if($sw.Elapsed.TotalSeconds -lt 1){ Start-Sleep -Milliseconds 1200 }; $s1=$ni.GetIPStatistics(); $se=$sw.Elapsed.TotalSeconds; $rx=[int64][math]::Max(0,8*($s1.BytesReceived-$s0.BytesReceived)/$se); $tx=[int64][math]::Max(0,8*($s1.BytesSent-$s0.BytesSent)/$se) }
$tcp=[string](Get-NetTCPSetting -SettingName Internet | Select-Object -First 1).AutoTuningLevelLocal
J @{ok=$true; list=@($Ad); signal=$sig; bars=$bars; band=$band; radio=$rad; pg=$pg; ix=$ix; vpn=$vpn; rx=$rx; tx=$tx; tcp=$tcp}`,
  /* Réglages avancés du pilote réseau utiles ici (mêmes valeurs que le Gestionnaire de périphériques). Lecture seule. */
  nicGet: String.raw`$l=New-Object System.Collections.ArrayList
foreach($a in @(Get-NetAdapter -Physical | Where-Object { [string]$_.Status -notmatch 'Disabled|Not Present' })){
  $w=[bool](([string]$a.PhysicalMediaType + ' ' + [string]$a.InterfaceDescription) -match '802\.11|Wireless|Wi-Fi|WLAN')
  $re=$(if($w){ '^(MIMOPowerSaveMode|uAPSDSupport|IbssTxPower|RoamingPreferredBandType|Prefer(red)?Band|RoamAggressiveness|RegROAMSensitiveLevel)$' } else { '^(\*EEE|EEELinkAdvertisement|AdvancedEEE|EnableGreenEthernet|AutoDisableGigabit|PowerSavingMode|ULPMode|SipsEnabled)$' })
  $pr=@(Get-NetAdapterAdvancedProperty -Name ([WildcardPattern]::Escape([string]$a.Name)) | Where-Object { $_.RegistryKeyword -match $re -or ($w -and [string]$_.DisplayName -match 'Preferred Band|Bande pr|Roaming|itin.rance|Transmi\w* Power|Tx Power|Puissance d') } | ForEach-Object { @{k=[string]$_.RegistryKeyword; d=[string]$_.DisplayName; v=[string]@($_.RegistryValue)[0]; vv=@($_.ValidRegistryValues); vd=@($_.ValidDisplayValues); df=[string]$_.DefaultRegistryValue} })
  [void]$l.Add(@{id=[string]$a.InterfaceGuid; n=[string]$a.InterfaceDescription; wifi=$w; up=([string]$a.Status -eq 'Up'); props=$pr}) }
J @{ok=$true; list=@($l)}`,
  /* Écriture sans redémarrer la carte (nicRestart le fait une seule fois, après tous les réglages), puis relecture. */
  nicSet: String.raw`$bad=@(); $msg=''; foreach($x in @($P.set)){ $a=Get-NetAdapter -Physical | Where-Object { [string]$_.InterfaceGuid -eq [string]$x.id } | Select-Object -First 1; if(-not $a){ continue }
  $nm=[WildcardPattern]::Escape([string]$a.Name); $q=Get-NetAdapterAdvancedProperty -Name $nm | Where-Object { [string]$_.RegistryKeyword -eq [string]$x.k } | Select-Object -First 1
  if($q){ try { $q | Set-NetAdapterAdvancedProperty -RegistryValue ([string]$x.v) -NoRestart -ErrorAction Stop } catch { $msg=$_.Exception.Message } }
  $q=Get-NetAdapterAdvancedProperty -Name $nm | Where-Object { [string]$_.RegistryKeyword -eq [string]$x.k } | Select-Object -First 1; if(-not $q -or [string]@($q.RegistryValue)[0] -ne [string]$x.v){ $bad+=[string]$x.k } }
J @{ok=($bad.Count -eq 0); bad=$bad; msg=$(if($msg){ $msg } else { 'La carte réseau a refusé le réglage' })}`,
  /* La connexion se coupe quelques secondes ; attendue jusqu'à 25 s. Une carte débranchée n'est pas redémarrée (réglage lu au prochain branchement). */
  /* Adresse attendue seulement si la carte en avait une : sous un commutateur Hyper-V, c'est la carte virtuelle qui la porte. */
  nicRestart: String.raw`$V4={ param($i) @(Get-NetIPAddress -InterfaceIndex $i -AddressFamily IPv4 | Where-Object { [string]$_.AddressState -eq 'Preferred' -and $_.IPAddress -notlike '169.254.*' }).Count }
$ids=@(); $had=@{}; foreach($x in @($P.ids)){ $a=Get-NetAdapter -Physical | Where-Object { [string]$_.InterfaceGuid -eq [string]$x -and [string]$_.Status -eq 'Up' } | Select-Object -First 1; if($a){ $ids+=$a.ifIndex; $had[[string]$a.ifIndex]=[bool](& $V4 $a.ifIndex); $a | Restart-NetAdapter -Confirm:$false } }
$up=$false; for($i=0;$i -lt 50 -and -not $up;$i++){ Start-Sleep -Milliseconds 500; $up=$true; foreach($x in $ids){ if([string](Get-NetAdapter -InterfaceIndex $x).Status -ne 'Up' -or ($had[[string]$x] -and -not (& $V4 $x))){ $up=$false } } }
J @{ok=$true; n=$ids.Count; up=$up}`,
  tcpNormal: String.raw`foreach($x in @(Get-NetTCPSetting | Where-Object { [string]$_.AutoTuningLevelLocal -match 'Disabled|Restricted' })){ try { Set-NetTCPSetting -SettingName $x.SettingName -AutoTuningLevelLocal Normal -ErrorAction Stop } catch { $msg=$_.Exception.Message } }
$tl=[string](Get-NetTCPSetting -SettingName Internet | Select-Object -First 1).AutoTuningLevelLocal
if($tl -match 'Disabled|Restricted'){ J @{ok=$false; msg=$(if($msg){ $msg } else { 'Windows a refusé le réglage' })} } else { J @{ok=$true} }`,
  spdAuto: String.raw`$n=0; $msg=''; foreach($a in @(Get-NetAdapter -Physical | Where-Object { [string]$_.Status -eq 'Up' })){ $q=Get-NetAdapterAdvancedProperty -Name ([WildcardPattern]::Escape([string]$a.Name)) | Where-Object { [string]$_.RegistryKeyword -eq '*SpeedDuplex' -and [string]@($_.RegistryValue)[0] -ne '0' } | Select-Object -First 1; if($q){ try { $q | Set-NetAdapterAdvancedProperty -RegistryValue '0' -ErrorAction Stop; $n++ } catch { $msg=$_.Exception.Message } } }
if($n -or -not $msg){ Start-Sleep -Seconds 4; J @{ok=$true; n=$n} } else { J @{ok=$false; msg=$msg} }`,
  /* Boost : le trafic du jeu passe avant le reste (étiquette de priorité DSCP 46, lue par le Wi-Fi et par certaines box). Règle en mémoire seulement : elle disparaît aussi au redémarrage du PC. */
  qosOn: String.raw`Get-NetQosPolicy -PolicyStore ActiveStore | Where-Object { [string]$_.Name -like 'ZeroLag jeu*' } | Remove-NetQosPolicy -Confirm:$false
$n=0; $msg=''; foreach($x in @($P.names)){ if($x){ try { New-NetQosPolicy -Name ('ZeroLag jeu '+($n+1)) -PolicyStore ActiveStore -AppPathNameMatchCondition ([string]$x) -NetworkProfile All -DSCPAction 46 -ErrorAction Stop | Out-Null; $n++ } catch { $msg=$_.Exception.Message } } }
J @{ok=($n -gt 0); n=$n; msg=$msg}`,
  qosOff: String.raw`Get-NetQosPolicy -PolicyStore ActiveStore | Where-Object { [string]$_.Name -like 'ZeroLag jeu*' } | Remove-NetQosPolicy -Confirm:$false
J @{ok=$true; left=@(Get-NetQosPolicy -PolicyStore ActiveStore | Where-Object { [string]$_.Name -like 'ZeroLag jeu*' }).Count}`,
  idxState: String.raw`$base='HKLM:\SOFTWARE\Microsoft\Windows Search\CrawlScopeManager\Windows\SystemIndex'
$inc=New-Object System.Collections.ArrayList; $exc=New-Object System.Collections.ArrayList
foreach($k in @('DefaultRules','WorkingSetRules')){ foreach($r in Get-ChildItem -LiteralPath (Join-Path $base $k)){ $pr=Get-ItemProperty -LiteralPath $r.PSPath; $u=[string]$pr.URL
  if($u -like 'file:///*'){ $x=$u.Substring(8); if([int]$pr.Include -eq 1){ [void]$inc.Add($x) } else { [void]$exc.Add($x) } } } }
$s=Get-Service -Name WSearch
J @{ok=($inc.Count -gt 0 -or $s); svc=[string]$s.Status; start=[string]$s.StartType; inc=@($inc); exc=@($exc)}`,
  volTrim: "try { Optimize-Volume -DriveLetter ([string]$P.l) -ReTrim -ErrorAction Stop; J @{ok=$true} } catch { J @{ok=$false; no=[bool]([string]$_.FullyQualifiedErrorId -match '43022'); msg=$_.Exception.Message} }",
  /* force : demandé par l'utilisateur. Windows ignore en silence un 2e point en 24 h : le délai (réglage documenté par Microsoft) est mis à 0 le temps de la création, puis remis comme avant. */
  restorePoint: String.raw`$k='HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\SystemRestore'; $n='SystemRestorePointCreationFrequency'; $old=(Get-ItemProperty -LiteralPath $k).$n
$before=(Get-ComputerRestorePoint | Sort-Object SequenceNumber | Select-Object -Last 1).SequenceNumber
Enable-ComputerRestore -Drive ($env:SystemDrive+'\')
try { if($P.force){ New-ItemProperty -LiteralPath $k -Name $n -Value 0 -PropertyType DWord -Force | Out-Null }; Checkpoint-Computer -Description 'ZeroLag Hub' -RestorePointType MODIFY_SETTINGS -ErrorAction Stop } catch { J @{ok=$false; msg=$_.Exception.Message}; return }
finally { if($P.force){ if($null -eq $old){ Remove-ItemProperty -LiteralPath $k -Name $n } else { New-ItemProperty -LiteralPath $k -Name $n -Value $old -PropertyType DWord -Force | Out-Null } } }
$last=Get-ComputerRestorePoint | Sort-Object SequenceNumber | Select-Object -Last 1
if($last.SequenceNumber -ne $before){ J @{ok=$true; code='CREATED'} } else { J @{ok=$false; code='LIMIT'; last=[string]$last.CreationTime} }`,

  /* Pilotes : périphériques en erreur + pilotes utiles au jeu (lecture seule, locale). */
  drvScan: `
$err=@(Get-CimInstance Win32_PnPEntity -Filter 'ConfigManagerErrorCode<>0' | ForEach-Object { @{n=[string]$_.Name; c=[string]$_.PNPClass; e=[int]$_.ConfigManagerErrorCode} })
$cls=@('DISPLAY','NET','MEDIA','BLUETOOTH','SYSTEM','USB','HIDCLASS')
$drv=@(Get-CimInstance Win32_PnPSignedDriver | Where-Object { $_.DeviceName -and ($cls -contains [string]$_.DeviceClass) } | ForEach-Object { $d=''; if($_.DriverDate -is [datetime]){ $d=$_.DriverDate.ToString('yyyy-MM-dd') }; @{n=[string]$_.DeviceName; c=([string]$_.DeviceClass).ToUpper(); v=[string]$_.DriverVersion; d=$d; p=[string]$_.DriverProviderName} })
J @{err=$err; drv=$drv}`,

  /* Windows Update : état (occupé, redémarrage en attente, stratégies) + pilotes proposés. Recherche en ligne faite par Windows. */
  wuDrivers: `
$si=New-Object -ComObject Microsoft.Update.SystemInfo; $ins=New-Object -ComObject Microsoft.Update.Installer
$rb=[bool]$si.RebootRequired; $busy=[bool]$ins.IsBusy
$pk='HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate'; $pol=Get-ItemProperty -Path $pk; $au=Get-ItemProperty -Path ($pk+'\\AU')
$off=[bool]($pol.ExcludeWUDriversInQualityUpdate -eq 1); $wsus=[bool]($au.UseWUServer -eq 1)
if($busy -or $off){ J @{ok=$true; busy=$busy; reboot=$rb; off=$off; wsus=$wsus; list=@()}; return }
try { $se=(New-Object -ComObject Microsoft.Update.Session).CreateUpdateSearcher(); $se.Online=$true; $r=$se.Search('IsInstalled=0 and Type=''Driver'' and IsHidden=0') } catch { J @{ok=$false; code=('0x{0:X8}' -f $_.Exception.HResult); msg=$_.Exception.Message}; return }
$list=@(foreach($u in $r.Updates){ $d=''; if($u.DriverVerDate -is [datetime]){ $d=$u.DriverVerDate.ToString('yyyy-MM-dd') }; @{id=[string]$u.Identity.UpdateID; t=[string]$u.Title; c=([string]$u.DriverClass).ToUpper(); m=[string]$u.DriverManufacturer; mo=[string]$u.DriverModel; d=$d; sz=[int64]$u.MaxDownloadSize; eula=(-not $u.EulaAccepted); rb=[int]$u.InstallationBehavior.RebootBehavior} })
J @{ok=$true; busy=$false; reboot=$rb; off=$off; wsus=$wsus; list=$list}`,

  /* Installation par Windows Update, un pilote après l'autre (une ligne JSON par étape). Jamais de pilote de carte graphique. */
  wuInstall: `
$ids=@($P.ids); $acc=@($P.eula)
if((New-Object -ComObject Microsoft.Update.Installer).IsBusy){ J @{end=$true; ok=$false; why='busy'}; return }
$ss=New-Object -ComObject Microsoft.Update.Session; $se=$ss.CreateUpdateSearcher(); $se.Online=$true
try { $r=$se.Search('IsInstalled=0 and Type=''Driver'' and IsHidden=0') } catch { J @{end=$true; ok=$false; why='search'; code=('0x{0:X8}' -f $_.Exception.HResult)}; return }
$todo=@(foreach($u in $r.Updates){ if(($ids -contains [string]$u.Identity.UpdateID) -and (([string]$u.DriverClass).ToUpper() -ne 'DISPLAY')){ $u } })
$n=$todo.Count; $i=0; $okn=0; $anyRb=$false
foreach($u in $todo){ $i++; $id=[string]$u.Identity.UpdateID; $t=[string]$u.Title
  if(-not $u.EulaAccepted){ if($acc -contains $id){ $u.AcceptEula() } else { J @{i=$i; n=$n; id=$id; t=$t; phase='done'; ok=$false; why='eula'}; continue } }
  $c=New-Object -ComObject Microsoft.Update.UpdateColl; [void]$c.Add($u)
  J @{i=$i; n=$n; id=$id; t=$t; phase='dl'}
  try { $dl=$ss.CreateUpdateDownloader(); $dl.Updates=$c; $dr=$dl.Download() } catch { J @{i=$i; n=$n; id=$id; t=$t; phase='done'; ok=$false; why='dl'; code=('0x{0:X8}' -f $_.Exception.HResult)}; continue }
  if($dr.ResultCode -ne 2 -and $dr.ResultCode -ne 3){ J @{i=$i; n=$n; id=$id; t=$t; phase='done'; ok=$false; why='dl'; code=('0x{0:X8}' -f $dr.HResult)}; continue }
  J @{i=$i; n=$n; id=$id; t=$t; phase='inst'}
  try { $in=$ss.CreateUpdateInstaller(); $in.Updates=$c; $ir=$in.Install() } catch { J @{i=$i; n=$n; id=$id; t=$t; phase='done'; ok=$false; why='inst'; code=('0x{0:X8}' -f $_.Exception.HResult)}; continue }
  $ok=($ir.ResultCode -eq 2 -or $ir.ResultCode -eq 3); if($ok){ $okn++ }; if($ir.RebootRequired){ $anyRb=$true }
  J @{i=$i; n=$n; id=$id; t=$t; phase='done'; ok=$ok; rb=[bool]$ir.RebootRequired; code=('0x{0:X8}' -f $ir.HResult)}
}
J @{end=$true; ok=$true; n=$n; okn=$okn; reboot=$anyRb}`,

  /* Mesure des FPS sans mode administrateur : copie de PresentMon (signature Intel vérifiée) dans un dossier protégé
   * (Program Files, non modifiable sans droits admin) et tâche planifiée « droits les plus élevés » qui ne démarre jamais seule :
   * seulement quand ZeroLag la lance pendant une partie. Sortie CSV dans le même dossier protégé. */
  fpsTaskInstall: `try {
$src=[string]$P.src; $sig=Get-AuthenticodeSignature -LiteralPath $src
if($sig.Status -ne 'Valid' -or ([string]$sig.SignerCertificate.Subject) -notmatch 'Intel'){ J @{ok=$false; msg='signature Intel invalide'}; return }
$dir=Join-Path $env:ProgramFiles 'ZeroLag Hub FPS'; New-Item -ItemType Directory -Force -Path $dir | Out-Null
$exe=Join-Path $dir 'PresentMon.exe'; Copy-Item -LiteralPath $src -Destination $exe -Force
$out=[string]$P.out; if(-not $out.StartsWith($dir+'\\')){ J @{ok=$false; msg='chemin refusé'}; return }
$q=[char]34
$pm='--output_stdout --no_track_gpu --no_track_input --track_frame_type --no_console_stats --session_name ZeroLagHubTask --stop_existing_session --exclude dwm.exe --timed 21600 --terminate_after_timed'
$cmd=Join-Path $env:SystemRoot 'System32\\cmd.exe'
$a=New-ScheduledTaskAction -Execute $cmd -Argument ('/d /c '+$q+$q+$exe+$q+' '+$pm+' > '+$q+$out+$q+$q)
$a2=New-ScheduledTaskAction -Execute $exe -Argument '--session_name ZeroLagHubTask --terminate_existing_session'
$pr=New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType S4U -RunLevel Highest
$st=New-ScheduledTaskSettingsSet -Priority 2 -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 7) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $P.name -Action $a -Principal $pr -Settings $st -Description 'ZeroLag Hub : mesure des images par seconde (PresentMon, Intel) pendant les parties. Lancée seulement par ZeroLag ; retrait depuis ZeroLag (Jeux › Compteur FPS).' -Force | Out-Null
$a3=New-ScheduledTaskAction -Execute $cmd -Argument ('/d /c '+$q+$q+$exe+$q+' '+$pm.Replace('--track_frame_type','--no_track_display')+' > '+$q+$out+$q+$q)
Register-ScheduledTask -TaskName ($P.name+' - simple') -Action $a3 -Principal $pr -Settings $st -Description 'ZeroLag Hub : même mesure en version simple (utilisée si Windows ne le permet pas).' -Force | Out-Null
Register-ScheduledTask -TaskName ($P.name+' - fin') -Action $a2 -Principal $pr -Settings $st -Description 'ZeroLag Hub : arrête la mesure des images par seconde à la fin de la partie.' -Force | Out-Null
J @{ok=$true}
} catch { J @{ok=$false; msg=$_.Exception.Message} }`,
  fpsTaskRemove: `try {
Unregister-ScheduledTask -TaskName $P.name -Confirm:$false -ErrorAction SilentlyContinue
Unregister-ScheduledTask -TaskName ($P.name+' - simple') -Confirm:$false -ErrorAction SilentlyContinue
Unregister-ScheduledTask -TaskName ($P.name+' - fin') -Confirm:$false -ErrorAction SilentlyContinue
$dir=Join-Path $env:ProgramFiles 'ZeroLag Hub FPS'
$left=@(Get-ScheduledTask -ErrorAction SilentlyContinue | Where-Object { $_.TaskName -like 'ZeroLag Hub - mesure des FPS*' })
if(-not $left.Count -and (Test-Path -LiteralPath $dir)){ Remove-Item -LiteralPath $dir -Recurse -Force -ErrorAction SilentlyContinue }
J @{ok=$true}
} catch { J @{ok=$false; msg=$_.Exception.Message} }`,
  relaunchAdmin: "try { if($P.args){ Start-Process -FilePath $P.exe -ArgumentList $P.args -Verb RunAs -ErrorAction Stop } else { Start-Process -FilePath $P.exe -Verb RunAs -ErrorAction Stop }; J @{ok=$true} } catch { J @{ok=$false; msg=$_.Exception.Message} }"
};

/* Moniteur ouvert : un seul PowerShell qui mesure en continu (au lieu d'un nouveau toutes les 3 s).
   Il s'arrête seul si l'app disparaît ou au bout de 15 min ; l'app l'arrête dès que le moniteur n'est plus affiché. */
const LOOP_HEAD = String.raw`$gw=$null; $gok=$false; $ni=$null; $s0=$null; $t9=$null; $wifi=$false; $png=$null; $pp0=@{}; $tp0=$null; $nc=[Environment]::ProcessorCount; $gex=(([string]$P.game).ToLower() -replace '\.exe$','')
if($P.ping){ try { $rt=Get-CimInstance Win32_IP4RouteTable -Filter 'Destination=''0.0.0.0'' AND Mask=''0.0.0.0''' | Sort-Object Metric1 | Select-Object -First 1
if($rt -and ([string]$rt.NextHop) -match '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)'){ $gw=[string]$rt.NextHop; $png=New-Object System.Net.NetworkInformation.Ping } } catch {}
try { $ix=[int]$rt.InterfaceIndex; $ni=@([Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() | Where-Object { try { $_.GetIPProperties().GetIPv4Properties().Index -eq $ix } catch { $false } })[0]; if($ni){ $s0=$ni.GetIPStatistics(); $t9=[Diagnostics.Stopwatch]::StartNew() } } catch {}
try { $wifi=[bool]@(Get-NetAdapter -Physical -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq 'Up' -and $_.NdisPhysicalMedium -eq 9 }).Count -and -not @(Get-NetAdapter -Physical -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq 'Up' -and $_.NdisPhysicalMedium -eq 14 }).Count } catch {} }`;
/* Applications actives en fond (coupables des saccades) : temps processeur et octets lus/écrits de chaque programme
 * entre deux lectures (15 s), regroupés par nom ; le jeu, ZeroLag et ce PowerShell exclus. Si $P.proc. */
const LOOP_PROC = String.raw`$top=$null; if($P.proc){ $now=Get-Date; $cur=@{}; $agg=@{}
foreach($pr in @(Get-CimInstance Win32_Process -Property ProcessId,Name,KernelModeTime,UserModeTime,ReadTransferCount,WriteTransferCount)){ $id=[int]$pr.ProcessId; $cpu=[double]$pr.KernelModeTime+[double]$pr.UserModeTime; $io=[double]$pr.ReadTransferCount+[double]$pr.WriteTransferCount; $cur[$id]=@($cpu,$io)
  $n=([string]$pr.Name) -replace '\.exe$',''; $k=$n.ToLower()
  if($tp0 -and $id -ne 0 -and $id -ne $PID -and $k -ne $gex -and $k -notlike 'zerolag*' -and @('idle','dwm','audiodg','csrss') -notcontains $k -and $pp0.ContainsKey($id)){ $o=$pp0[$id]; $dc=[math]::Max(0,$cpu-$o[0]); $di=[math]::Max(0,$io-$o[1]); if(-not $agg.ContainsKey($n)){ $agg[$n]=@(0.0,0.0) }; $agg[$n][0]+=$dc; $agg[$n][1]+=$di } }
if($tp0){ $sec=($now-$tp0).TotalSeconds; if($sec -gt 0){ $top=@($agg.GetEnumerator() | ForEach-Object { @{n=[string]$_.Key; c=[math]::Round(100*$_.Value[0]/1e7/$sec/$nc,1); io=[math]::Round($_.Value[1]/1MB/$sec,1)} } | Where-Object { $_.c -ge 1 -or $_.io -ge 2 } | Sort-Object { -($_.c + $_.io) } | Select-Object -First 6) } }
$pp0=$cur; $tp0=$now }`;
const LOOP_EXTRA = String.raw`$lim=$null; try { $lim=[int](Get-CimInstance Win32_PerfFormattedData_Counters_ProcessorInformation -Filter 'Name=''_Total''').PercentPerformanceLimit } catch {}
$pg=$null; if($png){ $ok=0; $t=@(); for($i=0;$i -lt 10;$i++){ try { $r=$png.Send($gw,1000,[byte[]]::new(32)); if($r.Status -eq 'Success'){ $ok++; $t+=[int]$r.RoundtripTime } } catch {}; if($i -eq 3 -and -not $ok -and -not $gok){ $png=$null; break }; Start-Sleep -Milliseconds 200 }; if($ok){ $gok=$true }; if($gok){ $pg=@{n=10; ok=$ok; t=$t; wifi=$wifi} } }
$nw=$null; if($s0){ try { $s1=$ni.GetIPStatistics(); $se=$t9.Elapsed.TotalSeconds; if($se -gt 1){ $nw=@{rx=[math]::Round([math]::Max(0,8*($s1.BytesReceived-$s0.BytesReceived)/1e6/$se),1); tx=[math]::Round([math]::Max(0,8*($s1.BytesSent-$s0.BytesSent)/1e6/$se),1)}; $s0=$s1; $t9.Restart() } } catch {} }`;
/* Lecture directe des compteurs de Windows (.NET), sans passer par WMI. WMI prend deux mesures à 250 ms d'écart pour chaque famille de compteurs :
 * 3 à 6 s par lecture du moniteur, près de 10 s pour la première sur un PC chargé. Ici une lecture complète prend quelques millisecondes et les débits
 * se calculent d'une lecture à la suivante. Noms anglais des compteurs : reconnus par .NET sur tous les Windows. Compteurs illisibles : ancienne lecture. */
const PERF = String.raw`$cat=@{}
function lire($n){ try { if(-not $cat[$n]){ $cat[$n]=New-Object System.Diagnostics.PerformanceCounterCategory $n }; $cat[$n].ReadCategory() } catch { $null } }
$old=@{}; $cur=@{}; $gn=@{}; $gp=@{}; $gm=@{}; $gu=@{}; $gx=0
function calc($k,$y){ $q=$y.Sample; $cur[$k]=$q; if($old.ContainsKey($k)){ [math]::Max(0,[double][System.Diagnostics.CounterSample]::Calculate($old[$k],$q)) } else { 0 } }
function gpu3d { $d=lire 'GPU Engine'; $now=@{}; $script:gu=@{}; $gl=@{}; $script:gx=0; if($d){ $e=$d['Utilization Percentage']; if($e){ foreach($y in $e.Values){ $n=$y.InstanceName; $i=$gn[$n]
if($null -eq $i){ if($n -match '^pid_(\d+)_(luid_[0-9A-Fa-fx]+_[0-9A-Fa-fx]+).*engtype_3D$'){ $i=@([int]$matches[1],$matches[2]) } else { $i=$false }; $gn[$n]=$i }
if($i){ $q=$y.Sample; $now[$n]=$q; $o=$gp[$n]; if($o){ $dt=$q.TimeStamp100nSec-$o.TimeStamp100nSec; $dv=$q.RawValue-$o.RawValue; if($dt -gt 0 -and $dv -gt 0){ $u=100*$dv/$dt; $gu[$i[0]]=[double]$gu[$i[0]]+$u; $gl[$i[1]]=[double]$gl[$i[1]]+$u } } } } } }
$script:gp=$now; foreach($u in $gl.Values){ if($u -gt $gx){ $script:gx=$u } }; $script:gx=[int][math]::Min(100,$gx); if($gn.Count -gt 20000){ $gn.Clear() } }
function vused { $v=[int64]0; $d=lire 'GPU Adapter Memory'; if($d){ $e=$d['Dedicated Usage']; if($e){ foreach($y in $e.Values){ if($y.RawValue -gt $v){ $v=[int64]$y.RawValue } } } }; $v }`;
/* Fin de tour : l'app fermée ou la durée passée arrêtent la mesure ; la pause dure au moins trois fois la lecture (jamais plus d'un quart d'un cœur). */
const turn = (min, ms) => `if(-not (Get-Process -Id $P.pp)){ break }; if(((Get-Date)-$t0).TotalMinutes -gt ${min}){ break }; $el=$sw.ElapsedMilliseconds; Start-Sleep -Milliseconds ([int][math]::Min(5000,[math]::Max(${ms}-$el,3*$el)))`;
const GPU_FAST = PERF + String.raw`
$t0=Get-Date; $sw=[Diagnostics.Stopwatch]::StartNew(); gpu3d; $ok=$gp.Count -gt 0; if($ok){ Start-Sleep -Milliseconds 400 }
while($true){ $sw.Restart()
if($ok){ gpu3d; [Console]::Out.WriteLine((J @{gpu=$gx; vram=(vused)})); [Console]::Out.Flush() } else {
@@SECOURS@@
}
${turn(30, 1000)} }`;
const MON_FAST = PERF + String.raw`
$cores=[Environment]::ProcessorCount; $pn=@{}; $t0=Get-Date; $sw=[Diagnostics.Stopwatch]::StartNew(); $tour=0; $rate=0
while($true){ $sw.Restart(); $cur=@{}; $d=lire 'Process'
if($d -and $d['ID Process'].Count){ $rate=0; gpu3d
$vm=@{}; $m=lire 'GPU Process Memory'; if($m){ $e=$m['Dedicated Usage']; if($e){ foreach($y in $e.Values){ if($y.RawValue -gt 0 -and $y.InstanceName -match '^pid_(\d+)_'){ $k=[int]$matches[1]; $vm[$k]=[int64]$vm[$k]+[int64]$y.RawValue } } } }
$c=lire 'Processor'; $cpu=0; if($c){ $cpu=calc 'cpu' $c['% Processor Time']['_total'] }
$mf=[int64]0; $f=lire 'Memory'; if($f){ foreach($y in $f['Available Bytes'].Values){ $mf=[int64]$y.RawValue } }
$L=New-Object System.Collections.ArrayList; $pid2=$d['ID Process']; $pt=$d['% Processor Time']; $pw=$d['Working Set - Private']
foreach($y in $pid2.Values){ $id=[int]$y.RawValue; if($id -le 0 -or $id -eq $PID){ continue }; $n=$y.InstanceName
$q=$pt[$n].Sample; $k='p'+$id; $cur[$k]=$q; $u=0; $o=$old[$k]; if($o){ $dt=$q.TimeStamp100nSec-$o.TimeStamp100nSec; if($dt -gt 0){ $u=[math]::Max(0,100*($q.RawValue-$o.RawValue)/$dt/$cores) } }
$w=[int64]$pw[$n].RawValue; $v=[int64]$vm[$id]; if($u -lt 0.5 -and $w -lt 20MB -and $v -le 0){ continue }
$b=($n -split '#')[0]; $i=$pn[$id]; if(-not $i -or $i[0] -ne $b){ $x=Get-Process -Id $id; $i=@($b,$(if($x){ [string]$x.ProcessName } else { $b }),$(if($x){ [string]$x.Path } else { '' })); $pn[$id]=$i }
[void]$L.Add(@{i=$id; n=$i[1]; c=[math]::Round([math]::Min(100,$u),1); m=$w; v=$v; g=[int][math]::Min(100,[double]$gu[$id]); p=$i[2]}) }
$Dk=New-Object System.Collections.ArrayList; $h=lire 'LogicalDisk'; if($h){ foreach($y in $h['% Idle Time'].Values){ $n=$y.InstanceName; if($n -match '^[A-Za-z]:$'){ $r=calc ('r'+$n) $h['Disk Read Bytes/sec'][$n]; $w=calc ('w'+$n) $h['Disk Write Bytes/sec'][$n]; $z=calc ('z'+$n) $y; [void]$Dk.Add(@{l=$n.Substring(0,1).ToUpper(); r=[int64]$r; w=[int64]$w; a=[int][math]::Max(0,[math]::Min(100,100-$z))}) } } }
$Nt=New-Object System.Collections.ArrayList; $h=lire 'Network Interface'; if($h){ foreach($y in $h['Current Bandwidth'].Values){ $n=$y.InstanceName; if([int64]$y.RawValue -gt 0 -and $n -notmatch 'isatap|Teredo|Loopback|Pseudo'){ $r=calc ('i'+$n) $h['Bytes Received/sec'][$n]; $w=calc ('o'+$n) $h['Bytes Sent/sec'][$n]; [void]$Nt.Add(@{n=$n; rx=[int64]$r; tx=[int64]$w; bw=[int64]$y.RawValue}) } } }
$old=$cur; if($tour){ [Console]::Out.WriteLine((J @{cpu=[int][math]::Min(100,$cpu); cores=$cores; ramTotal=[int64]$P.rt; ramFree=$mf; vramUsed=(vused); gpu=$gx; procs=$L; disks=@($Dk); net=@($Nt)})); [Console]::Out.Flush() } else { $tour=1; Start-Sleep -Milliseconds ([int][math]::Max(150,450-$sw.ElapsedMilliseconds)); continue }
if($pn.Count -gt 3000){ $pn.Clear() }
} elseif(++$rate -lt 3 -and $tour){ Start-Sleep -Milliseconds 300; continue } else {
@@SECOURS@@
}
${turn(15, 1000)} }`;
{
  const body = S.monitor.replace(/\nJ @\{cpu=(.*)\}$/s, (m, x) => '\n[Console]::Out.WriteLine((J @{cpu=' + x + '})); [Console]::Out.Flush()');
  if (body === S.monitor) throw new Error('monitorLoop : script moniteur inattendu');
  /* Rapport de partie : un seul PowerShell en priorité basse pour toute la partie, une lecture de la carte graphique toutes les 15 s. */
  /* + bridage du processeur (% Performance Limit : 100 = aucune limite) et ping de la box (passerelle à adresse privée
   * seulement, 10 pings de 32 octets toutes les 15 s, si $P.ping ; box qui ne répond jamais au ping : abandonné) : rien ne sort du réseau local. */
  const g = S.gpuLite.replace(/\nJ @\{gpu=(.*)\}$/s, (m, x) => '\n' + LOOP_EXTRA + '\n' + LOOP_PROC + '\n[Console]::Out.WriteLine((J @{lim=$lim; pg=$pg; nw=$nw; top=$top; gpu=' + x + '})); [Console]::Out.Flush()');
  if (g === S.gpuLite) throw new Error('gpuLoop : script inattendu');
  S.gpuLoop = LOOP_HEAD + '\n$t0=Get-Date\nwhile($true){\n' + g + '\nif(-not (Get-Process -Id $P.pp)){ break }; if(((Get-Date)-$t0).TotalHours -gt 6){ break }; Start-Sleep -Seconds 15 }';
  /* Accueil : carte graphique (utilisation 3D + mémoire vidéo) en continu par un seul PowerShell, au lieu d'un nouveau toutes les 4 s. */
  const gq = S.gpuQuick.replace(/\nJ @\{gpu=(.*)\}$/s, (m, x) => '\n[Console]::Out.WriteLine((J @{gpu=' + x + '})); [Console]::Out.Flush()');
  if (gq === S.gpuQuick) throw new Error('gpuQuickLoop : script inattendu');
  S.gpuQuickLoop = GPU_FAST.replace('@@SECOURS@@', () => gq);
  S.monitorLoop = MON_FAST.replace('@@SECOURS@@', () => body);
}

/* Paramètres : JSON en clair dans la variable d'environnement ZL_P du processus PowerShell. */
function build(name, params) {
  if (!S[name]) throw new Error('Script inconnu : ' + name);
  const p = params !== undefined ? '$P=ConvertFrom-Json $env:ZL_P\n' : '';
  return PRE + '\n' + (/^(temp|shader|recycle|wu|wer|pkg)(Scan|Clean)$/.test(name) ? CLEAN + '\n' : '') + p + S[name].trim();
}
const envFor = params => (params !== undefined ? { ZL_P: JSON.stringify(params) } : {});

module.exports = { build, envFor, names: Object.keys(S), PRE, S };
