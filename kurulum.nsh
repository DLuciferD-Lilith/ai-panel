; AI Panel — kurulum eklentisi. Kurulumda seçilen dil, uygulamanın ilk açılışında arayüz dili olur:
; dil kodu %APPDATA%\Claude Panel\kurulum-dili dosyasına yazılır, uygulama okuyup ayarlara işler ve siler.
; "Tüm kullanıcılar" seçilince kurulum kendini yönetici olarak yeniden başlatır (UAC iç kopya) ve .onInit
; tekrar çalışıp dil penceresini ikinci kez açar. İç kopyada dili dıştaki kopyadan al, pencereyi sessiz modla atla.
!macro preInit
  ${If} ${UAC_IsInnerInstance}
    !insertmacro UAC_AsUser_GetGlobalVar $LANGUAGE
    SetSilent silent
  ${EndIf}
!macroend

!macro customInit
  ${If} ${UAC_IsInnerInstance}
    SetSilent normal
  ${EndIf}
  Call cDisinaAl
!macroend

; C dışında sabit disk varsa panel C'ye kurulmaz: veriler (hafıza, geçmiş, girişler) kurulum klasörünün yanında durur
; ve C formatlanınca kaybolmamalı. Tek diskli bilgisayarda C serbesttir.
!macro customWelcomePage
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW konumGoster
  !define MUI_DIRECTORYPAGE_TEXT_TOP "$(konumMetni)"
!macroend

!macro customHeader
  !ifndef BUILD_UNINSTALLER
    LangString konumMetni ${LANG_TURKISH} "Kurulacak klasörü seç. Hafıza, geçmiş ve ayarlar bu klasörün yanındaki 'AI Panel Verileri' klasöründe durur. Windows sürücüsü (C:) seçilemez; böylece format atınca verilerin kaybolmaz."
    LangString konumMetni ${LANG_ENGLISH} "Choose the install folder. Memory, history and settings are kept next to it in 'AI Panel Verileri'. The Windows drive (C:) cannot be selected, so reinstalling Windows does not erase your data."
    LangString konumMetni ${LANG_GERMAN} "Installationsordner wählen. Gedächtnis, Verlauf und Einstellungen liegen daneben in 'AI Panel Verileri'. Das Windows-Laufwerk (C:) ist nicht wählbar, damit eine Neuinstallation die Daten nicht löscht."
    Var digerDisk

    Function diskBak
      StrCpy $R8 $WINDIR 2
      StrCpy $R7 $9 2
      ${If} $R7 != $R8
        ${If} $digerDisk == ""
          StrCpy $digerDisk "$R7\AI Panel"
        ${EndIf}
        ; Programlar klasörü olan disk öncelikli
        ${If} ${FileExists} "$R7\Programlar\*.*"
          StrCpy $digerDisk "$R7\Programlar\AI Panel"
          Push "StopGetDrives"
          Return
        ${EndIf}
      ${EndIf}
      Push $0
    FunctionEnd

    Function cDisinaAl
      Push $0
      Push $9
      Push $R7
      Push $R8
      ${If} $digerDisk == ""
        ${GetDrives} "HDD" diskBak
      ${EndIf}
      StrCpy $R8 $WINDIR 2
      StrCpy $R7 $INSTDIR 2
      ${If} $R7 == $R8
      ${AndIf} $digerDisk != ""
        StrCpy $INSTDIR $digerDisk
      ${EndIf}
      Pop $R8
      Pop $R7
      Pop $9
      Pop $0
    FunctionEnd

    Function konumGoster
      Call cDisinaAl
      SendMessage $mui.DirectoryPage.Directory ${WM_SETTEXT} 0 "STR:$INSTDIR"
    FunctionEnd

    ; "Yükle" düğmesi C seçiliyken kapalı kalır
    Function .onVerifyInstDir
      Push $R7
      Push $R8
      StrCpy $R8 $WINDIR 2
      StrCpy $R7 $INSTDIR 2
      ${If} $R7 == $R8
      ${AndIf} $digerDisk != ""
        Pop $R8
        Pop $R7
        Abort
      ${EndIf}
      Pop $R8
      Pop $R7
    FunctionEnd
  !endif
!macroend

; Windows sağ tık menüsü: klasöre ve klasör boşluğuna "AI Panel" (panel o klasörde Claude oturumu açar)
!macro sagTikYaz anahtar arg
  WriteRegStr SHCTX "Software\Classes\${anahtar}\shell\ClaudePanel" "MUIVerb" "AI Panel"
  WriteRegStr SHCTX "Software\Classes\${anahtar}\shell\ClaudePanel" "Icon" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}",0'
  WriteRegStr SHCTX "Software\Classes\${anahtar}\shell\ClaudePanel" "Position" "Top"
  WriteRegStr SHCTX "Software\Classes\${anahtar}\shell\ClaudePanel\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "${arg}"'
!macroend

!macro customInstall
  StrCpy $0 "tr"
  StrCmp $LANGUAGE 1033 0 +2
    StrCpy $0 "en"
  StrCmp $LANGUAGE 1031 0 +2
    StrCpy $0 "de"
  CreateDirectory "$APPDATA\Claude Panel"
  FileOpen $1 "$APPDATA\Claude Panel\kurulum-dili" w
  FileWrite $1 $0
  FileClose $1
  ; Veri klasörü: kullanıcılar yalnızca kendi alt klasörünü açabilir, uygulama onu ilk açılışta o kullanıcıya kilitler
  StrCpy $1 $INSTDIR 2
  StrCpy $2 $WINDIR 2
  ${If} $1 != $2
    ${GetParent} "$INSTDIR" $1
    CreateDirectory "$1\AI Panel Verileri"
    nsExec::Exec '"$SYSDIR\icacls.exe" "$1\AI Panel Verileri" /grant *S-1-5-32-545:(M) /Q'
    Pop $2
    ; Tüm kullanıcılar kurulumu: program dosyalarını yalnızca yöneticiler değiştirebilsin (Program Files'taki gibi)
    ${If} $installMode == "all"
      nsExec::Exec '"$SYSDIR\icacls.exe" "$INSTDIR" /inheritance:r /grant:r *S-1-5-18:(OI)(CI)F *S-1-5-32-544:(OI)(CI)F *S-1-5-32-545:(OI)(CI)RX /Q'
      Pop $2
    ${Else}
      ; Yalnızca bu kullanıcı için kurulum: diğer kullanıcılar program dosyalarını değiştiremesin
      ReadEnvStr $1 USERDOMAIN
      ReadEnvStr $2 USERNAME
      ${If} $2 != ""
        nsExec::Exec '"$SYSDIR\icacls.exe" "$INSTDIR" /inheritance:r /grant:r "$1\$2:(OI)(CI)F" *S-1-5-18:(OI)(CI)F *S-1-5-32-544:(OI)(CI)F *S-1-5-32-545:(OI)(CI)RX /Q'
        Pop $2
      ${EndIf}
    ${EndIf}
  ${EndIf}
  !insertmacro sagTikYaz "Directory" "%V"
  !insertmacro sagTikYaz "Directory\Background" "%V"
!macroend

!macro customUnInstall
  DeleteRegKey SHCTX "Software\Classes\Directory\shell\ClaudePanel"
  DeleteRegKey SHCTX "Software\Classes\Directory\Background\shell\ClaudePanel"
!macroend
