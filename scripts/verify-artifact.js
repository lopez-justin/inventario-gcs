const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { archiveIdentity } = require('./image-identity');
function verifyArtifact(directory, expectedSha, expectedRun, expectedBranch,
  repository = process.env.GITHUB_REPOSITORY || 'LFXAS/gcs-devops-demostracion-2026cii') {
  const fail = message => { throw new Error(message); };
  const files = ['inventario-image.tar.gz', 'image-id.txt', 'revision.txt', 'manifest.json'];
  if (!/^[0-9a-f]{40}$/.test(expectedSha) || !/^[1-9][0-9]*$/.test(String(expectedRun)))
    fail('Referencia esperada inválida');
  if (!['main', 'develop'].includes(expectedBranch)) fail('Rama esperada inválida');
  const actual = fs.readdirSync(directory).sort();
  if (JSON.stringify(actual) !== JSON.stringify([...files, 'SHA256SUMS'].sort()))
    fail('La entrega debe contener exactamente los cinco archivos previstos');
  for (const name of actual)
    if (!fs.lstatSync(path.join(directory, name)).isFile()) fail('No se admiten enlaces ni carpetas');
  const entries = fs.readFileSync(path.join(directory, 'SHA256SUMS'), 'utf8').trim().split('\n');
  const checked = new Set();
  for (const line of entries) {
    const match = /^([a-f0-9]{64})  ([a-zA-Z0-9.-]+)$/.exec(line);
    if (!match || !files.includes(match[2]) || checked.has(match[2])) fail('Lista de checksums inválida');
    const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(directory, match[2]))).digest('hex');
    if (hash !== match[1]) fail(`Checksum distinto: ${match[2]}`);
    checked.add(match[2]);
  }
  if (checked.size !== files.length) fail('Faltan checksums');
  const m = JSON.parse(fs.readFileSync(path.join(directory, 'manifest.json'), 'utf8'));
  if (m.schema !== 1 || m.repository !== repository || m.revision !== expectedSha
    || m.run_id !== Number(expectedRun) || !Number.isSafeInteger(m.run_id)
    || m.branch !== expectedBranch) fail('Run, repositorio, rama o SHA no coinciden');
  if (!['infraestructura', 'inventario', 'web'].includes(m.phase)
    || m.image_ref !== `gcs-v4-inventario:${expectedSha}`
    || !/^sha256:[0-9a-f]{64}$/.test(m.image_id)) fail('Metadatos de imagen inválidos');
  if (fs.readFileSync(path.join(directory, 'revision.txt'), 'utf8').trim() !== m.revision
    || fs.readFileSync(path.join(directory, 'image-id.txt'), 'utf8').trim() !== m.image_id)
    fail('Identidad de los archivos distinta del manifiesto');
  const identity = archiveIdentity(path.join(directory, files[0]), m.image_ref, m.image_id);
  if (identity.revision !== m.revision) fail('La imagen contiene otra revisión');
  return m;
}
module.exports = { verifyArtifact };
if (require.main === module) {
  try { console.log(JSON.stringify(verifyArtifact(...process.argv.slice(2)))); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
