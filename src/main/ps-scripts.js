/* Scripts PowerShell (Windows PowerShell 5.1, présent sur tout Windows 10/11).
 * Règles (vérifiées par tests/ps.test.js) :
 *  - AUCUN guillemet double : le script part en argument de « powershell -Command » (pas de -EncodedCommand,
 *    pas de -ExecutionPolicy Bypass, pas de fichier .ps1 temporaire → rien qui ressemble à un logiciel malveillant).
 *  - paramètres passés en JSON dans la variable d'environnement ZL_P, lus dans $P (jamais concaténés dans le code).
 *  - chaque script écrit UN objet JSON sur la sortie (fonction J).
 */
'use strict';

const PRE = [
  "$ErrorActionPreference='SilentlyContinue'; $ProgressPreference='SilentlyContinue'",
  '[Console]::OutputEncoding=[Text.Encoding]::UTF8',
  'function J($o){ ConvertTo-Json -InputObject $o -Compress -Depth 6 }',
  'function sz($p){ if($p -and (Test-Path -LiteralPath $p)){ [int64](Get-ChildItem -LiteralPath $p -Recurse -Force -File | Measure-Object -Property Length -Sum).Sum } else { [int64]0 } }',
  // Liens et jonctions : seul le lien est retiré, jamais le contenu du dossier visé ; $h (heures) : ce qui est plus récent est gardé
  'function unlinks($e){ if($e.Attributes -band [IO.FileAttributes]::ReparsePoint){ @($e) } elseif($e.PSIsContainer){ @(Get-ChildItem -LiteralPath $e.FullName -Recurse -Force -Attributes Directory+ReparsePoint) } }',
  'function wipe($p,$h){ if($p -and (Test-Path -LiteralPath $p)){ $lim=(Get-Date).AddHours(-[double]$h); foreach($e in @(Get-ChildItem -LiteralPath $p -Force)){ if($h -and ($e.LastWriteTime -gt $lim -or $e.CreationTime -gt $lim)){ continue }; foreach($l in @(unlinks $e)){ if($l){ try { if($l.PSIsContainer){ [IO.Directory]::Delete($l.FullName,$false) } else { [IO.File]::Delete($l.FullName) } } catch {} } }; if((Test-Path -LiteralPath $e.FullName) -and -not ($e.Attributes -band [IO.FileAttributes]::ReparsePoint)){ Remove-Item -LiteralPath $e.FullName -Recurse -Force } } } }',
  "function shaderDirs(){ $l=$env:LOCALAPPDATA; @((Join-Path $l 'D3DSCache'),(Join-Path $l 'NVIDIA\\DXCache'),(Join-Path $l 'NVIDIA\\GLCache'),(Join-Path $l 'AMD\\DxCache'),(Join-Path $l 'AMD\\DxcCache'),(Join-Path $l 'AMD\\GLCache'),(Join-Path $l 'AMD\\VkCache'),(Join-Path (Split-Path $l) 'LocalLow\\NVIDIA\\PerDriverVersion\\DXCache')) }",
  "function tempDirs(){ @($env:TEMP,(Join-Path $env:windir 'Temp')) }",
  "function thumbs(){ Get-ChildItem -LiteralPath (Join-Path $env:LOCALAPPDATA 'Microsoft\\Windows\\Explorer') -Filter 'thumbcache_*.db' -Force }",
  "function werDirs(){ $w=Join-Path $env:ProgramData 'Microsoft\\Windows\\WER'; @((Join-Path $w 'ReportArchive'),(Join-Path $w 'ReportQueue'),(Join-Path $w 'Temp'),(Join-Path $env:LOCALAPPDATA 'Microsoft\\Windows\\WER'),(Join-Path $env:LOCALAPPDATA 'CrashDumps'),(Join-Path $env:windir 'Minidump'),(Join-Path $env:windir 'LiveKernelReports'),(Join-Path $env:windir 'MEMORY.DMP')) }",
  "function sumDirs($a){ $t=[int64]0; foreach($d in $a){ $t+=(sz $d) }; $t }"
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
$vram=@(Get-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*' | Where-Object { $_.'HardwareInformation.qwMemorySize' } | ForEach-Object { @{name=[string]$_.DriverDesc; bytes=[int64]$_.'HardwareInformation.qwMemorySize'} })
$disks=@(Get-PhysicalDisk | ForEach-Object { @{name=[string]$_.FriendlyName; media=[string]$_.MediaType; bus=[string]$_.BusType; size=[int64]$_.Size} })
$c=Get-PSDrive ($env:SystemDrive.Substring(0,1))
$mods=@(Get-CimInstance Win32_PhysicalMemory)
$sm=''; try { $dn=(Get-Partition -DriveLetter $env:SystemDrive.Substring(0,1) | Get-Disk).Number; $sm=[string](Get-PhysicalDisk | Where-Object { $_.DeviceId -eq [string]$dn } | Select-Object -First 1).MediaType } catch {}
$vbs=0; try { $dg=Get-CimInstance -Namespace root\\Microsoft\\Windows\\DeviceGuard -ClassName Win32_DeviceGuard; if(@($dg.SecurityServicesRunning) -contains 2){ $vbs=2 } elseif($dg.VirtualizationBasedSecurityStatus -eq 2){ $vbs=1 } } catch {}
$bat=@(Get-CimInstance Win32_Battery)
$bb=Get-CimInstance Win32_BaseBoard | Select-Object -First 1; $bi=Get-CimInstance Win32_BIOS | Select-Object -First 1
$bdate=''; if($bi.ReleaseDate){ $bdate=$bi.ReleaseDate.ToString('yyyy-MM-dd') }
function txt($a){ if($a){ (-join ([char[]]@($a | Where-Object { $_ -gt 0 }))).Trim() } else { '' } }
$mp=@{}; foreach($x in @(Get-CimInstance -Namespace root\\wmi -ClassName WmiMonitorBasicDisplayParams)){ $mp[[string]$x.InstanceName]=[math]::Round([math]::Sqrt([math]::Pow([double]$x.MaxHorizontalImageSize,2)+[math]::Pow([double]$x.MaxVerticalImageSize,2))/2.54,0) }
$modes=@(); try { $cfg=Get-ChildItem 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers\\Configuration' | Sort-Object { [int64](Get-ItemProperty -LiteralPath $_.PSPath).Timestamp } -Descending | Select-Object -First 1
if($cfg){ foreach($k in @(Get-ChildItem -LiteralPath $cfg.PSPath)){ $m=Get-ItemProperty -LiteralPath (Join-Path $k.PSPath '00'); if($m -and $m.'ActiveSize.cx'){ $fn=[double]$m.'VSyncFreq.Numerator'; $fd=[double]$m.'VSyncFreq.Denominator'; $modes+=@{w=[int]$m.'ActiveSize.cx'; h=[int]$m.'ActiveSize.cy'; hz=$(if($fd -gt 0){ [int][math]::Round($fn/$fd) } else { 0 })} } } } } catch {}
$mons=@(Get-CimInstance -Namespace root\\wmi -ClassName WmiMonitorID | ForEach-Object { @{name=(txt $_.UserFriendlyName); brand=(txt $_.ManufacturerName); inch=[int]$mp[[string]$_.InstanceName]} })
$pf=@{auto=[bool]$cs.AutomaticManagedPagefile; set=@(Get-CimInstance Win32_PageFileSetting | ForEach-Object { @{n=[string]$_.Name; i=[int]$_.InitialSize; m=[int]$_.MaximumSize} }); use=@(Get-CimInstance Win32_PageFileUsage | ForEach-Object { @{n=[string]$_.Name; a=[int]$_.AllocatedBaseSize} })}
$fb=[int](Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Power' -ErrorAction SilentlyContinue).HiberbootEnabled
J @{pf=$pf; fastBoot=$fb; ramParts=@($mods | ForEach-Object { ([string]$_.PartNumber).Trim() }); ramRated=[int](($mods | Measure-Object -Property Speed -Maximum).Maximum); modules=$mods.Count; ramMhz=[int](($mods | Measure-Object -Property ConfiguredClockSpeed -Maximum).Maximum); ramFree=([int64]$os.FreePhysicalMemory*1024); cpu=([string]$cpu.Name).Trim(); cores=$cpu.NumberOfCores; threads=$cpu.NumberOfLogicalProcessors; mhz=$cpu.MaxClockSpeed; gpus=$gpus; vram=$vram; ram=[int64]$cs.TotalPhysicalMemory; maker=[string]$cs.Manufacturer; model=[string]$cs.Model; os=[string]$os.Caption; build=[string]$os.BuildNumber; ver=[string](Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion').DisplayVersion; uptime=[int]((Get-Date)-$os.LastBootUpTime).TotalMinutes; disks=$disks; cFree=[int64]$c.Free; cUsed=[int64]$c.Used; laptop=[bool]$bat.Count; onBattery=[bool](@($bat | Where-Object { $_.BatteryStatus -eq 1 }).Count); batPct=[int]($bat | Select-Object -First 1).EstimatedChargeRemaining; sysMedia=$sm; vbs=$vbs; ramType=[int]($mods | Select-Object -First 1).SMBIOSMemoryType; ramMods=@($mods | ForEach-Object { @{maker=([string]$_.Manufacturer).Trim(); size=[int64]$_.Capacity} }); board=@{maker=([string]$bb.Manufacturer).Trim(); model=([string]$bb.Product).Trim()}; bios=@{ver=([string]$bi.SMBIOSBIOSVersion).Trim(); date=$bdate}; monitors=$mons; modes=@($modes)}`,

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
  procCpu: String.raw`$cores=[Environment]::ProcessorCount; $a=@{}; foreach($x in Get-Process){ $a[$x.Id]=[double]$x.TotalProcessorTime.TotalMilliseconds }
$sw=[Diagnostics.Stopwatch]::StartNew(); Start-Sleep -Seconds 2; $el=[double]$sw.Elapsed.TotalMilliseconds
$L=New-Object System.Collections.ArrayList; foreach($x in Get-Process){ if($x.Id -ne $PID -and $a.ContainsKey($x.Id)){ $c=([double]$x.TotalProcessorTime.TotalMilliseconds-$a[$x.Id])/$el/$cores*100; if($c -ge 5){ [void]$L.Add(@{n=[string]$x.ProcessName; c=[math]::Round($c,1); p=[string]$x.Path}) } } }
J @($L)`,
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
    if($n -and $i -and ($n -notmatch 'Steamworks|Redistributable|Proton|Runtime|SDK|Soundtrack|Dedicated Server')){ $e=bestExe (Join-Path $lib ('steamapps\\common\\'+$i)); if($e){ [void]$G.Add(@{name=$n; exe=$e.FullName; store='Steam'; uri=('steam://rungameid/'+([string]$_.BaseName).Replace('appmanifest_',''))}) } } } }
}
$em=Join-Path $env:ProgramData 'Epic\\EpicGamesLauncher\\Data\\Manifests'
Get-ChildItem -LiteralPath $em -Filter *.item | ForEach-Object { $j=Get-Content -LiteralPath $_.FullName -Raw -Encoding UTF8 | ConvertFrom-Json; if($j.LaunchExecutable -and $j.InstallLocation -and ($j.AppCategories -contains 'games')){ $x=(Join-Path $j.InstallLocation $j.LaunchExecutable); $alt=@(@(Split-Path $x) + @(Get-ChildItem -LiteralPath $j.InstallLocation -Directory -ErrorAction SilentlyContinue | ForEach-Object { Join-Path $_.FullName 'Binaries\\Win64' }) | Where-Object { Test-Path -LiteralPath $_ } | ForEach-Object { Get-ChildItem -LiteralPath $_ -Filter '*Shipping*.exe' -ErrorAction SilentlyContinue } | Where-Object { $_.Name -notmatch '_(BE|EAC)' } | ForEach-Object { $_.Name } | Select-Object -Unique -First 4); $uri=$null; if($j.CatalogNamespace -and $j.CatalogItemId -and $j.AppName){ $uri='com.epicgames.launcher://apps/'+[uri]::EscapeDataString([string]$j.CatalogNamespace+':'+[string]$j.CatalogItemId+':'+[string]$j.AppName)+'?action=launch&silent=true' }; [void]$G.Add(@{name=[string]$j.DisplayName; exe=$x; store='Epic'; alt=$alt; uri=$uri}) } }
function known($loc){ $l=($loc.TrimEnd('\\')+'\\').ToLower(); foreach($gm in $G){ if(([string]$gm.exe).ToLower().StartsWith($l)){ return $true } }; return $false }
function addG($n,$e,$st,$app,$uri){ if($n -and $e -and (Test-Path -LiteralPath $e)){ [void]$G.Add(@{name=[string]$n; exe=[string]$e; store=$st; app=$app; uri=$uri}) } }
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
  $e=$null; $di=([string]$k.DisplayIcon).Split(',')[0].Trim().Trim([char]34)
  if($di -match '[.]exe$' -and (Split-Path $di -Leaf) -notmatch $skip -and (Test-Path -LiteralPath $di) -and $di.ToLower().StartsWith($loc.ToLower())){ $e=$di } else { $b=bestExe $loc; if($b){ $e=$b.FullName } }
  $uri=$null; if($st -eq 'Ubisoft' -and $id -match '^Uplay Install (\d+)$'){ $uri='uplay://launch/'+$matches[1]+'/0' }
  addG $n $e $st $null $uri
} catch {} }
foreach($dr in [IO.DriveInfo]::GetDrives()){ try {
  if($dr.DriveType -ne 'Fixed' -or -not $dr.IsReady){ continue }
  $rt=$dr.RootDirectory.FullName; $roots=@(Join-Path $rt 'XboxGames'); $gr=Join-Path $rt '.GamingRoot'
  if(Test-Path -LiteralPath $gr){ $by=[IO.File]::ReadAllBytes($gr); if($by.Length -gt 8){ foreach($q in [Text.Encoding]::Unicode.GetString($by,8,$by.Length-8).Split([char]0)){ if($q){ $roots+=(Join-Path $rt $q) } } } }
  foreach($r in ($roots | Select-Object -Unique)){ if(-not (Test-Path -LiteralPath $r)){ continue }
    foreach($d in Get-ChildItem -LiteralPath $r -Directory -ErrorAction SilentlyContinue){ try {
      $cf=Join-Path $d.FullName 'Content\\MicrosoftGame.config'; if(-not (Test-Path -LiteralPath $cf)){ continue }
      $x=[xml](Get-Content -LiteralPath $cf -Raw -Encoding UTF8); $ex=@($x.Game.ExecutableList.Executable)[0]; if(-not $ex){ continue }
      $e=Join-Path $d.FullName ('Content\\'+$ex.GetAttribute('Name')); if(known (Split-Path $e)){ continue }
      $nm=[string]$x.Game.ShellVisuals.DefaultDisplayName; if(-not $nm -or $nm -match '^ms-resource'){ $nm=$d.Name }
      $app=$null; $idn=$null; if($x.Game.Identity){ $idn=$x.Game.Identity.GetAttribute('Name') }; $aid=$ex.GetAttribute('Id')
      if($idn -and $aid){ $pk=Get-AppxPackage -Name $idn -ErrorAction SilentlyContinue | Select-Object -First 1; if($pk){ $app=$pk.PackageFamilyName+'!'+$aid } }
      addG $nm $e 'Xbox' $app
    } catch {} } }
} catch {} }
J @($G)`,

  /* Rapport de partie : utilisation 3D de la carte graphique la plus chargée et sa mémoire vidéo (lecture seule, toutes les 15 s). */
  gpuLite: `$u=@{}; foreach($x in Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine){ if($x.Name -match 'luid_(0x[0-9A-Fa-f]+_0x[0-9A-Fa-f]+).*engtype_3D$'){ $k=$matches[1]; $u[$k]=[int]$u[$k]+[int]$x.UtilizationPercentage } }
