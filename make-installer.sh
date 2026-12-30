#!/bin/sh
# Gera o instalador do Painel da Vida para Windows a partir do Linux, sem Wine.
set -e
cd "$(dirname "$0")"
npm run build:motion
cp node_modules/jszip/dist/jszip.min.js app/
cp LICENCAS.txt app/licencas.txt
rm -rf dist
npx electron-builder --win dir --x64
# Lista do que o desinstalador pode apagar: somente o que veio no pacote.
node scripts/uninstall-list.js dist/win-unpacked uninstall-list.nsh
# Ferramentas do NSIS nas mesmas versões do electron-builder (baixa na primeira vez).
NSIS_PATHS=$(node scripts/nsis-paths.js)
NSIS_DIR=$(printf '%s\n' "$NSIS_PATHS" | sed -n 's/^NSIS_DIR=//p')
NSIS_MAKENSIS=$(printf '%s\n' "$NSIS_PATHS" | sed -n 's/^NSIS_MAKENSIS=//p')
NSIS_PLUGINS=$(printf '%s\n' "$NSIS_PATHS" | sed -n 's/^NSIS_PLUGINS=//p')
chmod +x "$NSIS_MAKENSIS"
VER=$(node -p "require('./package.json').version")
# Notas da versão em texto simples, para o link "O que há de novo" da tela final.
python3 - "$VER" <<'PY'
import re,sys
v=sys.argv[1];t=open(f'docs/notas-de-versao/{v}.md',encoding='utf-8').read()
t=re.sub(r'^# (.*)$',lambda m:m.group(1)+'\n'+'='*len(m.group(1)),t,flags=re.M)
t=re.sub(r'^## (.*)$',lambda m:m.group(1)+'\n'+'-'*len(m.group(1)),t,flags=re.M)
t=t.replace('`','')
open('dist/Novidades.txt','w',encoding='utf-8-sig',newline='\r\n').write(t)
PY
NSISDIR="$NSIS_DIR" "$NSIS_MAKENSIS" -V2 -DVER="$VER" -DNSISPLUGINS="$NSIS_PLUGINS" installer.nsi
ls -la dist/*.exe
