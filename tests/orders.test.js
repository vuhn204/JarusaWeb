import test from 'node:test'
import assert from 'node:assert/strict'
import { changeStatus, clampCart, formatAddress, mergeCarts, orderPoints } from '../src/services/orders.js'

const products = [{ id: 'a', stock: 3 }, { id: 'b', stock: 10 }, { id: 'c', stock: 0 }]

test('carrito: nunca supera el stock ni conserva productos agotados o eliminados', () => {
  assert.deepEqual(clampCart([{ id: 'a', qty: 9 }, { id: 'b', qty: 2 }, { id: 'c', qty: 1 }, { id: 'zz', qty: 1 }], products), [{ id: 'a', qty: 3 }, { id: 'b', qty: 2 }])
})

test('carrito de invitado: se suma al de la cuenta sin superar el stock', () => {
  const mine = [{ id: 'a', qty: 2 }]
  assert.deepEqual(mergeCarts(mine, [{ id: 'a', qty: 2 }, { id: 'b', qty: 1 }], products), [{ id: 'a', qty: 3 }, { id: 'b', qty: 1 }])
  assert.deepEqual(mine, [{ id: 'a', qty: 2 }], 'no modifica el carrito original')
})

test('dirección: incluye distrito, ciudad y referencia', () => {
  assert.equal(formatAddress({ line: ' Av. Larco 1234 ', district: 'Miraflores', city: 'Lima', ref: ' Frente al parque ' }), 'Av. Larco 1234, Miraflores, Lima (Ref.: Frente al parque)')
  assert.equal(formatAddress({ line: 'Calle 1', district: 'Surco', city: 'Lima', ref: '' }), 'Calle 1, Surco, Lima')
})

const order = { id: 1009, email: 'ana@x.com', status: 'Pendiente', points: 50, items: [{ id: 'a', qty: 2 }, { id: 'b', qty: 1 }] }
const users = [{ email: 'ana@x.com', points: 350 }, { email: 'luis@x.com', points: 10 }]

test('cancelar devuelve el stock y descuenta los puntos de ese pedido', () => {
  const r = changeStatus({ order, status: 'Cancelado', products, users })
  assert.deepEqual(r.products.map((p) => p.stock), [5, 11, 0])
  assert.deepEqual(r.users.map((u) => u.points), [300, 10])
  assert.deepEqual([r.units, r.points], [3, -50])
})

test('cancelar dos veces no devuelve el stock dos veces', () => {
  const r = changeStatus({ order: { ...order, status: 'Cancelado' }, status: 'Cancelado', products, users })
  assert.equal(r.products, products)
  assert.equal(r.users, users)
})

test('reactivar un pedido cancelado vuelve a descontar stock y sumar puntos', () => {
  const r = changeStatus({ order: { ...order, status: 'Cancelado' }, status: 'Pendiente', products, users })
  assert.deepEqual(r.products.map((p) => p.stock), [1, 9, 0])
  assert.equal(r.users[0].points, 400)
})

test('reactivar sin stock suficiente se rechaza', () => {
  const r = changeStatus({ order: { ...order, status: 'Cancelado', items: [{ id: 'a', qty: 4 }] }, status: 'En camino', products, users })
  assert.match(r.error, /stock/)
  assert.equal(r.products, undefined)
})

test('cambiar entre estados activos no toca stock ni puntos', () => {
  const r = changeStatus({ order, status: 'Entregado', products, users })
  assert.equal(r.products, products)
  assert.equal(r.users, users)
})

test('los puntos no bajan de cero y los pedidos de ejemplo no otorgaron puntos', () => {
  assert.equal(changeStatus({ order: { ...order, email: 'luis@x.com' }, status: 'Cancelado', products, users }).users[1].points, 0)
  assert.equal(changeStatus({ order: { ...order, points: undefined }, status: 'Cancelado', products, users }).users[0].points, 350)
  assert.equal(orderPoints(62.6), 63)
})