$g=0; foreach($v in $u.Values){ if($v -gt $g){ $g=$v } }; if($g -gt 100){ $g=100 }
$vu=[int64]0; foreach($x in Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUAdapterMemory){ if([int64]$x.DedicatedUsage -gt $vu){ $vu=[int64]$x.DedicatedUsage } }
$vt=[int64]0; foreach($x in @(Get-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*')){ $m=[int64]$x.'HardwareInformation.qwMemorySize'; if($m -gt $vt){ $vt=$m } }
J @{gpu=$g; vu=$vu; vt=$vt}`,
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

  tempScan: 'J @{bytes=(sumDirs (tempDirs))}',
  tempClean: '$b=sumDirs (tempDirs); foreach($d in tempDirs){ wipe $d 1 }; $a=sumDirs (tempDirs); J @{ok=$true; freed=[int64]($b-$a); left=$a}',
  shaderScan: 'J @{bytes=(sumDirs (shaderDirs))}',
  shaderClean: '$b=sumDirs (shaderDirs); foreach($d in shaderDirs){ wipe $d }; $a=sumDirs (shaderDirs); J @{ok=$true; freed=[int64]($b-$a); left=$a}',
  recycleScan: "$t=[int64]0; foreach($d in Get-PSDrive -PSProvider FileSystem){ $t+=(sz (Join-Path $d.Root '$Recycle.Bin')) }; J @{bytes=$t}",
  recycleClean: "$b=[int64]0; foreach($d in Get-PSDrive -PSProvider FileSystem){ $b+=(sz (Join-Path $d.Root '$Recycle.Bin')) }; Clear-RecycleBin -Force; $a=[int64]0; foreach($d in Get-PSDrive -PSProvider FileSystem){ $a+=(sz (Join-Path $d.Root '$Recycle.Bin')) }; J @{ok=$true; freed=[int64][math]::Max(0,$b-$a); left=$a}",
  wuScan: "J @{bytes=(sz (Join-Path $env:windir 'SoftwareDistribution\\Download'))}",
  wuClean: "$p=Join-Path $env:windir 'SoftwareDistribution\\Download'; $b=sz $p; Stop-Service -Name wuauserv,bits -Force; wipe $p; Start-Service -Name wuauserv,bits; $a=sz $p; J @{ok=$true; freed=[int64]($b-$a); left=$a}",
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
  $m=''; $bus=''; $dn=''; $part=Get-Partition -DriveLetter $v.DriveLetter
  if($part){ $pd=Get-PhysicalDisk | Where-Object { $_.DeviceId -eq [string]$part.DiskNumber } | Select-Object -First 1; if($pd){ $m=[string]$pd.MediaType; $bus=[string]$pd.BusType; $dn=[string]$pd.FriendlyName } }
  [void]$Vols.Add(@{l=[string]$v.DriveLetter; label=[string]$v.FileSystemLabel; fs=[string]$v.FileSystem; size=[int64]$v.Size; free=[int64]$v.SizeRemaining; health=[string]$v.HealthStatus; media=$m; bus=$bus; disk=$dn; sys=([string]$v.DriveLetter -eq $sd)}) }
J @($Vols)`,
  /* Indexation Windows : emplacements inclus / exclus (lecture seule) */
  /* Bilan de santé (lecture seule) : disques (fiabilité), plantages, périphériques, système, réseau local. */
  trimOn: "fsutil behavior set DisableDeleteNotify 0 | Out-Null; J @{ok=$true; msg='TRIM réactivé'}",
  hlDisks: String.raw`$Out=New-Object System.Collections.ArrayList
foreach($d in Get-PhysicalDisk){ $rc=$d | Get-StorageReliabilityCounter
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
J @{ok=$true; pnp=$pnp; reboot=[bool]$rb; av=$av; rp=$rp; bat=$bat; trimOff=([int]$tr -eq 1); admin=[bool]$adm}`,
  hlNet: String.raw`$Ad=New-Object System.Collections.ArrayList
foreach($a in Get-NetAdapter -Physical | Where-Object { $_.Status -eq 'Up' }){ [void]$Ad.Add(@{n=[string]$a.InterfaceDescription; sp=[int64]$a.ReceiveLinkSpeed; wifi=[bool](([string]$a.PhysicalMediaType + ' ' + [string]$a.InterfaceDescription) -match '802\.11|Wireless|Wi-Fi|WLAN')}) }
$sig=$null; foreach($ln in (netsh wlan show interfaces)){ if($ln -match '^\s*Signal\s*:\s*(\d+)\s*%'){ $sig=[int]$Matches[1] } }
$pg=$null; try { $rt=Get-CimInstance Win32_IP4RouteTable -Filter 'Destination=''0.0.0.0''' | Sort-Object Metric1 | Select-Object -First 1
if($rt -and ([string]$rt.NextHop) -match '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)'){ $png=New-Object System.Net.NetworkInformation.Ping; $ok=0; $t=@()
for($i=0;$i -lt 20;$i++){ try { $r=$png.Send([string]$rt.NextHop,1000,[byte[]]::new(32)); if($r.Status -eq 'Success'){ $ok++; $t+=[int]$r.RoundtripTime } } catch {}; Start-Sleep -Milliseconds 100 }
$pg=@{n=20; ok=$ok; t=$t} } } catch {}
J @{ok=$true; list=@($Ad); signal=$sig; pg=$pg}`,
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
  if(-not $seen.ContainsKey($it.key)){ $n++; $seen[$it.key]=1; $bf=Join-Path $dir ('reg-'+$ts+'-'+$n+'.reg'); reg.exe export $it.key $bf /y | Out-Null; if($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath $bf)){ $seen[$it.key]=2 } }
  if($seen[$it.key] -ne 2){ continue }
  try { if($it.name){ Remove-ItemProperty -LiteralPath ('Registry::'+$it.key) -Name $it.name -ErrorAction Stop } else { Remove-Item -LiteralPath ('Registry::'+$it.key) -Recurse -ErrorAction Stop }; $done++ } catch {}
}
J @{ok=$true; fixed=$done; total=@($P.items).Count; backup=$dir}`,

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
Register-ScheduledTask -TaskName $P.name -Action $a -Principal $pr -Settings $st -Description 'ZeroLag Hub : mesure des images par seconde (PresentMon, Intel) pendant les parties. Lancée seulement par ZeroLag ; retrait depuis ZeroLag (Boost › Compteur FPS).' -Force | Out-Null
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
const LOOP_HEAD = String.raw`$gw=$null; $wifi=$false; $png=$null; $pp0=@{}; $tp0=$null; $nc=[Environment]::ProcessorCount; $gex=(([string]$P.game).ToLower() -replace '\.exe$','')
if($P.ping){ try { $rt=Get-CimInstance Win32_IP4RouteTable -Filter 'Destination=''0.0.0.0''' | Sort-Object Metric1 | Select-Object -First 1
if($rt -and ([string]$rt.NextHop) -match '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)'){ $gw=[string]$rt.NextHop; $png=New-Object System.Net.NetworkInformation.Ping } } catch {}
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
$pg=$null; if($png){ $ok=0; $t=@(); for($i=0;$i -lt 10;$i++){ try { $r=$png.Send($gw,1000,[byte[]]::new(32)); if($r.Status -eq 'Success'){ $ok++; $t+=[int]$r.RoundtripTime } } catch {}; Start-Sleep -Milliseconds 200 }; $pg=@{n=10; ok=$ok; t=$t; wifi=$wifi} }`;
{
  const body = S.monitor.replace(/\nJ @\{cpu=(.*)\}$/s, (m, x) => '\n[Console]::Out.WriteLine((J @{cpu=' + x + '})); [Console]::Out.Flush()');
  if (body === S.monitor) throw new Error('monitorLoop : script moniteur inattendu');
  /* Rapport de partie : un seul PowerShell en priorité basse pour toute la partie, une lecture de la carte graphique toutes les 15 s. */
  /* + bridage du processeur (% Performance Limit : 100 = aucune limite) et ping de la box (passerelle à adresse privée
   * seulement, 10 pings de 32 octets toutes les 15 s, si $P.ping) : rien ne sort du réseau local. */
  const g = S.gpuLite.replace(/\nJ @\{gpu=(.*)\}$/s, (m, x) => '\n' + LOOP_EXTRA + '\n' + LOOP_PROC + '\n[Console]::Out.WriteLine((J @{lim=$lim; pg=$pg; top=$top; gpu=' + x + '})); [Console]::Out.Flush()');
  if (g === S.gpuLite) throw new Error('gpuLoop : script inattendu');
  S.gpuLoop = LOOP_HEAD + '\n$t0=Get-Date\nwhile($true){\n' + g + '\nif(-not (Get-Process -Id $P.pp)){ break }; if(((Get-Date)-$t0).TotalHours -gt 6){ break }; Start-Sleep -Seconds 15 }';
  /* Accueil : carte graphique (utilisation 3D + mémoire vidéo) en continu par un seul PowerShell, au lieu d'un nouveau toutes les 4 s. */
  const gq = S.gpuQuick.replace(/\nJ @\{gpu=(.*)\}$/s, (m, x) => '\n[Console]::Out.WriteLine((J @{gpu=' + x + '})); [Console]::Out.Flush()');
  if (gq === S.gpuQuick) throw new Error('gpuQuickLoop : script inattendu');
  S.gpuQuickLoop = '$t0=Get-Date\nwhile($true){\n' + gq + '\nif(-not (Get-Process -Id $P.pp)){ break }; if(((Get-Date)-$t0).TotalMinutes -gt 30){ break }; Start-Sleep -Milliseconds 1500 }';
  S.monitorLoop = '$t0=Get-Date\nwhile($true){\n' + body + '\nif(-not (Get-Process -Id $P.pp)){ break }; if(((Get-Date)-$t0).TotalMinutes -gt 15){ break }; Start-Sleep -Milliseconds 2000 }';
}

/* Paramètres : JSON en clair dans la variable d'environnement ZL_P du processus PowerShell. */
function build(name, params) {
  if (!S[name]) throw new Error('Script inconnu : ' + name);
  const p = params !== undefined ? '$P=ConvertFrom-Json $env:ZL_P\n' : '';
  return PRE + '\n' + p + S[name].trim();
}
const envFor = params => (params !== undefined ? { ZL_P: JSON.stringify(params) } : {});

module.exports = { build, envFor, names: Object.keys(S), PRE, S };
