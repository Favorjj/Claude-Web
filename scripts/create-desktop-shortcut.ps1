$appDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$launcher = Join-Path $appDir "scripts\launch-claude-web.cmd"
$icon = Join-Path $appDir "assets\claude-web.ico"
$desktop = [Environment]::GetFolderPath("Desktop")
$shortcutPath = Join-Path $desktop "Claude Web.lnk"

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = $launcher
$shortcut.Arguments = ""
$shortcut.WorkingDirectory = $appDir
$shortcut.IconLocation = $icon
$shortcut.Description = "Start Claude Web dev server and open the web UI"
$shortcut.Save()

Write-Host "Created shortcut: $shortcutPath"
