Unicode true
ManifestDPIAware true
SetCompressor /SOLID lzma
SetCompressorDictSize 64

!define APP "Painel da Vida"
!define EXE "Painel da Vida.exe"
!define UNEXE "Desinstalar Painel da Vida.exe"
!ifndef VER
  !error "Passe a versao com -DVER=x.y.z (o make-installer.sh faz isso)"
!endif
!define APPID "br.painel.davida"
!define SRC "dist/win-unpacked"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPID}"

Name "${APP}"
Caption "${APP} ${VER}"
UninstallCaption "Desinstalar o ${APP}"
OutFile "dist/Painel da Vida ${VER} - Instalador.exe"
InstallDir "$LOCALAPPDATA\Programs\${APP}"
InstallDirRegKey HKCU "Software\${APP}" "InstallDir"
RequestExecutionLevel user
BrandingText "${APP} ${VER}"
ShowInstDetails nevershow
ShowUninstDetails nevershow

!ifndef NSISPLUGINS
  !error "Passe a pasta de plugins do NSIS com -DNSISPLUGINS=... (o make-installer.sh faz isso)"
!endif
!addplugindir /x86-unicode "${NSISPLUGINS}/x86-unicode"
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "x64.nsh"
!include "WordFunc.nsh"

; ---------- textos que mudam entre instalar, atualizar e reinstalar ----------
Var OldVer
Var Modo        ; novo | atualizar | reinstalar | voltar
Var WTitle
Var WText
Var BtnText
Var FTitle
Var FText
Var HadDesktop
Var AppCloseResult

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_ABORTWARNING
!define MUI_ABORTWARNING_TEXT "Quer mesmo cancelar? Nada foi alterado no seu computador."
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "instalador-cabecalho.bmp"
!define MUI_HEADERIMAGE_UNBITMAP "instalador-cabecalho.bmp"
!define MUI_WELCOMEFINISHPAGE_BITMAP "instalador-lateral.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "instalador-lateral.bmp"

; Boas-vindas: título, texto e botão dizem se é instalação nova ou atualização.
!define MUI_WELCOMEPAGE_TITLE "$WTitle"
!define MUI_WELCOMEPAGE_TEXT "$WText"
!define MUI_PAGE_CUSTOMFUNCTION_SHOW BoasVindasShow
!insertmacro MUI_PAGE_WELCOME

!define MUI_PAGE_HEADER_TEXT "Copiando o ${APP}"
!define MUI_PAGE_HEADER_SUBTEXT "Leva menos de um minuto. Se o painel estiver aberto, ele é fechado antes e a instalação só prossegue quando o painel estiver fechado."
!define MUI_INSTFILESPAGE_FINISHHEADER_TEXT "Tudo copiado"
!define MUI_INSTFILESPAGE_FINISHHEADER_SUBTEXT "O ${APP} ${VER} está pronto para usar."
!insertmacro MUI_PAGE_INSTFILES

!define MUI_FINISHPAGE_TITLE "$FTitle"
!define MUI_FINISHPAGE_TEXT "$FText"
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir o ${APP} agora"
!define MUI_FINISHPAGE_SHOWREADME ""
!define MUI_FINISHPAGE_SHOWREADME_TEXT "Ter um atalho na área de trabalho"
!define MUI_FINISHPAGE_SHOWREADME_FUNCTION CriarAtalho
!define MUI_FINISHPAGE_LINK "Ver o que há de novo na versão ${VER}"
!define MUI_FINISHPAGE_LINK_LOCATION "$INSTDIR\Novidades.txt"
!define MUI_FINISHPAGE_LINK_COLOR "08795F"
!define MUI_PAGE_CUSTOMFUNCTION_SHOW FimShow
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE FimLeave
!insertmacro MUI_PAGE_FINISH

; Desinstalação: deixa claro que os dados ficam.
!define MUI_PAGE_HEADER_TEXT "Remover o ${APP}"
!define MUI_PAGE_HEADER_SUBTEXT "Seus dados não são apagados."
!define MUI_UNCONFIRMPAGE_TEXT_TOP "O programa será removido deste computador. Seus check-ins, metas, livros, finanças, capas e certificados continuam na pasta que você escolheu (por exemplo, no Google Drive). Se instalar de novo, é só apontar para a mesma pasta."
!define MUI_UNCONFIRMPAGE_TEXT_LOCATION "Programa instalado em:"
!insertmacro MUI_UNPAGE_CONFIRM
!define MUI_PAGE_HEADER_TEXT "Removendo o ${APP}"
!define MUI_PAGE_HEADER_SUBTEXT "Fechando o painel e apagando só os arquivos do programa."
!insertmacro MUI_UNPAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "${APP} removido"
!define MUI_FINISHPAGE_TEXT "O programa saiu do computador. Seus dados continuam na pasta onde estavam."
!insertmacro MUI_UNPAGE_FINISH

