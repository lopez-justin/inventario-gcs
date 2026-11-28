const { execFileSync } = require('node:child_process');
const crypto = require('node:crypto');
function archiveIdentity(archive, imageRef, expectedConfig, runtimeId) {
  const fail = message => { throw new Error(message); };
  const digest = data => `sha256:${crypto.createHash('sha256').update(data).digest('hex')}`;
  const read = (name, optional = false) => {
    try {
      return execFileSync('tar', ['-xOzf', archive, '--', name], {
        maxBuffer: 2 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (error) {
      if (optional && error.status === 2) return null;
      fail(`No se puede leer el metadato de imagen: ${name}`);
    }
  };
  const entries = JSON.parse(read('manifest.json'));
  if (!Array.isArray(entries) || entries.length !== 1
    || !Array.isArray(entries[0].RepoTags) || entries[0].RepoTags.length !== 1
    || entries[0].RepoTags[0] !== imageRef)
    fail('El archivo debe contener una sola imagen con la referencia prevista');
  const configPath = entries[0].Config;
  if (!/^(blobs\/sha256\/[0-9a-f]{64}|[0-9a-f]{64}\.json)$/.test(configPath))
    fail('Ruta de configuración de imagen inválida');
  const configBytes = read(configPath);
  const configId = digest(configBytes);
  if (!configPath.includes(configId.slice(7))) fail('Digest de configuración distinto de su ruta');
  if (expectedConfig && configId !== expectedConfig) fail('La configuración no corresponde al artefacto');
  const config = JSON.parse(configBytes);
  if (!Array.isArray(config.rootfs?.diff_ids)
    || !config.rootfs.diff_ids.every(value => /^sha256:[0-9a-f]{64}$/.test(value)))
    fail('Capas de configuración inválidas');
  const identities = new Set([configId]);
  const indexBytes = read('index.json', true);
  if (indexBytes) {
    const index = JSON.parse(indexBytes);
    if (!Array.isArray(index.manifests) || index.manifests.length !== 1)
      fail('Se requiere un índice de una sola plataforma');
    let descriptor = index.manifests[0];
    for (let depth = 0; depth < 4; depth++) {
      if (!/^sha256:[0-9a-f]{64}$/.test(descriptor.digest)) fail('Descriptor OCI inválido');
      const bytes = read(`blobs/sha256/${descriptor.digest.slice(7)}`);
      if (digest(bytes) !== descriptor.digest || bytes.length !== descriptor.size)
        fail('Descriptor OCI no coincide con su contenido');
      const document = JSON.parse(bytes);
      identities.add(descriptor.digest);
      if (document.config) {
        if (document.config.digest !== configId || document.config.size !== configBytes.length)
          fail('El manifiesto OCI referencia otra configuración');
        identities.add(digest(indexBytes));
        descriptor = null;
        break;
      }
      if (!Array.isArray(document.manifests) || document.manifests.length !== 1)
        fail('Índice OCI ambiguo');
      descriptor = document.manifests[0];
    }
    if (descriptor) fail('Cadena OCI demasiado profunda');
  }
  if (runtimeId && !identities.has(runtimeId))
    fail('Docker cargó una identidad ajena a la cadena criptográfica del artefacto');
  return { config_id: configId, image_ids: [...identities],
    revision: config.config?.Labels?.['org.opencontainers.image.revision'] };
}
module.exports = { archiveIdentity };
if (require.main === module) {
  try { console.log(JSON.stringify(archiveIdentity(...process.argv.slice(2)))); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
