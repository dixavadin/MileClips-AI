Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(WScript.ScriptFullName)
splash = fso.BuildPath(root, "iniciar_mileclips_splash.hta")
shell.CurrentDirectory = root
Set env = shell.Environment("PROCESS")
env("MILECLIPS_LAUNCHED_BY_SPLASH") = "1"
shell.Run "mshta.exe """ & splash & """", 1, True
