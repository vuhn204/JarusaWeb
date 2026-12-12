import test from 'node:test'
import assert from 'node:assert/strict'
import { expError, formatCard, formatExp, isEmail, isPhone, isStrongPw } from '../src/utils/validate.js'

test('teléfono: acepta formatos peruanos y rechaza texto', () => {
  for (const ok of ['987654321', '987 654 321', '+51 987 654 321', '(01) 234-5678']) assert.ok(isPhone(ok), ok)
  for (const bad of ['abc', '12345', '98765432a', '', '+51 9876 5432 1234 5678']) assert.ok(!isPhone(bad), bad)
})

test('contraseña: 8 caracteres, una mayúscula y un número', () => {
  assert.ok(isStrongPw('Prueba123'))
  for (const bad of ['prueba123', 'PRUEBAxyz', 'Pr1', '']) assert.ok(!isStrongPw(bad), bad)
})

test('correo', () => {
  assert.ok(isEmail(' ana@correo.com '))
  assert.ok(!isEmail('ana@correo'))
})

test('tarjeta: formato y vencimiento', () => {
  assert.equal(formatCard('4242424242424242999'), '4242 4242 4242 4242')
  assert.equal(formatExp('0828'), '08 / 28')
  assert.equal(formatExp('08 / 270101'), '08 / 27')
  const now = new Date(2026, 11, 6)
  assert.equal(expError('12 / 26', now), '')
  assert.match(expError('11 / 26', now), /vencida/)
  assert.match(expError('13 / 30', now), /mes/)
  assert.match(expError('0828', now), /MM \/ AA/)
})
