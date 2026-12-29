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
; Panel zaten kuruluysa kurulu olduğu klasör seçili gelir. Klasör sayfası bu yüzden şablondan değil buradan eklenir
; (package.json: allowToChangeInstallationDirectory false): şablonda sayfaya özel işlev, önceki "kimin için" sayfasına takılıyor.
!macro customPageAfterChangeDir
  !define allowToChangeInstallationDirectory   ; şablonun geri kalanı (kısayolların korunması) için
  !include StrContains.nsh
  !define MUI_PAGE_CUSTOMFUNCTION_PRE dizinOnce
  !define MUI_DIRECTORYPAGE_TEXT_TOP "$(konumMetni)"
  !insertmacro MUI_PAGE_DIRECTORY
  !define MUI_PAGE_CUSTOMFUNCTION_PRE dizinSonra
!macroend

!ifndef BUILD_UNINSTALLER
  Var makineYer       ; tüm kullanıcılar için kurulu panelin klasörü
  Var makineAnahtar   ; o kurulum başka kimlikle kayıtlıysa (GitHub sürümü / eski kimlik) kayıt adı
  Var kisiYer         ; yalnızca bu kullanıcı için kurulu panel
  Var kisiAnahtar
!endif

; Kurulu panel yalnızca bir türdeyse "kimin için" sorulmaz: aynı tür seçilir. Tüm kullanıcılar kurulumunun klasörüne
; ancak yönetici yazabilir.
!macro customInstallMode
  !ifndef BUILD_UNINSTALLER
    ${IfNot} ${isForAllUsers}
    ${AndIfNot} ${isForCurrentUser}
      Call kuruluBul
      ${If} $makineYer != ""
      ${AndIf} $kisiYer == ""
        StrCpy $isForceMachineInstall "1"
      ${ElseIf} $kisiYer != ""
      ${AndIf} $makineYer == ""
        StrCpy $isForceCurrentInstall "1"
      ${EndIf}
    ${EndIf}
  !endif
!macroend

; Kendi kaydı, yoksa adı "AI Panel" ile başlayan ve programı yerinde duran başka bir kayıt
!macro kuruluAra kok yer anahtar
  StrCpy ${yer} ""
  StrCpy ${anahtar} ""
  ReadRegStr $R0 ${kok} "${INSTALL_REGISTRY_KEY}" InstallLocation
  ${If} $R0 != ""
  ${AndIf} ${FileExists} "$R0\${APP_EXECUTABLE_FILENAME}"
    StrCpy ${yer} $R0
  ${Else}
    StrCpy $R1 0
    ${Do}
      EnumRegKey $R2 ${kok} "Software\Microsoft\Windows\CurrentVersion\Uninstall" $R1
      ${If} $R2 == ""
        ${Break}
      ${EndIf}
      IntOp $R1 $R1 + 1
      ReadRegStr $R3 ${kok} "Software\Microsoft\Windows\CurrentVersion\Uninstall\$R2" DisplayName
      StrCpy $R3 $R3 8
      ${If} $R3 == "AI Panel"
        ReadRegStr $R0 ${kok} "Software\$R2" InstallLocation
        ${If} $R0 != ""
        ${AndIf} ${FileExists} "$R0\${APP_EXECUTABLE_FILENAME}"
        ${AndIf} ${FileExists} "$R0\resources\app.asar"
          StrCpy ${yer} $R0
          StrCpy ${anahtar} $R2
          ${Break}
        ${EndIf}
      ${EndIf}
    ${Loop}
  ${EndIf}
!macroend

