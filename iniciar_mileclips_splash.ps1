$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$launcher = Join-Path $root 'iniciar_mileclips.bat'
$env:MILECLIPS_LAUNCHED_BY_SPLASH = '1'
$statusFile = Join-Path $env:TEMP 'mileclips-startup-status.txt'
$brandingPath = Join-Path $env:APPDATA 'MileClips AI\branding.json'
$branding = @{ name = 'MileClips AI'; logoDataUrl = '' }
try {
    if (Test-Path -LiteralPath $brandingPath) {
        $loadedBranding = Get-Content -LiteralPath $brandingPath -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($loadedBranding.name) { $branding.name = [string]$loadedBranding.name }
        if ($loadedBranding.logoDataUrl) { $branding.logoDataUrl = [string]$loadedBranding.logoDataUrl }
    }
} catch {}


$form = New-Object System.Windows.Forms.Form
$form.Text = $branding.name
$form.Size = New-Object System.Drawing.Size(640, 430)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'None'
$form.MaximizeBox = $false
$form.MinimizeBox = $false
$form.TopMost = $true
$form.BackColor = [System.Drawing.Color]::FromArgb(8, 13, 27)
$form.ForeColor = [System.Drawing.Color]::White

# Draw the brand mark with vector shapes; no symbol-font dependency.
$logo = New-Object System.Windows.Forms.Panel
$logo.Location = New-Object System.Drawing.Point(240, 42)
$logo.Size = New-Object System.Drawing.Size(160, 112)
$logo.BackColor = [System.Drawing.Color]::FromArgb(8, 13, 27)
$logo.Add_Paint({
    param($sender, $eventArgs)
    $g = $eventArgs.Graphics
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $rect = New-Object System.Drawing.Rectangle(29, 5, 102, 102)
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $radius = 20
    $diameter = $radius * 2
    $path.AddArc($rect.X, $rect.Y, $diameter, $diameter, 180, 90)
    $path.AddArc($rect.Right - $diameter, $rect.Y, $diameter, $diameter, 270, 90)
    $path.AddArc($rect.Right - $diameter, $rect.Bottom - $diameter, $diameter, $diameter, 0, 90)
    $path.AddArc($rect.X, $rect.Bottom - $diameter, $diameter, $diameter, 90, 90)
    $path.CloseFigure()
    $fill = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(16, 26, 48))
    $edge = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(40, 120, 189), 3)
    $g.FillPath($fill, $path)
    $g.DrawPath($edge, $path)
    $accent = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 53, 72), 6)
    $accent.DashPattern = [single[]](2, 2)
    $g.DrawLine($accent, 43, 22, 117, 22)
    $g.DrawLine($accent, 43, 90, 117, 90)
    $points = [System.Drawing.Point[]]@(
      (New-Object System.Drawing.Point(67, 38)),
      (New-Object System.Drawing.Point(67, 80)),
      (New-Object System.Drawing.Point(101, 59))
    )
    $play = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
    $g.FillPolygon($play, $points)
    $fill.Dispose(); $edge.Dispose(); $accent.Dispose(); $play.Dispose(); $path.Dispose()
})
if ($branding.logoDataUrl -match '^data:image/(png|jpeg);base64,([A-Za-z0-9+/=]+)

$title = New-Object System.Windows.Forms.Label
$title.Text = $branding.name
$title.Font = New-Object System.Drawing.Font('Segoe UI', 30, [System.Drawing.FontStyle]::Bold)
$title.ForeColor = [System.Drawing.Color]::White
$title.TextAlign = 'MiddleCenter'
$title.Location = New-Object System.Drawing.Point(30, 150)
$title.Size = New-Object System.Drawing.Size(580, 58)
$form.Controls.Add($title)

$tag = New-Object System.Windows.Forms.Label
$tag.Text = [string]::Concat('Est', [char]250, 'dio de Cria', [char]231, [char]227, 'o')
$tag.Font = New-Object System.Drawing.Font('Segoe UI', 9)
$tag.ForeColor = [System.Drawing.Color]::FromArgb(170, 190, 220)
$tag.TextAlign = 'MiddleCenter'
$tag.Location = New-Object System.Drawing.Point(30, 208)
$tag.Size = New-Object System.Drawing.Size(580, 24)
$form.Controls.Add($tag)

$subtitle = New-Object System.Windows.Forms.Label
$subtitle.Text = 'Preparando o aplicativo...'
$subtitle.Font = New-Object System.Drawing.Font('Segoe UI', 12)
$subtitle.ForeColor = [System.Drawing.Color]::FromArgb(225, 232, 245)
$subtitle.TextAlign = 'MiddleCenter'
$subtitle.Location = New-Object System.Drawing.Point(35, 285)
$subtitle.Size = New-Object System.Drawing.Size(570, 35)
$form.Controls.Add($subtitle)

$track = New-Object System.Windows.Forms.Panel
$track.Location = New-Object System.Drawing.Point(105, 340)
$track.Size = New-Object System.Drawing.Size(430, 7)
$track.BackColor = [System.Drawing.Color]::FromArgb(48, 55, 77)
$form.Controls.Add($track)
$bar = New-Object System.Windows.Forms.Panel
$bar.Location = New-Object System.Drawing.Point(0, 0)
$bar.Size = New-Object System.Drawing.Size(150, 7)
$bar.BackColor = [System.Drawing.Color]::FromArgb(255, 53, 72)
$track.Controls.Add($bar)

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 250
$script:position = 0
$script:direction = 1
$script:launcherProcess = $null
$timer.Add_Tick({
    $script:position += 12 * $script:direction
    if ($script:position -ge ($track.Width - $bar.Width)) { $script:direction = -1 }
    if ($script:position -le 0) { $script:direction = 1 }
    $bar.Left = $script:position
    if (Test-Path -LiteralPath $statusFile) {
      try { $subtitle.Text = (Get-Content -LiteralPath $statusFile -Raw -Encoding UTF8 -ErrorAction Stop).Trim() } catch {}
    }
    $mileWindow = Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Id -ne $PID -and $_.MainWindowTitle -like '*MileClips*' -and $_.MainWindowHandle -ne 0 } | Select-Object -First 1
    if ($mileWindow) { $timer.Stop(); $form.Close(); return }
    if ($script:launcherProcess -and $script:launcherProcess.HasExited) {
      $timer.Stop()
      $subtitle.Text = 'Startup failed. Check backend logs.'
      $subtitle.ForeColor = [System.Drawing.Color]::FromArgb(255, 125, 135)
    }
})
try {
    $script:launcherProcess = Start-Process -FilePath $env:ComSpec -ArgumentList @('/c', ('"' + $launcher + '"')) -WorkingDirectory $root -WindowStyle Hidden -PassThru
    $timer.Start()
    [void]$form.ShowDialog()
} catch {
    [System.Windows.Forms.MessageBox]::Show('Could not start MileClips: ' + $_.Exception.Message, 'MileClips', 'OK', 'Error') | Out-Null
} finally {
    $timer.Stop()
    $timer.Dispose()
    $form.Dispose()
}
) {
    try {
        $imageBytes = [Convert]::FromBase64String($Matches[2])
        $memory = New-Object System.IO.MemoryStream(,$imageBytes)
        $customImage = [System.Drawing.Image]::FromStream($memory)
        $picture = New-Object System.Windows.Forms.PictureBox
        $picture.Location = New-Object System.Drawing.Point(250, 42)
        $picture.Size = New-Object System.Drawing.Size(140, 105)
        $picture.SizeMode = [System.Windows.Forms.PictureBoxSizeMode]::Zoom
        $picture.Image = $customImage
        $logo.Visible = $false
        $form.Controls.Add($picture)
    } catch { $form.Controls.Add($logo) }
} else { $form.Controls.Add($logo) }

