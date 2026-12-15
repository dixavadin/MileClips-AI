$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$launcher = Join-Path $root 'iniciar_mileclips.bat'
$env:MILECLIPS_LAUNCHED_BY_SPLASH = '1'
$statusFile = Join-Path $env:TEMP 'mileclips-startup-status.txt'
$form = New-Object System.Windows.Forms.Form
$form.Text = 'MileClips AI'
$form.Size = New-Object System.Drawing.Size(640, 430)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'None'
$form.MaximizeBox = $false
$form.MinimizeBox = $false
$form.TopMost = $true
$form.BackColor = [System.Drawing.Color]::FromArgb(8, 13, 27)
$form.ForeColor = [System.Drawing.Color]::White
$logo = New-Object System.Windows.Forms.Label
$logo.Text = '▶'
$logo.Font = New-Object System.Drawing.Font('Segoe UI Symbol', 62, [System.Drawing.FontStyle]::Bold)
$logo.ForeColor = [System.Drawing.Color]::FromArgb(255, 53, 72)
$logo.TextAlign = 'MiddleCenter'
$logo.Location = New-Object System.Drawing.Point(240, 42)
$logo.Size = New-Object System.Drawing.Size(160, 112)
$form.Controls.Add($logo)
$title = New-Object System.Windows.Forms.Label
$title.Text = 'MileClips AI'
$title.Font = New-Object System.Drawing.Font('Segoe UI', 30, [System.Drawing.FontStyle]::Bold)
$title.ForeColor = [System.Drawing.Color]::White
$title.TextAlign = 'MiddleCenter'
$title.Location = New-Object System.Drawing.Point(30, 150)
$title.Size = New-Object System.Drawing.Size(580, 58)
$form.Controls.Add($title)
$tag = New-Object System.Windows.Forms.Label
$tag.Text = 'STUDIO DE CRIAÇÃO'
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
      try { $subtitle.Text = (Get-Content -LiteralPath $statusFile -Raw -ErrorAction Stop).Trim() } catch {}
    }
    $mileWindow = Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Id -ne $PID -and $_.MainWindowTitle -like '*MileClips*' -and $_.MainWindowHandle -ne 0 } | Select-Object -First 1
    if ($mileWindow) { $timer.Stop(); $form.Close(); return }
    if ($script:launcherProcess -and $script:launcherProcess.HasExited) {
      $timer.Stop()
      $subtitle.Text = 'Falha ao iniciar. Verifique os logs na pasta backend.'
      $subtitle.ForeColor = [System.Drawing.Color]::FromArgb(255, 125, 135)
    }
})
try {
    $script:launcherProcess = Start-Process -FilePath $env:ComSpec -ArgumentList @('/c', ('"' + $launcher + '"')) -WorkingDirectory $root -WindowStyle Hidden -PassThru
    $timer.Start()
    [void]$form.ShowDialog()
} catch {
    [System.Windows.Forms.MessageBox]::Show('Não foi possível abrir o inicializador: ' + $_.Exception.Message, 'MileClips', 'OK', 'Error') | Out-Null
} finally {
    $timer.Stop()
    $timer.Dispose()
    $form.Dispose()
}
