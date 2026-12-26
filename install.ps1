# Installs Zoomies on Windows, for whoever runs it; it needs no administrator.
#   irm https://raw.githubusercontent.com/notshekhar/zoomies/main/install.ps1 | iex
# To remove it: Settings, Apps, Installed apps, Zoomies.
$ErrorActionPreference = 'Stop'
# Windows PowerShell draws its progress bar so slowly that the download waits for it.
$ProgressPreference = 'SilentlyContinue'

# ZOOMIES_RELEASES is for trying a build that is not released yet.
$releases = if ($env:ZOOMIES_RELEASES) { $env:ZOOMIES_RELEASES } else { 'https://github.com/notshekhar/zoomies/releases/latest/download' }
$file = 'Zoomies-Setup.exe'
$folder = Join-Path ([IO.Path]::GetTempPath()) "zoomies-$([Guid]::NewGuid())"
New-Item -ItemType Directory $folder | Out-Null

try {
    Write-Host "Downloading $file"
    Invoke-WebRequest "$releases/$file" -OutFile "$folder\$file" -UseBasicParsing
    Invoke-WebRequest "$releases/SHA256SUMS" -OutFile "$folder\SHA256SUMS" -UseBasicParsing
    $wanted = (Select-String "$folder\SHA256SUMS" -Pattern "^(\w{64}) [ *]$([Regex]::Escape($file))$").Matches[0].Groups[1].Value
    if ((Get-FileHash "$folder\$file" -Algorithm SHA256).Hash -ne $wanted) { throw 'The download is damaged. Try again.' }

    $setup = Start-Process "$folder\$file" -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART' -Wait -PassThru
    if ($setup.ExitCode) { throw "The installer stopped with $($setup.ExitCode)." }
} finally {
    Remove-Item -Recurse -Force $folder
}

Start-Process "$env:LOCALAPPDATA\Programs\Zoomies\Zoomies.exe"
Write-Host 'Zoomies is installed. Look for the paw next to the clock.'
