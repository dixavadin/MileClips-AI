$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$launcher = Join-Path $root 'iniciar_mileclips.bat'
$statusFile = Join-Path $env:TEMP 'mileclips-startup-status.txt'
$env:MILECLIPS_LAUNCHED_BY_SPLASH = '1'

# Load the saved identity, falling back safely to the default brand.
$branding = @{ name = 'MileClips AI'; logoDataUrl = '' }
$brandingPath = Join-Path $env:APPDATA 'MileClips AI\branding.json'
try {
    if (Test-Path -LiteralPath $brandingPath) {
        $saved = Get-Content -LiteralPath $brandingPath -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($saved.name) { $branding.name = [string]$saved.name }
        if ($saved.logoDataUrl) { $branding.logoDataUrl = [string]$saved.logoDataUrl }
    }
} catch {}

$form = New-Object System.Windows.Forms.Form
$form.Text = $branding.name
$form.ClientSize = New-Object System.Drawing.Size(640, 430)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'None'
$form.MaximizeBox = $false
$form.MinimizeBox = $false
$form.TopMost = $false
$form.Opacity = 0.92
$form.ShowInTaskbar = $false
$form.BackColor = [System.Drawing.Color]::FromArgb(8, 13, 27)

$logoPanel = New-Object System.Windows.Forms.Panel
$logoPanel.Location = New-Object System.Drawing.Point(240, 38)
$logoPanel.Size = New-Object System.Drawing.Size(160, 112)
$logoPanel.BackColor = $form.BackColor

# The logo is drawn with GDI+ vector primitives; it does not depend on fonts.
$logoPanel.Add_Paint({
    param($sender, $eventArgs)
    $g = $eventArgs.Graphics
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $r = New-Object System.Drawing.Rectangle(29, 5, 102, 102)
    $p = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = 40
    $p.AddArc($r.X, $r.Y, $d, $d, 180, 90)
    $p.AddArc($r.Right-$d, $r.Y, $d, $d, 270, 90)
    $p.AddArc($r.Right-$d, $r.Bottom-$d, $d, $d, 0, 90)
    $p.AddArc($r.X, $r.Bottom-$d, $d, $d, 90, 90)
    $p.CloseFigure()
    $fill = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(16,26,48))
    $edge = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(40,120,189),3)
    $red = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255,53,72),6)
    $white = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
    $g.FillPath($fill,$p)
    $g.DrawPath($edge,$p)
    $red.DashPattern = [single[]](2,2)
    $g.DrawLine($red,43,22,117,22)
    $g.DrawLine($red,43,90,117,90)
    $triangle = [System.Drawing.Point[]]@(
        (New-Object System.Drawing.Point(67,38)),
        (New-Object System.Drawing.Point(67,80)),
        (New-Object System.Drawing.Point(101,59))
    )
    $g.FillPolygon($white,$triangle)
    $fill.Dispose(); $edge.Dispose(); $red.Dispose(); $white.Dispose(); $p.Dispose()
})

# If a custom logo is configured, show it; otherwise show the built-in vector.
$customLogo = $null
if ($branding.logoDataUrl.StartsWith('data:image/png;base64,') -or $branding.logoDataUrl.StartsWith('data:image/jpeg;base64,')) {
    try {
        $prefixLength = $branding.logoDataUrl.IndexOf(',') + 1
        $raw = [Convert]::FromBase64String($branding.logoDataUrl.Substring($prefixLength))
        $stream = New-Object System.IO.MemoryStream(,$raw)
        $customLogo = [System.Drawing.Image]::FromStream($stream)
        $picture = New-Object System.Windows.Forms.PictureBox
        $picture.Location = New-Object System.Drawing.Point(250,38)
        $picture.Size = New-Object System.Drawing.Size(140,112)
        $picture.SizeMode = [System.Windows.Forms.PictureBoxSizeMode]::Zoom
        $picture.Image = $customLogo
        $form.Controls.Add($picture)
    } catch {
        $form.Controls.Add($logoPanel)
    }
} else {
    $form.Controls.Add($logoPanel)
}

