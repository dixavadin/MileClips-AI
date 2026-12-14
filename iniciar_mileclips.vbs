Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(WScript.ScriptFullName)
launcher = fso.BuildPath(root, "iniciar_mileclips.bat")
shell.CurrentDirectory = root
shell.Run """" & launcher & """", 0, True
