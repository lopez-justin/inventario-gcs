const form = document.querySelector('#registro');
const status = document.querySelector('#estado');
const list = document.querySelector('#equipos');
const filter = document.querySelector('#solo-bajo');
const threshold = document.querySelector('#umbral');
const save = document.querySelector('#guardar');
function integer(input, label) {
  const text = input.value.trim();
  if (!/^(0|[1-9][0-9]*)$/.test(text) || Number(text) > 2147483647)
    throw new Error(`${label}: escriba un entero entre 0 y 2147483647.`);
  return Number(text);
}
async function load() {
  const limit = integer(threshold, 'Umbral');
  const url = filter.checked ? `/productos/stock-bajo?umbral=${limit}` : '/productos';
  const response = await fetch(url);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error?.mensaje || 'No se pudo consultar.');
  list.replaceChildren();
  for (const equipment of body) {
    const row = document.createElement('tr');
    const low = equipment.stock <= limit;
    for (const value of [equipment.id, equipment.nombre, equipment.stock,
      low ? 'Stock bajo' : 'Disponible']) {
      const cell = document.createElement('td');
      cell.textContent = String(value);
      row.append(cell);
    }
    if (low) row.lastElementChild.className = 'bajo';
    list.append(row);
  }
  document.querySelector('#vacio').hidden = body.length !== 0;
  document.querySelector('#vacio').textContent = filter.checked
    ? 'No hay equipos dentro de ese umbral.' : 'Todavía no hay equipos registrados.';
  document.querySelector('#resumen').textContent = filter.checked
    ? `${body.length} equipo(s) con stock menor o igual a ${limit}.`
    : `${body.length} equipo(s) registrados.`;
}
form.addEventListener('submit', async event => {
  event.preventDefault();
  save.disabled = true;
  try {
    const nombre = document.querySelector('#nombre').value.trim();
    const stock = integer(document.querySelector('#stock'), 'Stock');
    if ([...nombre].length < 1 || [...nombre].length > 100)
      throw new Error('El nombre debe tener entre 1 y 100 caracteres.');
    const response = await fetch('/productos', { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre, stock }) });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error?.mensaje || 'No se pudo registrar.');
    form.reset();
    await load();
    status.textContent = `${body.nombre} registrado con ${body.stock} unidades.`;
  } catch (error) { status.textContent = error.message; }
  finally { save.disabled = false; }
});
document.querySelector('#consultar').addEventListener('click', () => {
  load().catch(error => { status.textContent = error.message; });
});
load().catch(error => { status.textContent = error.message; });
