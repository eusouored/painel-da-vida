'use strict';
const fs = require('node:fs');
const path = require('node:path');

// Uma pasta do programa também pode conter arquivos que não vieram no pacote.
// Remova os itens conhecidos primeiro e só remova a pasta se estiver vazia.
function uninstallList(root) {
  const lines = [];
  function visit(dir, prefix) {
    for (const name of fs.readdirSync(dir).sort()) {
      const file = path.join(dir, name);
      const stat = fs.lstatSync(file);
      if (/[\\/:*?"<>|$\x00-\x1f]|[. ]$/.test(name) || !(stat.isFile() || stat.isDirectory())) {
        throw new Error('Item incompatível com o instalador: ' + name);
      }
      const dest = prefix + '\\' + name;
      if (stat.isDirectory()) visit(file, dest);
      lines.push(`    ${stat.isDirectory() ? 'RMDir' : 'Delete'} "${dest}"`);
    }
  }
  visit(root, '$INSTDIR');
  return lines.join('\n') + '\n';
}

if (require.main === module) {
  const [, , root, output] = process.argv;
  fs.writeFileSync(output, uninstallList(root));
}
module.exports = { uninstallList };
