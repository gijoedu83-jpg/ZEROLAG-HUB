/* Moniteur : combien de temps prend chaque lecture sur un Windows réel, PC calme puis chargé (500 programmes) ?
 * Compare l'ancienne lecture (WMI, une famille de compteurs après l'autre) et la lecture directe (.NET, même données brutes). */
'use strict';
const { spawn, execFile } = require('child_process');
const run = c => new Promise(r => execFile('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', "$ErrorActionPreference='SilentlyContinue'; $ProgressPreference='SilentlyContinue'; [Console]::OutputEncoding=[Text.Encoding]::UTF8; " + c], { encoding: 'utf8', timeout: 170000, maxBuffer: 3e7 }, (e, o, x) => r(String(o || '') + (e && !o ? String(x || e.message).slice(0, 600) : ''))));
const WMI = ['PerfOS_Processor', 'GPUPerformanceCounters_GPUProcessMemory', 'GPUPerformanceCounters_GPUEngine', 'GPUPerformanceCounters_GPUAdapterMemory', 'PerfProc_Process', 'PerfDisk_LogicalDisk', 'Tcpip_NetworkInterface', 'PerfProc_Thread'];
const NET = ['Processor', 'GPU Process Memory', 'GPU Engine', 'GPU Adapter Memory', 'Process', 'LogicalDisk', 'Network Interface', 'Thread'];
const T = "$w=[Diagnostics.Stopwatch]::StartNew(); ", chrono = (n, c) => T + '$k=@(' + c + ").Count; '" + n + " : ' + $w.ElapsedMilliseconds + ' ms, ' + $k; ";
async function serie(nom) {
  console.log('\n===== ' + nom); let c = '';
  for (let i = 1; i < 4; i++) for (const x of WMI) c += chrono('WMI ' + i + ' ' + x, 'Get-CimInstance Win32_PerfFormattedData_' + x);
  console.log(await run(c)); c = '';
  c = ''; for (let i = 1; i < 3; i++) { c += chrono('FILTRE ' + i + ' GPUEngine', "Get-CimInstance -Query 'SELECT Name,UtilizationPercentage FROM Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine WHERE UtilizationPercentage>0'") + chrono('FILTRE ' + i + ' Thread', "Get-CimInstance -Query 'SELECT Name,PercentProcessorTime FROM Win32_PerfFormattedData_PerfProc_Thread WHERE PercentProcessorTime>0'") + chrono('FILTRE ' + i + ' Process', "Get-CimInstance -Query 'SELECT Name,IDProcess,PercentProcessorTime,WorkingSetPrivate FROM Win32_PerfFormattedData_PerfProc_Process WHERE PercentProcessorTime>0 OR WorkingSetPrivate>20971520'"); }
  console.log(await run(c)); c = '';
  for (let i = 1; i < 4; i++) for (const x of NET) c += T + "$d=$null; try { $d=(New-Object Diagnostics.PerformanceCounterCategory '" + x + "').ReadCategory() } catch { '   ' + $_.Exception.Message }; $k=0; foreach($q in $d.Values){ $k=$q.Count; break }; 'NET " + i + ' ' + x + " : ' + $w.ElapsedMilliseconds + ' ms, ' + $k + ' lignes, ' + $d.Count + ' colonnes'; ";
  console.log(await run(c));
  console.log(await run(chrono('Get-Process', 'Get-Process') + chrono('Get-Process encore', 'Get-Process') + chrono('chemins', 'Get-Process | ForEach-Object { $_.Path }') + "'culture ' + [Globalization.CultureInfo]::CurrentCulture.Name"));
  console.log(await run("Get-Counter -ListSet 'GPU*' | ForEach-Object { $_.CounterSetName + ' : ' + @($_.PathsWithInstances).Count + ' ; ' + (@($_.PathsWithInstances) | Select-Object -First 2 | Out-String) }"));
  // L'app elle-même : la boucle livrée, telle quelle
  const PS = require('../../src/main/ps-scripts'), B = require('../../src/main/backend-win'); void PS; const t = Date.now(); let n = 0, prev = t;
  await new Promise(res => { const s = B.psStream('monitorLoop', { pp: process.pid }, r => { const m = Date.now(); console.log('BOUCLE ' + (++n) + ' : ' + (m - prev) + ' ms, ' + [].concat(r.procs || []).length + ' programmes, gpu ' + r.gpu); prev = m; if (n >= 4) s.stop(); }, m => { console.log('fin : ' + String(m).slice(0, 300)); res(); }); setTimeout(() => s.stop(), 60000); });
}
(async () => {
  await serie('PC calme');
  const l = []; for (let i = 0; i < 260; i++) { l.push(spawn('ping.exe', ['-n', '900', '-w', '1000', '127.0.0.1'], { stdio: 'ignore', windowsHide: true, detached: true })); if (i % 20 === 0) await new Promise(r => setTimeout(r, 200)); }
  await new Promise(r => setTimeout(r, 4000)); await serie('PC chargé'); l.forEach(p => { try { p.kill(); } catch (e) {} }); process.exit(0);
})();
