const express = require('express');
const { validarProducto } = require('./producto');
const { enviarError, manejarError } = require('./errores');

function createApp() {
  const app = express();
  const productos = [];
  let siguienteId = 1;
  app.use(express.json({ limit: '16kb', strict: false }));
  app.post('/productos', (req, res) => {
    if (req.is('application/json') === false)
      return enviarError(res, 415, 'TIPO_NO_ADMITIDO',
        'Se requiere application/json');
    const resultado = validarProducto(req.body);
    if (!resultado.ok)
      return enviarError(res, 400, 'VALIDACION',
        resultado.mensaje);
    const producto = { id: siguienteId++, ...resultado.valor };
    productos.push(producto);
    return res.status(201).json(producto);
  });
  app.get('/productos/stock-bajo', (req, res) => {
    const raw = req.query.umbral === undefined ? '5' : req.query.umbral;
    if (Object.keys(req.query).some(key => key !== 'umbral')
      || typeof raw !== 'string' || !/^(0|[1-9][0-9]*)$/.test(raw)
      || !Number.isInteger(Number(raw)) || Number(raw) > 2147483647)
      return enviarError(res, 400, 'VALIDACION',
        'umbral: entero decimal entre 0 y 2147483647');
    return res.json(productos.filter(producto => producto.stock <= Number(raw)));
  });
  app.get('/productos', (req, res) => res.json(productos));
  app.get('/health', (req, res) => res.json({ estado: 'ok', revision: process.env.BUILD_SHA || 'local' }));
  app.use(express.static(require('node:path').join(__dirname, 'public')));
  app.use((req, res) => enviarError(res, 404,
    'RUTA_NO_ENCONTRADA', 'Ruta no encontrada'));
  app.use(manejarError);
  return app;
}
module.exports = { createApp };
