const request = require('supertest');
const { createApp } = require('../src/app');

test('RF-01/02: alta, listado y stock invalido', async () => {
  const app = createApp(); // memoria nueva por prueba
  const alta = await request(app).post('/productos')
    .send({ nombre: ' Cable HDMI ', stock: 10 }).expect(201);
  expect(alta.body).toEqual({ id: 1,
    nombre: 'Cable HDMI', stock: 10 });
  const lista = await request(app).get('/productos').expect(200);
  expect(lista.body).toEqual([alta.body]);
  const fallo = await request(app).post('/productos')
    .send({ nombre: 'Cable', stock: -1 }).expect(400);
  expect(fallo.body.error.codigo).toBe('VALIDACION');
  const final = await request(app).get('/productos').expect(200);
  expect(final.body).toEqual([alta.body]);
});

test('RF-02 devuelve inventario vacío al iniciar y aísla instancias', async () => {
  const primera = createApp();
  const segunda = createApp();
  await request(primera).get('/productos').expect(200, []);
  await request(primera).post('/productos')
    .send({ nombre: 'Cable', stock: 0 }).expect(201);
  await request(segunda).get('/productos').expect(200, []);
});
test('un rechazo no consume identificadores ni modifica el estado', async () => {
  const app = createApp();
  await request(app).post('/productos')
    .send({ nombre: 'Cable', stock: '0' }).expect(400);
  const alta = await request(app).post('/productos')
    .send({ nombre: 'Cable', stock: 0, id: 99 }).expect(201);
  expect(alta.body).toEqual({ id: 1, nombre: 'Cable', stock: 0 });
  const lista = await request(app).get('/productos').expect(200);
  expect(lista.body).toEqual([alta.body]);
});
test('JSON mal formado responde 400 sin exponer detalles internos', async () => {
  const app = createApp();
  const res = await request(app).post('/productos')
    .set('Content-Type', 'application/json').send('{').expect(400);
  expect(res.body).toEqual({ error: {
    codigo: 'JSON_INVALIDO', mensaje: 'JSON mal formado',
  } });
  await request(app).get('/productos').expect(200, []);
});
test.each(['null', '[]', '42', 'true', '"texto"'])(
  'un JSON válido que no es objeto responde 400: %s', async json => {
    const res = await request(createApp()).post('/productos')
      .set('Content-Type', 'application/json').send(json).expect(400);
    expect(res.body.error.codigo).toBe('VALIDACION');
  },
);
test('un cuerpo JSON ausente responde 400', async () => {
  const res = await request(createApp()).post('/productos')
    .set('Content-Type', 'application/json').expect(400);
  expect(res.body.error.codigo).toBe('VALIDACION');
});
test('un tipo de representación no admitido responde 415', async () => {
  const res = await request(createApp()).post('/productos')
    .set('Content-Type', 'text/plain').send('hola').expect(415);
  expect(res.body.error.codigo).toBe('TIPO_NO_ADMITIDO');
});
test('una codificación de caracteres no admitida responde 415', async () => {
  const res = await request(createApp()).post('/productos')
    .set('Content-Type', 'application/json; charset=iso-8859-1')
    .send('{}').expect(415);
  expect(res.body.error.codigo).toBe('TIPO_NO_ADMITIDO');
});
test('un cuerpo mayor de 16 KiB responde 413', async () => {
  const res = await request(createApp()).post('/productos')
    .send({ nombre: 'a'.repeat(20000), stock: 0 }).expect(413);
  expect(res.body.error.codigo).toBe('CUERPO_EXCESIVO');
});
test('una ruta inexistente responde 404 en el mismo formato', async () => {
  const res = await request(createApp()).get('/inexistente').expect(404);
  expect(res.body.error.codigo).toBe('RUTA_NO_ENCONTRADA');
});
test('salud devuelve el contrato de la demo', async () => {
  await request(createApp()).get('/health')
    .expect(200, { estado: 'ok', revision: 'local' });
});
test('un fallo inesperado produce 500 sin revelar el diagnóstico', async () => {
  const express = require('express');
  const { manejarError } = require('../src/errores');
  const app = express();
  app.get('/fallo-controlado', () => { throw new Error('Diagnóstico privado'); });
  app.use(manejarError);
  const registro = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const res = await request(app).get('/fallo-controlado').expect(500);
    expect(res.body).toEqual({ error: {
      codigo: 'INTERNO', mensaje: 'Error interno',
    } });
    expect(res.text).not.toContain('Diagnóstico privado');
    expect(registro).toHaveBeenCalled();
  } finally {
    registro.mockRestore();
  }
});