$title = New-Object System.Windows.Forms.Label
$title.Text = $branding.name
$title.Font = New-Object System.Drawing.Font('Segoe UI', 30, [System.Drawing.FontStyle]::Bold)
$title.ForeColor = [System.Drawing.Color]::White
$title.TextAlign = 'MiddleCenter'
$title.Location = New-Object System.Drawing.Point(30, 150)
$title.Size = New-Object System.Drawing.Size(580, 58)
$form.Controls.Add($title)

$tag = New-Object System.Windows.Forms.Label
$tag.Text = [string]::Concat('Est', [char]250, 'dio de Cria', [char]231, [char]227, 'o')
$tag.Font = New-Object System.Drawing.Font('Segoe UI', 9)
$tag.ForeColor = [System.Drawing.Color]::FromArgb(170, 190, 220)
$tag.TextAlign = 'MiddleCenter'
$tag.Location = New-Object System.Drawing.Point(30, 208)
$tag.Size = New-Object System.Drawing.Size(580, 24)
$form.Controls.Add($tag)

$subtitle = New-Object System.Windows.Forms.Label
$subtitle.Text = 'Preparando o aplicativo...'
$subtitle.Font = New-Object System.Drawing.Font('Segoe UI', 12)
$subtitle.ForeColor = [System.Drawing.Color]::FromArgb(225, 232, 245)
$subtitle.TextAlign = 'MiddleCenter'
$subtitle.Location = New-Object System.Drawing.Point(35, 285)
$subtitle.Size = New-Object System.Drawing.Size(570, 35)
$form.Controls.Add($subtitle)

