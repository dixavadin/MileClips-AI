#define MyAppName "MileClips AI"
#define MyAppVersion "0.1.0"
[Setup]
AppId={{B1F3F3A4-0E18-4D11-A0F4-7DCE0A6B3E21}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
DefaultDirName={localappdata}\MileClips AI Setup
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=dist
OutputBaseFilename=MileClipsAI-Full-Setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
Uninstallable=no
[Files]
Source: "install-full.ps1"; DestDir: "{app}"; Flags: ignoreversion
[Run]
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\install-full.ps1"""; Flags: postinstall waituntilterminated