; Başka kimlikle kayıtlı panelin üzerine kuruldu: eski kaydı silinir, Denetim Masası'nda iki AI Panel görünmesin
!macro eskiKaydiSil kok yer anahtar
  ${If} ${anahtar} != ""
  ${AndIf} ${yer} == $INSTDIR
    DeleteRegKey ${kok} "Software\Microsoft\Windows\CurrentVersion\Uninstall\${anahtar}"
    DeleteRegKey ${kok} "Software\${anahtar}"
  ${EndIf}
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

    Function kuruluBul
      Push $R0
      Push $R1
      Push $R2
      Push $R3
      !insertmacro kuruluAra HKLM $makineYer $makineAnahtar
      !insertmacro kuruluAra HKCU $kisiYer $kisiAnahtar
      Pop $R3
      Pop $R2
      Pop $R1
      Pop $R0
    FunctionEnd

    Function dizinOnce
      ${If} ${isUpdated}
        Abort
      ${EndIf}
      Push $R0
      !insertmacro GetDParameter $R0
      ${If} $R0 == ""   ; /D ile klasör verilmişse ona dokunulmaz
        Call kuruluBul
        ${If} $installMode == "all"
        ${AndIf} $makineYer != ""
          StrCpy $INSTDIR $makineYer
        ${ElseIf} $installMode != "all"
        ${AndIf} $kisiYer != ""
          StrCpy $INSTDIR $kisiYer
        ${EndIf}
      ${EndIf}
      Pop $R0
      Call cDisinaAl
    FunctionEnd

    ; Seçilen klasörün adında program adı yoksa alt klasör eklenir (şablondaki instFilesPre)
    Function dizinSonra
      ${StrContains} $0 "${APP_FILENAME}" $INSTDIR
      ${If} $0 == ""
        StrCpy $INSTDIR "$INSTDIR\${APP_FILENAME}"
      ${EndIf}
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
  !else
    LangString veriSoru ${LANG_TURKISH} "AI Panel kaldırılıyor. Verilerin de silinsin mi?$\r$\n$\r$\n$3$\r$\n$\r$\nHayır: Veriler kalır. Paneli yeniden kurarsan kaldığın yerden devam edersin.$\r$\nEvet: Veriler kalıcı olarak silinir."
    LangString veriSoru ${LANG_ENGLISH} "AI Panel is being uninstalled. Delete your data too?$\r$\n$\r$\n$3$\r$\n$\r$\nNo: Your data is kept. If you reinstall the panel, you continue where you left off.$\r$\nYes: Your data is permanently deleted."
    LangString veriSoru ${LANG_GERMAN} "AI Panel wird deinstalliert. Auch deine Daten löschen?$\r$\n$\r$\n$3$\r$\n$\r$\nNein: Die Daten bleiben erhalten. Nach einer Neuinstallation machst du dort weiter, wo du aufgehört hast.$\r$\nJa: Die Daten werden endgültig gelöscht."
    LangString veriEmin ${LANG_TURKISH} "Emin misin? Bu işlem geri alınamaz.$\r$\n$\r$\nSilinecekler: panel ayarları, eklediğin hesaplar ve girişler."
    LangString veriEmin ${LANG_ENGLISH} "Are you sure? This cannot be undone.$\r$\n$\r$\nTo be deleted: panel settings, added accounts and logins."
    LangString veriEmin ${LANG_GERMAN} "Bist du sicher? Das kann nicht rückgängig gemacht werden.$\r$\n$\r$\nGelöscht werden: Panel-Einstellungen, hinzugefügte Konten und Anmeldungen."
    LangString veriEminTum ${LANG_TURKISH} "Ayrıca bu klasördeki her şey: Claude Code, Codex ve Gemini hafızası, bütün konuşma geçmişi, skill'ler ve 'gizli' klasöründeki anahtarlar. Bunları panel dışındaki terminallerde de kullanıyorsan orada da silinmiş olur."
    LangString veriEminTum ${LANG_ENGLISH} "Also everything in this folder: Claude Code, Codex and Gemini memory, all conversation history, skills and the keys in the 'gizli' folder. If you use these tools in other terminals, the data is gone there too."
    LangString veriEminTum ${LANG_GERMAN} "Außerdem alles in diesem Ordner: Gedächtnis von Claude Code, Codex und Gemini, der gesamte Gesprächsverlauf, Skills und die Schlüssel im Ordner 'gizli'. Auch in anderen Terminals sind diese Daten dann weg."
    LangString veriKaldi ${LANG_TURKISH} "Verilerin tamamı silinemedi; bazı dosyalar başka bir program tarafından kullanılıyor olabilir. Kalanları elle silebilirsin:"
    LangString veriKaldi ${LANG_ENGLISH} "Not all data could be deleted; some files may be in use by another program. You can delete the rest manually:"
    LangString veriKaldi ${LANG_GERMAN} "Nicht alle Daten konnten gelöscht werden; einige Dateien werden eventuell von einem anderen Programm verwendet. Den Rest kannst du manuell löschen:"
  !endif