!insertmacro MUI_LANGUAGE "PortugueseBR"

VIProductVersion "${VER}.0"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "ProductName" "${APP}"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "FileDescription" "Instalador do ${APP}"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "FileVersion" "${VER}"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "ProductVersion" "${VER}"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "LegalCopyright" "${APP}"

Function .onInit
  ; Um instalador por vez.
  System::Call 'kernel32::CreateMutex(p 0, i 0, t "PainelDaVidaInstalador") p .r1 ?e'
  Pop $R0
  ${If} $R0 == 183
    MessageBox MB_OK|MB_ICONINFORMATION "O instalador do ${APP} já está aberto."
    Abort
  ${EndIf}
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "O ${APP} precisa do Windows de 64 bits."
    Abort
  ${EndIf}

  ReadRegStr $OldVer HKCU "${UNKEY}" "DisplayVersion"
  ${If} ${FileExists} "$DESKTOP\${APP}.lnk"
    StrCpy $HadDesktop 1
  ${Else}
    StrCpy $HadDesktop 0
  ${EndIf}

  ${If} $OldVer == ""
    StrCpy $Modo "novo"
    StrCpy $WTitle "Bem-vindo ao ${APP}"
    StrCpy $WText "Este assistente instala o ${APP} ${VER} no seu computador.$\r$\n$\r$\nNa primeira abertura você escolhe a pasta onde seus dados ficam guardados. Se escolher uma pasta do Google Drive, tudo fica salvo na nuvem e volta sozinho se você trocar de computador.$\r$\n$\r$\nClique em Instalar para começar."
    StrCpy $BtnText "Instalar"
    StrCpy $FTitle "${APP} instalado"
    StrCpy $FText "O ${APP} ${VER} está no menu Iniciar. Ao abrir, escolha a pasta dos seus dados."
  ${Else}
    ${VersionCompare} "$OldVer" "${VER}" $R1
    ${If} $R1 == 0
      StrCpy $Modo "reinstalar"
      StrCpy $WTitle "Reinstalar o ${APP}"
      StrCpy $WText "A versão ${VER} já está instalada. Reinstalar troca os arquivos do programa pelos originais, o que costuma resolver problemas.$\r$\n$\r$\nSeus dados continuam na pasta onde estão.$\r$\n$\r$\nClique em Reinstalar para começar."
      StrCpy $BtnText "Reinstalar"
      StrCpy $FTitle "${APP} reinstalado"
      StrCpy $FText "Os arquivos do programa foram trocados. Seus dados não foram tocados."
    ${ElseIf} $R1 == 2
      StrCpy $Modo "atualizar"
      StrCpy $WTitle "Atualizar o ${APP}"
      StrCpy $WText "Você está com a versão $OldVer. Este assistente atualiza para a ${VER}.$\r$\n$\r$\nSó o programa é trocado: seus dados continuam na pasta onde estão. Se o painel estiver aberto, ele é fechado antes e a instalação só prossegue quando o painel estiver fechado.$\r$\n$\r$\nClique em Atualizar para começar."
      StrCpy $BtnText "Atualizar"
      StrCpy $FTitle "${APP} atualizado"
      StrCpy $FText "Pronto: você está na versão ${VER}. Seus dados não foram tocados."
    ${Else}
      StrCpy $Modo "voltar"
      StrCpy $WTitle "Voltar para a versão ${VER}"
      StrCpy $WText "Você está com a versão $OldVer, mais nova que esta (${VER}). Dá para voltar, mas registros criados em recursos novos podem não aparecer na versão antiga.$\r$\n$\r$\nSeus dados continuam na pasta onde estão.$\r$\n$\r$\nClique em Voltar versão para continuar."
      StrCpy $BtnText "Voltar versão"
      StrCpy $FTitle "${APP} ${VER} instalado"
      StrCpy $FText "O programa voltou para a versão ${VER}. Seus dados não foram tocados."
    ${EndIf}
  ${EndIf}
FunctionEnd

Function BoasVindasShow
  GetDlgItem $0 $HWNDPARENT 1
  SendMessage $0 ${WM_SETTEXT} 0 "STR:$BtnText"
FunctionEnd

Function FimShow
  ; Na atualização, respeita quem já tinha apagado o atalho da área de trabalho.
  ${If} $Modo != "novo"
  ${AndIf} $HadDesktop == 0
    SendMessage $mui.FinishPage.ShowReadme ${BM_SETCHECK} ${BST_UNCHECKED} 0
  ${EndIf}
FunctionEnd

Function CriarAtalho
  CreateShortCut "$DESKTOP\${APP}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  WinShell::SetLnkAUMI "$DESKTOP\${APP}.lnk" "${APPID}"
