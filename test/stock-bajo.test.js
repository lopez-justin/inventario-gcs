const request = require('supertest');
const { createApp } = require('../src/app');
test('RF-03: umbral por defecto incluye cero y el límite cinco', async () => {
  const app = createApp();
  for (const stock of [0, 5, 6])
    await request(app).post('/productos').send({ nombre: `Equipo ${stock}`, stock }).expect(201);
  const res = await request(app).get('/productos/stock-bajo').expect(200);
  expect(res.body.map(p => p.stock)).toEqual([0, 5]);
  const exacto = await request(app).get('/productos/stock-bajo?umbral=0').expect(200);
  expect(exacto.body.map(p => p.stock)).toEqual([0]);
});
test.each(['-1', '1.5', '1e2', '', '05', '2147483648', 'abc', '1&umbral=2', '1&umbral[]=2'])(
  'RF-03: rechaza umbral inválido o repetido %s', async value => {
    const res = await request(createApp()).get(`/productos/stock-bajo?umbral=${value}`).expect(400);
    expect(res.body.error.codigo).toBe('VALIDACION');
  });
test('RF-03: acepta máximo de stock y lista vacía', async () => {
  await request(createApp()).get('/productos/stock-bajo?umbral=2147483647').expect(200, []);
});
test('RF-03: rechaza notación de array en el umbral', async () => {
  const res = await request(createApp())
    .get('/productos/stock-bajo?umbral[]=1').expect(400);
  expect(res.body.error.codigo).toBe('VALIDACION');
});
