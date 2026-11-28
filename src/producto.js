const stockValido = (stock) => Number.isInteger(stock)
  && stock >= 0 && stock <= 2147483647;

function validarProducto(body) {
  const fallo = (mensaje) => ({ ok: false, mensaje });
  if (body === null || typeof body !== 'object'
      || Array.isArray(body))
    return fallo('Se requiere un objeto JSON');
  if (typeof body.nombre !== 'string')
    return fallo('nombre debe ser texto');
  const nombre = body.nombre.trim();
  const longitud = [...nombre].length;
  if (longitud < 1 || longitud > 100)
    return fallo('nombre: de 1 a 100 caracteres');
  if (!stockValido(body.stock))
    return fallo('stock: entero entre 0 y 2147483647');
  return { ok: true, valor: { nombre, stock: body.stock } };
}
module.exports = { stockValido, validarProducto };
