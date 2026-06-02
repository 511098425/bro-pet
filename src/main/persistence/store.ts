import { DatabaseSync } from 'node:sqlite'
import type { ConversationMessage, IngestedFile, MemoryFact, PersonalityState, PetState, RelationshipState } from '../../shared/types'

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
      CREATE TABLE IF NOT EXISTS ingested_files (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        path TEXT NOT NULL,
        preview TEXT NOT NULL,
        ingested_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS conversation_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
        content TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS relationship (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        intimacy REAL NOT NULL,
        xp REAL NOT NULL,
        level INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS personality (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        playful REAL NOT NULL,
        clingy REAL NOT NULL,
        curious REAL NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS memories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        content TEXT NOT NULL,
        source TEXT NOT NULL,
        created_at INTEGER NOT NULL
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

  saveIngestedFile(file: IngestedFile): void {
    this.db
      .prepare('INSERT INTO ingested_files (name, path, preview, ingested_at) VALUES (@name, @path, @preview, @ingestedAt)')
      .run({
        name: file.name,
        path: file.path,
        preview: file.preview,
        ingestedAt: file.ingestedAt
      })
  }

  listRecentIngestedFiles(limit: number): IngestedFile[] {
    return this.db
      .prepare('SELECT name, path, preview, ingested_at FROM ingested_files ORDER BY ingested_at DESC, id DESC LIMIT ?')
      .all(limit)
      .map((row) => ({
        name: row.name as string,
        path: row.path as string,
        preview: row.preview as string,
        ingestedAt: row.ingested_at as number
      }))
  }

  appendConversationMessage(message: ConversationMessage): void {
    this.db
      .prepare('INSERT INTO conversation_log (role, content, created_at) VALUES (@role, @content, @createdAt)')
      .run({
        role: message.role,
        content: message.content,
        createdAt: message.createdAt
      })
  }

  listRecentConversationMessages(limit: number): ConversationMessage[] {
    return this.db
      .prepare(
        `SELECT role, content, created_at FROM (
          SELECT role, content, created_at, id FROM conversation_log ORDER BY created_at DESC, id DESC LIMIT ?
        ) ORDER BY created_at ASC, id ASC`
      )
      .all(limit)
      .map((row) => ({
        role: row.role as ConversationMessage['role'],
        content: row.content as string,
        createdAt: row.created_at as number
      }))
  }

  loadRelationship(): RelationshipState | null {
    const row = this.db.prepare('SELECT * FROM relationship WHERE id = 1').get()
    if (!row) return null
    return {
      intimacy: row.intimacy as number,
      xp: row.xp as number,
      level: row.level as number,
      updatedAt: row.updated_at as number
    }
  }

  saveRelationship(relationship: RelationshipState): void {
    this.db
      .prepare(
        `INSERT INTO relationship (id, intimacy, xp, level, updated_at)
         VALUES (1, @intimacy, @xp, @level, @updatedAt)
         ON CONFLICT(id) DO UPDATE SET
           intimacy=@intimacy, xp=@xp, level=@level, updated_at=@updatedAt`
      )
      .run({
        intimacy: relationship.intimacy,
        xp: relationship.xp,
        level: relationship.level,
        updatedAt: relationship.updatedAt
      })
  }

  loadPersonality(): PersonalityState | null {
    const row = this.db.prepare('SELECT * FROM personality WHERE id = 1').get()
    if (!row) return null
    return {
      playful: row.playful as number,
      clingy: row.clingy as number,
      curious: row.curious as number,
      updatedAt: row.updated_at as number
    }
  }

  savePersonality(personality: PersonalityState): void {
    this.db
      .prepare(
        `INSERT INTO personality (id, playful, clingy, curious, updated_at)
         VALUES (1, @playful, @clingy, @curious, @updatedAt)
         ON CONFLICT(id) DO UPDATE SET
           playful=@playful, clingy=@clingy, curious=@curious, updated_at=@updatedAt`
      )
      .run({
        playful: personality.playful,
        clingy: personality.clingy,
        curious: personality.curious,
        updatedAt: personality.updatedAt
      })
  }

  saveMemory(memory: MemoryFact): void {
    this.db
      .prepare('INSERT INTO memories (content, source, created_at) VALUES (@content, @source, @createdAt)')
      .run({
        content: memory.content,
        source: memory.source,
        createdAt: memory.createdAt
      })
  }

  searchMemories(query: string, limit: number): MemoryFact[] {
    const terms = query
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean)
    return this.db
      .prepare('SELECT content, source, created_at FROM memories ORDER BY created_at DESC')
      .all()
      .map((row) => ({
        content: row.content as string,
        source: row.source as string,
        createdAt: row.created_at as number
      }))
      .filter((memory) => terms.length === 0 || terms.some((term) => memory.content.toLowerCase().includes(term)))
      .slice(0, limit)
  }
}
