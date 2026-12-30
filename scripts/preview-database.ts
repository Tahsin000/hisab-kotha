import { DatabaseSync } from 'node:sqlite'
import type { Plugin } from 'vite'

/** Gives `npm run dev` a real SQLite database in memory, one per browser tab. It is not part of the app. */
export function previewDatabase(): Plugin {
  const open = new Map<string, DatabaseSync>()
  return {
    name: 'preview-database',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__database', async (request, response) => {
        let body = ''
        for await (const chunk of request) body += chunk
        const { id, sql, statements } = JSON.parse(body)
        const db = open.get(id) ?? new DatabaseSync(':memory:')
        open.set(id, db)
        try {
          response.end(JSON.stringify(sql ? db.prepare(sql).all() : runBatch(db, statements)))
        } catch (error) {
          response.statusCode = 500
          response.end(String(error))
        }
      })
    },
  }
}

export function runBatch(db: DatabaseSync, statements: { sql: string; args?: (string | number | null)[] }[]) {
  db.exec('BEGIN')
  try {
    for (const { sql, args = [] } of statements) db.prepare(sql).run(...args)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
  return []
}
