import { Capacitor, registerPlugin } from '@capacitor/core'

export type SqlValue = string | number | null
export interface Statement {
  sql: string
  args?: SqlValue[]
}

export interface Driver {
  query: <T>(sql: string) => Promise<T[]>
  /** Runs every statement in one transaction. If one fails, none of them count. */
  run: (statements: Statement[]) => Promise<void>
}

interface DatabasePlugin {
  query: (options: { sql: string }) => Promise<{ rows: unknown[] }>
  run: (options: { statements: Statement[] }) => Promise<void>
}

function phoneDriver(): Driver {
  const plugin = registerPlugin<DatabasePlugin>('Database')
  return {
    query: async <T>(sql: string) => (await plugin.query({ sql })).rows as T[],
    run: (statements) => plugin.run({ statements }),
  }
}

/** Talks to scripts/preview-database.ts during `npm run dev`. */
function previewDriver(): Driver {
  const id = Math.random().toString(36).slice(2)
  const call = async (body: object) => {
    const response = await fetch('/__database', { method: 'POST', body: JSON.stringify({ id, ...body }) })
    if (!response.ok) throw new Error(await response.text())
    return response.json()
  }
  return { query: (sql) => call({ sql }), run: (statements) => call({ statements }) }
}

export const createDriver = () => (Capacitor.isNativePlatform() ? phoneDriver() : previewDriver())