FunctionEnd

Function FimLeave
  ${NSD_GetState} $mui.FinishPage.ShowReadme $0
  ${If} $0 == ${BST_UNCHECKED}
    Delete "$DESKTOP\${APP}.lnk"
  ${EndIf}
FunctionEnd

!macro FecharApp
  ; Versões recentes reconhecem o pedido de encerramento e aguardam as gravações pendentes.
  ; Se a versão instalada for antiga ou não encerrar em 20 s, não substitui arquivos em uso.
  InitPluginsDir
  File "/oname=$PLUGINSDIR\close-for-update.ps1" "scripts/nsis-close.ps1"
  nsExec::Exec /TIMEOUT=25000 '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$PLUGINSDIR\close-for-update.ps1" -Executable "$INSTDIR\${EXE}"'
  Pop $AppCloseResult
  ${If} $AppCloseResult != "0"
    MessageBox MB_ICONEXCLAMATION|MB_OK|MB_TOPMOST "O Painel da Vida ainda está aberto e não foi fechado com segurança. Saia pelo menu da bandeja e tente novamente." /SD IDOK
    SetErrorLevel 1
    Abort
  ${EndIf}
!macroend

Section "Instalar"
  DetailPrint "Fechando o painel, se estiver aberto..."
  !insertmacro FecharApp
  SetOutPath "$INSTDIR"
  ; Arquivos do Electron 33 (até a 1.2.0) que o Electron 45 não usa mais. Numa atualização eles ficariam
  ; soltos na pasta e o Chromium novo poderia carregar uma versão antiga deles.
  Delete "$INSTDIR\libEGL.dll"
  Delete "$INSTDIR\libGLESv2.dll"
  DetailPrint "Copiando o programa..."
  File /r "${SRC}/*"
  File "/oname=LICENCAS.txt" "LICENCAS.txt"
  File "/oname=Novidades.txt" "dist/Novidades.txt"
  WriteUninstaller "$INSTDIR\${UNEXE}"
  DetailPrint "Criando os atalhos..."
  CreateShortCut "$SMPROGRAMS\${APP}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  ; O Windows só mostra as notificações do app se o atalho do menu Iniciar tiver o mesmo identificador do programa.
  WinShell::SetLnkAUMI "$SMPROGRAMS\${APP}.lnk" "${APPID}"
  ; Atalho que já existia é renovado agora; o da instalação nova sai na tela final (ou já aqui, sem janelas).
  ${If} $HadDesktop == 1
  ${OrIf} ${Silent}
    Call CriarAtalho
  ${EndIf}
  WriteRegStr HKCU "Software\${APP}" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${UNKEY}" "Publisher" "${APP}"
  WriteRegStr HKCU "${UNKEY}" "Comments" "Hábitos, estudos, trabalho, finanças e leituras num só painel."
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\${UNEXE}"'
  WriteRegStr HKCU "${UNKEY}" "QuietUninstallString" '"$INSTDIR\${UNEXE}" /S'
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1
  WriteRegDWORD HKCU "${UNKEY}" "EstimatedSize" 280000
SectionEnd

Section "Uninstall"
  DetailPrint "Fechando o painel, se estiver aberto..."
  !insertmacro FecharApp
  WinShell::UninstAppUserModelId "${APPID}"
  WinShell::UninstShortcut "$SMPROGRAMS\${APP}.lnk"
  ; O Windows pode manter um atalho em uso por alguns instantes.
  StrCpy $0 6
  tentar_atalhos:
    Delete "$DESKTOP\${APP}.lnk"
    Delete "$SMPROGRAMS\${APP}.lnk"
    IfFileExists "$DESKTOP\${APP}.lnk" aguardar_atalhos
    IfFileExists "$SMPROGRAMS\${APP}.lnk" aguardar_atalhos fim_atalhos
  aguardar_atalhos:
    IntOp $0 $0 - 1
    IntCmp $0 0 fim_atalhos
    Sleep 400
    Goto tentar_atalhos
  fim_atalhos:
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "${APPID}"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "${APPID}"
  ; Remove só o que o instalador colocou. Seus dados ficam na pasta que você escolheu e não são tocados.
  DetailPrint "Apagando os arquivos do programa..."
  IfFileExists "$INSTDIR\${EXE}" 0 sem_programa
    !include "uninstall-list.nsh"
  sem_programa:
  Delete "$INSTDIR\LICENCAS.txt"
  Delete "$INSTDIR\Novidades.txt"
  Delete "$INSTDIR\${UNEXE}"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${UNKEY}"
  DeleteRegKey HKCU "Software\${APP}"
  DeleteRegKey HKCU "Software\Classes\painel-da-vida"
SectionEnd