$track = New-Object System.Windows.Forms.Panel
$track.Location = New-Object System.Drawing.Point(105, 340)
$track.Size = New-Object System.Drawing.Size(430, 7)
$track.BackColor = [System.Drawing.Color]::FromArgb(48, 55, 77)
$form.Controls.Add($track)
$bar = New-Object System.Windows.Forms.Panel
$bar.Location = New-Object System.Drawing.Point(0, 0)
$bar.Size = New-Object System.Drawing.Size(150, 7)
$bar.BackColor = [System.Drawing.Color]::FromArgb(255, 53, 72)
$track.Controls.Add($bar)

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 250
$script:position = 0
$script:direction = 1
$script:launcherProcess = $null
$timer.Add_Tick({
    $script:position += 12 * $script:direction
    if ($script:position -ge ($track.Width - $bar.Width)) { $script:direction = -1 }
    if ($script:position -le 0) { $script:direction = 1 }
    $bar.Left = $script:position
    if (Test-Path -LiteralPath $statusFile) {
      try { $subtitle.Text = (Get-Content -LiteralPath $statusFile -Raw -Encoding UTF8 -ErrorAction Stop).Trim() } catch {}
    }
    $mileWindow = Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Id -ne $PID -and $_.MainWindowTitle -like '*MileClips*' -and $_.MainWindowHandle -ne 0 } | Select-Object -First 1
    if ($mileWindow) { $timer.Stop(); $form.Close(); return }
    if ($script:launcherProcess -and $script:launcherProcess.HasExited) {
      $timer.Stop()
      $subtitle.Text = 'Startup failed. Check backend logs.'
      $subtitle.ForeColor = [System.Drawing.Color]::FromArgb(255, 125, 135)
    }
})
try {
    $script:launcherProcess = Start-Process -FilePath $env:ComSpec -ArgumentList @('/c', ('"' + $launcher + '"')) -WorkingDirectory $root -WindowStyle Hidden -PassThru
    $timer.Start()
    [void]$form.ShowDialog()
} catch {
    [System.Windows.Forms.MessageBox]::Show('Could not start MileClips: ' + $_.Exception.Message, 'MileClips', 'OK', 'Error') | Out-Null
} finally {
    $timer.Stop()
    $timer.Dispose()
    $form.Dispose()
}
