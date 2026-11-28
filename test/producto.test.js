const { validarProducto } = require('../src/producto');

test('recorta espacios y acepta stock cero', () => {
  expect(validarProducto({ nombre: ' Cable ', stock: 0 }))
    .toEqual({ ok: true, valor: { nombre: 'Cable', stock: 0 } });
});

test.each([null, [], {},
  { nombre: '   ', stock: 1 },
  { nombre: 7, stock: 1 },
  { nombre: 'a'.repeat(101), stock: 1 }].map(body => [body]))(
  'rechaza entrada %p', body => {
    expect(validarProducto(body).ok).toBe(false);
  }
);

// Comprobaciones adicionales del contrato, fuera del espacio de las diapositivas.
test.each([1, 100])('cuenta %i puntos de código astrales', longitud => {
  const nombre = '😀'.repeat(longitud);
  expect(validarProducto({ nombre, stock: 0 })).toEqual({
    ok: true, valor: { nombre, stock: 0 },
  });
});
test('rechaza 101 puntos de código astrales', () => {
  expect(validarProducto({ nombre: '😀'.repeat(101), stock: 0 }).ok)
    .toBe(false);
});
test('ignora campos ajenos al contrato sin alterar la entrada', () => {
  const entrada = { nombre: ' Cable ', stock: 2, id: 99, rol: 'admin' };
  expect(validarProducto(entrada)).toEqual({
    ok: true, valor: { nombre: 'Cable', stock: 2 },
  });
  expect(entrada.nombre).toBe(' Cable ');
});
test.each([undefined, false, 42, 'texto'].map(body => [body]))(
  'rechaza una entrada que no es objeto: %p', body => {
    expect(validarProducto(body).ok).toBe(false);
  },
);
test.each([-1, 1.5, '0', null, 2147483648].map(stock => [stock]))(
  'RF-01 rechaza stock inválido: %p', stock => {
    expect(validarProducto({ nombre: 'Cable', stock }).ok).toBe(false);
  },
);
