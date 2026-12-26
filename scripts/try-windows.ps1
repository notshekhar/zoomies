# Tries an installed Zoomies on a real Windows desktop: it must see the windows
# there, know a full-screen program from an ordinary one, and show an animal.
# Leaves pictures of the screen in apps/zoomies/release/screen-*.png.
$ErrorActionPreference = 'Stop'

$zoomies = "$env:LOCALAPPDATA\Programs\Zoomies"
$env:ADDON = "$zoomies\resources\app.asar.unpacked\dist\native\desktop.node"
$app = Resolve-Path "$PSScriptRoot\..\apps\zoomies"

function Ask-Desktop([string] $question) {
    $answer = node -e "console.log(JSON.stringify(require(process.env.ADDON).$question()))"
    if ($LASTEXITCODE) { throw "the addon could not answer $question()" }
    Write-Host "$question() = $answer"
    # A list of one would otherwise come out as the one thing in it.
    ConvertFrom-Json "$answer" -NoEnumerate
}

Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -Namespace Zoomies -Name Gdi -MemberDefinition @'
[DllImport("user32.dll")] public static extern IntPtr GetDC(IntPtr window);
[DllImport("gdi32.dll")] public static extern bool BitBlt(IntPtr to, int x, int y, int width, int height, IntPtr from, int fromX, int fromY, uint how);
'@

function Save-Screen([string] $path) {
    # SRCCOPY and CAPTUREBLT: a see-through window, like the pet's, is only in
    # the picture when asked for, and .NET's own CopyFromScreen cannot ask.
    $everything = 0x40CC0020
    $screen = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    $picture = New-Object System.Drawing.Bitmap $screen.Width, $screen.Height
    $graphics = [System.Drawing.Graphics]::FromImage($picture)
    $ink = $graphics.GetHdc()
    [void][Zoomies.Gdi]::BitBlt($ink, 0, 0, $screen.Width, $screen.Height, [Zoomies.Gdi]::GetDC([IntPtr]::Zero), 0, 0, $everything)
    $graphics.ReleaseHdc($ink)
    $picture.Save($path)
}

Start-Process notepad
Start-Sleep 5
if (-not (Ask-Desktop 'windows').Count) { throw 'it sees no window' }
if (Ask-Desktop 'fullScreen') { throw 'it takes an ordinary window for a full-screen one' }

$smoke = Start-Job { Set-Location $using:app; bun smoke.ts "$using:zoomies\Zoomies.exe" 10 2>&1 }
foreach ($number in 1..4) {
    Start-Sleep 4
    Save-Screen "$app\release\screen-$number.png"
}
# A job is "Completed" even when the program in it failed, so its words decide.
$said = $smoke | Wait-Job | Receive-Job | Out-String
Write-Host $said
if ($said -notmatch 'there is an animal') { throw 'no animal came' }
if ($said -match 'cannot see the desktop') { throw 'the app itself could not load the addon' }

$film = Start-Process pwsh -PassThru -ArgumentList '-NoProfile', '-Command', @'
Add-Type -AssemblyName System.Windows.Forms
$form = New-Object System.Windows.Forms.Form -Property @{ FormBorderStyle = 'None'; WindowState = 'Maximized'; TopMost = $true }
$form.Add_Shown({ $form.Activate() })
[void]$form.ShowDialog()
'@
Start-Sleep 6
$isFullScreen = Ask-Desktop 'fullScreen'
Stop-Process $film.Id
if (-not $isFullScreen) { throw 'it does not notice a full-screen program' }