!macroend

; Kaldırırken veriler sorulur. Güncelleme eski sürümü sessiz kaldırır: orada sorulmaz, veriye dokunulmaz.
; $1 veri klasörü (C'ye kuruluysa boş), $2 eski ayar klasörü, $3 soruda gösterilen klasör
!macro veriSor
  ${IfNot} ${Silent}
  ${AndIfNot} ${isUpdated}
    ReadEnvStr $0 USERNAME
    GetFullPathName $1 "$INSTDIR\.."
    StrCpy $1 "$1\AI Panel Verileri\$0"
    ${If} $0 == ""
    ${OrIfNot} ${FileExists} "$1\panel\*.*"
      StrCpy $1 ""
    ${EndIf}
    ${If} $installMode == "all"
      SetShellVarContext current
    ${EndIf}
    StrCpy $2 "$APPDATA\Claude Panel"
    ${If} $installMode == "all"
      SetShellVarContext all
    ${EndIf}
    StrCpy $3 $1
    ${If} $1 == ""
      StrCpy $3 $2
    ${EndIf}
    ${If} ${FileExists} "$3\*.*"
      StrCpy $4 "$(veriEmin)"
      ${If} $1 != ""
        StrCpy $4 "$4$\r$\n$\r$\n$(veriEminTum)"
      ${EndIf}
      ${If} ${Cmd} `MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "$(veriSoru)" IDYES`
      ${AndIf} ${Cmd} `MessageBox MB_YESNO|MB_ICONEXCLAMATION|MB_DEFBUTTON2 "$4" IDYES`
        InitPluginsDir
        File "/oname=$PLUGINSDIR\veri-sil.ps1" "${PROJECT_DIR}\veri-sil.ps1"
        ${If} $1 == ""
          nsExec::Exec '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$PLUGINSDIR\veri-sil.ps1" -Profil "$PROFILE" -PanelEski "$2"'
        ${Else}
          nsExec::Exec '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$PLUGINSDIR\veri-sil.ps1" -Kok "$1" -Profil "$PROFILE" -PanelEski "$2"'
        ${EndIf}
        Pop $0
        ${If} $0 != "0"
          MessageBox MB_OK|MB_ICONEXCLAMATION "$(veriKaldi)$\r$\n$3"
        ${EndIf}
      ${EndIf}
    ${EndIf}
  ${EndIf}
!macroend

; Windows sağ tık menüsü: klasöre ve klasör boşluğuna "AI Panel" (panel o klasörde Claude oturumu açar)
!macro sagTikYaz anahtar arg
  WriteRegStr SHCTX "Software\Classes\${anahtar}\shell\ClaudePanel" "MUIVerb" "AI Panel"
  WriteRegStr SHCTX "Software\Classes\${anahtar}\shell\ClaudePanel" "Icon" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}",0'
  WriteRegStr SHCTX "Software\Classes\${anahtar}\shell\ClaudePanel" "Position" "Top"
  WriteRegStr SHCTX "Software\Classes\${anahtar}\shell\ClaudePanel\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "${arg}"'
!macroend

!macro customInstall
  ${If} $installMode == "all"
    !insertmacro eskiKaydiSil HKLM $makineYer $makineAnahtar
  ${Else}
    !insertmacro eskiKaydiSil HKCU $kisiYer $kisiAnahtar
  ${EndIf}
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
  !insertmacro veriSor
  DeleteRegKey SHCTX "Software\Classes\Directory\shell\ClaudePanel"
  DeleteRegKey SHCTX "Software\Classes\Directory\Background\shell\ClaudePanel"
!macroend
