const request = require('supertest');
const { createApp } = require('../src/app');
test('infraestructura: salud disponible antes del taller de desarrollo', async () => {
  await request(createApp()).get('/health').expect(200, {
    estado: 'ok', revision: 'local'
  });
});
