/* Scripts PowerShell (Windows PowerShell 5.1, présent sur tout Windows 10/11).
 * Règles (vérifiées par tests/ps.test.js) :
 *  - AUCUN guillemet double : le script part en argument de « powershell -Command » (pas de -EncodedCommand,
 *    pas de -ExecutionPolicy Bypass, pas de fichier .ps1 temporaire → rien qui ressemble à un logiciel malveillant).
 *  - paramètres passés en JSON encodé base64 dans $P (jamais concaténés dans le code).
 *  - chaque script écrit UN objet JSON sur la sortie (fonction J).
 */
'use strict';

const PRE = [
  "$ErrorActionPreference='SilentlyContinue'; $ProgressPreference='SilentlyContinue'",
  '[Console]::OutputEncoding=[Text.Encoding]::UTF8',
  'function J($o){ ConvertTo-Json -InputObject $o -Compress -Depth 6 }',
  'function sz($p){ if($p -and (Test-Path -LiteralPath $p)){ [int64](Get-ChildItem -LiteralPath $p -Recurse -Force -File | Measure-Object -Property Length -Sum).Sum } else { [int64]0 } }',
  'function wipe($p){ if($p -and (Test-Path -LiteralPath $p)){ Get-ChildItem -LiteralPath $p -Force | Remove-Item -Recurse -Force } }',
  "function shaderDirs(){ $l=$env:LOCALAPPDATA; @((Join-Path $l 'D3DSCache'),(Join-Path $l 'NVIDIA\\DXCache'),(Join-Path $l 'NVIDIA\\GLCache'),(Join-Path $l 'AMD\\DxCache'),(Join-Path $l 'AMD\\DxcCache'),(Join-Path $l 'AMD\\GLCache'),(Join-Path $l 'AMD\\VkCache'),(Join-Path (Split-Path $l) 'LocalLow\\NVIDIA\\PerDriverVersion\\DXCache')) }",
  "function tempDirs(){ @($env:TEMP,(Join-Path $env:windir 'Temp')) }",
  "function thumbs(){ Get-ChildItem -LiteralPath (Join-Path $env:LOCALAPPDATA 'Microsoft\\Windows\\Explorer') -Filter 'thumbcache_*.db' -Force }",
  "function werDirs(){ $w=Join-Path $env:ProgramData 'Microsoft\\Windows\\WER'; @((Join-Path $w 'ReportArchive'),(Join-Path $w 'ReportQueue'),(Join-Path $w 'Temp'),(Join-Path $env:LOCALAPPDATA 'Microsoft\\Windows\\WER'),(Join-Path $env:LOCALAPPDATA 'CrashDumps'),(Join-Path $env:windir 'Minidump'),(Join-Path $env:windir 'LiveKernelReports'),(Join-Path $env:windir 'MEMORY.DMP')) }",
  "function sumDirs($a){ $t=[int64]0; foreach($d in $a){ $t+=(sz $d) }; $t }"
].join('\n');

