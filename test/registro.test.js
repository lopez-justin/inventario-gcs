const request = require('supertest');
const { createApp } = require('../src/app');
test('RF-01: registrar Router y devolver su identificador', async () => {
  await request(createApp()).post('/productos')
    .send({ nombre: 'Router', stock: 2 }).expect(201, {
      id: 1, nombre: 'Router', stock: 2
    });
});
test('RF-02: empezar con inventario vacío', async () => {
  await request(createApp()).get('/productos').expect(200, []);
});
