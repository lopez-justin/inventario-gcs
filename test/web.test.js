const request = require('supertest');
const { createApp } = require('../src/app');
test('la página permite registrar y consultar equipos sin datos de infraestructura', async () => {
  const res = await request(createApp()).get('/').expect(200);
  expect(res.text).toContain('Inventario de equipos tecnológicos');
  expect(res.text).toContain('id="registro"');
  expect(res.text).toContain('id="solo-bajo"');
  expect(res.text).not.toContain('Docker');
});
test('la interfaz y estilos se sirven como recursos locales', async () => {
  await request(createApp()).get('/app.js').expect(200).expect('Content-Type', /javascript/);
  await request(createApp()).get('/estilos.css').expect(200).expect('Content-Type', /css/);
});
