const { stockValido } = require('../src/producto');

test.each([0, 1, 2147483647])('acepta %p', stock => {
  expect(stockValido(stock)).toBe(true);
});

test.each([-1, 1.5, 2147483648, '10', null,
  undefined, NaN, Infinity, true])(
  'rechaza %p', stock => {
    expect(stockValido(stock)).toBe(false);
  }
);
