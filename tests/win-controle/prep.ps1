# Machine d'essai jetable seulement. Prépare la règle d'exemple de Microsoft qui reproduit le Contrôle intelligent des applications, sans et avec un éditeur d'essai reconnu.
$ErrorActionPreference = 'Stop'; $T = $env:ZLC; New-Item -ItemType Directory -Force $T | Out-Null
$src = "$env:windir\schemas\CodeIntegrity\ExamplePolicies\SmartAppControl.xml"
"Windows : " + (Get-CimInstance Win32_OperatingSystem).Caption + ' ' + [Environment]::OSVersion.Version
"état d'origine : " + (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy' -ErrorAction SilentlyContinue).VerifiedAndReputablePolicyState
if (-not (Test-Path $src)) { 'exemples présents : ' + ((Get-ChildItem (Split-Path $src)).Name -join ', '); throw 'règle d’exemple absente' }
$x = [xml](Get-Content $src); "options d'origine : " + (($x.SiPolicy.Rules.Rule | ForEach-Object { $_.Option }) -join ' | ')
# Seule modification demandée par Microsoft : l'option réservée à la vraie fonction. Le mode observation est retiré s'il est présent.
foreach ($r in @($x.SiPolicy.Rules.Rule)) { if ($r.Option -match 'Conditional Windows Lockdown|Audit Mode') { [void]$r.ParentNode.RemoveChild($r) } }
$c = New-SelfSignedCertificate -Type CodeSigningCert -Subject 'CN=Essai ZeroLag' -CertStoreLocation Cert:\CurrentUser\My
Export-Certificate -Cert $c -FilePath "$T\essai.cer" | Out-Null; Import-Certificate "$T\essai.cer" -CertStoreLocation Cert:\LocalMachine\Root | Out-Null
$ids = @{}
foreach ($n in 'a', 'b') {
  $f = "$T\$n.xml"; $x.Save($f); Set-CIPolicyIdInfo -FilePath $f -PolicyName "Essai $n" -ResetPolicyID | Out-Null
  if ($n -eq 'b') { Add-SignerRule -FilePath $f -CertificatePath "$T\essai.cer" -User }
  $ids[$n] = ([xml](Get-Content $f)).SiPolicy.PolicyID; ConvertFrom-CIPolicy $f "$T\$($ids[$n]).cip" | Out-Null; "règle $n : $($ids[$n])"
}
$ids | ConvertTo-Json | Set-Content "$T\ids.json"
# Programme témoin, compilé ici : personne ne le connaît
$csc = Get-ChildItem "$env:windir\Microsoft.NET\Framework*\v4*\csc.exe" | Select-Object -Last 1
'class P { static void Main() { System.Threading.Thread.Sleep(4000); } }' | Set-Content "$T\temoin.cs"; & $csc.FullName /nologo "/out:$T\temoin.exe" "$T\temoin.cs"; "témoin : " + (Test-Path "$T\temoin.exe")
$u = 'https://github.com/gijoedu83-jpg/ZEROLAG-HUB/releases/download/'
$l = @("v1.1.0/ZeroLag-Hub-Setup-1.1.0.exe", "v1.1.10/ZeroLag-Hub-Setup-1.1.10.exe", "v1.1.17/ZeroLag-Hub-Setup-1.1.17.exe", "v1.1.18/ZeroLag-Hub-Setup-1.1.18.exe", "v1.1.19/ZeroLag-Hub-Setup-1.1.19.exe", "v1.1.19/ZeroLag-Hub-Portable-1.1.19.zip")
$p = $l | ForEach-Object { Start-Process curl.exe -ArgumentList '-sSL', '--fail', '--retry', '3', '-o', "$T\$(Split-Path $_ -Leaf)", ($u + $_) -PassThru -NoNewWindow }; $p | Wait-Process
New-Item -ItemType Directory -Force "$T\nu", "$T\signe" | Out-Null; tar.exe -xf "$T\ZeroLag-Hub-Portable-1.1.19.zip" -C "$T\nu"; Copy-Item "$T\nu\*" "$T\signe" -Recurse
foreach ($f in Get-ChildItem "$T\nu" -Recurse -Include *.exe, *.dll, *.node) { $s = Get-AuthenticodeSignature $f.FullName; "  fichier $($f.Name) : $($s.Status) " + $(if ($s.SignerCertificate) { ($s.SignerCertificate.Subject -split ',')[0] }) }
# Comme avec SignPath : seuls nos fichiers sont signés, pas ceux d'Electron
Copy-Item "$T\ZeroLag-Hub-Setup-1.1.19.exe" "$T\setup-signe.exe"
foreach ($f in "$T\signe\ZeroLag Hub.exe", "$T\setup-signe.exe") { "signature d'essai : " + (Set-AuthenticodeSignature -FilePath $f -Certificate $c -HashAlgorithm SHA256).Status }
appidtel.exe start | Out-Null; "avis en ligne de Microsoft démarré : $LASTEXITCODE"