const S = {
  isAdmin: 'J ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)',

  sysinfo: `
$cpu=Get-CimInstance Win32_Processor | Select-Object -First 1
$cs=Get-CimInstance Win32_ComputerSystem
$os=Get-CimInstance Win32_OperatingSystem
$gpus=@(Get-CimInstance Win32_VideoController | ForEach-Object { $age=-1; if($_.DriverDate){ $age=[int]((Get-Date)-$_.DriverDate).TotalDays }; @{name=[string]$_.Name; driver=[string]$_.DriverVersion; hz=$_.CurrentRefreshRate; maxHz=$_.MaxRefreshRate; drvAge=$age; w=$_.CurrentHorizontalResolution; h=$_.CurrentVerticalResolution} })
$vram=@(Get-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*' | Where-Object { $_.'HardwareInformation.qwMemorySize' } | ForEach-Object { @{name=[string]$_.DriverDesc; bytes=[int64]$_.'HardwareInformation.qwMemorySize'} })
$disks=@(Get-PhysicalDisk | ForEach-Object { @{name=[string]$_.FriendlyName; media=[string]$_.MediaType; bus=[string]$_.BusType; size=[int64]$_.Size} })
$c=Get-PSDrive ($env:SystemDrive.Substring(0,1))
$mods=@(Get-CimInstance Win32_PhysicalMemory)
$sm=''; try { $dn=(Get-Partition -DriveLetter $env:SystemDrive.Substring(0,1) | Get-Disk).Number; $sm=[string](Get-PhysicalDisk | Where-Object { $_.DeviceId -eq [string]$dn } | Select-Object -First 1).MediaType } catch {}
$vbs=0; try { $dg=Get-CimInstance -Namespace root\\Microsoft\\Windows\\DeviceGuard -ClassName Win32_DeviceGuard; if(@($dg.SecurityServicesRunning) -contains 2){ $vbs=2 } elseif($dg.VirtualizationBasedSecurityStatus -eq 2){ $vbs=1 } } catch {}
$bat=@(Get-CimInstance Win32_Battery)
J @{modules=$mods.Count; ramMhz=[int](($mods | Measure-Object -Property ConfiguredClockSpeed -Maximum).Maximum); ramFree=([int64]$os.FreePhysicalMemory*1024); cpu=([string]$cpu.Name).Trim(); cores=$cpu.NumberOfCores; threads=$cpu.NumberOfLogicalProcessors; mhz=$cpu.MaxClockSpeed; gpus=$gpus; vram=$vram; ram=[int64]$cs.TotalPhysicalMemory; maker=[string]$cs.Manufacturer; model=[string]$cs.Model; os=[string]$os.Caption; build=[string]$os.BuildNumber; ver=[string](Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion').DisplayVersion; uptime=[int]((Get-Date)-$os.LastBootUpTime).TotalMinutes; disks=$disks; cFree=[int64]$c.Free; cUsed=[int64]$c.Used; laptop=[bool]$bat.Count; onBattery=[bool](@($bat | Where-Object { $_.BatteryStatus -eq 1 }).Count); batPct=[int]($bat | Select-Object -First 1).EstimatedChargeRemaining; sysMedia=$sm; vbs=$vbs; ramType=[int]($mods | Select-Object -First 1).SMBIOSMemoryType}`,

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

  /* Moniteur : compteurs de performance via CIM (noms non traduits, contrairement à Get-Counter sur un Windows français). */
  monitor: String.raw`$cores=[Environment]::ProcessorCount
$os=Get-CimInstance Win32_OperatingSystem
$cpu=(Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor | Where-Object { $_.Name -eq '_Total' }).PercentProcessorTime
$gp=@{}; foreach($x in Get-Process){ $gp[$x.Id]=$x }
$vm=@{}; $gu=@{}; $vt=[int64]0
foreach($x in Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUProcessMemory){ if($x.Name -match '^pid_(\d+)_'){ $k=[int]$matches[1]; $vm[$k]=[int64]$vm[$k]+[int64]$x.DedicatedUsage } }
foreach($x in Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine){ if($x.Name -match '^pid_(\d+)_.*engtype_3D'){ $k=[int]$matches[1]; $gu[$k]=[int]$gu[$k]+[int]$x.UtilizationPercentage } }
foreach($x in Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUAdapterMemory){ $vt+=[int64]$x.DedicatedUsage }
$L=New-Object System.Collections.ArrayList
foreach($x in Get-CimInstance Win32_PerfFormattedData_PerfProc_Process){ $id=[int]$x.IDProcess; if($id -le 0 -or $id -eq $PID){ continue }; $c=[double]$x.PercentProcessorTime/$cores; $m=[int64]$x.WorkingSetPrivate; $v=[int64]$vm[$id]; if($c -lt 0.5 -and $m -lt 20MB -and $v -le 0){ continue }; $q=$gp[$id]; $n=$(if($q){ $q.ProcessName } else { ($x.Name -split '#')[0] }); [void]$L.Add(@{i=$id; n=[string]$n; c=[math]::Round($c,1); m=$m; v=$v; g=[int]$gu[$id]; p=$(if($q){ [string]$q.Path } else { '' })}) }
$Dk=New-Object System.Collections.ArrayList; foreach($y in Get-CimInstance Win32_PerfFormattedData_PerfDisk_LogicalDisk){ if($y.Name -match '^[A-Z]:$'){ [void]$Dk.Add(@{l=$y.Name.Substring(0,1); r=[int64]$y.DiskReadBytesPersec; w=[int64]$y.DiskWriteBytesPersec; a=[math]::Max(0,[math]::Min(100,100-[int]$y.PercentIdleTime))}) } }
$Nt=New-Object System.Collections.ArrayList; foreach($y in Get-CimInstance Win32_PerfFormattedData_Tcpip_NetworkInterface){ if([int64]$y.CurrentBandwidth -gt 0 -and $y.Name -notmatch 'isatap|Teredo|Loopback|Pseudo'){ [void]$Nt.Add(@{n=[string]$y.Name; rx=[int64]$y.BytesReceivedPersec; tx=[int64]$y.BytesSentPersec; bw=[int64]$y.CurrentBandwidth}) } }
J @{cpu=[int]$cpu; cores=$cores; ramTotal=([int64]$os.TotalVisibleMemorySize*1024); ramFree=([int64]$os.FreePhysicalMemory*1024); vramUsed=$vt; procs=$L; disks=@($Dk); net=@($Nt)}`,
  gpuQuick: String.raw`$u=0; foreach($x in Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine){ if($x.Name -match 'engtype_3D'){ $u+=[int]$x.UtilizationPercentage } }
$v=[int64]0; foreach($x in Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUAdapterMemory){ $v+=[int64]$x.DedicatedUsage }
J @{gpu=[math]::Min(100,$u); vram=$v}`,
  svcHw: String.raw`$bt=@(Get-PnpDevice -Class Bluetooth -PresentOnly -ErrorAction SilentlyContinue).Count; $bio=@(Get-PnpDevice -Class Biometric -PresentOnly -ErrorAction SilentlyContinue).Count
$sc=@(Get-PnpDevice -Class SmartCardReader -PresentOnly -ErrorAction SilentlyContinue).Count; $img=@(Get-PnpDevice -Class Image -PresentOnly -ErrorAction SilentlyContinue).Count
$sen=@(Get-PnpDevice -Class Sensor -PresentOnly -ErrorAction SilentlyContinue).Count; $pr=@(Get-Printer -ErrorAction SilentlyContinue | Where-Object { $_.Name -notmatch 'Microsoft|OneNote|Fax|PDF|XPS' }).Count
J @{bluetooth=$bt; biometric=$bio; smartcard=$sc; scanner=$img; sensor=$sen; printer=$pr}`,
  setPriority: '$r=@(); Get-Process -Name $P.n | ForEach-Object { $r+=[string]$_.PriorityClass; $_.PriorityClass=$P.c }; J @{ok=($r.Count -gt 0); prev=$r}',
  memFree: '$o=Get-CimInstance Win32_OperatingSystem; J @{free=([int64]$o.FreePhysicalMemory*1024); total=([int64]$o.TotalVisibleMemorySize*1024)}',
  appProcs: 'J @(Get-Process | Where-Object { $_.Path } | ForEach-Object { @{n=$_.ProcessName; path=[string]$_.Path; desc=[string]$_.Description; win=($_.MainWindowHandle -ne 0)} })',
  processes: 'J @(Get-Process | ForEach-Object { @{n=$_.ProcessName; id=$_.Id; path=$_.Path; mem=[int64]$_.WorkingSet64} })',

  games: `
$G=New-Object System.Collections.ArrayList
$skip='unins|setup|crash|redist|vc_|dxsetup|report|helper|install|launcher|prereq|anticheat|battleye|^be_|dotnet|cef|update|benchmark|server|editor|tool'
function bestExe($d){ Get-ChildItem -LiteralPath $d -Filter *.exe -Recurse -Depth 3 -File | Where-Object { $_.Name -notmatch $skip } | Sort-Object Length -Descending | Select-Object -First 1 }
function vdf($txt,$key){ $m=[regex]::Match($txt,'\\x22'+$key+'\\x22\\s+\\x22([^\\x22]*)\\x22'); if($m.Success){ $m.Groups[1].Value.Replace('\\\\','\\') } }
$steam=[string](Get-ItemProperty 'HKCU:\\Software\\Valve\\Steam').SteamPath
if($steam){
  $steam=$steam.Replace('/','\\'); $libs=New-Object System.Collections.ArrayList; [void]$libs.Add($steam)
  $lf=Join-Path $steam 'steamapps\\libraryfolders.vdf'
  if(Test-Path -LiteralPath $lf){ foreach($m in [regex]::Matches((Get-Content -LiteralPath $lf -Raw -Encoding UTF8),'\\x22path\\x22\\s+\\x22([^\\x22]+)\\x22')){ $x=$m.Groups[1].Value.Replace('\\\\','\\'); if(-not ($libs -contains $x)){ [void]$libs.Add($x) } } }
  foreach($lib in $libs){ Get-ChildItem -LiteralPath (Join-Path $lib 'steamapps') -Filter 'appmanifest_*.acf' | ForEach-Object {
    $t=Get-Content -LiteralPath $_.FullName -Raw -Encoding UTF8; $n=vdf $t 'name'; $i=vdf $t 'installdir'
    if($n -and $i -and ($n -notmatch 'Steamworks|Redistributable|Proton|Runtime|SDK|Soundtrack|Dedicated Server')){ $e=bestExe (Join-Path $lib ('steamapps\\common\\'+$i)); if($e){ [void]$G.Add(@{name=$n; exe=$e.FullName; store='Steam'}) } } } }
}
$em=Join-Path $env:ProgramData 'Epic\\EpicGamesLauncher\\Data\\Manifests'
Get-ChildItem -LiteralPath $em -Filter *.item | ForEach-Object { $j=Get-Content -LiteralPath $_.FullName -Raw -Encoding UTF8 | ConvertFrom-Json; if($j.LaunchExecutable -and $j.InstallLocation -and ($j.AppCategories -contains 'games')){ [void]$G.Add(@{name=[string]$j.DisplayName; exe=(Join-Path $j.InstallLocation $j.LaunchExecutable); store='Epic'}) } }
J @($G)`,

  dnsGet: `J @(Get-NetAdapter -Physical | Where-Object { $_.Status -eq 'Up' } | ForEach-Object { $k='HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces\\'+$_.InterfaceGuid; @{idx=$_.ifIndex; name=[string]$_.Name; static=[string](Get-ItemProperty -LiteralPath $k).NameServer} })`,

  dnsSet: `
try {
  foreach($a in @(Get-NetAdapter -Physical | Where-Object { $_.Status -eq 'Up' })){
    if(@($P.servers).Count -gt 0){ Set-DnsClientServerAddress -InterfaceIndex $a.ifIndex -ServerAddresses @($P.servers) -ErrorAction Stop } else { Set-DnsClientServerAddress -InterfaceIndex $a.ifIndex -ResetServerAddresses -ErrorAction Stop }
  }
  Clear-DnsClientCache; J @{ok=$true}
} catch { J @{ok=$false; msg=$_.Exception.Message} }`,

  tempScan: 'J @{bytes=(sumDirs (tempDirs))}',
  tempClean: '$b=sumDirs (tempDirs); foreach($d in tempDirs){ wipe $d }; $a=sumDirs (tempDirs); J @{ok=$true; freed=[int64]($b-$a); left=$a}',
  shaderScan: 'J @{bytes=(sumDirs (shaderDirs))}',
  shaderClean: '$b=sumDirs (shaderDirs); foreach($d in shaderDirs){ wipe $d }; $a=sumDirs (shaderDirs); J @{ok=$true; freed=[int64]($b-$a); left=$a}',
  recycleScan: "$t=[int64]0; foreach($d in Get-PSDrive -PSProvider FileSystem){ $t+=(sz (Join-Path $d.Root '$Recycle.Bin')) }; J @{bytes=$t}",
  recycleClean: "$b=[int64]0; foreach($d in Get-PSDrive -PSProvider FileSystem){ $b+=(sz (Join-Path $d.Root '$Recycle.Bin')) }; Clear-RecycleBin -Force; J @{ok=$true; freed=$b}",
  wuScan: "J @{bytes=(sz (Join-Path $env:windir 'SoftwareDistribution\\Download'))}",
  wuClean: "$p=Join-Path $env:windir 'SoftwareDistribution\\Download'; $b=sz $p; Stop-Service -Name wuauserv,bits -Force; wipe $p; Start-Service -Name wuauserv,bits; $a=sz $p; J @{ok=$true; freed=[int64]($b-$a); left=$a}",
  /* Navigateurs : $P.mode = cache | history | deep ; $P.go = nettoyer (sinon mesurer). Navigateur ouvert = ignoré.
     Jamais touchés : mots de passe, favoris, extensions, réglages, saisie automatique. */
  browsers: String.raw`$l=$env:LOCALAPPDATA; $r=$env:APPDATA; $m=[string]$P.mode; $go=[bool]$P.go
$CC=@('Cache','Code Cache','GPUCache','DawnCache','DawnGraphiteCache','DawnWebGPUCache','Service Worker\CacheStorage','Service Worker\ScriptCache')
$CH=@('History','History-journal','Visited Links','Top Sites','Top Sites-journal','Shortcuts','Shortcuts-journal')
$CK=@('Network\Cookies','Network\Cookies-journal','Cookies','Cookies-journal','Local Storage','Session Storage','IndexedDB','Service Worker','databases','File System','WebStorage')
$CR=@('ShaderCache','GrShaderCache','GraphiteDawnCache')
$Brs=@(@{n='Chrome'; p='chrome'; u=(Join-Path $l 'Google\Chrome\User Data')}, @{n='Edge'; p='msedge'; u=(Join-Path $l 'Microsoft\Edge\User Data')},
 @{n='Brave'; p='brave'; u=(Join-Path $l 'BraveSoftware\Brave-Browser\User Data')}, @{n='Vivaldi'; p='vivaldi'; u=(Join-Path $l 'Vivaldi\User Data')},
 @{n='Opera'; p='opera'; u=(Join-Path $r 'Opera Software\Opera Stable'); c=(Join-Path $l 'Opera Software\Opera Stable')},
 @{n='Opera GX'; p='opera'; u=(Join-Path $r 'Opera Software\Opera GX Stable'); c=(Join-Path $l 'Opera Software\Opera GX Stable')})
function subp($u,$all){ $o=@(); if(Test-Path -LiteralPath $u){ if($all -or (Test-Path -LiteralPath (Join-Path $u 'Preferences'))){ $o+=$u }; Get-ChildItem -LiteralPath $u -Directory -Force | Where-Object { $_.Name -eq 'Default' -or $_.Name -like 'Profile *' } | ForEach-Object { $o+=$_.FullName } }; $o }
$Q=New-Object System.Collections.ArrayList
foreach($b in $Brs){ if(-not (Test-Path -LiteralPath $b.u)){ continue }
  $t=@(); foreach($x in $CR){ $t+=(Join-Path $b.u $x) }
  $pp=@(subp $b.u $false); if($b.c){ $pp+=@(subp $b.c $true) }
  foreach($pf in $pp){ foreach($x in $CC){ $t+=(Join-Path $pf $x) }; if($m -ne 'cache'){ foreach($x in $CH){ $t+=(Join-Path $pf $x) } }; if($m -eq 'deep'){ foreach($x in $CK){ $t+=(Join-Path $pf $x) } } }
  [void]$Q.Add(@{n=$b.n; p=$b.p; t=$t; h=$true}) }
$fl=Join-Path $l 'Mozilla\Firefox\Profiles'; $fr=Join-Path $r 'Mozilla\Firefox\Profiles'
if(Test-Path -LiteralPath $fr){ $t=@()
  foreach($pf in Get-ChildItem -LiteralPath $fl -Directory -Force){ foreach($x in @('cache2','startupCache','thumbnails','jumpListCache','shader-cache')){ $t+=(Join-Path $pf.FullName $x) } }
  if($m -eq 'deep'){ foreach($pf in Get-ChildItem -LiteralPath $fr -Directory -Force){ foreach($x in @('cookies.sqlite','cookies.sqlite-wal','cookies.sqlite-shm','webappsstore.sqlite','storage\default')){ $t+=(Join-Path $pf.FullName $x) } } }
  [void]$Q.Add(@{n='Firefox'; p='firefox'; t=$t; h=$false}) }
$Out=New-Object System.Collections.ArrayList; $tot=[int64]0; $fr2=[int64]0
foreach($x in $Q){ $op=[bool](Get-Process -Name $x.p); $s=sumDirs $x.t; $f=[int64]0
  if($go -and -not $op){ foreach($d in $x.t){ wipe $d; if(Test-Path -LiteralPath $d -PathType Leaf){ Remove-Item -LiteralPath $d -Force } }; $a=sumDirs $x.t; $f=[int64]($s-$a); $s=$a }
  $tot+=$s; $fr2+=$f; [void]$Out.Add(@{n=$x.n; bytes=$s; open=$op; freed=$f; hist=$x.h}) }
J @{ok=$true; bytes=$tot; freed=$fr2; list=@($Out)}`,
  doScan: "J @{bytes=(sz (Join-Path $env:windir 'ServiceProfiles\\NetworkService\\AppData\\Local\\Microsoft\\Windows\\DeliveryOptimization\\Cache'))}",
  doClean: "$p=Join-Path $env:windir 'ServiceProfiles\\NetworkService\\AppData\\Local\\Microsoft\\Windows\\DeliveryOptimization\\Cache'; $b=sz $p; if(Get-Command Delete-DeliveryOptimizationCache){ Delete-DeliveryOptimizationCache -Force } else { Stop-Service -Name DoSvc -Force; wipe $p; Start-Service -Name DoSvc }; $a=sz $p; J @{ok=$true; freed=[int64]($b-$a); left=$a}",
  werScan: 'J @{bytes=(sumDirs (werDirs))}',
  werClean: '$b=sumDirs (werDirs); foreach($d in werDirs){ wipe $d; if(Test-Path -LiteralPath $d -PathType Leaf){ Remove-Item -LiteralPath $d -Force } }; $a=sumDirs (werDirs); J @{ok=$true; freed=[int64]($b-$a); left=$a}',
  thumbScan: 'J @{bytes=[int64](thumbs | Measure-Object -Property Length -Sum).Sum}',
  thumbClean: '$b=[int64](thumbs | Measure-Object -Property Length -Sum).Sum; thumbs | Remove-Item -Force; $a=[int64](thumbs | Measure-Object -Property Length -Sum).Sum; J @{ok=$true; freed=[int64]($b-$a); left=$a}',

  restartExplorer: "Stop-Process -Name explorer -Force; Start-Sleep -Milliseconds 1500; if(-not (Get-Process -Name explorer)){ Start-Process explorer.exe }; J @{ok=$true}",
  ipRenew: 'ipconfig /release | Out-Null; ipconfig /renew | Out-Null; J @{ok=$true}',
  volumes: String.raw`$Vols=New-Object System.Collections.ArrayList; $sd=$env:SystemDrive.Substring(0,1)
foreach($v in (Get-Volume | Where-Object { $_.DriveLetter -and $_.DriveType -eq 'Fixed' } | Sort-Object DriveLetter)){
  $m=''; $bus=''; $part=Get-Partition -DriveLetter $v.DriveLetter
  if($part){ $pd=Get-PhysicalDisk | Where-Object { $_.DeviceId -eq [string]$part.DiskNumber } | Select-Object -First 1; if($pd){ $m=[string]$pd.MediaType; $bus=[string]$pd.BusType } }
  [void]$Vols.Add(@{l=[string]$v.DriveLetter; label=[string]$v.FileSystemLabel; fs=[string]$v.FileSystem; size=[int64]$v.Size; free=[int64]$v.SizeRemaining; health=[string]$v.HealthStatus; media=$m; bus=$bus; sys=([string]$v.DriveLetter -eq $sd)}) }
J @($Vols)`,
  /* Indexation Windows : emplacements inclus / exclus (lecture seule) */
  idxState: String.raw`$base='HKLM:\SOFTWARE\Microsoft\Windows Search\CrawlScopeManager\Windows\SystemIndex'
$inc=New-Object System.Collections.ArrayList; $exc=New-Object System.Collections.ArrayList
foreach($k in @('DefaultRules','WorkingSetRules')){ foreach($r in Get-ChildItem -LiteralPath (Join-Path $base $k)){ $pr=Get-ItemProperty -LiteralPath $r.PSPath; $u=[string]$pr.URL
  if($u -like 'file:///*'){ $x=$u.Substring(8); if([int]$pr.Include -eq 1){ [void]$inc.Add($x) } else { [void]$exc.Add($x) } } } }
$s=Get-Service -Name WSearch
J @{ok=($inc.Count -gt 0 -or $s); svc=[string]$s.Status; start=[string]$s.StartType; inc=@($inc); exc=@($exc)}`,
  volTrim: "try { Optimize-Volume -DriveLetter ([string]$P.l) -ReTrim -ErrorAction Stop; J @{ok=$true} } catch { J @{ok=$false; msg=$_.Exception.Message} }",
  optimizeC: "try { Optimize-Volume -DriveLetter $env:SystemDrive.Substring(0,1) -ErrorAction Stop; J @{ok=$true} } catch { J @{ok=$false; msg=$_.Exception.Message} }",
  restorePoint: `
$before=(Get-ComputerRestorePoint | Sort-Object SequenceNumber | Select-Object -Last 1).SequenceNumber
Enable-ComputerRestore -Drive ($env:SystemDrive+'\\')
try { Checkpoint-Computer -Description 'ZeroLag Hub' -RestorePointType MODIFY_SETTINGS -ErrorAction Stop } catch { J @{ok=$false; msg=$_.Exception.Message}; return }
$last=Get-ComputerRestorePoint | Sort-Object SequenceNumber | Select-Object -Last 1
if($last.SequenceNumber -ne $before){ J @{ok=$true; code='CREATED'} } else { J @{ok=$false; code='LIMIT'; last=[string]$last.CreationTime} }`,

  regScan: `
$I=New-Object System.Collections.ArrayList; $cnt=0; $W=[Diagnostics.Stopwatch]::StartNew()
function exeOf($c){ $c=[Environment]::ExpandEnvironmentVariables([string]$c).Trim(); if($c.StartsWith([string][char]34)){ $e=$c.IndexOf([char]34,1); if($e -gt 1){ return $c.Substring(1,$e-1) } }; $m=[regex]::Match($c,'^(.+?\\.(exe|com|bat|cmd|lnk))',1); if($m.Success){ return $m.Groups[1].Value }; return $null }
function gone($p){ $p -and [IO.Path]::IsPathRooted($p) -and -not ($p -like '\\\\*') -and -not (Test-Path -LiteralPath $p) }
foreach($rk in @('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run','HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run','HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Run')){ $k=Get-Item -LiteralPath $rk; if($k){ foreach($n in $k.GetValueNames()){ if(-not $n){ continue }; $cnt++; if(gone (exeOf $k.GetValue($n))){ [void]$I.Add(@{kind='startup'; key=$k.Name; name=$n; detail=[string]$k.GetValue($n)}) } } } }
foreach($ap in @('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\App Paths','HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths')){ foreach($sk in @(Get-ChildItem -LiteralPath $ap)){ $cnt++; $v=exeOf $sk.GetValue(''); if(gone $v){ [void]$I.Add(@{kind='apppath'; key=$sk.Name; name=$null; detail=$v}) } } }
foreach($vk in @('HKCU:\\Software\\Microsoft\\Windows NT\\CurrentVersion\\AppCompatFlags\\Layers','HKCU:\\Software\\Microsoft\\DirectX\\UserGpuPreferences','HKCU:\\Software\\Microsoft\\Windows NT\\CurrentVersion\\AppCompatFlags\\Compatibility Assistant\\Store')){ $k=Get-Item -LiteralPath $vk; if($k){ foreach($n in $k.GetValueNames()){ $cnt++; if(gone $n){ [void]$I.Add(@{kind='compat'; key=$k.Name; name=$n; detail=$n}) } } } }
$mk=Get-Item -LiteralPath 'HKCU:\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\Shell\\MuiCache'
if($mk){ foreach($n in $mk.GetValueNames()){ $cnt++; $p=$n -replace '\\.(FriendlyAppName|ApplicationCompany)$',''; if(gone $p){ [void]$I.Add(@{kind='muicache'; key=$mk.Name; name=$n; detail=$p}) } } }
J @{items=@($I); checked=$cnt; places=9; ms=[int]$W.ElapsedMilliseconds}`,

  regFix: `
$dir=Join-Path $env:APPDATA 'ZeroLag Hub\\backups'; New-Item -ItemType Directory -Force -Path $dir | Out-Null
$ts=Get-Date -Format 'yyyyMMdd-HHmmss'; $n=0; $done=0; $seen=@{}
foreach($it in @($P.items)){
  if(-not $seen.ContainsKey($it.key)){ $n++; $seen[$it.key]=1; reg.exe export $it.key (Join-Path $dir ('reg-'+$ts+'-'+$n+'.reg')) /y | Out-Null }
  try { if($it.name){ Remove-ItemProperty -LiteralPath ('Registry::'+$it.key) -Name $it.name -ErrorAction Stop } else { Remove-Item -LiteralPath ('Registry::'+$it.key) -Recurse -ErrorAction Stop }; $done++ } catch {}
}
J @{ok=$true; fixed=$done; total=@($P.items).Count; backup=$dir}`,

  relaunchAdmin: "try { if($P.args){ Start-Process -FilePath $P.exe -ArgumentList $P.args -Verb RunAs -ErrorAction Stop } else { Start-Process -FilePath $P.exe -Verb RunAs -ErrorAction Stop }; J @{ok=$true} } catch { J @{ok=$false; msg=$_.Exception.Message} }"
};

function build(name, params) {
  if (!S[name]) throw new Error('Script inconnu : ' + name);
  let p = '';
  if (params !== undefined) {
    const b64 = Buffer.from(JSON.stringify(params), 'utf8').toString('base64');
    p = "$P=ConvertFrom-Json ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('" + b64 + "')))\n";
  }
  return PRE + '\n' + p + S[name].trim();
}

module.exports = { build, names: Object.keys(S), PRE, S };
