; Windows kurulum dosyası (Inno Setup 6): VST3'ü bütün DAW'ların baktığı ortak klasöre koyar.
; iscc /DVersion=0.1.0 /DSource=<audiovibe Send.vst3 klasörü> /DOutDir=<çıktı> audiovibe-send.iss
#ifndef Version
  #define Version "0.1.0"
#endif

[Setup]
AppId={{6F3A9E2C-5B1D-4C8E-9A7F-0A1BE5E0D001}
AppName=audiovibe Send
AppVersion={#Version}
AppPublisher=Audio Vibe
AppPublisherURL=https://audiovibe.dev/plugins
DefaultDirName={commoncf64}\VST3
DisableDirPage=yes
DisableProgramGroupPage=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=admin
OutputDir={#OutDir}
OutputBaseFilename=audiovibe-Send-win
Compression=lzma2
SolidCompression=yes
UninstallDisplayName=audiovibe Send
WizardStyle=modern

[Languages]
Name: "tr"; MessagesFile: "compiler:Languages\Turkish.isl"
Name: "en"; MessagesFile: "compiler:Default.isl"

[Files]
Source: "{#Source}\*"; DestDir: "{commoncf64}\VST3\audiovibe Send.vst3"; Flags: ignoreversion recursesubdirs createallsubdirs

[UninstallDelete]
Type: filesandordirs; Name: "{commoncf64}\VST3\audiovibe Send.vst3"
