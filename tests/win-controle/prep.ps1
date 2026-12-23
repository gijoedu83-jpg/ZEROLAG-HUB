# Machine d'essai jetable seulement. Prépare la règle d'exemple de Microsoft qui reproduit le Contrôle intelligent des applications, avec un éditeur d'essai reconnu.
# FAB : dossier d'une fabrication signée pour l'essai (installateur, zip, essai.cer). Sans FAB : seulement la règle, pour l'essai des fichiers d'Electron.
$ErrorActionPreference = 'Stop'; $T = $env:ZLC; New-Item -ItemType Directory -Force $T | Out-Null
$src = "$env:windir\schemas\CodeIntegrity\ExamplePolicies\SmartAppControl.xml"
"Windows : " + (Get-CimInstance Win32_OperatingSystem).Caption + ' ' + [Environment]::OSVersion.Version
$x = [xml](Get-Content $src)
# Seule modification demandée par Microsoft : l'option réservée à la vraie fonction.
foreach ($r in @($x.SiPolicy.Rules.Rule)) { if ($r.Option -match 'Conditional Windows Lockdown|Audit Mode') { [void]$r.ParentNode.RemoveChild($r) } }
$f = "$T\b.xml"; $x.Save($f); Set-CIPolicyIdInfo -FilePath $f -PolicyName 'VerifiedAndReputableEssai' -ResetPolicyID | Out-Null
if ($env:FAB) { Import-Certificate "$env:FAB\essai.cer" -CertStoreLocation Cert:\LocalMachine\Root | Out-Null; Add-SignerRule -FilePath $f -CertificatePath "$env:FAB\essai.cer" -User }
$id = ([xml](Get-Content $f)).SiPolicy.PolicyID; ConvertFrom-CIPolicy $f "$T\$id.cip" | Out-Null; $id | Set-Content "$T\id.txt" -Encoding ascii
# Programme témoin, compilé ici : personne ne le connaît
$csc = Get-ChildItem "$env:windir\Microsoft.NET\Framework*\v4*\csc.exe" | Select-Object -Last 1
'class P { static void Main() { System.Threading.Thread.Sleep(4000); } }' | Set-Content "$T\temoin.cs"; & $csc.FullName /nologo "/out:$T\temoin.exe" "$T\temoin.cs"
if ($env:FAB) {
  New-Item -ItemType Directory -Force "$T\app" | Out-Null; tar.exe -xf (Get-ChildItem "$env:FAB" -Recurse -Filter *.zip | Select-Object -First 1).FullName -C "$T\app"; Copy-Item (Get-ChildItem "$env:FAB" -Recurse -Filter *Setup*.exe | Select-Object -First 1).FullName "$T\setup.exe"
  foreach ($f in Get-ChildItem "$T\app", "$T\setup.exe" -Recurse -Include *.exe, *.dll, *.node) { $s = Get-AuthenticodeSignature $f.FullName; "  fichier $($f.Name) : $($s.Status) " + $(if ($s.SignerCertificate) { ($s.SignerCertificate.Subject -split ',')[0] }) }
}
appidtel.exe start | Out-Null; "avis en ligne de Microsoft démarré : $LASTEXITCODE"
