function enviarError(res, estado, codigo, mensaje) {
  return res.status(estado).json({ error: { codigo, mensaje } });
}
function manejarError(err, req, res, next) {
  if (res.headersSent) return next(err);
  const fallos = {
    'entity.parse.failed':
      [400, 'JSON_INVALIDO', 'JSON mal formado'],
    'entity.too.large':
      [413, 'CUERPO_EXCESIVO', 'Limite: 16 KiB']
  };
  if (Object.hasOwn(fallos, err.type))
    return enviarError(res, ...fallos[err.type]);
  if (err.status === 415)
    return enviarError(res, 415, 'TIPO_NO_ADMITIDO',
      'Formato de cuerpo no admitido');
  if (err.status >= 400 && err.status < 500)
    return enviarError(res, err.status, 'SOLICITUD_INVALIDA',
      'Solicitud no valida');
  console.error('Error interno de la API');
  return enviarError(res, 500, 'INTERNO', 'Error interno');
}
module.exports = { enviarError, manejarError };