$title = New-Object System.Windows.Forms.Label
$title.Text = $branding.name
$title.Font = New-Object System.Drawing.Font('Segoe UI',30,[System.Drawing.FontStyle]::Bold)
$title.ForeColor = [System.Drawing.Color]::White
$title.TextAlign = 'MiddleCenter'
$title.Location = New-Object System.Drawing.Point(25,150)
$title.Size = New-Object System.Drawing.Size(590,58)
$form.Controls.Add($title)

$tag = New-Object System.Windows.Forms.Label
$tag.Text = [string]::Concat('Est',[char]250,'dio de Cria',[char]231,[char]227,'o')
$tag.Font = New-Object System.Drawing.Font('Segoe UI',9)
$tag.ForeColor = [System.Drawing.Color]::FromArgb(170,190,220)
$tag.TextAlign = 'MiddleCenter'
$tag.Location = New-Object System.Drawing.Point(25,208)
$tag.Size = New-Object System.Drawing.Size(590,24)
$form.Controls.Add($tag)

$status = New-Object System.Windows.Forms.Label
$status.Text = 'Preparando o aplicativo...'
$status.Font = New-Object System.Drawing.Font('Segoe UI',12)
$status.ForeColor = [System.Drawing.Color]::FromArgb(225,232,245)
$status.TextAlign = 'MiddleCenter'
$status.Location = New-Object System.Drawing.Point(25,280)
$status.Size = New-Object System.Drawing.Size(590,38)
$form.Controls.Add($status)

$track = New-Object System.Windows.Forms.Panel
$track.Location = New-Object System.Drawing.Point(105,340)
$track.Size = New-Object System.Drawing.Size(430,7)
$track.BackColor = [System.Drawing.Color]::FromArgb(48,55,77)
$form.Controls.Add($track)
$bar = New-Object System.Windows.Forms.Panel
$bar.Location = New-Object System.Drawing.Point(0,0)
$bar.Size = New-Object System.Drawing.Size(150,7)
$bar.BackColor = [System.Drawing.Color]::FromArgb(255,53,72)
$track.Controls.Add($bar)

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 250
$script:position = 0
$script:direction = 1
$script:launcherProcess = $null
$timer.Add_Tick({
    if (-not $script:sentBehind) {
        # Keep the splash visible but never above Explorer, folders, or other applications.
        $form.TopMost = $false
        $form.SendToBack()
        try {
            Add-Type -Namespace MileClips.Native -Name WindowOrder -MemberDefinition '[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);' -ErrorAction SilentlyContinue
            [MileClips.Native.WindowOrder]::SetWindowPos($form.Handle, [IntPtr]1, 0, 0, 0, 0, 0x0001 -bor 0x0002 -bor 0x0010) | Out-Null
        } catch {}
        $script:sentBehind = $true
    }
    $script:position += 12 * $script:direction
    if ($script:position -ge ($track.Width-$bar.Width)) { $script:direction = -1 }
    if ($script:position -le 0) { $script:direction = 1 }
    $bar.Left = $script:position
    if (Test-Path -LiteralPath $statusFile) {
        try { $status.Text = (Get-Content -LiteralPath $statusFile -Raw -Encoding UTF8).Trim() } catch {}
    }
    $appWindow = Get-Process -ErrorAction SilentlyContinue | Where-Object {
        $_.Id -ne $PID -and $_.MainWindowTitle -like '*MileClips*' -and $_.MainWindowHandle -ne 0
    } | Select-Object -First 1
    if ($appWindow) {
        $timer.Stop()
        $form.Close()
        return
    }
    if ($script:launcherProcess -and $script:launcherProcess.HasExited) {
        $status.Text = 'A inicializacao foi encerrada. Verifique os logs em backend.'
        $status.ForeColor = [System.Drawing.Color]::FromArgb(255,125,135)
    }
})

try {
    if (-not (Test-Path -LiteralPath $launcher)) { throw "Arquivo nao encontrado: $launcher" }
    $script:launcherProcess = Start-Process -FilePath $env:ComSpec -ArgumentList @('/c', ('"' + $launcher + '"')) -WorkingDirectory $root -WindowStyle Hidden -PassThru
    $timer.Start()
    [void]$form.ShowDialog()
} catch {
    [System.Windows.Forms.MessageBox]::Show($_.Exception.Message,$branding.name,'OK','Error') | Out-Null
} finally {
    $timer.Stop()
    $timer.Dispose()
    if ($customLogo) { $customLogo.Dispose() }
    $form.Dispose()
}
