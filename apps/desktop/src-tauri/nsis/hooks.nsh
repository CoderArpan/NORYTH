!macro NSIS_HOOK_POSTINSTALL
  ; 1. Windows Explorer context menu: "Open with NORYTH"
  WriteRegStr HKCU "Software\Classes\Directory\shell\NORYTH" "" "Open with NORYTH"
  WriteRegStr HKCU "Software\Classes\Directory\shell\NORYTH" "Icon" "$INSTDIR\noryth-desktop.exe,0"
  WriteRegStr HKCU "Software\Classes\Directory\shell\NORYTH\command" "" '"$INSTDIR\noryth-desktop.exe" "%1"'

  WriteRegStr HKCU "Software\Classes\Directory\Background\shell\NORYTH" "" "Open with NORYTH"
  WriteRegStr HKCU "Software\Classes\Directory\Background\shell\NORYTH" "Icon" "$INSTDIR\noryth-desktop.exe,0"
  WriteRegStr HKCU "Software\Classes\Directory\Background\shell\NORYTH\command" "" '"$INSTDIR\noryth-desktop.exe" "%V"'

  WriteRegStr HKCU "Software\Classes\*\shell\NORYTH" "" "Open with NORYTH"
  WriteRegStr HKCU "Software\Classes\*\shell\NORYTH" "Icon" "$INSTDIR\noryth-desktop.exe,0"
  WriteRegStr HKCU "Software\Classes\*\shell\NORYTH\command" "" '"$INSTDIR\noryth-desktop.exe" "%1"'

  ; 2. Terminal CLI wrapper: noryth.cmd (supports `noryth .`, `noryth <path>`, `noryth`)
  FileOpen $0 "$INSTDIR\noryth.cmd" w
  FileWrite $0 "@echo off$\r$\n"
  FileWrite $0 "setlocal$\r$\n"
  FileWrite $0 'if "%~1"=="" ($\r$\n'
  FileWrite $0 '  start "" "%~dp0noryth-desktop.exe"$\r$\n'
  FileWrite $0 ") else ($\r$\n"
  FileWrite $0 '  for %%I in ("%~1") do start "" "%~dp0noryth-desktop.exe" "%%~fI"$\r$\n'
  FileWrite $0 ")$\r$\n"
  FileClose $0

  ; 3. Add $INSTDIR to User PATH if not already present
  InitPluginsDir
  FileOpen $0 "$PLUGINSDIR\add-path.ps1" w
  FileWrite $0 'param([string]$dir)$\r$\n'
  FileWrite $0 '$p = [Environment]::GetEnvironmentVariable("Path", "User")$\r$\n'
  FileWrite $0 'if (-not $p) { $p = "" }$\r$\n'
  FileWrite $0 '$parts = $p -split ";" | Where-Object { $_ -ne "" }$\r$\n'
  FileWrite $0 'if ($parts -notcontains $dir) { [Environment]::SetEnvironmentVariable("Path", (($parts + $dir) -join ";"), "User") }$\r$\n'
  FileClose $0
  nsExec::ExecToStack 'powershell -NoProfile -ExecutionPolicy Bypass -File "$PLUGINSDIR\add-path.ps1" "$INSTDIR"'
  Pop $0
  Pop $1
  SendMessage ${HWND_BROADCAST} ${WM_WININICHANGE} 0 "STR:Environment" /TIMEOUT=2000
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  DeleteRegKey HKCU "Software\Classes\Directory\shell\NORYTH"
  DeleteRegKey HKCU "Software\Classes\Directory\Background\shell\NORYTH"
  DeleteRegKey HKCU "Software\Classes\*\shell\NORYTH"
  Delete "$INSTDIR\noryth.cmd"
!macroend
