; Kurulumdan önce açık kalan oyunu kapatır. electron-builder'ın kendi adımı PowerShell ve WMI kullanır,
; bazı bilgisayarlarda dakikalarca bekletir. Burada her komutun süre sınırı vardır.
!macro customCheckAppRunning
  ${if} ${isUpdated}
    Sleep 500 ; Oyun kendi kapanıyor
  ${else}
    nsExec::Exec /TIMEOUT=5000 `"$SYSDIR\taskkill.exe" /IM "${APP_EXECUTABLE_FILENAME}"`
    Pop $R0
    ${if} $R0 == 0
      Sleep 1500 ; Kaydını yazsın
    ${endif}
  ${endif}
  StrCpy $R1 0
  ${do}
    nsExec::Exec /TIMEOUT=5000 `"$SYSDIR\taskkill.exe" /F /IM "${APP_EXECUTABLE_FILENAME}"`
    Pop $R0 ; 0: kapatıldı, 128: açık oyun yok
    ${if} $R0 != 0
      ${break}
    ${endif}
    IntOp $R1 $R1 + 1
    Sleep 500
  ${loopuntil} $R1 >= 5
!macroend
