$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$launcher = Join-Path $root 'iniciar_mileclips.bat'
$env:MILECLIPS_LAUNCHED_BY_SPLASH = '1'
$form = New-Object System.Windows.Forms.Form
$form.Text = 'MileClips'
$form.Size = New-Object System.Drawing.Size(560, 330)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.MinimizeBox = $false
$form.TopMost = $true
$form.BackColor = [System.Drawing.Color]::FromArgb(8, 13, 27)
$form.ForeColor = [System.Drawing.Color]::White
$title = New-Object System.Windows.Forms.Label
$title.Text = 'MileClips'
$title.Font = New-Object System.Drawing.Font('Segoe UI', 30, [System.Drawing.FontStyle]::Bold)
$title.ForeColor = [System.Drawing.Color]::White
$title.TextAlign = 'MiddleCenter'
$title.Location = New-Object System.Drawing.Point(20, 55)
$title.Size = New-Object System.Drawing.Size(504, 58)
$form.Controls.Add($title)
$subtitle = New-Object System.Windows.Forms.Label
$subtitle.Text = 'Preparando o aplicativo...'
$subtitle.Font = New-Object System.Drawing.Font('Segoe UI', 12)
$subtitle.ForeColor = [System.Drawing.Color]::FromArgb(225, 232, 245)
$subtitle.TextAlign = 'MiddleCenter'
$subtitle.Location = New-Object System.Drawing.Point(25, 160)
$subtitle.Size = New-Object System.Drawing.Size(494, 35)
$form.Controls.Add($subtitle)
$track = New-Object System.Windows.Forms.Panel
$track.Location = New-Object System.Drawing.Point(75, 215)
$track.Size = New-Object System.Drawing.Size(410, 7)
$track.BackColor = [System.Drawing.Color]::FromArgb(48, 55, 77)
$form.Controls.Add($track)
$bar = New-Object System.Windows.Forms.Panel
$bar.Location = New-Object System.Drawing.Point(0, 0)
$bar.Size = New-Object System.Drawing.Size(130, 7)
$bar.BackColor = [System.Drawing.Color]::FromArgb(255, 53, 72)
$track.Controls.Add($bar)
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 35
$script:position = 0
$script:direction = 1
$script:launcherProcess = $null
$timer.Add_Tick({
    $script:position += 8 * $script:direction
    if ($script:position -ge ($track.Width - $bar.Width)) { $script:direction = -1 }
    if ($script:position -le 0) { $script:direction = 1 }
    $bar.Left = $script:position
    $mileWindow = Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Id -ne $PID -and $_.MainWindowTitle -like '*MileClips*' -and $_.MainWindowHandle -ne 0 } | Select-Object -First 1
    if ($mileWindow) { $timer.Stop(); $form.Close(); return }
    if ($script:launcherProcess -and $script:launcherProcess.HasExited) {
        $timer.Stop()
        $subtitle.Text = 'Falha ao iniciar. Verifique os logs na pasta backend.'
        $subtitle.ForeColor = [System.Drawing.Color]::FromArgb(255, 125, 135)
        $form.Text = 'Falha ao iniciar - MileClips'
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
