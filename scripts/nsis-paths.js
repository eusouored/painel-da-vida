// Garante as ferramentas do NSIS (as mesmas versões que o electron-builder usa) e imprime os caminhos.
// Na primeira vez baixa para o cache do electron-builder; depois só reaproveita.
const { getBinFromUrl } = require('app-builder-lib/out/binDownload');
(async () => {
  const nsis = await getBinFromUrl('nsis', '3.0.4.1', 'VKMiizYdmNdJOWpRGz4trl4lD++BvYP2irAXpMilheUP0pc93iKlWAoP843Vlraj8YG19CVn0j+dCo/hURz9+Q==');
  const res = await getBinFromUrl('nsis-resources', '3.4.1', 'Dqd6g+2buwwvoG1Vyf6BHR1b+25QMmPcwZx40atOT57gH27rkjOei1L0JTldxZu4NFoEmW4kJgZ3DlSWVON3+Q==');
  process.stdout.write(`NSIS_DIR='${nsis}'\nNSIS_RES='${res}'\n`);
})().catch(e => { console.error(e); process.exit(1); });
