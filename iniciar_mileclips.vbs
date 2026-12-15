Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(WScript.ScriptFullName)
splash = fso.BuildPath(root, "iniciar_mileclips_splash.ps1")
shell.CurrentDirectory = root
command = "powershell.exe -NoProfile -ExecutionPolicy Bypass -STA -File """ & splash & """"
shell.Run command, 0, True
