import express from 'express'
import { allAnnouncements, reconcile, rowToAnn, rowToProduct } from './db.js'
import { annState, applyPriceEdit, validateAnnouncement } from '../src/services/promotions.js'

const round2 = (n) => Math.round(Number(n) * 100) / 100

export function createApp(db) {
  const app = express()
  app.use(express.json({ limit: '2mb' }))

  app.use((req, _res, next) => {
    const email = String(req.get('x-user-email') || '').trim()
    req.user = email ? db.prepare('SELECT * FROM users WHERE email = ?').get(email) || null : null
    next()
  })
  const needUser = (req, res, next) => (req.user ? next() : res.status(401).json({ error: 'Inicia sesión para continuar.' }))
  const needAdmin = (req, res, next) => (req.user?.role === 'admin' ? next() : res.status(403).json({ error: 'Solo un administrador puede hacer esto.' }))

  app.get('/api/health', (_req, res) => res.json({ ok: true }))

  app.post('/api/session', (req, res) => {
    const email = String(req.body?.email || '').trim()
    const name = String(req.body?.name || '').trim() || email
    if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Correo no válido.' })
    db.prepare(`INSERT INTO users (email, name, role, created_at) VALUES (?, ?, 'user', ?)
      ON CONFLICT(email) DO UPDATE SET name = excluded.name`).run(email, name, Date.now())
    reconcile(db)
    res.json({ user: db.prepare('SELECT email, name, role FROM users WHERE email = ?').get(email) })
  })

  app.get('/api/products', (req, res) => {
    const counts = Object.fromEntries(db.prepare('SELECT product_id, COUNT(*) n FROM wishlist_items GROUP BY product_id').all().map((r) => [r.product_id, r.n]))
    res.json(db.prepare('SELECT * FROM products').all().map((r) => ({ ...rowToProduct(r), ...(req.user?.role === 'admin' ? { wishlistCount: counts[r.id] || 0 } : {}) })))
  })

  app.put('/api/products/:id', needAdmin, (req, res) => {
    const id = req.params.id
    const name = String(req.body?.name || '').trim()
    const price = round2(req.body?.price)
    if (!name) return res.status(400).json({ error: 'Falta el nombre del producto.' })
    if (!(price > 0)) return res.status(400).json({ error: 'El precio debe ser mayor a 0.' })
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(id)
    if (!row) {
      db.prepare('INSERT INTO products (id, name, price) VALUES (?, ?, ?)').run(id, name, price)
    } else {
      const next = applyPriceEdit(rowToProduct(row), { name, price })
      db.prepare('UPDATE products SET name = ?, price = ?, old_price = ?, price_updated_at = ? WHERE id = ?')
        .run(name, next.price, next.oldPrice ?? null, next.priceUpdatedAt ?? null, id)
    }
    const drops = reconcile(db)
    res.json({ product: rowToProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(id)), drops })
  })

  app.delete('/api/products/:id', needAdmin, (req, res) => {
    db.prepare('UPDATE announcements SET promo_price = NULL, product_id = NULL WHERE product_id = ?').run(req.params.id)
    db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id)
    res.json({ ok: true })
  })

  app.get('/api/announcements', (req, res) => {
    const list = allAnnouncements(db)
    res.json(req.user?.role === 'admin' ? list : list.filter((a) => annState(a) === 'publicado'))
  })

  const saveAnn = (req, res) => {
    const prev = req.params.id ? db.prepare('SELECT * FROM announcements WHERE id = ?').get(req.params.id) : null
    if (req.params.id && !prev) return res.status(404).json({ error: 'El anuncio no existe.' })
    const b = req.body || {}
    const a = {
      kind: b.kind, title: String(b.title || '').trim(), body: String(b.body || '').trim(), productId: b.productId || null,
      img: b.img || null, status: b.status, publishAt: b.publishAt, expiresAt: b.expiresAt || null,
      promoPrice: b.kind === 'promocion' && b.productId && b.promoPrice !== '' && b.promoPrice != null ? round2(b.promoPrice) : null,
    }
    const products = db.prepare('SELECT * FROM products').all().map(rowToProduct)
    const errors = validateAnnouncement(a, products)
    if (Object.keys(errors).length) return res.status(422).json({ errors })
    const ts = new Date().toISOString()
    const id = prev?.id || 'an' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
    const params = { id, ...a, ts, email: req.user.email, name: req.user.name }
    if (prev) {
      db.prepare(`UPDATE announcements SET kind=@kind, title=@title, body=@body, product_id=@productId, promo_price=@promoPrice, img=@img,
        status=@status, publish_at=@publishAt, expires_at=@expiresAt, updated_by=@email, updated_at=@ts WHERE id=@id`).run(params)
    } else {
      db.prepare(`INSERT INTO announcements (id, kind, title, body, product_id, promo_price, img, status, publish_at, expires_at, author_email, author_name, created_at, updated_at)
        VALUES (@id, @kind, @title, @body, @productId, @promoPrice, @img, @status, @publishAt, @expiresAt, @email, @name, @ts, @ts)`).run(params)
    }
    const drops = reconcile(db)
    const saved = rowToAnn(db.prepare('SELECT * FROM announcements WHERE id = ?').get(id))
    res.status(prev ? 200 : 201).json({ announcement: saved, state: annState(saved), drops })
  }
  app.post('/api/announcements', needAdmin, saveAnn)
  app.put('/api/announcements/:id', needAdmin, saveAnn)
  app.delete('/api/announcements/:id', needAdmin, (req, res) => {
    db.prepare('DELETE FROM announcements WHERE id = ?').run(req.params.id)
    reconcile(db)
    res.json({ ok: true })
  })

  const myWishlist = (email) => db.prepare('SELECT product_id FROM wishlist_items WHERE user_email = ? ORDER BY added_at, rowid').all(email).map((r) => r.product_id)
  app.get('/api/wishlist', needUser, (req, res) => res.json(myWishlist(req.user.email)))
  app.post('/api/wishlist/:productId', needUser, (req, res) => {
    if (!db.prepare('SELECT 1 FROM products WHERE id = ?').get(req.params.productId)) return res.status(404).json({ error: 'El producto no existe.' })
    db.prepare('INSERT OR IGNORE INTO wishlist_items (user_email, product_id, added_at) VALUES (?, ?, ?)').run(req.user.email, req.params.productId, Date.now())
    res.json(myWishlist(req.user.email))
  })
  app.delete('/api/wishlist/:productId', needUser, (req, res) => {
    db.prepare('DELETE FROM wishlist_items WHERE user_email = ? AND product_id = ?').run(req.user.email, req.params.productId)
    res.json(myWishlist(req.user.email))
  })

  app.get('/api/notifications', needUser, (req, res) => {
    res.json(db.prepare('SELECT * FROM notifications WHERE user_email = ? ORDER BY created_at DESC, id DESC LIMIT 100').all(req.user.email).map((r) => ({
      id: r.id, type: r.type, title: r.title, text: r.body, link: r.link, productId: r.product_id, ts: r.created_at, read: !!r.read_at,
    })))
  })
  app.post('/api/notifications/read-all', needUser, (req, res) => {
    res.json({ updated: db.prepare('UPDATE notifications SET read_at = ? WHERE user_email = ? AND read_at IS NULL').run(Date.now(), req.user.email).changes })
  })
  app.post('/api/notifications/:id/read', needUser, (req, res) => {
    res.json({ updated: db.prepare('UPDATE notifications SET read_at = ? WHERE id = ? AND user_email = ? AND read_at IS NULL').run(Date.now(), req.params.id, req.user.email).changes })
  })

  const EMAIL_RE = /^\S+@\S+\.\S+$/
  app.post('/api/newsletter', (req, res) => {
    const email = String(req.body?.email || '').trim()
    if (!EMAIL_RE.test(email) || email.length > 120) return res.status(400).json({ error: 'Escribe un correo válido, por ejemplo nombre@correo.com.' })
    const added = db.prepare('INSERT OR IGNORE INTO subscribers (email, created_at) VALUES (?, ?)').run(email, Date.now()).changes
    res.status(added ? 201 : 200).json({ ok: true, already: !added })
  })
  app.post('/api/messages', (req, res) => {
    const name = String(req.body?.name || '').trim()
    const email = String(req.body?.email || '').trim()
    const body = String(req.body?.message || '').trim()
    const errors = {}
    if (!name || name.length > 80) errors.name = 'Escribe tu nombre (máximo 80 caracteres).'
    if (!EMAIL_RE.test(email)) errors.email = 'Escribe un correo válido, por ejemplo nombre@correo.com.'
    if (body.length < 10 || body.length > 2000) errors.message = 'Cuéntanos tu consulta con al menos 10 caracteres (máximo 2000).'
    if (Object.keys(errors).length) return res.status(422).json({ errors })
    const id = db.prepare('INSERT INTO messages (name, email, body, created_at) VALUES (?, ?, ?, ?)').run(name, email, body, Date.now()).lastInsertRowid
    res.status(201).json({ id: Number(id) })
  })
  const rowToMsg = (r) => ({ id: r.id, name: r.name, email: r.email, message: r.body, ts: r.created_at, answered: !!r.answered_at })
  app.get('/api/messages', needAdmin, (_req, res) => {
    res.json({
      messages: db.prepare('SELECT * FROM messages ORDER BY created_at DESC, id DESC LIMIT 200').all().map(rowToMsg),
      subscribers: db.prepare('SELECT email, created_at ts FROM subscribers ORDER BY created_at DESC').all(),
    })
  })
  app.put('/api/messages/:id', needAdmin, (req, res) => {
    const changes = db.prepare('UPDATE messages SET answered_at = ? WHERE id = ?').run(req.body?.answered ? Date.now() : null, req.params.id).changes
    if (!changes) return res.status(404).json({ error: 'El mensaje no existe.' })
    res.json(rowToMsg(db.prepare('SELECT * FROM messages WHERE id = ?').get(req.params.id)))
  })
  app.delete('/api/messages/:id', needAdmin, (req, res) => {
    db.prepare('DELETE FROM messages WHERE id = ?').run(req.params.id)
    res.json({ ok: true })
  })
  app.delete('/api/subscribers/:email', needAdmin, (req, res) => {
    db.prepare('DELETE FROM subscribers WHERE email = ?').run(req.params.email)
    res.json({ ok: true })
  })

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }))

  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'El contenido enviado no es JSON válido.' })
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'El contenido enviado es demasiado grande (máximo 2 MB).' })
    console.error('[api]', err)
    const db = typeof err.code === 'string' && err.code.startsWith('SQLITE_')
    res.status(500).json({ error: db ? 'Error en la base de datos. Inténtalo de nuevo.' : 'Error interno del servidor.' })
  })
  return app
}

