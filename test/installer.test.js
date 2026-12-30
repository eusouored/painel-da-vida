'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { uninstallList } = require('../scripts/uninstall-list');

test('desinstalação só lista arquivos do pacote e remove pastas vazias de dentro para fora', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-installer-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'resources', 'idiomas'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'resources', 'idiomas', 'pt BR.pak'), '');
  fs.writeFileSync(path.join(dir, 'resources', 'app.asar'), '');
  assert.deepEqual(uninstallList(dir).trim().split('\n').map(line => line.trim()), [
    'Delete "$INSTDIR\\resources\\app.asar"',
    'Delete "$INSTDIR\\resources\\idiomas\\pt BR.pak"',
    'RMDir "$INSTDIR\\resources\\idiomas"',
    'RMDir "$INSTDIR\\resources"'
  ]);
  fs.writeFileSync(path.join(dir, '$invalido'), '');
  assert.throws(() => uninstallList(dir), /incompatível/);
});
