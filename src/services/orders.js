export const orderPoints = (total) => Math.round(total)

export const clampCart = (lines, products) => lines
  .map((l) => ({ ...l, qty: Math.min(l.qty, products.find((p) => p.id === l.id)?.stock || 0) }))
  .filter((l) => l.qty > 0)

export function mergeCarts(mine, guest, products) {
  const out = mine.map((l) => ({ ...l }))
  for (const g of guest) {
    const l = out.find((x) => x.id === g.id)
    if (l) l.qty += g.qty
    else out.push({ ...g })
  }
  return clampCart(out, products)
}

export const formatAddress = ({ line, district, city, ref }) =>
  [line?.trim(), district, city].filter(Boolean).join(', ') + (ref?.trim() ? ` (Ref.: ${ref.trim()})` : '')

export function changeStatus({ order, status, products, users }) {
  const was = order.status === 'Cancelado', will = status === 'Cancelado'
  if (was === will) return { products, users, units: 0, points: 0 }
  const sign = will ? 1 : -1
  const qtyOf = (id) => order.items.reduce((s, l) => (l.id === id ? s + l.qty : s), 0)
  if (!will) {
    const short = products.find((p) => qtyOf(p.id) > p.stock)
    if (short) return { error: `No hay stock suficiente de ${short.name || 'un producto'} para reactivar el pedido.` }
  }
  const points = -sign * (order.points || 0)
  return {
    products: products.map((p) => (qtyOf(p.id) ? { ...p, stock: p.stock + sign * qtyOf(p.id) } : p)),
    users: points ? users.map((u) => (u.email === order.email ? { ...u, points: Math.max(0, (u.points || 0) + points) } : u)) : users,
    units: order.items.reduce((s, l) => s + l.qty, 0),
    points,
  }
}
