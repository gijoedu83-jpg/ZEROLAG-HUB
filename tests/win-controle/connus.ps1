# Programmes non signés mais très répandus, déjà présents sur la machine d'essai ou téléchargés de leur site officiel : l'avis en ligne de Microsoft est-il vraiment consulté ici ?
$T = $env:ZLC; $L = @()
foreach ($p in "$env:ProgramFiles\7-Zip\7z.exe", "$env:ProgramFiles\Git\usr\bin\ls.exe", "$env:ProgramFiles\Git\usr\bin\bash.exe") { if (Test-Path $p) { $L += $p } }
$i = 0; foreach ($u in 'https://www.7-zip.org/a/7z2301-x64.exe', 'https://www.7-zip.org/a/7z2408-x64.exe', 'https://www.7-zip.org/a/7zr.exe', 'https://github.com/yt-dlp/yt-dlp/releases/download/2025.01.15/yt-dlp.exe') { $f = "$T\connu$i-" + (Split-Path $u -Leaf); $i++; curl.exe -sSL --fail --retry 2 --max-time 60 -o $f $u; if (Test-Path $f) { $L += $f } }
# Installateurs publiés : l'avis de Microsoft peut changer avec le temps
$q = foreach ($v in '1.1.0', '1.1.17', '1.1.18', '1.1.19') { $f = "$T\ZeroLag-Hub-Setup-$v.exe"; $L += $f; Start-Process curl.exe -ArgumentList '-sSL', '--fail', '--retry', '3', '-o', $f, "https://github.com/gijoedu83-jpg/ZEROLAG-HUB/releases/download/v$v/ZeroLag-Hub-Setup-$v.exe" -PassThru -NoNewWindow }; $q | Wait-Process
foreach ($p in $L) { "  connu $(Split-Path $p -Leaf) : " + (Get-AuthenticodeSignature $p).Status }
New-Item -ItemType Directory -Force "$T\Dossier ZeroLag" | Out-Null; Copy-Item "$T\temoin.exe" "$T\Dossier ZeroLag\ZeroLag-Hub-Setup-0.0.0.exe"; $L += "$T\Dossier ZeroLag\ZeroLag-Hub-Setup-0.0.0.exe" # nom recherché par releve.ps1
[IO.File]::WriteAllLines("$T\connus.txt", [string[]]$L)
# Confiance transmise : archive contenant un programme inconnu, à extraire plus tard par un programme déjà accepté
New-Item -ItemType Directory -Force "$T\heritage" | Out-Null; 'class P { static void Main() { System.Console.Title = "h"; System.Threading.Thread.Sleep(4000); } }' | Set-Content "$T\h.cs"
$csc = Get-ChildItem "$env:windir\Microsoft.NET\Framework*\v4*\csc.exe" | Select-Object -Last 1; & $csc.FullName /nologo "/out:$T\inconnu.exe" "$T\h.cs"; & "$env:ProgramFiles\7-Zip\7z.exe" a "$T\inconnu.7z" "$T\inconnu.exe" | Out-Null; "  archive : " + (Test-Path "$T\inconnu.7z")
# Détail de l'avis dans le journal de Windows (réglage de diagnostic documenté par Microsoft)
reg.exe add 'HKLM\SYSTEM\CurrentControlSet\Control\CI' /v TestFlags /t REG_DWORD /d 0x100 /f | Out-Null
Get-Service appidsvc, appid, applockerfltr, WinDefend -ErrorAction SilentlyContinue | ForEach-Object { "  service $($_.Name) : $($_.Status)" }
'  SmartScreen : ' + (Test-Path "$env:windir\System32\smartscreen.exe")
