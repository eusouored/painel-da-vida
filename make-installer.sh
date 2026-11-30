#!/bin/sh
# Gera o instalador do Painel da Vida para Windows a partir do Linux, sem Wine.
set -e
cd "$(dirname "$0")"
cp node_modules/jszip/dist/jszip.min.js app/
cp LICENCAS.txt app/licencas.txt
rm -rf dist
npx electron-builder --win dir --x64
# Lista do que o desinstalador pode apagar: somente o que veio no pacote.
python3 - <<'PY'
import os
src='dist/win-unpacked'; out=[]
for n in sorted(os.listdir(src)):
    p=os.path.join(src,n)
    out.append(('    RMDir /r "$INSTDIR\\%s"' if os.path.isdir(p) else '    Delete "$INSTDIR\\%s"') % n)
open('uninstall-list.nsh','w').write('\n'.join(out)+'\n')
PY
# Ferramentas do NSIS nas mesmas versões do electron-builder (baixa na primeira vez).
eval "$(node scripts/nsis-paths.js | grep -E '^NSIS_(DIR|RES)=')"
chmod +x "$NSIS_DIR/linux/makensis" 2>/dev/null || true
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
NSISDIR="$NSIS_DIR" "$NSIS_DIR/linux/makensis" -V2 -DVER="$VER" -DNSISRES="$NSIS_RES" installer.nsi
ls -la dist/*.exe
