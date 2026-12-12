export const EMAIL_RE = /^\S+@\S+\.\S+$/
export const isEmail = (v = '') => EMAIL_RE.test(v.trim())

export const PHONE_HINT = 'Escribe un teléfono válido: 9 dígitos, por ejemplo 987 654 321 o +51 987 654 321.'
export const isPhone = (v = '') => {
  const t = v.trim()
  if (!/^\+?[\d\s()-]+$/.test(t)) return false
  const n = t.replace(/\D/g, '').length
  return n >= 9 && n <= 15
}

export const PW_HINT = 'Mínimo 8 caracteres, 1 mayúscula y 1 número.'
export const pwChecks = (pw = '') => [pw.length >= 8, /[A-Z]/.test(pw), /\d/.test(pw)]
export const isStrongPw = (pw) => pwChecks(pw).every(Boolean)

export const cardDigits = (v = '') => v.replace(/\D/g, '')
export const formatCard = (v = '') => cardDigits(v).slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ')
export const formatExp = (v = '') => {
  const d = v.replace(/\D/g, '').slice(0, 4)
  return d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d
}
export const expError = (v = '', now = new Date()) => {
  const m = /^(\d{2}) \/ (\d{2})$/.exec(v.trim())
  if (!m) return 'Escribe el vencimiento como MM / AA, por ejemplo 08 / 28.'
  const month = +m[1], year = 2000 + +m[2]
  if (month < 1 || month > 12) return 'El mes de vencimiento debe estar entre 01 y 12.'
  if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) return 'La tarjeta está vencida. Usa otra tarjeta.'
  return ''
}
