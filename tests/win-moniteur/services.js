/* Services proposés par l'optimisation guidée : combien tournent vraiment sur ce Windows, et combien de mémoire et de processeur ils prennent. */
'use strict';
const C = require('../../src/shared/catalog'), { execFile } = require('child_process');
const l = [].concat(...C.TWEAKS.filter(t => t.sub === 'services').map(t => t.services));
const c = "$ErrorActionPreference='SilentlyContinue'; $s=Get-CimInstance Win32_Service; $n=@{}; foreach($x in $s){ if($x.ProcessId){ $n[[int]$x.ProcessId]++ } }; foreach($i in '" + l.join("','") + "'){ $x=$s | Where-Object { $_.Name -eq $i }; if(-not $x){ 'service '+$i+' : absent'; continue }; $p=$null; if($x.ProcessId){ $p=Get-Process -Id $x.ProcessId }; 'service '+$i+' : '+$x.StartMode+' '+$x.State+$(if($p){ ' ; '+[math]::Round($p.PrivateMemorySize64/1MB,1)+' Mo ; processeur '+[math]::Round($p.TotalProcessorTime.TotalSeconds,2)+' s ; services dans ce processus '+$n[[int]$x.ProcessId] }) }; 'service (Windows) '+(Get-CimInstance Win32_OperatingSystem).Caption";
execFile('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', c], { encoding: 'utf8', timeout: 60000 }, (e, o, x) => console.log(o || x));
