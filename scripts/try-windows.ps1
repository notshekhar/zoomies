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

# The app has a window for the pet only while it is out. The port is smoke.ts's.
function Test-Pet {
    (curl.exe --silent --show-error http://127.0.0.1:47611/json | Out-String) -match 'pet\.html'
}

Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -Namespace Zoomies -Name Native -MemberDefinition @'
[DllImport("user32.dll")] public static extern IntPtr GetDC(IntPtr window);
[DllImport("gdi32.dll")] public static extern bool BitBlt(IntPtr to, int x, int y, int width, int height, IntPtr from, int fromX, int fromY, uint how);
[DllImport("user32.dll")] public static extern void mouse_event(uint what, uint x, uint y, uint data, UIntPtr extra);
'@

function Save-Screen([string] $path) {
    # SRCCOPY and CAPTUREBLT: a see-through window, like the pet's, is only in
    # the picture when asked for, and .NET's own CopyFromScreen cannot ask.
    $everything = 0x40CC0020
    $screen = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    $picture = New-Object System.Drawing.Bitmap $screen.Width, $screen.Height
    $graphics = [System.Drawing.Graphics]::FromImage($picture)
    $ink = $graphics.GetHdc()
    [void][Zoomies.Native]::BitBlt($ink, 0, 0, $screen.Width, $screen.Height, [Zoomies.Native]::GetDC([IntPtr]::Zero), 0, 0, $everything)
    $graphics.ReleaseHdc($ink)
    $picture.Save($path)
}

# A window may not put itself in front of what somebody works in. A click on it does.
function Click-Middle {
    $screen = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    [System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point ($screen.Width / 2), ($screen.Height / 2)
    [Zoomies.Native]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero)
    [Zoomies.Native]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero)
}

Start-Process notepad
Start-Sleep 5
if (-not (Ask-Desktop 'windows').Count) { throw 'it sees no window' }
if (Ask-Desktop 'fullScreen') { throw 'it takes an ordinary window for a full-screen one' }

$smoke = Start-Job { Set-Location $using:app; bun smoke.ts "$using:zoomies\Zoomies.exe" 30 2>&1 }
foreach ($number in 1..2) {
    Start-Sleep 5
    Save-Screen "$app\release\screen-$number.png"
}

$film = Start-Process pwsh -PassThru -ArgumentList '-NoProfile', '-Command', @'
Add-Type -AssemblyName System.Windows.Forms
$form = New-Object System.Windows.Forms.Form -Property @{ FormBorderStyle = 'None'; WindowState = 'Maximized'; TopMost = $true }
[void]$form.ShowDialog()
'@
Start-Sleep 5
Click-Middle
Start-Sleep 2
$isFullScreen = Ask-Desktop 'fullScreen'
$isThereInFilm = Test-Pet
Save-Screen "$app\release\screen-film.png"
Stop-Process $film.Id
Start-Sleep 5
$isBack = Test-Pet
Save-Screen "$app\release\screen-3.png"
Write-Host "there during the film: $isThereInFilm, back after it: $isBack"

# A job is "Completed" even when the program in it failed, so its words decide.
$said = $smoke | Wait-Job | Receive-Job | Out-String
Write-Host $said
if ($said -notmatch 'there is an animal') { throw 'no animal came' }
if ($said -match 'went away by itself') { throw 'the app crashed' }
if ($said -match 'cannot see the desktop') { throw 'the app itself could not load the addon' }
if (-not $isFullScreen) { throw 'it does not notice a full-screen program' }
if ($isThereInFilm) { throw 'it stays in front of a film' }
if (-not $isBack) { throw 'it does not come back after the film' }
