import os from 'node:os'
import path from 'node:path'
import { createApp } from '../server/app.js'
import { openDb, reconcile } from '../server/db.js'

const db = openDb(process.env.JARUSA_DB || path.join(os.tmpdir(), 'jarusa.db'))
const app = createApp(db)
let last = Date.now()

export default function handler(req, res) {
  if (Date.now() - last > 30000) {
    last = Date.now()
    try { reconcile(db) } catch (e) { console.error('[api] Error al revisar promociones:', e.message) }
  }
  return app(req, res)
}
