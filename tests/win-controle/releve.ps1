$e = Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-CodeIntegrity/Operational'; Id=3077,3099} -ErrorAction SilentlyContinue
"Protection : $((Get-MpComputerStatus).SmartAppControlState)"
Get-Item "$env:LOCALAPPDATA\Programs\zerolag-hub\ZeroLag Hub.exe" -ErrorAction SilentlyContinue | ForEach-Object { "ZeroLag installé : $($_.VersionInfo.ProductVersion), le $($_.CreationTime)" }
"Journal : $(@($e).Count) lignes depuis le $(@($e)[-1].TimeCreated)"
$e | Where-Object Id -eq 3099 | Where-Object Message -match 'VerifiedAndReputable' | Group-Object { [regex]::Match($_.Message, 'VerifiedAndReputable\w*').Value } | ForEach-Object { "$($_.Name) : du $($_.Group[-1].TimeCreated) au $($_.Group[0].TimeCreated)" }
$e | Where-Object Id -eq 3077 | Where-Object Message -match 'ZeroLag' | ForEach-Object { "$($_.TimeCreated) bloqué : " + [regex]::Match($_.Message, '[^\\]*ZeroLag[^\\]*?\.(exe|dll)').Value } | Select-Object -First 15
