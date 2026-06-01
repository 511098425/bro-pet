import { DatabaseSync } from 'node:sqlite'
import type { PetState } from '../../shared/types'

// 本地持久化：node:sqlite（Node 内置，零原生编译）。
// pet_state 单行（id=1）+ settings 键值。API Key 不入库，见 settings/secrets.ts。
export class Store {
  private db: DatabaseSync

  constructor(path: string) {
    this.db = new DatabaseSync(path)
    this.migrate()
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS pet_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        mood REAL NOT NULL, energy REAL NOT NULL,
        satiety REAL NOT NULL, activity REAL NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY, value TEXT NOT NULL
      );
    `)
  }

  loadState(): PetState | null {
    const row = this.db.prepare('SELECT * FROM pet_state WHERE id = 1').get()
    if (!row) return null
    return {
      mood: row.mood as number,
      energy: row.energy as number,
      satiety: row.satiety as number,
      activity: row.activity as number,
      updatedAt: row.updated_at as number
    }
  }

  saveState(s: PetState): void {
    this.db
      .prepare(
        `INSERT INTO pet_state (id, mood, energy, satiety, activity, updated_at)
         VALUES (1, @mood, @energy, @satiety, @activity, @updatedAt)
         ON CONFLICT(id) DO UPDATE SET
           mood=@mood, energy=@energy, satiety=@satiety, activity=@activity, updated_at=@updatedAt`
      )
      .run({
        mood: s.mood,
        energy: s.energy,
        satiety: s.satiety,
        activity: s.activity,
        updatedAt: s.updatedAt
      })
  }

  getSetting(key: string): string | null {
    const row = this.db.prepare('SELECT value FROM settings WHERE key = ?').get(key)
    return row ? (row.value as string) : null
  }

  setSetting(key: string, value: string): void {
    this.db
      .prepare(
        `INSERT INTO settings (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`
      )
      .run(key, value)
  }
}
